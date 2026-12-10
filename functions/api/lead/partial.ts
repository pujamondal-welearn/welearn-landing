import { route } from '../../_lib/cloudflare.ts'
import { partialHandler } from '../../_lib/handlers.ts'

export const onRequestPost = route(partialHandler)
