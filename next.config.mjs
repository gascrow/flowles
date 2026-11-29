/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: false, // helps with bpmn-js canvas initialization
  // pdf-parse v2 uses pdfjs-dist, which breaks when bundled into the server build
  // ("Object.defineProperty called on non-object"). Load them as plain Node packages instead.
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist'],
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
