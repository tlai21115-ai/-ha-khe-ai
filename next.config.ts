import type { NextConfig } from "next";
const config: NextConfig = {
  outputFileTracingIncludes: {
    "/*": ["./node_modules/.prisma/client/*rhel-openssl-3.0.x*"],
  },
};
export default config;
