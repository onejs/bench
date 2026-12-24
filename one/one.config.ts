import type { OneProjectOptions } from 'one'

export default {
  routesDirectory: 'app',
  web: { defaultRenderMode: 'ssr' },
  setupFile: { server: './setup.server.ts' },
  app: { name: 'CardMarket' },
} satisfies OneProjectOptions
