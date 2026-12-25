export interface PolicySection {
  id: string
  heading: string
  paragraphs?: string[]
  bullets?: { label?: string; text: string }[]
  links?: { label: string; href: string }[]
  closing?: string
}

// Change this date whenever the wording below changes.
export const PRIVACY_UPDATED = '2026-12-25'

// Keep this in step with what the app really does. Google checks it against the Gmail permission we ask for.
export const privacySections: PolicySection[] = [
  {
    id: 'collect',
    heading: 'What we collect',
    bullets: [
      { label: 'Account details', text: 'Your name, email address, business name and password. You can also add a phone number, photo, short bio and email signature.' },
      { label: 'Business details', text: 'What you tell the growth and social planners, the website address you ask them to read, any logo or photos you upload, and the plans, posts, articles and messages they write for you. Pictures for your posts can be opened by anyone who has their exact link, because social networks collect them from there.' },
      { label: 'Free plans before sign-up', text: 'If you try the social planner without an account, the website address or description you enter, the posts we write from it, and a scrambled form of your internet address, which we use only to limit free plans. We delete a plan nobody saves within about 30 days. If you share a plan, anyone with its link can see it and keep a copy for 14 days.' },
      { label: 'Visit counts', text: 'How many people visit our website, make a free plan or sign up, and which link or website brought them. We keep daily totals only, not a record of each visitor.' },
      { label: 'Payments', text: 'If you buy a plan, Stripe takes your card details. We never see your full card number. We keep the state of your subscription and its renewal date.' },
      { label: 'Your leads', text: 'The people you add, import or collect through a form, such as their name, email, phone, company, job title and your notes.' },
      { label: 'Email activity', text: 'The emails you send through GrowZen AI, and whether they were opened or a link was clicked.' },
      { label: 'Connected accounts', text: 'If you connect a service such as Gmail, Google Business Profile, Google Search Console or a social network, the account name and the access that service gives us.' },
      { label: 'Contact requests', text: 'What you write in the contact form on our website.' },
    ],
  },
  {
    id: 'use',
    heading: 'How we use it',
    bullets: [
      { text: 'To run your account and provide the features you use.' },
      { text: 'To write plans, emails, posts and articles for you with AI.' },
      { text: 'To send the emails and publish the posts you ask us to.' },
      { text: 'To show you results, such as which emails were opened.' },
      { text: 'To answer you, reset your password and keep the service secure.' },
    ],
    closing: 'We do not sell your information, and we do not use it to show ads.',
  },
  {
    id: 'google',
    heading: 'Gmail and other Google data',
    paragraphs: [
      'Connecting Gmail is your choice. When you connect it, we ask Google for permission to see your email address and to send email for you.',
    ],
    bullets: [
      { label: 'What we do', text: 'We send the outreach emails you set up in GrowZen AI, and test emails you ask for, from your Gmail address.' },
      { label: 'What we cannot do', text: 'We cannot read, search or delete the emails in your mailbox.' },
      { label: 'What we store', text: 'Your Gmail address, the access Google gives us, which we encrypt, and a copy of the emails sent through GrowZen AI.' },
      { label: 'Who sees it', text: 'We do not sell this data, use it for ads, use it to train AI models or send it to our AI provider. We share it only with the hosting and database companies that run GrowZen AI, or when the law requires it.' },
      { label: 'Search Console and YouTube', text: 'If you connect these, we use Search Console data only to show you your search results, and YouTube access only to show your channel and publish the videos you choose. YouTube features use YouTube API Services.' },
      { label: 'How to stop', text: 'Press Disconnect in Settings, under Email. We then delete the stored Gmail access and ask Google to cancel it. You can also remove GrowZen AI from your Google Account at any time.' },
    ],
    closing:
      "GrowZen AI's use of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
    links: [
      { label: 'Google API Services User Data Policy', href: 'https://developers.google.com/terms/api-services-user-data-policy' },
      { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
      { label: 'YouTube Terms of Service', href: 'https://www.youtube.com/t/terms' },
      { label: 'Remove access in your Google Account', href: 'https://myaccount.google.com/permissions' },
    ],
  },
  {
    id: 'google-business',
    heading: 'Google Business Profile',
    paragraphs: ['Connecting your Google Business Profile is your choice. When you connect it, we ask Google for permission to see your email address and to manage your business profile.'],
    bullets: [
      { label: 'What we do', text: 'We show you your reviews and updates, and send the replies and updates you approve. We do not change your business name, address, opening hours or other details.' },
      { label: 'What we store', text: 'Your Google email address, which business you chose, and the access Google gives us, which we encrypt. We read your reviews and updates from Google each time and do not save them.' },
      { label: 'AI', text: 'When you ask us to write a reply, or to turn a review into a post, we send that review to OpenAI. For a reply we also send the reviewer’s public name. We do not use Google data to train AI models, for ads, or sell it.' },
      { label: 'How to stop', text: 'Press Disconnect on the Google profile page. We then delete the stored access. You can also remove GrowZen AI from your Google Account at any time.' },
    ],
    links: [{ label: 'Remove access in your Google Account', href: 'https://myaccount.google.com/permissions' }],
  },
  {
    id: 'share',
    heading: 'Who we share it with',
    paragraphs: ['We share information only with the companies that help us run GrowZen AI, and only what each one needs.'],
    bullets: [
      { label: 'Vercel and Neon', text: 'Host the app and its database.' },
      { label: 'OpenAI', text: 'Writes plans, emails, posts and articles, and draws pictures for articles. It receives what you tell the planner and, for personalised emails, details such as a lead’s name, job title and company. It also receives a Google review when you ask us to answer it or make a post from it.' },
      { label: 'Stripe', text: 'Takes payments and sends receipts. It receives your email address, business name and card details.' },
      { label: 'Resend', text: 'Delivers our own emails, such as password resets, and your outreach if you connect your own Resend account.' },
      { label: 'Jina AI', text: 'Helps us read some websites. It receives only the website address you enter.' },
      { label: 'Services you connect or use', text: 'For example, a social network receives the posts you publish, your WordPress site receives the articles you approve, and Apollo receives the searches you make to find leads.' },
    ],
    closing: 'We may also share information if the law requires it, or if the business is sold. We would tell you before a sale changed how your information is used.',
  },
  {
    id: 'leads',
    heading: 'If a business contacted you through GrowZen AI',
    paragraphs: [
      'Our customers choose who they contact and are responsible for having a good reason to do so. We store those contact details on their behalf.',
      'To stop the emails, use the unsubscribe link or reply to the sender. You can also write to us and we will pass on your request or help you.',
    ],
  },
  {
    id: 'cookies',
    heading: 'Cookies and email tracking',
    paragraphs: [
      'We use cookies to keep you signed in, to connect other accounts safely and to remember a free plan you have not saved yet. Your browser also remembers your light or dark setting and, until you close the page, how you found our website. We do not use advertising cookies.',
      'Emails sent through GrowZen AI can include a tiny image and special links that show the sender whether the email was opened or a link was clicked.',
    ],
  },
  {
    id: 'keep',
    heading: 'How long we keep it and how we protect it',
    paragraphs: [
      'We keep your information while your account is open. When you delete your account in Settings, its information is removed from the app at once. If you ask us to do it, we delete it within 30 days. We keep only what the law requires, such as payment records. Backup copies can take a little longer to clear.',
      'Your connection to GrowZen AI is encrypted, passwords are stored in scrambled form, and access to your Google accounts is encrypted before we store it. No system is perfectly secure, but we will tell you if a problem affects your information, as the law requires.',
    ],
  },
  {
    id: 'choices',
    heading: 'Your choices',
    paragraphs: [
      'You can change your profile, delete leads, disconnect accounts and delete your whole account in Settings. You can also ask us for a copy of your information, or to correct or delete it. We may need to check that the request is really from you.',
      'Depending on where you live, you may have more rights by law, including the right to complain to your local privacy regulator.',
      'Your information may be processed in countries other than your own, including the United States.',
      'GrowZen AI is for businesses. It is not meant for anyone under 18.',
    ],
  },
  {
    id: 'changes',
    heading: 'Changes to this policy',
    paragraphs: [
      'If we change this policy, we will update this page and its date. If a change affects how we use your information in an important way, we will tell you first, and ask for your permission where it is needed.',
    ],
  },
]
