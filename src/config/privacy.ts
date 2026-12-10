// Privacy page text. DRAFT FOR LEGAL REVIEW. TODO_VERIFY: all of it, especially retention and legal bases.
export const PRIVACY = {
  title: 'Privacy Policy',
  draft: 'Draft for legal review. This text is not final.',
  choice: {
    none: 'You have not made a cookie choice yet.',
    accepted: 'You have accepted analytics cookies.',
    declined: 'You have declined analytics cookies.',
  },
  sections: [
    { h: 'Who we are', p: ['WeLearn is a Dubai based company that builds and runs online course businesses for educational creators. For any privacy question or request, email contact@welearn-creators.com.'] },
    { h: 'What we collect', p: ['The answers you give in our form:'], list: ['Name', 'Instagram handle', 'Email address', 'What you teach', 'Whether you have 30k or more followers on Instagram', 'Other social media channels', 'Monthly income goal', 'Where you are from', 'Where your top audiences come from', 'Whether you already sell a course, community or coaching', 'Anything else you choose to tell us', 'Whether you can start building in the next 60 days'], after: ['We also collect campaign tags in the page address (utm_source, utm_medium, utm_campaign, utm_content and utm_term), the page that referred you, the address of the page you landed on, and whether you selected the button to book a call.', 'We save your answers as you go, from the point you give us your name and email address, so we can follow up if you do not finish.'] },
    { h: 'Why we use it', p: ['To check whether we are a fit to work together, to contact you about your application, to send you an email about the outcome, to protect the form from abuse, and to understand which adverts bring people to us.', 'The first result you see is produced automatically from your answers about what you teach, your Instagram following and where you are from. You can ask for a person to look at it again by emailing us.'] },
    { h: 'Who sees it', p: ['WeLearn and the Account Executive assigned to the page you used. We use service providers who process data for us: Cloudflare (hosting and spam protection), Google (spreadsheet storage and, with your consent, analytics) and Resend (email). If you book a call, Calendly processes your booking.'] },
    { h: 'How long we keep it', p: ['We keep application data for up to 12 months after our last contact with you, unless we start working together or the law requires longer.'] },
    { h: 'Your choices', p: ['You can ask to see, correct or delete your data, or object to how we use it, by emailing contact@welearn-creators.com.'] },
    { h: 'Cookies', p: ['We use your browser’s session storage to remember campaign tags while you are on the site, and local storage to remember your cookie choice. Our spam protection may set cookies that are needed for it to work.', 'Analytics cookies from Google Analytics load only if you select Accept. If we add LinkedIn or Meta advertising tags, they will load only if you select Accept. If you select Decline, the page works in the same way.', 'With your consent, we record steps such as opening the form, which question number you reached, your result, whether you selected the button to book a call, which of our pages you used and which advert brought you. We do not send the answers you type to these tools.', 'You can change your choice at any time below.'], control: true },
  ],
} as const
