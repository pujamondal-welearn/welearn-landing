// Every visitor facing word lives here. British English, no dashes used as pauses, no emojis.
// Lines marked TODO_VERIFY make a claim that the team needs to confirm.

export const HEADLINES = [
  // TODO_VERIFY: all three headlines are drafts
  'Turn what you teach into a course business.', // A (live)
  'Your audience wants to learn from you. Let us build the course.', // B
  'You teach. We build the business around it.', // C
] as const

export const COPY = {
  logoAlt: 'WeLearn',
  cta: 'Work with us',

  hero: {
    headline: HEADLINES[0], // change the number to switch variant
    support: 'We have helped 1000+ creators reach their financial goals by monetising their skills. Now we want to do the same for you.', // TODO_VERIFY
    videoLabel: 'A member of the team speaking to camera',
    pause: 'Pause video',
    play: 'Play video',
  },

  proof: { heading: 'WeLearn in numbers' },

  who: {
    pill: 'Who this is for',
    heading: 'Does this sound like you?',
    cards: [
      { title: 'You teach, and people listen', body: 'You share real skills with an audience that comes back to learn from you.' },
      { title: '30k+ on Instagram', body: 'You have built a following of 30,000 or more on Instagram.' }, // TODO_VERIFY
      { title: 'Ready within 60 days', body: 'You have the time and energy to start building in the next 60 days.' },
    ],
  },

  creators: {
    pill: 'Creator results',
    heading: 'Creators we have built with', // TODO_VERIFY
    sampleTag: 'Sample',
  },

  footer: { rights: '© 2026 WeLearn. All rights reserved.' },

  cookie: {
    label: 'Cookie choice',
    text: 'May we use analytics cookies? The page works either way.',
    accept: 'Accept',
    decline: 'Decline',
  },

  form: {
    title: 'Let’s work together',
    close: 'Close',
    submit: 'Submit application',
    sending: 'Checking your answers',
    optional: 'optional',
    required: 'required',
    choose: 'Choose one',
    seeResult: 'See your result',
    checkFields: 'Please check the highlighted questions above.',
    consent: 'We save your answers as you go so we can follow up if you drop off.',
    loading: 'Loading the choices',
    loadError: 'We could not load the choices. Please check your connection.',
    submitError: 'Something went wrong while sending your answers. They are still here, so please try again.',
    verifyError: 'We could not confirm you are a person. Please try again.',
    retry: 'Try again',
    yes: 'Yes',
    no: 'No',
    somethingElse: 'Something else',
    questions: {
      name: { label: 'What is your name?', placeholder: 'Your name' },
      instagram_handle: { label: 'What is your Instagram handle?', placeholder: '@yourhandle' },
      email: { label: 'What is your email address?', placeholder: 'you@example.com' },
      niche: { label: 'What do you teach?', otherLabel: 'Tell us what you teach', otherPlaceholder: 'Your subject' },
      followers_30k: { label: 'Do you have 30k+ followers on Instagram?' },
      other_social: { label: 'Which other social media channels do you use?', placeholder: 'For example YouTube or TikTok' },
      income_goal: { label: 'What is your monthly income goal?', placeholder: 'Any amount, in any currency' },
      home_country: { label: 'Where are you from?' },
      top_audiences: { label: 'Where are your top audiences coming from?', hint: 'Choose up to 3.', count: (n: number) => `${n} of 3 chosen` },
      sells_course: { label: 'Do you already sell a course, community or coaching?' },
      extra_info: { label: 'What else should we know about you?', placeholder: 'Anything you would like to share' },
      start_in_60_days: { label: 'Can you start building in the next 60 days?' },
    },
    errors: {
      required: 'Please answer this question.',
      too_long: 'That is a little too long. Please shorten it.',
      handle_spaces: 'Handles cannot contain spaces.',
      handle_url: 'Please enter your handle only, not a link.',
      handle_invalid: 'Handles use letters, numbers, full stops and underscores, up to 30 characters.',
      email_invalid: 'Please enter a valid email address.',
      niche_other_required: 'Please tell us what you teach.',
      too_many: 'Please choose no more than 3.',
      invalid_option: 'Please choose one of the options shown.',
    },
  },

  result: {
    qualified: 'We would love to talk',
    book: 'Book a call with me',
    newTab: 'opens in a new tab',
    // Deliberately does not say which check failed. TODO_VERIFY: the promise to get in touch.
    notQualified: 'Thank you for your application, we will get in touch with you soon.',
  },
} as const
