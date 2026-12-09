import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: process.cwd() },
  outputFileTracingIncludes: { '/api/**/*': ['./public/samples/**/*.svg'] },
};
export default createNextIntlPlugin()(config);
