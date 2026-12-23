/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next walks up to the monorepo's lockfile otherwise.
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;
