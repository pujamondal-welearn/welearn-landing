// TODO_VERIFY: every image, name, niche and result line below is a PLACEHOLDER.
// While isPlaceholder is true the card shows a visible "Sample" tag.
// To use a real creator: add the images to /public/images/creators, edit the entry,
// and set isPlaceholder to false (only with the creator's written permission).
export interface Creator {
  image: string // 800 x 1200 WebP
  imageSmall: string // 480 x 720 WebP
  alt: string
  name: string
  niche: string
  result: string
  isPlaceholder: boolean
}

const sample = (n: number, niche: string, result: string): Creator => ({
  image: `/images/creators/creator-${n}.webp`,
  imageSmall: `/images/creators/creator-${n}-720.webp`,
  alt: `Sample portrait ${n}`,
  name: `Creator name ${n}`,
  niche,
  result,
  isPlaceholder: true,
})

export const CREATORS: Creator[] = [
  sample(1, 'Woodwork', 'Launched in 6 weeks'), // TODO_VERIFY
  sample(2, 'Software', 'First cohort filled in 10 days'), // TODO_VERIFY
  sample(3, 'Business', 'Second course live within a year'), // TODO_VERIFY
  sample(4, 'Language', 'Students in 30 countries'), // TODO_VERIFY
  sample(5, 'Digital Art', 'Launched in 8 weeks'), // TODO_VERIFY
  sample(6, 'Photography', '500 students in the first month'), // TODO_VERIFY
  sample(7, 'Parenting', 'Community opened at launch'), // TODO_VERIFY
  sample(8, 'Ceramics', 'Launched in 7 weeks'), // TODO_VERIFY
]
