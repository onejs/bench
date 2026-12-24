import { dirname } from 'node:path'

const root = dirname(import.meta.dirname)

/** @type {import('next').NextConfig} */
export default {
  // data/ is a link to the folder every app shares
  turbopack: { root },
  outputFileTracingRoot: root,
}
