// Every question on the /start/ form, in one place. The page draws them and
// cloudflare/start.js checks the answers against the same list.
//
// type: text, email, long (big box), one (pick one), many (pick any)
// when: only ask this if an earlier answer on the same path is one of these

const RIGHTS = {
  id: 'rights', type: 'one', required: true,
  label: 'Do you own the artwork, or have permission to sell it?',
  options: ['Yes', 'Some of it', 'Not sure'],
};
const ARTWORK = {
  id: 'artwork', type: 'one', required: true,
  label: 'Is your artwork finished?',
  options: ['Yes', 'Some of it', 'Not yet'],
};
const COUNT = {
  id: 'count', type: 'one',
  label: 'About how many products do you want to open with?',
  options: ['1 to 5', '6 to 10', 'More than 10', 'Not sure yet'],
};
const SCOPE = {
  id: 'scope', type: 'one', required: true,
  label: 'How much do you want set up?',
  options: ['The shop and weekly post drafts (Shop Launch)', 'The shop plus daily posting, a website, email and Discord (The Full System)', 'Not sure, help me pick'],
};
const DRAFTS = {
  id: 'ai', type: 'one',
  label: 'Your post drafts are written by AI, and you approve every one. Is that OK with you?',
  options: ['Yes', 'I have questions first', 'No, I want it done without AI'],
};
const folder = (things) => ({
  id: 'folder', type: 'text',
  label: `Link to a folder with your ${things}`,
  help: 'Google Drive or Dropbox works. Set sharing to “Anyone with the link can view.” No folder yet? Leave this blank and I’ll help you set one up.',
});

export const CHOICES = [
  {
    id: 'fourthwall', label: 'A Fourthwall shop', note: 'Merch made to order. $0 a month.',
    heading: 'About your Fourthwall shop',
    questions: [
      {
        id: 'items', type: 'many', required: true,
        label: 'What kinds of items do you want to sell on Fourthwall?',
        options: ['T-shirts', 'Hoodies and sweatshirts', 'Hats', 'Totes and bags', 'Mugs and drinkware', 'Posters and prints', 'Stickers', 'Digital downloads', 'Memberships', 'Something else'],
      },
      { id: 'about', type: 'long', required: true, label: 'What’s your brand about, and who buys from you?' },
      COUNT, ARTWORK, RIGHTS,
      { id: 'account', type: 'one', label: 'Do you have a Fourthwall account already?', options: ['Yes', 'No'] },
      { id: 'shoplink', type: 'text', label: 'Link to your Fourthwall shop', when: { id: 'account', is: ['Yes'] } },
      SCOPE, DRAFTS, folder('artwork and logo'),
    ],
  },
  {
    id: 'shopify', label: 'A Shopify shop', note: 'More control and more apps. Has a monthly cost.',
    heading: 'About your Shopify shop',
    questions: [
      {
        id: 'items', type: 'many', required: true,
        label: 'What kinds of items are you looking to sell on Shopify?',
        options: ['T-shirts and apparel', 'Mugs and home goods', 'Art prints', 'Stickers and paper goods', 'Things I make by hand', 'Books', 'Digital downloads', 'Something else'],
      },
      { id: 'about', type: 'long', required: true, label: 'What’s your brand about, and who buys from you?' },
      {
        id: 'shipping', type: 'one', required: true, label: 'Who makes and ships the orders?',
        options: ['Printful prints and ships them', 'I ship them myself', 'Some of each', 'Not sure yet'],
      },
      {
        id: 'monthly', type: 'one', required: true, label: 'Shopify’s own plan starts at about $29 to $39 a month, paid to Shopify. Is that OK?',
        options: ['Yes', 'I already pay for it', 'I’d rather have a shop with no monthly cost'],
      },
      { id: 'shoplink', type: 'text', label: 'Link to your Shopify shop', when: { id: 'monthly', is: ['I already pay for it'] } },
      COUNT, ARTWORK, RIGHTS, SCOPE, DRAFTS, folder('artwork, logo and product photos'),
    ],
  },
  {
    id: 'website', label: 'A website', note: 'For a book, a band, a business, or anything else.',
    heading: 'About your website',
    questions: [
      {
        id: 'kind', type: 'one', required: true, label: 'What’s the website for?',
        options: ['An author or a book', 'An artist or a portfolio', 'Music or a band', 'A local business or service', 'An event', 'Something else'],
      },
      {
        id: 'about', type: 'long', required: true,
        label: 'What is this website about?',
        help: 'What it is, who it’s for, and what makes it yours. A few sentences is plenty.',
      },
      {
        id: 'books', type: 'long', required: true, when: { id: 'kind', is: ['An author or a book'] },
        label: 'List your books, with a link for each one (if you have one)',
        help: 'One book per line: title, then your Amazon, Bookshop or store link. Add “series” or “coming soon” if it isn’t out yet.',
      },
      {
        id: 'readers', type: 'text', when: { id: 'kind', is: ['An author or a book'] },
        label: 'What do you write, and who reads it?', help: 'For example: cozy mysteries for adults, or picture books for ages 4 to 8.',
      },
      {
        id: 'work', type: 'long', when: { id: 'kind', is: ['An artist or a portfolio'] },
        label: 'What kind of work do you want to show, and about how many pieces?',
      },
      {
        id: 'music', type: 'long', when: { id: 'kind', is: ['Music or a band'] },
        label: 'Where can people hear you now, and do you have shows coming up?', help: 'Paste your Spotify, YouTube or Bandcamp links.',
      },
      {
        id: 'services', type: 'long', when: { id: 'kind', is: ['A local business or service'] },
        label: 'What do you offer, and what area do you serve?',
      },
      {
        id: 'event', type: 'long', when: { id: 'kind', is: ['An event'] },
        label: 'What’s the event, and when and where is it?',
      },
      {
        id: 'do', type: 'many', required: true, label: 'What should people be able to do on your site?',
        options: ['Learn about me or my work', 'Buy through my links (Amazon, Etsy and so on)', 'Watch videos or listen to audio', 'Look through a gallery', 'Join my email list', 'Contact or book me', 'Play with something interactive', 'Something else'],
      },
      {
        id: 'size', type: 'one', label: 'How big do you picture it?',
        options: ['A standard site, about five pages', 'Something big and interactive (custom quote)', 'Not sure, help me pick'],
      },
      {
        id: 'have', type: 'many', label: 'What do you already have?',
        options: ['Logo', 'Artwork or book covers', 'Photos', 'Videos', 'Voiceovers or audio', 'Written text', 'Nothing yet'],
      },
      folder('artwork, photos, videos and voiceovers'),
      {
        id: 'rights', type: 'one', required: true, label: 'Do you own those files, or have permission to use them?',
        options: ['Yes', 'Some of them', 'Not sure', 'I don’t have any files yet'],
      },
      { id: 'hassite', type: 'one', label: 'Do you have a website now?', options: ['Yes', 'No'] },
      { id: 'sitelink', type: 'text', label: 'Link to your website', when: { id: 'hassite', is: ['Yes'] } },
      { id: 'like', type: 'long', label: 'Any websites you love the look of?', help: 'Paste links, and tell me what you like about them.' },
      { id: 'look', type: 'text', label: 'What should it feel like? Colors, mood, anything', help: 'For example: moody and gothic, or bright and silly.' },
    ],
  },
  {
    id: 'existing', label: 'Posts for my shop', note: 'You have a shop. You want weekly post drafts.',
    heading: 'About the shop you have',
    questions: [
      { id: 'shoplink', type: 'text', required: true, label: 'Link to your shop' },
      { id: 'platform', type: 'one', required: true, label: 'What is it built on?', options: ['Fourthwall', 'Shopify', 'Something else', 'Not sure'] },
      { id: 'about', type: 'long', label: 'What’s your brand about, and who buys from you?' },
      {
        id: 'count', type: 'one', required: true, label: 'How many products do you have in stock?', help: 'Weekly drafts need at least five to rotate through.',
        options: ['Fewer than 5', '5 to 10', 'More than 10'],
      },
      {
        id: 'channels', type: 'many', required: true, label: 'Where do you want to post?',
        options: ['Instagram', 'TikTok', 'Pinterest', 'YouTube Shorts', 'Facebook', 'Threads', 'Bluesky', 'Tumblr', 'X', 'Discord', 'Somewhere else'],
      },
      {
        id: 'scope', type: 'one', required: true, label: 'How much do you want set up?',
        options: ['Weekly drafts I post myself (Starter)', 'Daily posting I approve, plus a website, email and Discord (The Full System)', 'Not sure, help me pick'],
      },
      DRAFTS,
      { id: 'voice', type: 'text', label: 'How does your brand talk, in three words?', help: 'For example: dry, warm, a little weird.' },
    ],
  },
  {
    id: 'unsure', label: 'Not sure yet', note: 'Tell me the idea and I’ll suggest something.',
    heading: 'About your idea',
    questions: [
      { id: 'about', type: 'long', required: true, label: 'What are you trying to make, sell or show people?' },
      { id: 'shoplink', type: 'text', label: 'Link to anything you already have online', help: 'A shop, a social page, a few pictures. Anything helps.' },
    ],
  },
];

export const COMMON = [
  { id: 'name', type: 'text', required: true, label: 'Your name', autocomplete: 'name' },
  { id: 'email', type: 'email', required: true, label: 'Best email for you', autocomplete: 'email' },
  { id: 'brand', type: 'text', label: 'Name of your shop, brand, pen name or business', autocomplete: 'organization' },
  { id: 'domain', type: 'text', label: 'Web address you own or want', help: 'For example: yourname.com. Leave it blank if you don’t have one.' },
  { id: 'date', type: 'text', label: 'Is there a date you need it by?' },
  { id: 'never', type: 'text', label: 'Anything it should never say or show?' },
  { id: 'notes', type: 'long', label: 'Anything else I should know?' },
  { id: 'code', type: 'text', label: 'Have a code? Type it here', help: 'Leave blank unless Devin sent you a one-time code.', autocomplete: 'off' },
];

export const LIMIT = { text: 500, email: 254, long: 6000 };

export const choiceOf = (id) => CHOICES.find((c) => c.id === id);

// The questions this person should see, given what they have answered so far.
export function asked(choice, answers) {
  return choice.questions.filter((q) => !q.when || q.when.is.includes(answers[q.when.id])).concat(COMMON);
}

// Keeps only real answers to questions that were asked. Returns { clean, errors }.
export function check(choice, answers) {
  const clean = {}, errors = {};
  for (const q of asked(choice, answers)) {
    let v = answers[q.id];
    if (q.type === 'many') {
      v = Array.isArray(v) ? q.options.filter((o) => v.includes(o)) : [];
      if (v.length) clean[q.id] = v;
      else if (q.required) errors[q.id] = 'Pick at least one.';
      continue;
    }
    v = typeof v === 'string' ? v.trim() : '';
    if (q.type === 'one') {
      if (q.options.includes(v)) clean[q.id] = v;
      else if (q.required) errors[q.id] = 'Pick one.';
      continue;
    }
    if (!v) {
      if (q.required) errors[q.id] = 'This one’s needed.';
    } else if (v.length > LIMIT[q.type]) {
      errors[q.id] = `That’s too long. Keep it under ${LIMIT[q.type].toLocaleString('en-US')} characters.`;
    } else if (q.type === 'email' && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(v)) {
      errors[q.id] = 'That email doesn’t look right. Check it once more.';
    } else clean[q.id] = v;
  }
  return { clean, errors };
}

// Plain-text copy of the answers, for the email to Devin and the copy button.
export function summary(choice, clean) {
  const lines = [`Wants: ${choice.label}`, ''];
  for (const q of asked(choice, clean)) {
    const v = clean[q.id];
    if (v === undefined) continue;
    lines.push(q.label, Array.isArray(v) ? v.map((x) => `- ${x}`).join('\n') : v, '');
  }
  return lines.join('\n').trim();
}
