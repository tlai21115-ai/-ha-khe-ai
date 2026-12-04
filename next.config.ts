import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
    },
  },
  outputFileTracingIncludes: {
    "/*": ["./node_modules/.prisma/client/*rhel-openssl-3.0.x*"],
  },
};
export default config;
