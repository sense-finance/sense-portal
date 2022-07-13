require("dotenv").config({ path: "./.env" });

const ContentSecurityPolicy = `
  frame-ancestors 'none';
`

module.exports = {
  env: {
    NEXT_PUBLIC_INFURA_KEY: process.env.INFURA_KEY || "84842078b09946638c03157f83405213", // ethers default infura key
    NEXT_PUBLIC_ALCHEMY_KEY: process.env.ALCHEMY_KEY || "_gg7wSSi0KMBsdKnGVfHDueq6xMB9EkC", // ethers default alchemy key
  },
  webpack5: false, // Needed to import charting library,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'Content-Security-Policy',
            value: ContentSecurityPolicy.replace(/\s{2,}/g, ' ').trim()
          }
        ],
      },
    ]
  },
};
