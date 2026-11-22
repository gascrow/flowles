/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // helps with bpmn-js canvas initialization
  webpack: (config) => {
    config.resolve.fallback = { fs: false, path: false };
    return config;
  },
  async redirects() {
    return [
      {
        source: '/tours',
        destination: '/demo',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
