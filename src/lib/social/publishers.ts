import type { SocialPlatformId } from '@/lib/social/platforms'
import { APP_URL, LINKEDIN_VERSION, META_GRAPH_VERSION } from '@/lib/social/oauth'
import { fetchPublic } from '@/lib/website'

export class PublishError extends Error {
  retryable: boolean
  // Token rejected by the platform: the account needs to be reconnected
  authFailure: boolean
  constructor(message: string, opts: { retryable?: boolean; authFailure?: boolean } = {}) {
    super(message)
    this.name = 'PublishError'
    this.retryable = opts.retryable ?? false
    this.authFailure = opts.authFailure ?? false
  }
}

export interface PublishInput {
  platform: SocialPlatformId
  accessToken: string
  externalId: string
  metadata: Record<string, any>
  text: string
  title: string | null
  mediaUrls: string[]
  linkUrl: string | null
}

export interface PublishResult {
  externalPostId: string
  externalUrl?: string
}

// Meta reports an ended sign-in and its rate limits as an ordinary HTTP 400 or 403
const META_SIGN_IN_ENDED = 190
const META_RATE_LIMITS = [4, 17, 32, 613]

// `final` marks the call that makes the post public. If its answer gets lost, the post may be online
// already, so it is not tried again without someone looking.
async function request(url: string, init: RequestInit & { json?: unknown; timeoutMs?: number; final?: boolean } = {}) {
  const { json, headers, timeoutMs, final, ...rest } = init
  let res: Response
  try {
    res = await fetch(url, {
      ...rest,
      headers: {
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      signal: AbortSignal.timeout(timeoutMs ?? 25_000),
    })
  } catch (err) {
    if (final) throw new PublishError('The connection was lost while posting, so this may already be online. Check the account before trying again.')
    throw new PublishError(
      `Network error: ${err instanceof Error ? err.message : 'request failed'}`,
      { retryable: true },
    )
  }

  const raw = await res.text()
  let data: any = null
  try {
    data = raw ? JSON.parse(raw) : null
  } catch {
    data = { raw }
  }

  if (!res.ok) {
    if (res.status === 401 || data?.error?.code === META_SIGN_IN_ENDED) {
      throw new PublishError('The connection to this account has ended. Reconnect it, then try again.', { authFailure: true })
    }
    const detail =
      data?.error?.message ||
      data?.error_description ||
      data?.message ||
      data?.detail ||
      data?.title ||
      (typeof data?.error === 'string' ? data.error : null) ||
      raw.slice(0, 300) ||
      res.statusText
    throw new PublishError(`HTTP ${res.status}: ${detail}`, {
      retryable: res.status === 429 || res.status >= 500 || data?.error?.is_transient === true || META_RATE_LIMITS.includes(data?.error?.code),
    })
  }
  return { data, headers: res.headers }
}

const GRAPH = `https://graph.facebook.com/${META_GRAPH_VERSION}`
const THREADS = 'https://graph.threads.net/v1.0'

const VIDEO_EXT = /\.(mp4|mov|m4v|webm)(\?|$)/i
const picturesOf = (i: PublishInput, max: number) => i.mediaUrls.filter((u) => !VIDEO_EXT.test(u)).slice(0, max)

const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' }
const MAX_PICTURE_BYTES = 8 * 1024 * 1024

// LinkedIn and X take the picture itself. Facebook and Instagram fetch it from its address.
async function downloadPicture(url: string): Promise<Buffer> {
  try {
    if (url.startsWith(`${APP_URL}/api/media/`)) {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    }
    // Anyone can type an address here, so it must not reach our own servers
    const image = await fetchPublic(url, { accept: 'image/*', maxBytes: MAX_PICTURE_BYTES })
    if (!image.ok || !/^image\//i.test(image.contentType)) throw new Error('not a picture')
    return image.body
  } catch (err) {
    throw new PublishError(`Could not load the picture: ${err instanceof Error ? err.message : 'failed'}`, { retryable: true })
  }
}

// LinkedIn's Posts API reads these characters as formatting and cuts the text there. Hashtags stay.
const LONE_HASH = new RegExp('#(?![\\p{L}\\p{N}])', 'gu')
const escapeLinkedIn = (text: string) => text.replace(/[\\|{}@[\]()<>*_~]/g, '\\$&').replace(LONE_HASH, '\\#')

async function publishLinkedInPictures(i: PublishInput, pictures: string[]): Promise<PublishResult> {
  const headers = {
    Authorization: `Bearer ${i.accessToken}`,
    'LinkedIn-Version': LINKEDIN_VERSION,
    'X-Restli-Protocol-Version': '2.0.0',
  }
  const images: { id: string }[] = []
  for (const url of pictures) {
    const bytes = await downloadPicture(url)
    const { data } = await request('https://api.linkedin.com/rest/images?action=initializeUpload', {
      method: 'POST',
      headers,
      json: { initializeUploadRequest: { owner: i.externalId } },
    })
    if (!data?.value?.uploadUrl || !data.value.image) throw new PublishError('LinkedIn did not accept the picture', { retryable: true })
    await request(data.value.uploadUrl, {
      method: 'PUT',
      headers: { Authorization: headers.Authorization, 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(bytes),
    })
    images.push({ id: data.value.image })
  }
  const { data, headers: answer } = await request('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    final: true,
    headers,
    json: {
      author: i.externalId,
      commentary: escapeLinkedIn(i.text),
      visibility: 'PUBLIC',
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      content: images.length > 1 ? { multiImage: { images } } : { media: images[0] },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    },
  })
  const id = answer.get('x-restli-id') || data?.id
  if (!id) throw new PublishError('LinkedIn did not return a post id')
  return { externalPostId: id, externalUrl: `https://www.linkedin.com/feed/update/${id}` }
}

async function publishLinkedIn(i: PublishInput): Promise<PublishResult> {
  const pictures = picturesOf(i, 20)
  if (pictures.length > 0 && !i.linkUrl) return publishLinkedInPictures(i, pictures)
  const article = i.linkUrl
    ? [{ status: 'READY', originalUrl: i.linkUrl, ...(i.title ? { title: { text: i.title } } : {}) }]
    : []
  const { data, headers } = await request('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    final: true,
    headers: {
      Authorization: `Bearer ${i.accessToken}`,
      'X-Restli-Protocol-Version': '2.0.0',
    },
    json: {
      author: i.externalId,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: i.text },
          shareMediaCategory: article.length ? 'ARTICLE' : 'NONE',
          ...(article.length ? { media: article } : {}),
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    },
  })
  const id = headers.get('x-restli-id') || data?.id
  if (!id) throw new PublishError('LinkedIn did not return a post id')
  return { externalPostId: id, externalUrl: `https://www.linkedin.com/feed/update/${id}` }
}

async function publishFacebook(i: PublishInput): Promise<PublishResult> {
  const params = new URLSearchParams({ access_token: i.accessToken })
  let path = 'feed'
  const pictures = picturesOf(i, 10)
  const [image] = pictures
  if (pictures.length > 1) {
    // Each picture is uploaded out of sight, then one post shows them all
    params.set('message', i.text)
    for (let n = 0; n < pictures.length; n++) {
      const { data } = await request(`${GRAPH}/${encodeURIComponent(i.externalId)}/photos`, {
        method: 'POST',
        body: new URLSearchParams({ url: pictures[n], published: 'false', access_token: i.accessToken }),
        headers: FORM,
      })
      if (!data?.id) throw new PublishError('Facebook did not accept a picture', { retryable: true })
      params.set(`attached_media[${n}]`, JSON.stringify({ media_fbid: data.id }))
    }
  } else if (image) {
    path = 'photos'
    params.set('url', image)
    params.set('caption', i.text)
  } else {
    params.set('message', i.text)
    if (i.linkUrl) params.set('link', i.linkUrl)
  }
  const { data } = await request(`${GRAPH}/${encodeURIComponent(i.externalId)}/${path}`, {
    method: 'POST',
    final: true,
    body: params,
    headers: FORM,
  })
  const id = data?.post_id || data?.id
  if (!id) throw new PublishError('Facebook did not return a post id')
  return { externalPostId: id, externalUrl: `https://www.facebook.com/${id}` }
}

async function publishX(i: PublishInput): Promise<PublishResult> {
  const headers = { Authorization: `Bearer ${i.accessToken}` }
  const mediaIds: string[] = []
  for (const url of picturesOf(i, 4)) {
    const media = (await downloadPicture(url)).toString('base64')
    try {
      const { data } = await request('https://api.x.com/2/media/upload', {
        method: 'POST',
        headers,
        json: { media, media_category: 'tweet_image' },
      })
      if (!data?.data?.id) throw new PublishError('X did not accept a picture', { retryable: true })
      mediaIds.push(data.data.id)
    } catch (err) {
      // Accounts connected before pictures were supported did not allow uploads
      if (err instanceof PublishError && err.message.startsWith('HTTP 403')) {
        throw new PublishError('Reconnect X to allow posts with pictures', { authFailure: true })
      }
      throw err
    }
  }
  const { data } = await request('https://api.x.com/2/tweets', {
    method: 'POST',
    final: true,
    headers,
    json: { text: i.text, ...(mediaIds.length ? { media: { media_ids: mediaIds } } : {}) },
  })
  const id = data?.data?.id
  if (!id) throw new PublishError('X did not return a post id')
  const handle = i.externalId.replace(/^@/, '')
  return { externalPostId: id, externalUrl: `https://x.com/${handle}/status/${id}` }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Instagram fetches a picture after it accepts it, and refuses to publish before it is done.
async function waitForInstagram(id: string, accessToken: string) {
  for (let tries = 0; tries < 20; tries++) {
    const { data } = await request(`${GRAPH}/${id}?${new URLSearchParams({ fields: 'status_code', access_token: accessToken })}`)
    if (data?.status_code === 'FINISHED') return
    if (data?.status_code !== 'IN_PROGRESS') break
    await wait(2000)
  }
  throw new PublishError('Instagram could not prepare the picture', { retryable: true })
}

async function publishInstagram(i: PublishInput): Promise<PublishResult> {
  const pictures = picturesOf(i, 10)
  if (pictures.length === 0) {
    throw new PublishError('Instagram publishing currently supports image posts only')
  }
  const account = `${GRAPH}/${encodeURIComponent(i.externalId)}`
  const prepare = async (fields: Record<string, string>) => {
    const { data } = await request(`${account}/media`, {
      method: 'POST',
      body: new URLSearchParams({ ...fields, access_token: i.accessToken }),
      headers: FORM,
    })
    if (!data?.id) throw new PublishError('Instagram did not return a media container id')
    await waitForInstagram(data.id, i.accessToken)
    return data.id as string
  }

  let creationId: string
  if (pictures.length === 1) {
    creationId = await prepare({ image_url: pictures[0], caption: i.text })
  } else {
    const children = await Promise.all(pictures.map((url) => prepare({ image_url: url, is_carousel_item: 'true' })))
    creationId = await prepare({ media_type: 'CAROUSEL', children: children.join(','), caption: i.text })
  }
  const publish = await request(`${account}/media_publish`, {
    method: 'POST',
    final: true,
    body: new URLSearchParams({ creation_id: creationId, access_token: i.accessToken }),
    headers: FORM,
  })
  const id = publish.data?.id
  if (!id) throw new PublishError('Instagram did not return a post id')
  // The address is nice to have; the post is out either way
  const link = await request(`${GRAPH}/${id}?${new URLSearchParams({ fields: 'permalink', access_token: i.accessToken })}`).catch(() => null)
  return { externalPostId: id, externalUrl: link?.data?.permalink }
}

async function publishThreads(i: PublishInput): Promise<PublishResult> {
  const image = i.mediaUrls.find((u) => !VIDEO_EXT.test(u))
  const params = new URLSearchParams({
    media_type: image ? 'IMAGE' : 'TEXT',
    text: i.text,
    access_token: i.accessToken,
  })
  if (image) params.set('image_url', image)
  const create = await request(`${THREADS}/${encodeURIComponent(i.externalId)}/threads`, {
    method: 'POST',
    body: params,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  const creationId = create.data?.id
  if (!creationId) throw new PublishError('Threads did not return a container id')
  const publish = await request(`${THREADS}/${encodeURIComponent(i.externalId)}/threads_publish`, {
    method: 'POST',
    body: new URLSearchParams({ creation_id: creationId, access_token: i.accessToken }),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  const id = publish.data?.id
  if (!id) throw new PublishError('Threads did not return a post id')
  return { externalPostId: id }
}

async function publishPinterest(i: PublishInput): Promise<PublishResult> {
  const boardId = i.metadata?.boardId
  if (!boardId) throw new PublishError('Pinterest account is missing a board id')
  const image = i.mediaUrls.find((u) => !VIDEO_EXT.test(u))
  if (!image) throw new PublishError('Pinterest requires an image URL')
  const { data } = await request('https://api.pinterest.com/v5/pins', {
    method: 'POST',
    headers: { Authorization: `Bearer ${i.accessToken}` },
    json: {
      board_id: boardId,
      title: (i.title || i.text.split('\n')[0]).slice(0, 100),
      description: i.text,
      ...(i.linkUrl ? { link: i.linkUrl } : {}),
      media_source: { source_type: 'image_url', url: image },
    },
  })
  if (!data?.id) throw new PublishError('Pinterest did not return a pin id')
  return { externalPostId: data.id, externalUrl: `https://www.pinterest.com/pin/${data.id}/` }
}

async function publishTikTok(i: PublishInput): Promise<PublishResult> {
  const video = i.mediaUrls.find((u) => VIDEO_EXT.test(u))
  if (!video) throw new PublishError('TikTok requires a video URL (.mp4, .mov, .webm)')
  const { data } = await request('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: { Authorization: `Bearer ${i.accessToken}` },
    json: {
      post_info: {
        title: i.text.slice(0, 2200),
        // Unaudited TikTok apps may only post privately
        privacy_level: i.metadata?.privacyLevel || 'SELF_ONLY',
      },
      source_info: { source: 'PULL_FROM_URL', video_url: video },
    },
  })
  const id = data?.data?.publish_id
  if (!id) throw new PublishError(data?.error?.message || 'TikTok did not return a publish id')
  return { externalPostId: id }
}

const MAX_YOUTUBE_BYTES = 256 * 1024 * 1024

async function publishYouTube(i: PublishInput): Promise<PublishResult> {
  const video = i.mediaUrls.find((u) => VIDEO_EXT.test(u))
  if (!video) throw new PublishError('YouTube requires a video URL (.mp4, .mov, .webm)')

  let file: ArrayBuffer
  let contentType: string
  try {
    const res = await fetch(video, { signal: AbortSignal.timeout(120_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const size = Number(res.headers.get('content-length') || 0)
    if (size > MAX_YOUTUBE_BYTES) throw new PublishError('Video is larger than 256 MB')
    contentType = res.headers.get('content-type') || 'video/*'
    file = await res.arrayBuffer()
  } catch (err) {
    if (err instanceof PublishError) throw err
    throw new PublishError(`Could not download video: ${err instanceof Error ? err.message : 'failed'}`, {
      retryable: true,
    })
  }

  const lines = i.text.split('\n')
  const title = (i.title || lines[0] || 'Untitled').slice(0, 100)
  const session = await request(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${i.accessToken}`,
        'X-Upload-Content-Type': contentType,
        'X-Upload-Content-Length': String(file.byteLength),
      },
      json: {
        snippet: { title, description: i.text.slice(0, 5000) },
        status: { privacyStatus: i.metadata?.privacyStatus || 'public', selfDeclaredMadeForKids: false },
      },
    },
  )
  const uploadUrl = session.headers.get('location')
  if (!uploadUrl) throw new PublishError('YouTube did not return an upload URL', { retryable: true })

  const { data } = await request(uploadUrl, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${i.accessToken}`, 'Content-Type': contentType },
    body: file,
    timeoutMs: 10 * 60_000,
  })
  if (!data?.id) throw new PublishError('YouTube did not return a video id')
  return { externalPostId: data.id, externalUrl: `https://www.youtube.com/watch?v=${data.id}` }
}

function toHtml(text: string): string {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n')
}

function deriveTitle(i: PublishInput): string {
  return (i.title || i.text.split('\n')[0] || 'Untitled').slice(0, 120)
}

async function publishWordPress(i: PublishInput): Promise<PublishResult> {
  const username = i.metadata?.username
  if (!username) throw new PublishError('WordPress account is missing a username')
  const site = i.externalId.replace(/\/+$/, '')
  const auth = Buffer.from(`${username}:${i.accessToken}`).toString('base64')
  const { data } = await request(`${site}/wp-json/wp/v2/posts`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}` },
    json: { title: deriveTitle(i), content: toHtml(i.text), status: 'publish' },
  })
  if (!data?.id) throw new PublishError('WordPress did not return a post id')
  return { externalPostId: String(data.id), externalUrl: data.link }
}

async function publishMedium(i: PublishInput): Promise<PublishResult> {
  const { data } = await request(
    `https://api.medium.com/v1/users/${encodeURIComponent(i.externalId)}/posts`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${i.accessToken}` },
      json: {
        title: deriveTitle(i),
        contentFormat: 'html',
        content: toHtml(i.text),
        publishStatus: 'public',
        ...(i.linkUrl ? { canonicalUrl: i.linkUrl } : {}),
      },
    },
  )
  const post = data?.data
  if (!post?.id) throw new PublishError('Medium did not return a post id')
  return { externalPostId: post.id, externalUrl: post.url }
}

const adapters: Record<SocialPlatformId, (i: PublishInput) => Promise<PublishResult>> = {
  LINKEDIN: publishLinkedIn,
  FACEBOOK: publishFacebook,
  X: publishX,
  INSTAGRAM: publishInstagram,
  THREADS: publishThreads,
  YOUTUBE: publishYouTube,
  PINTEREST: publishPinterest,
  TIKTOK: publishTikTok,
  WORDPRESS: publishWordPress,
  MEDIUM: publishMedium,
}

export function publishToPlatform(input: PublishInput): Promise<PublishResult> {
  return adapters[input.platform](input)
}
