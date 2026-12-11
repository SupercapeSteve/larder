/**
 * Starting points for new lists. A template only fills in the name, icon and a
 * set of tap-to-add suggestions; nothing is added until the person picks it.
 * `sublists.template` stores the id, so ids are never renamed.
 */

export type ListTemplate = {
  id: string
  name: string
  emoji: string
  /** One line under the name in the picker. */
  blurb: string
  /** Tile colour (an `.tile-*` class from index.css). */
  tone: string
  suggestions: readonly string[]
}

export const LIST_TEMPLATES: readonly ListTemplate[] = [
  {
    id: 'recipe',
    name: 'Recipe or meal',
    emoji: '🍝',
    blurb: 'The ingredients for a dish',
    tone: 'tile-orange',
    suggestions: [],
  },
  {
    id: 'back-to-school',
    name: 'Back to school',
    emoji: '🎒',
    blurb: 'Stationery, lunchboxes and uniforms',
    tone: 'tile-blue',
    suggestions: [
      'Exercise books', 'Pencils', 'Pens', 'Coloured pencils', 'Highlighters', 'Eraser',
      'Pencil sharpener', 'Ruler', 'Glue sticks', 'Scissors', 'Calculator', 'Pencil case',
      'Book covering', 'Lunch box', 'Drink bottle', 'School bag', 'Headphones', 'School shoes',
    ],
  },
  {
    id: 'christmas',
    name: 'Christmas',
    emoji: '🎄',
    blurb: 'Gifts, wrapping and the big lunch',
    tone: 'tile-red',
    suggestions: [
      'Wrapping paper', 'Sticky tape', 'Gift tags', 'Ribbon', 'Christmas cards',
      'Christmas crackers', 'Stocking fillers', 'Batteries', 'Fairy lights', 'Ham',
      'Pavlova', 'Cranberry sauce', 'Mince pies', 'Candy canes', 'Bubbly',
    ],
  },
  {
    id: 'birthday',
    name: 'Birthday',
    emoji: '🎂',
    blurb: 'The present, the card and the party',
    tone: 'tile-pink',
    suggestions: [
      'Present', 'Birthday card', 'Wrapping paper', 'Birthday candles', 'Cake', 'Balloons',
      'Party hats', 'Napkins', 'Paper plates', 'Party bags', 'Lollies', 'Juice',
    ],
  },
  {
    id: 'office',
    name: 'Office supplies',
    emoji: '🖇️',
    blurb: 'Stationery, printing and the kitchen',
    tone: 'tile-slate',
    suggestions: [
      'Printer paper', 'Printer ink', 'Pens', 'Sticky notes', 'Notebooks', 'Stapler',
      'Staples', 'Paper clips', 'Highlighters', 'Envelopes', 'Batteries', 'Coffee', 'Tea',
      'Milk', 'Hand soap', 'Paper towels',
    ],
  },
  {
    id: 'party',
    name: 'Party',
    emoji: '🎉',
    blurb: 'Food, drinks and decorations',
    tone: 'tile-purple',
    suggestions: [
      'Chips', 'Dips', 'Crackers', 'Cheese', 'Sausages', 'Bread rolls', 'Soft drinks',
      'Beer', 'Wine', 'Ice', 'Paper cups', 'Paper plates', 'Napkins', 'Balloons', 'Streamers', 'Bin bags',
    ],
  },
  {
    id: 'camping',
    name: 'Camping trip',
    emoji: '⛺',
    blurb: 'Gear, food and the bits people forget',
    tone: 'tile-green',
    suggestions: [
      'Tent', 'Sleeping bags', 'Head torch', 'Batteries', 'Gas canister', 'Matches',
      'Sunscreen', 'Insect repellent', 'First aid kit', 'Water', 'Chilly bin', 'Ice',
      'Marshmallows', 'Sausages', 'Bread', 'Toilet paper',
    ],
  },
  {
    id: 'travel',
    name: 'Holiday',
    emoji: '✈️',
    blurb: 'Packing and travel essentials',
    tone: 'tile-blue',
    suggestions: [
      'Sunscreen', 'Travel adapter', 'Power bank', 'Phone charger', 'Toiletry bag',
      'Travel-size shampoo', 'Toothbrush', 'Sunglasses', 'Neck pillow', 'Snacks',
      'Water bottle', 'Motion sickness tablets',
    ],
  },
  {
    id: 'moving',
    name: 'Moving house',
    emoji: '📦',
    blurb: 'Packing up and settling in',
    tone: 'tile-orange',
    suggestions: [
      'Moving boxes', 'Packing tape', 'Bubble wrap', 'Markers', 'Labels', 'Bin bags',
      'Cleaning spray', 'Sponges', 'Light bulbs', 'Toilet paper', 'Hand soap', 'Snacks',
    ],
  },
  {
    id: 'baby',
    name: 'New baby',
    emoji: '👶',
    blurb: 'Everything for the first weeks',
    tone: 'tile-pink',
    suggestions: [
      'Nappies', 'Baby wipes', 'Nappy cream', 'Baby wash', 'Muslin cloths', 'Baby bottles',
      'Formula', 'Onesies', 'Swaddles', 'Baby monitor', 'Nursing pads', 'Car seat',
    ],
  },
  {
    id: 'blank',
    name: 'Blank list',
    emoji: '📝',
    blurb: 'Start from nothing',
    tone: 'tile-accent',
    suggestions: [],
  },
]

const BY_ID = new Map(LIST_TEMPLATES.map((t) => [t.id, t]))

export function templateFor(id: string | null | undefined): ListTemplate | null {
  return id ? (BY_ID.get(id) ?? null) : null
}

/** Tile colour for a list, from its template; plain lists use the accent. */
export function toneFor(id: string | null | undefined): string {
  return templateFor(id)?.tone ?? 'tile-accent'
}
