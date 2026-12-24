const fs = require('fs')
const path = require('path')

// Lets the app tell people honestly whether emails go out by themselves:
// true only once vercel.json schedules the sequence processor.
function hasSendSchedule() {
  const file = path.join(__dirname, 'vercel.json')
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('/api/sequences/process')
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    HAS_SEND_SCHEDULE: hasSendSchedule() ? 'true' : 'false',
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  images: {
    domains: ['avatars.githubusercontent.com', 'lh3.googleusercontent.com'],
  },
}

module.exports = nextConfig
