import { readFile } from 'fs/promises'
import path from 'path'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'

// Draws the picture for a post in the customer's colours. Instagram accepts only JPEG.

export const CARD_LAYOUTS = ['bold', 'light', 'band', 'photo'] as const
export type CardLayout = (typeof CARD_LAYOUTS)[number]
// The pictures after the first one, for a post people swipe through. X shows at most 4 pictures.
export const MAX_SLIDES = 3
export interface CardSlide {
  title: string
  text: string
}
export interface CardSpec {
  layout: CardLayout
  headline: string
  subline?: string | null
  photoId?: string | null
  slides?: CardSlide[] | null
  wide?: boolean // for the top of a blog article
}
export interface CardBrand {
  name: string
  website: string | null
  primaryColor: string
  accentColor: string
  logo: Buffer | null
  photo: Buffer | null
}

const SQUARE = { width: 1080, height: 1080 }
const WIDE = { width: 1600, height: 900 }
const PAD = 88
const DARK = '#111827'

let fontsPromise: Promise<{ name: string; data: Buffer; weight: 500 | 800; style: 'normal' }[]> | null = null
function loadFonts() {
  fontsPromise ??= Promise.all(
    ([500, 800] as const).flatMap((weight) =>
      ['latin', 'latin-ext'].map(async (subset) => ({
        name: subset === 'latin' ? 'Inter' : 'InterExt',
        data: await readFile(path.join(process.cwd(), 'src/assets/fonts', `inter-${subset}-${weight}-normal.woff`)),
        weight,
        style: 'normal' as const,
      })),
    ),
  )
  return fontsPromise
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
export const textOn = (background: string) =>
  contrast(background, '#ffffff') >= contrast(background, DARK) ? '#ffffff' : DARK

const headlineSize = (s: string) => (s.length <= 24 ? 124 : s.length <= 40 ? 104 : s.length <= 56 ? 88 : 74)
const dataUrl = (b: Buffer, type: string) => `data:${type};base64,${b.toString('base64')}`
const siteLabel = (url: string | null) => {
  try { return url ? new URL(url).hostname.replace(/^www\./, '') : '' } catch { return '' }
}

// `page` 0 is the first picture, and 1 and up are the slides after it.
export async function drawCard(spec: CardSpec, brand: CardBrand, page = 0): Promise<Buffer> {
  const slide = page > 0 ? spec.slides?.[page - 1] : null
  if (page > 0 && !slide) throw new Error('This post has no such picture')
  // A slide has more to read, so it never sits on a photo
  const layout = spec.layout === 'photo' && (slide || !brand.photo) ? 'bold' : spec.layout
  const headline = slide?.title ?? spec.headline
  const subline = slide ? slide.text : spec.subline
  const { width, height } = spec.wide ? WIDE : SQUARE
  const { primaryColor: primary, accentColor: accent } = brand
  const site = siteLabel(brand.website)

  const background = layout === 'light' ? '#ffffff' : layout === 'band' ? '#f8fafc' : layout === 'photo' ? DARK : primary
  const ink = layout === 'photo' ? '#ffffff' : textOn(background)
  // A pale brand colour is unreadable as text on white
  const headlineInk = layout === 'light' && contrast(primary, '#ffffff') >= 3 ? primary : ink
  const accentOn = contrast(accent, background) >= 1.6 ? accent : ink

  const logo = brand.logo ? (
    <div style={{ display: 'flex', background: '#ffffff', borderRadius: 20, padding: 16 }}>
      <img src={dataUrl(brand.logo, 'image/png')} style={{ height: 72, maxWidth: 300, objectFit: 'contain' }} />
    </div>
  ) : (
    <div style={{ display: 'flex', fontSize: 40, fontWeight: 800 }}>{brand.name.slice(0, 36)}</div>
  )

  const element = (
    <div style={{ display: 'flex', position: 'relative', width, height, background, color: ink, fontFamily: 'Inter, InterExt', fontWeight: 500 }}>
      {layout === 'photo' && brand.photo && (
        <img src={dataUrl(brand.photo, 'image/jpeg')} style={{ position: 'absolute', top: 0, left: 0, width, height, objectFit: 'cover' }} />
      )}
      {layout === 'photo' && (
        <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width, height, backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0.15) 35%, rgba(0,0,0,0.85))' }} />
      )}
      {layout === 'bold' && (
        <div style={{ display: 'flex', position: 'absolute', right: -260, bottom: -260, width: 480, height: 480, borderRadius: 480, border: `56px solid ${accentOn}`, opacity: 0.35 }} />
      )}
      {layout === 'light' && <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width, height: 28, background: primary }} />}
      {layout === 'band' && <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: 40, height, background: primary }} />}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width, height, padding: PAD }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: ink }}>
          {logo}
          {spec.slides?.length ? <div style={{ display: 'flex', fontSize: 36, fontWeight: 800, opacity: 0.85 }}>{`${page + 1} / ${spec.slides.length + 1}`}</div> : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', width: 120, height: 14, borderRadius: 14, background: accentOn, marginBottom: 40 }} />
          <div style={{ display: 'flex', fontSize: slide ? 84 : headlineSize(headline), fontWeight: 800, lineHeight: 1.08, letterSpacing: -2, color: headlineInk }}>{headline}</div>
          {subline ? <div style={{ display: 'flex', fontSize: slide ? 48 : 42, lineHeight: 1.35, marginTop: 32, opacity: 0.9 }}>{subline}</div> : null}
        </div>
        <div style={{ display: 'flex', fontSize: 34, opacity: 0.85 }}>{site || (brand.logo ? brand.name.slice(0, 40) : ' ')}</div>
      </div>
    </div>
  )

  const png = await new ImageResponse(element, { width, height, fonts: await loadFonts() }).arrayBuffer()
  return sharp(Buffer.from(png)).jpeg({ quality: 88 }).toBuffer()
}
