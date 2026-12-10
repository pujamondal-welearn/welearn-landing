import { route } from '../../_lib/cloudflare.ts'
import { submitHandler } from '../../_lib/handlers.ts'

export const onRequestPost = route(submitHandler)
