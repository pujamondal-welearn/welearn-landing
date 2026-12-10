// One entry per Account Executive. Calendly links are NOT stored here: only the NAME of the
// server environment variable is listed, and only the server reads its value.
export type AeKey = 'brina' | 'zainab'

export interface Ae {
  ae_key: AeKey
  displayName: string
  video: string // change this one line to give an AE their own video
  poster: string
  calendlyEnvVar: 'CALENDLY_BRINA_URL' | 'CALENDLY_ZAINAB_URL'
}

export const AES: Record<AeKey, Ae> = {
  brina: {
    ae_key: 'brina',
    displayName: 'Brina',
    video: '/video/ae-video.mp4',
    poster: '/video/ae-poster.webp',
    calendlyEnvVar: 'CALENDLY_BRINA_URL',
  },
  zainab: {
    ae_key: 'zainab',
    displayName: 'Zainab',
    video: '/video/ae-video.mp4',
    poster: '/video/ae-poster.webp',
    calendlyEnvVar: 'CALENDLY_ZAINAB_URL',
  },
}
