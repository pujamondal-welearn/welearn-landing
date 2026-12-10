import type { PagesContext } from '../_lib/cloudflare.ts'
import { configHandler } from '../_lib/handlers.ts'

export const onRequestGet = (context: PagesContext) => configHandler(context.env)
