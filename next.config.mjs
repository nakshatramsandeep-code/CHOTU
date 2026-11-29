/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // pg uses native Node modules; keep it out of the webpack server bundle.
  experimental: {
    serverComponentsExternalPackages: ['pg'],
  },
};

export default nextConfig;
