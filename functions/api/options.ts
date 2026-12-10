import { route } from '../_lib/cloudflare.ts'
import { optionsHandler } from '../_lib/handlers.ts'

export const onRequestGet = route(optionsHandler)
