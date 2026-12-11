/**
 * List search that understands groceries.
 *
 * Every word typed has to match something about the item: its name, a dish
 * it's for, its aisle, its note, or who added it. A word matches exactly, by
 * prefix while you're still typing ("tom" → tomatoes), as a plural ("eggs" ↔
 * egg), inside a compound ("flakes" → cornflakes) or with a typo ("bannana").
 * Aisle words work as filters, so "dairy", "veg", "frozen" or "cleaning" narrow
 * the list to that aisle.
 */

import {
  editDistance,
  normalize,
  singular,
  tokenize,
  typoBudget,
  type Category,
} from '../../supabase/functions/_shared/catalog.ts'

/** Words people use for an aisle, beyond its own name. */
const AISLE_WORDS: Record<Category, readonly string[]> = {
  Produce: ['produce', 'fruit', 'veg', 'vegetable', 'veggie', 'greens', 'fresh', 'salad', 'herb'],
  Bakery: ['bakery', 'bread', 'baked', 'baker'],
  Deli: ['deli', 'cold meat', 'dip'],
  Dairy: ['dairy', 'chilled', 'fridge'],
  Meat: ['meat', 'butcher'],
  Seafood: ['seafood', 'fish'],
  Frozen: ['frozen', 'freezer'],
  Pantry: ['pantry', 'cupboard', 'tin', 'can', 'dry', 'baking', 'spice', 'sauce'],
  Snacks: ['snack', 'treat', 'sweet', 'lolly', 'candy'],
  Drinks: ['drink', 'beverage'],
  Alcohol: ['alcohol', 'booze', 'liquor', 'bottle shop', 'bottle store'],
  Health: ['health', 'pharmacy', 'chemist', 'toiletry', 'personal care', 'medicine'],
  Baby: ['baby', 'kid'],
  Pets: ['pet', 'dog', 'cat'],
  Household: ['household', 'cleaning', 'laundry'],
  Beauty: ['beauty', 'makeup', 'cosmetic', 'skincare', 'fragrance'],
  'Home & Kitchen': ['home', 'kitchen', 'kitchenware', 'homeware', 'bedding', 'decor', 'appliance'],
  Electronics: ['electronics', 'electronic', 'tech', 'gadget', 'device', 'computer'],
  'Office & School': ['office', 'school', 'stationery', 'back to school'],
  Clothing: ['clothing', 'clothes', 'fashion', 'apparel', 'shoe'],
  Jewellery: ['jewellery', 'jewelry', 'accessory', 'watch'],
  'Toys & Games': ['toy', 'game', 'kid'],
  'Books & Media': ['book', 'media', 'reading', 'music', 'movie'],
  'Party & Gifts': ['party', 'gift', 'present', 'christmas', 'birthday', 'decoration'],
  'Sports & Outdoors': ['sport', 'outdoor', 'camping', 'fitness', 'gym'],
  Garden: ['garden', 'gardening', 'plant', 'lawn'],
  Hardware: ['hardware', 'tool', 'diy'],
  Auto: ['auto', 'car', 'vehicle'],
  Other: ['other', 'misc'],
}

const AISLE_TOKENS: Record<string, string[]> = Object.fromEntries(
  Object.entries(AISLE_WORDS).map(([aisle, words]) => [
    aisle,
    [...new Set([...tokenize(aisle), ...words.flatMap(tokenize)])],
  ]),
)

export type SearchableItem = {
  name: string
  note: string | null
  category: string | null
  quantity: string | null
  source: string | null
  /** Names of the dishes this item is for. */
  dishes: readonly string[]
  /** Display name of whoever added it ("you" for the current user). */
  addedBy: string | null
}

type Field = { tokens: readonly string[]; whole: string; weight: number }

function fieldsFor(item: SearchableItem): Field[] {
  const field = (text: string, weight: number): Field => ({
    tokens: tokenize(text),
    whole: normalize(text).replace(/ /g, ''),
    weight,
  })
  const fields = [field(item.name, 4), field(item.dishes.join(' '), 2), field(item.note ?? '', 1)]
  if (item.category) {
    fields.push({ tokens: AISLE_TOKENS[item.category] ?? tokenize(item.category), whole: '', weight: 2 })
  }
  const extras: string[] = []
  if (item.addedBy) extras.push(item.addedBy, item.addedBy === 'you' ? 'me mine my' : '')
  if (item.source === 'siri') extras.push('siri voice')
  if (item.quantity) extras.push(item.quantity)
  fields.push(field(extras.join(' '), 1))
  return fields
}

/** 3 = exact, 2 = prefix, 1.5 = inside a compound word, 1 = typo, 0 = no match. */
function wordScore(query: string, field: Field): number {
  let best = 0
  for (const token of field.tokens) {
    if (token === query) return 3
    if (query.length >= 2 && token.startsWith(query)) best = Math.max(best, 2)
    else if (best < 1) {
      // Searching is stricter than recognising an item: at four letters one
      // typo turns "beer" into "beef" and "pear" into "peas".
      const budget = query.length < 5 ? 0 : typoBudget(query.length)
      if (budget > 0 && token[0] === query[0] && editDistance(query, token, budget) <= budget) best = 1
    }
  }
  if (best < 1.5 && query.length >= 3 && field.whole.includes(query)) best = 1.5
  return best
}

/**
 * Returns a scorer for the query: higher is a better match, null is no match.
 * Build it once per keystroke, then run it over every item.
 */
export function itemMatcher(query: string): ((item: SearchableItem) => number | null) | null {
  const raw = normalize(query)
  if (raw.length === 0) return null
  // The last word may be half-typed; keep it as typed as well as singularised
  // so "tomatoes" and "tomatoe" both still prefix-match.
  const words = raw.split(' ')
  const queries = words.map((word, index) => (index === words.length - 1 ? word : singular(word)))

  return (item) => {
    const fields = fieldsFor(item)
    let total = 0
    for (const q of queries) {
      const candidates = q === singular(q) ? [q] : [q, singular(q)]
      let best = 0
      for (const field of fields) {
        for (const candidate of candidates) {
          best = Math.max(best, wordScore(candidate, field) * field.weight)
        }
      }
      if (best === 0) return null
      total += best
    }
    return total
  }
}
