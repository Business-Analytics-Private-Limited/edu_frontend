/**
 * Next.js settings for the super admin console: never indexed by search engines, never shown
 * inside another site, no referrer sent.
 */
import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // The production image (Dockerfile) sets NEXT_OUTPUT=standalone: a small server with only the
  // files it needs. The root is the repository, so the shared ui package is included.
  ...(process.env.NEXT_OUTPUT === 'standalone' && {
    output: 'standalone',
    outputFileTracingRoot: path.join(process.cwd(), '../..'),
  }),
  // The ui package is TypeScript source; Next.js compiles it with the app.
  transpilePackages: ['@eduplatform/ui'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};

export default config;
