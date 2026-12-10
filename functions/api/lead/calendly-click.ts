import { route } from '../../_lib/cloudflare.ts'
import { clickHandler } from '../../_lib/handlers.ts'

export const onRequestPost = route(clickHandler)
