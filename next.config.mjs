/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deliberately NOT ignoring type errors. The tree is clean as of the Supabase
  // migration; silencing tsc here is what let `liff.isReady` (a property the
  // LIFF SDK never defined) disable getIDToken, login, logout and QR scanning
  // in production. Run `pnpm typecheck` before pushing.
  images: {
    unoptimized: true,
  },
  // Self-hosted font files carry a version in their name (see globals.css), so
  // they can be cached forever like next/font's /_next/static/media output was.
  async headers() {
    return [
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
}

export default nextConfig
