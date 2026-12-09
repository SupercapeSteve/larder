/**
 * Release history. The newest entry is the current version: it drives the
 * one-time "What's new" card and the Patch notes page, and diagnostics report
 * it — so a release is one new entry here plus the version in package.json.
 */

export const LAST_SEEN_VERSION_KEY = 'lastSeenVersion'

export type ReleaseNote = {
  version: string
  date: string
  title: string
  summary: string
  highlights: readonly string[]
}

export const PATCH_NOTES: readonly [ReleaseNote, ...ReleaseNote[]] = [
  {
    version: '1.4.1',
    date: 'December 2026',
    title: 'Proper iPhone-style motion',
    summary: 'Screens push and pop like an iPhone app, and ticking things off feels satisfying.',
    highlights: [
      'Going into a screen slides it over the one you were on; going back slides it away again.',
      'Ticking an item fills the circle and draws a line through it before it glides down to the basket. Tap again straight away to change your mind.',
      'Settings → Siri now opens on the illustrated guide, with the Connect button right in it. The old build-it-yourself steps are gone.',
    ],
  },
  {
    version: '1.4.0',
    date: 'December 2026',
    title: 'Smoother everywhere',
    summary: 'Moving around Larder now feels like a native iPhone app.',
    highlights: [
      'Screens slide in the direction you’re going, and back again when you return.',
      'Sheets can be dragged down by their handle to close, spring back if you let go early, and slide away instead of vanishing.',
      'Items glide into place when you add, tick off or bring them back, instead of the list jumping.',
      'Screens show their layout straight away while they load, instead of a spinner.',
      'Buttons give a little when pressed. Siri now has an illustrated setup guide.',
    ],
  },
  {
    version: '1.3.0',
    date: 'December 2026',
    title: 'Smarter aisles, search and Siri',
    summary: 'Larder knows far more groceries, finds things as you type, and Siri is easier to set up.',
    highlights: [
      'Knows around a thousand groceries and brands, copes with plurals and typos, and can tell chocolate milk (Dairy) from milk chocolate (Snacks).',
      'Search finds things as you type, even misspelt (“bannana”), and you can search an aisle (“dairy”, “veg”) or a dish. Quick filters: Added by me, New today, From Siri.',
      'Siri understands natural requests like “can you add milk and eggs to the list”, doesn’t add things twice, and puts ticked-off items back. Setup is now two taps and a paste.',
      'On phones the app no longer slides around when you drag or open the keyboard, the add bar sits right on the keyboard, and swiping a row no longer fights scrolling.',
      'Settings → Aisles can move anything filed in the wrong aisle in one tap.',
    ],
  },
  {
    version: '1.2.2',
    date: 'December 2026',
    title: 'Safer updates and offline fixes',
    summary: 'Behind-the-scenes fixes so nothing you type or queue gets lost.',
    highlights: [
      'Updates never interrupt you: they wait until you’re not typing, editing or saving.',
      'Changes you made offline are kept if you’re signed out unexpectedly, and are sent once you sign back in.',
      'If adding an item to a dish fails part-way, the list now shows what was really saved.',
      'Siri only notifies housemates when an item was actually added.',
    ],
  },
  {
    version: '1.2.1',
    date: 'November 2026',
    title: 'Your avatar in the header',
    summary: 'Your profile picture in the top bar, automatic updates and these notes.',
    highlights: [
      'Your photo, emoji or colour now shows in the top bar, with your name on larger screens.',
      'Larder updates itself when a new version is out.',
      'A short “What’s new” card after each update, and every past release under Settings → Patch notes.',
      'Items on the main list show which dish they’re for, like “for 🌮 Nachos”.',
    ],
  },
  {
    version: '1.2.0',
    date: 'November 2026',
    title: 'Dishes and sub-lists',
    summary: 'Plan what a meal needs while the main list stays sorted by aisle.',
    highlights: [
      'Make a dish like Taco night, add its ingredients or pick ones already on the list, and tap it to see just what it needs.',
      'An ingredient shared by two dishes is still one item; ticking it off ticks it everywhere. “Shop again” puts a favourite meal back on the list in one tap.',
      'Fits more screens: small phones, phones on their side, tablets and wide desktops.',
      'Editing items and clearing ticked ones now work offline too.',
    ],
  },
  {
    version: '1.1.0',
    date: 'August 2026',
    title: 'Offline, Buy again and learned aisles',
    summary: 'Built for supermarkets with no signal and the same weekly shop.',
    highlights: [
      'Add, tick off or delete items with no signal; it all syncs when you’re back online.',
      'Buy again: re-add the things you always get in one tap.',
      'Move an item to a different aisle once and Larder remembers where it goes.',
      'Optional notifications, list search, preferences that follow your account, and a download of your data.',
    ],
  },
  {
    version: '1.0.0',
    date: 'August 2026',
    title: 'A shared grocery list',
    summary: 'Two people in different aisles see each other’s changes straight away.',
    highlights: [
      'Live sync between everyone in the household, showing who added and who ticked off what.',
      'Aisles in walking order, and quantities understood as you type (“2 loaves of bread”, “500g flour”).',
      'Siri and Shortcuts, plus an iPhone home-screen widget.',
      'Invite codes, photo and emoji avatars, accent colours, and Owner / Admin / Member / Viewer roles.',
    ],
  },
]

export const CURRENT_VERSION = PATCH_NOTES[0].version
