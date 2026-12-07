/**
 * Sub-list helpers — emoji suggestions for dish and plan names.
 *
 * Sub-lists let a household group items needed for a specific dish, recipe or
 * occasion ("Taco Tuesday", "Sunday Roast", "Camping trip") without pulling
 * those items out of the main aisle-sorted grocery list.
 */

export const DEFAULT_SUBLIST_EMOJI = '🍽️'

export const SUBLIST_EMOJIS = [
  '🍽️', '🍝', '🌮', '🍛', '🍕', '🥗', '🍲', '🥘',
  '🍔', '🥩', '🐟', '🍣', '🍜', '🥞', '🍳', '🥪',
  '🎂', '🧁', '🥂', '🧺', '🏕️', '🎉', '🍱', '🍚',
] as const

/** Palette for the picker UI. */
export const UNIQUE_SUBLIST_EMOJIS: readonly string[] = SUBLIST_EMOJIS

const DISH_KEYWORDS: ReadonlyArray<readonly [string, string]> = [
  ['taco', '🌮'],
  ['fajita', '🌮'],
  ['burrito', '🌯'],
  ['enchilada', '🌮'],
  ['nacho', '🌮'],
  ['mexican', '🌮'],
  ['pasta', '🍝'],
  ['spaghetti', '🍝'],
  ['carbonara', '🍝'],
  ['bolognese', '🍝'],
  ['lasagn', '🍝'],
  ['risotto', '🍚'],
  ['curry', '🍛'],
  ['tikka', '🍛'],
  ['katsu', '🍛'],
  ['thai', '🍛'],
  ['pizza', '🍕'],
  ['salad', '🥗'],
  ['caesar', '🥗'],
  ['soup', '🍲'],
  ['stew', '🍲'],
  ['chilli', '🍲'],
  ['chili', '🍲'],
  ['casserole', '🍲'],
  ['stir fry', '🥘'],
  ['stir-fry', '🥘'],
  ['paella', '🥘'],
  ['roast', '🥩'],
  ['steak', '🥩'],
  ['sunday', '🥩'],
  ['bbq', '🍔'],
  ['barbecue', '🍔'],
  ['burger', '🍔'],
  ['fish', '🐟'],
  ['salmon', '🐟'],
  ['sushi', '🍣'],
  ['ramen', '🍜'],
  ['noodle', '🍜'],
  ['pho', '🍜'],
  ['pancake', '🥞'],
  ['waffle', '🧇'],
  ['brunch', '🥞'],
  ['breakfast', '🍳'],
  ['omelette', '🍳'],
  ['sandwich', '🥪'],
  ['lunch', '🥪'],
  ['packed lunch', '🍱'],
  ['meal prep', '🍱'],
  ['birthday', '🎂'],
  ['cake', '🎂'],
  ['bake', '🧁'],
  ['baking', '🧁'],
  ['dessert', '🧁'],
  ['pudding', '🧁'],
  ['party', '🎉'],
  ['dinner party', '🥂'],
  ['drinks', '🥂'],
  ['christmas', '🎄'],
  ['thanksgiving', '🦃'],
  ['holiday', '🎉'],
  ['picnic', '🧺'],
  ['camp', '🏕️'],
]

const SORTED_DISH_KEYWORDS = [...DISH_KEYWORDS].sort((a, b) => b[0].length - a[0].length)

/** Pick a sensible emoji from the dish/plan name when the user hasn't chosen one. */
export function suggestSublistEmoji(name: string): string {
  const haystack = name.toLowerCase().trim()
  if (haystack.length === 0) return DEFAULT_SUBLIST_EMOJI
  for (const [keyword, emoji] of SORTED_DISH_KEYWORDS) {
    if (haystack.includes(keyword)) return emoji
  }
  return DEFAULT_SUBLIST_EMOJI
}
