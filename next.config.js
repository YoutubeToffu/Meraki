const fs = require('fs')
const path = require('path')

// Lets the app tell people honestly whether emails and social posts go out by
// themselves: true only once vercel.json schedules the matching processor.
function hasSchedule(processorPath) {
  const file = path.join(__dirname, 'vercel.json')
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(processorPath)
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    HAS_SEND_SCHEDULE: hasSchedule('/api/sequences/process') ? 'true' : 'false',
    HAS_PLANNER_SCHEDULE: hasSchedule('/api/planner/process') ? 'true' : 'false',
    HAS_VISIBILITY_SCHEDULE: hasSchedule('/api/visibility/process') ? 'true' : 'false',
    HAS_GOOGLE_BUSINESS: process.env.GOOGLE_BUSINESS_CLIENT_ID && process.env.GOOGLE_BUSINESS_CLIENT_SECRET ? 'true' : 'false',
  },
  // The fonts are read from disk when an image is drawn, so they must ship with these routes
  outputFileTracingIncludes: {
    '/api/media/[id]': ['./src/assets/fonts/*.woff'],
    '/build-my-posts/shared/[token]/picture/[index]': ['./src/assets/fonts/*.woff'],
    '/api/articles/[id]/publish': ['./src/assets/fonts/*.woff'],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  async redirects() {
    // The page's first address, which people may have saved or shared
    return [{ source: '/start', destination: '/build-my-posts', permanent: false }]
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
}

module.exports = nextConfig
