import { db } from './lib/db'

// pre-load all JSON data at server startup, matching TanStack's nitro plugin
await db.initialize()
