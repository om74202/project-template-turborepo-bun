/** @type {import('next').NextConfig} */

import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  transpilePackages: ["@repo/db", "@repo/ui", "@repo/zod"],
};

export default nextConfig;
