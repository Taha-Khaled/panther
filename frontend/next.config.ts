import type { NextConfig } from 'next'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env.local.`)
  }
  return value
}

// Fail at startup when the server-only API address is missing (src/lib/config.ts validates it fully).
requireEnv('API_BASE_URL')
const imagesBaseUrl = new URL(requireEnv('IMAGES_BASE_URL'))

const nextConfig: NextConfig = {
  // Self-contained server.js + minimal node_modules for IIS HttpPlatformHandler hosting (MonsterASP).
  output: 'standalone',
  experimental: {
    // The proxy (src/proxy.ts) buffers request bodies up to this size; the admin image upload route
    // takes a 10 MiB image plus the multipart form around it (MAX_UPLOAD_BYTES), so leave room.
    proxyClientMaxBodySize: '11mb',
  },
  images: {
    remotePatterns: [new URL(`${imagesBaseUrl.origin}/images/**`)],
    dangerouslyAllowLocalIP: LOCAL_HOSTS.has(imagesBaseUrl.hostname),
  },
}

export default nextConfig
