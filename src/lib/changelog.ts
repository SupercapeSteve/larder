/**
 * Release history. The newest entry is the current version: it drives the
 * one-time "What's new" card and the Patch notes page, and diagnostics report
 * it — so a release is one new entry here plus the version in package.json.
 */

export const LAST_SEEN_VERSION_KEY = 'lastSeenVersion'

/**
 * How much a change matters to someone opening the app:
 * 3 = headline, 2 = noticeable (the default for a plain string),
 * 1 = small touch, 0 = replaced by a later release (patch notes page only).
 */
export type Importance = 0 | 1 | 2 | 3
export type Highlight = string | { text: string; importance: Importance }

export type ReleaseNote = {
  version: string
  date: string
  title: string
  summary: string
  highlights: readonly Highlight[]
}

export const highlightText = (h: Highlight): string => (typeof h === 'string' ? h : h.text)
export const highlightImportance = (h: Highlight): Importance => (typeof h === 'string' ? 2 : h.importance)

export const PATCH_NOTES: readonly [ReleaseNote, ...ReleaseNote[]] = [
  {
    version: '1.12.0',
    date: 'December 2026',
    title: 'A guided tour, and smarter aisles',
    summary: 'A one-minute tour of the app, a much bigger item catalog, and a one-tap re-sort for admins.',
    highlights: [
      { text: 'New guided tour: a one-minute walk through adding, ticking, lists, households and settings, with practice items to try. Take it any time from Settings → Take the tour.', importance: 3 },
      { text: 'Larder now recognises over 18,000 things (up from about 2,400), from every kind of grocery to gifts, gadgets and hardware, including local names and brands from around the world.', importance: 3 },
      { text: 'Admins can re-sort the whole list: Household settings → Re-sort items. You review every move first, and your household’s own corrections are kept unless you choose to forget them.', importance: 2 },
      { text: 'Compound words work either way: “tooth brush” or “toothbrush”, “dish soap” or “dishsoap”.', importance: 1 },
      { text: 'Switches look right again: a proper pill with a smooth knob, in your colour.', importance: 1 },
    ],
  },
  {
    version: '1.11.0',
    date: 'December 2026',
    title: '“Only me” lists',
    summary: 'Keep a list to yourself: perfect for presents.',
    highlights: [
      { text: 'Turn on "Only me" when you make a list, and only you will see it and what you add to it. Everyone else’s list stays exactly as it was.', importance: 3 },
      { text: 'Private things show a small lock, and never appear in anyone else’s Buy again, notifications or Siri.', importance: 2 },
      { text: 'Changed your mind? Open the list and tap "Share with household".', importance: 1 },
    ],
  },
  {
    version: '1.10.0',
    date: 'December 2026',
    title: 'Photos on items',
    summary: 'Show exactly which one: add a photo to any item.',
    highlights: [
      { text: 'Add a photo to any item: tap the item, then "Add a photo". Take one or pick from your library. Everyone in the household sees it on the list.', importance: 3 },
      { text: 'Tap a photo on the list to see it full size.', importance: 2 },
      { text: 'Photos are private to your household and are shrunk before upload, so they don’t eat your data. Location details are removed.', importance: 1 },
    ],
  },
  {
    version: '1.9.0',
    date: 'December 2026',
    title: 'Prices, budgets and who it’s for',
    summary: 'Add a price, a store, a link or who something is for, and give a list a budget.',
    highlights: [
      { text: 'Budgets: give a list a budget and Larder adds up the prices as you go: "$340 of $500".', importance: 3 },
      { text: 'Items can have a price, who they’re for, which store and a link. Tap an item, then "Add price, who it’s for, store or link".', importance: 3 },
      { text: 'Filter by store ("Kmart") or by person ("For Mia") from the chips above the list.', importance: 2 },
      { text: 'Siri knows who it’s for: "Add a book for Mia to the Christmas list."', importance: 2 },
      { text: 'Pick your household’s currency in household settings. Everyone sees the same.', importance: 1 },
      { text: 'Fixed: editing an item could lose what you’d typed if someone else changed the list at the same time.', importance: 1 },
    ],
  },
  {
    version: '1.8.0',
    date: 'December 2026',
    title: 'Lists for everything',
    summary: 'Make a list for Christmas, back to school, a party or a recipe. They all add up to one shop.',
    highlights: [
      { text: 'Real lists: start one for Christmas, Back to school, a birthday, a party, camping, a holiday, moving house, a new baby, office supplies or a recipe. Each comes with suggestions you can add in a tap.', importance: 3 },
      { text: 'All your lists sit on colourful tiles, two to a row. Tap the grid button at the top left to see them. "Everything" still covers every list in one shop.', importance: 3 },
      { text: 'Switch household by tapping its name at the top.', importance: 2 },
      { text: 'Larder reopens on the last list you used. Prefer the tiles? Turn on "Open on all lists" in Settings.', importance: 2 },
      { text: 'Siri can add to a list by name: "Add wrapping paper to the Christmas list."', importance: 2 },
    ],
  },
  {
    version: '1.7.0',
    date: 'December 2026',
    title: 'More than groceries',
    summary: 'Larder now knows electronics, clothes, gifts, stationery and much more.',
    highlights: [
      { text: 'More than groceries: 13 new departments, from Electronics, Clothing and Jewellery to Office & School, Party & Gifts, Garden and Hardware.', importance: 3 },
      { text: 'Larder recognises hundreds of non-food items. "AirPods", "printer ink" and "earrings" each land in the right place, and groceries stay put.', importance: 2 },
      { text: 'Your list keeps groceries first, then a divider, then everything else. New "Groceries" and "Other shopping" filters show just one side.', importance: 2 },
      { text: 'Search understands the new departments too: try "school", "tech", "gifts" or "garden".', importance: 1 },
    ],
  },
  {
    version: '1.6.4',
    date: 'December 2026',
    title: 'Siri setup help',
    summary: 'Clear next steps if Connect Siri can’t find the shortcut.',
    highlights: [
      { text: 'Back from Connect Siri, Larder shows what to do if Shortcuts couldn’t find the shortcut.', importance: 1 },
    ],
  },
  {
    version: '1.6.3',
    date: 'December 2026',
    title: 'Full screen at last',
    summary: 'No more empty strip at the bottom of the installed iPhone app.',
    highlights: [
      { text: 'The installed iPhone app now fills the whole screen. The empty strip along the bottom is gone.', importance: 3 },
    ],
  },
  {
    version: '1.6.1',
    date: 'December 2026',
    title: 'Butter-smooth dragging',
    summary: 'Swiping rows and dragging sheets now follow your finger smoothly.',
    highlights: [
      { text: 'Swiping rows and pulling sheets down now track your finger frame by frame, with no stutter.', importance: 2 },
    ],
  },
  {
    version: '1.6.0',
    date: 'December 2026',
    title: 'Instant and swipeable',
    summary: 'Opens instantly, swipe right to tick, and a fresher list screen.',
    highlights: [
      { text: 'Larder opens instantly: your list shows straight away from this phone, then catches up in the background.', importance: 3 },
      { text: 'Swipe a row right to tick it off (or put it back), just like swiping left deletes.', importance: 3 },
      { text: 'Dishes open with their own banner and a ring that fills as you shop.', importance: 2 },
      { text: 'A fresh header with a calm Live badge. Short connection blips no longer flash "Reconnecting".', importance: 2 },
      { text: 'An empty list offers one-tap adds, from what you usually buy.', importance: 2 },
      { text: 'iPhones now give a little haptic tap when you tick things off.', importance: 1 },
      { text: 'One-time tips for swiping, dishes and Buy again.', importance: 1 },
    ],
  },
  {
    version: '1.5.4',
    date: 'December 2026',
    title: 'A proper tap',
    summary: 'The hand in the Siri guide now really taps.',
    highlights: [
      { text: 'In the Siri guide, the hand glides over, presses the button (which dips under it) and sends out a ripple.', importance: 1 },
    ],
  },
  {
    version: '1.5.3',
    date: 'December 2026',
    title: 'Add bar back in view',
    summary: 'The add bar sits fully on screen again on newer iPhones.',
    highlights: [
      { text: 'The add bar and sheet buttons are fully visible again on newer iPhones.', importance: 2 },
      { text: 'The tap in the Siri guide lands right on the button.', importance: 1 },
    ],
  },
  {
    version: '1.5.2',
    date: 'December 2026',
    title: 'Edge to edge',
    summary: 'The app fills the whole screen, and nothing hides under the status bar.',
    highlights: [
      { text: 'Pop-up sheets stop below the status bar, so their titles and close buttons are never blurred or out of reach.', importance: 2 },
      { text: 'Content fades out softly at the bottom edge instead of being cut off.', importance: 2 },
    ],
  },
  {
    version: '1.5.1',
    date: 'December 2026',
    title: 'A fresh coat of paint',
    summary: 'The list, Settings, Household, Aisles and Patch notes get the same look as the Siri guide.',
    highlights: [
      { text: 'The list opens with a banner showing how much is left to get, with a ring that fills as things go in the basket.', importance: 3 },
      { text: 'Settings, Household, Aisles and Patch notes open with a colourful banner, and menus use iPhone-style coloured icons.', importance: 2 },
      { text: 'Fixed an empty strip at the bottom of the screen in the installed app.', importance: 2 },
      { text: 'The Siri guide’s “Set it up” button no longer knocks the screen out of place.', importance: 1 },
    ],
  },
  {
    version: '1.4.2',
    date: 'December 2026',
    title: 'Catch up on what you missed',
    summary: 'What’s new now covers every update since you last opened Larder.',
    highlights: [
      { text: 'Missed a few updates? What’s new now gathers all of them, biggest changes first.', importance: 1 },
    ],
  },
  {
    version: '1.4.1',
    date: 'December 2026',
    title: 'Proper iPhone-style motion',
    summary: 'Screens push and pop like an iPhone app, and ticking things off feels satisfying.',
    highlights: [
      { text: 'Going into a screen slides it over the one you were on; going back slides it away again.', importance: 3 },
      { text: 'Ticking an item fills the circle and draws a line through it before it glides down to the basket. Tap again straight away to change your mind.', importance: 3 },
      'Settings → Siri now opens on the illustrated guide, with the Connect button right in it. The old build-it-yourself steps are gone.',
    ],
  },
  {
    version: '1.4.0',
    date: 'December 2026',
    title: 'Smoother everywhere',
    summary: 'Moving around Larder now feels like a native iPhone app.',
    highlights: [
      { text: 'Screens slide in the direction you’re going, and back again when you return.', importance: 0 },
      { text: 'Sheets can be dragged down by their handle to close, spring back if you let go early, and slide away instead of vanishing.', importance: 3 },
      'Items glide into place when you add, tick off or bring them back, instead of the list jumping.',
      'Screens show their layout straight away while they load, instead of a spinner.',
      { text: 'Buttons give a little when pressed. Siri now has an illustrated setup guide.', importance: 1 },
    ],
  },
  {
    version: '1.3.0',
    date: 'December 2026',
    title: 'Smarter aisles, search and Siri',
    summary: 'Larder knows far more groceries, finds things as you type, and Siri is easier to set up.',
    highlights: [
      { text: 'Knows around a thousand groceries and brands, copes with plurals and typos, and can tell chocolate milk (Dairy) from milk chocolate (Snacks).', importance: 3 },
      { text: 'Search finds things as you type, even misspelt (“bannana”), and you can search an aisle (“dairy”, “veg”) or a dish. Quick filters: Added by me, New today, From Siri.', importance: 3 },
      { text: 'Siri understands natural requests like “can you add milk and eggs to the list”, doesn’t add things twice, and puts ticked-off items back.', importance: 3 },
      'On phones the app no longer slides around when you drag or open the keyboard, the add bar sits right on the keyboard, and swiping a row no longer fights scrolling.',
      { text: 'Settings → Aisles can move anything filed in the wrong aisle in one tap.', importance: 1 },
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

/** Numeric semver compare: negative if a is older than b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export type SinceChange = { text: string; importance: Importance; version: string }

/**
 * Everything released after `seen`, most important first (newest first
 * within the same importance). Replaced changes (importance 0) are left out.
 */
export function changesSince(seen: string): { releases: ReleaseNote[]; changes: SinceChange[] } {
  const releases = PATCH_NOTES.filter((r) => compareVersions(r.version, seen) > 0)
  const changes = releases
    .flatMap((r) => r.highlights.map((h) => ({ text: highlightText(h), importance: highlightImportance(h), version: r.version })))
    .filter((c) => c.importance > 0)
    .sort((a, b) => b.importance - a.importance || compareVersions(b.version, a.version))
  return { releases, changes }
}
