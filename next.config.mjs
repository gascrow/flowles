/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // helps with bpmn-js canvas initialization
  experimental: {
    // pdf-parse v2 uses pdfjs-dist, which breaks when webpack bundles it into the server build
    // ("Object.defineProperty called on non-object"). Load them as plain Node packages instead.
    serverComponentsExternalPackages: ['pdf-parse', 'pdfjs-dist'],
  },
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
