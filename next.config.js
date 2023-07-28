// IMPORTANT NOTE: we are using a version of Next.js that contains a vulnerability:
// https://security.snyk.io/vuln/SNYK-JS-NEXT-2405694
// The aforementioned does not represent a risk to our application but be mindful
// if you are modiying this file.
// Note: as of now, we can't upgrade to the latest version of Next.js (which would resolve
// this issue) because it breaks some dependencies.

require("dotenv").config({ path: "./.env" });

const ContentSecurityPolicy = `
  frame-ancestors 'self';
`;

// WARNING: DO NOT ADD AN `images.domains` ENTRY HERE. IT IS A SECURITY VULNERABILITY
// OF THIS VERSION OF NEXTJS.
module.exports = {
  env: {
    NEXT_PUBLIC_INFURA_KEY: process.env.INFURA_KEY || "84842078b09946638c03157f83405213", // ethers default infura key
    NEXT_PUBLIC_ALCHEMY_KEY: process.env.ALCHEMY_KEY || "_gg7wSSi0KMBsdKnGVfHDueq6xMB9EkC", // ethers default alchemy key
    INFURA_KEY: process.env.INFURA_KEY || "84842078b09946638c03157f83405213", // ethers default infura key
    ALCHEMY_KEY: process.env.ALCHEMY_KEY || "_gg7wSSi0KMBsdKnGVfHDueq6xMB9EkC", // ethers default alchemy key
  },
  webpack5: false, // Needed to import charting library,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: ContentSecurityPolicy.replace(/\s{2,}/g, " ").trim(),
          },
        ],
      },
    ];
  },
};
