/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Smaller files for the same picture.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },
  experimental: {
    // Keep pages in the browser for a short time, so a step back is instant.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  async rewrites() {
    return {
      // Pictures a seller uploads are not in the build, so the server reads them from disk.
      beforeFiles: [{ source: '/uploads/:path*', destination: '/api/media/:path*' }],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: '/buy', destination: '/properties/list/buy', permanent: false },
      { source: '/rent', destination: '/properties/list/rent', permanent: false },
      { source: '/find-agent', destination: '/agents', permanent: false },
      { source: '/alerts', destination: '/dashboard', permanent: false },
      { source: '/saved', destination: '/dashboard', permanent: false },
      { source: '/market-analysis', destination: '/analytics', permanent: false },
      { source: '/test-map', destination: '/properties/list/buy', permanent: false },
    ];
  },
};

module.exports = nextConfig;
