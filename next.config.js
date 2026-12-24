/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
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
