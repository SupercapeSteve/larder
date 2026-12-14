/**
 * Aisles: display order, emoji, descriptions, and household corrections.
 *
 * Recognising items lives in supabase/functions/_shared/catalog.ts, shared with
 * the Siri function so an item lands in the same aisle however it was added.
 *
 * The original eight aisle names are kept verbatim. `items.category` is free
 * text, so renaming one would strand every item already filed under it. New
 * aisles are only ever added, never renamed.
 */

import {
  CATEGORIES,
  DEFAULT_CATEGORY,
  GROCERY_CATEGORIES,
  isGrocery,
  classify,
  tokenize,
  type Category,
} from '../../supabase/functions/_shared/catalog.ts'

export { CATEGORIES, DEFAULT_CATEGORY, GROCERY_CATEGORIES, isGrocery, type Category }

/** Everything that isn't a grocery aisle, in display order. */
export const SHOPPING_CATEGORIES: readonly Category[] = CATEGORIES.filter(
  (c) => !GROCERY_CATEGORIES.includes(c),
)

/** Display order down the screen — roughly the order you walk a shop. */
export const CATEGORY_ORDER: Record<Category, number> = {
  Produce: 0,
  Bakery: 1,
  Deli: 2,
  Dairy: 3,
  Meat: 4,
  Seafood: 5,
  Frozen: 6,
  Pantry: 7,
  Snacks: 8,
  Drinks: 9,
  Alcohol: 10,
  Health: 11,
  Baby: 12,
  Pets: 13,
  Household: 14,
  Beauty: 15,
  'Home & Kitchen': 16,
  Electronics: 17,
  'Office & School': 18,
  Clothing: 19,
  Jewellery: 20,
  'Toys & Games': 21,
  'Books & Media': 22,
  'Party & Gifts': 23,
  'Sports & Outdoors': 24,
  Garden: 25,
  Hardware: 26,
  Auto: 27,
  Other: 28,
}

export const CATEGORY_EMOJI: Record<Category, string> = {
  Produce: '🥬',
  Bakery: '🥖',
  Deli: '🧆',
  Dairy: '🧀',
  Meat: '🥩',
  Seafood: '🐟',
  Frozen: '🧊',
  Pantry: '🥫',
  Snacks: '🍫',
  Drinks: '🧃',
  Alcohol: '🍷',
  Health: '💊',
  Baby: '🍼',
  Pets: '🐾',
  Household: '🧼',
  Beauty: '💄',
  'Home & Kitchen': '🍳',
  Electronics: '🎧',
  'Office & School': '✏️',
  Clothing: '👕',
  Jewellery: '💍',
  'Toys & Games': '🧸',
  'Books & Media': '📚',
  'Party & Gifts': '🎁',
  'Sports & Outdoors': '⛺',
  Garden: '🌱',
  Hardware: '🔧',
  Auto: '🚗',
  Other: '🛒',
}

/** Spoken/written descriptions, used for screen-reader labels. */
export const CATEGORY_DESCRIPTION: Record<Category, string> = {
  Produce: 'Fruit and vegetables',
  Bakery: 'Bread and baked goods',
  Deli: 'Deli counter',
  Dairy: 'Dairy and eggs',
  Meat: 'Meat and poultry',
  Seafood: 'Fish and seafood',
  Frozen: 'Frozen food',
  Pantry: 'Cupboard and dry goods',
  Snacks: 'Snacks and confectionery',
  Drinks: 'Soft drinks, tea and coffee',
  Alcohol: 'Beer, wine and spirits',
  Health: 'Health and pharmacy',
  Baby: 'Baby and infant',
  Pets: 'Pet supplies',
  Household: 'Household and cleaning',
  Beauty: 'Makeup, skincare and fragrance',
  'Home & Kitchen': 'Kitchenware, bedding, decor and appliances',
  Electronics: 'Phones, computers, chargers and gadgets',
  'Office & School': 'Stationery, school and office supplies',
  Clothing: 'Clothes and shoes',
  Jewellery: 'Jewellery, watches and accessories',
  'Toys & Games': 'Toys, games and puzzles',
  'Books & Media': 'Books, magazines and music',
  'Party & Gifts': 'Gifts, cards, wrapping and party supplies',
  'Sports & Outdoors': 'Sport, fitness and camping',
  Garden: 'Plants, soil and garden tools',
  Hardware: 'Tools, DIY and building supplies',
  Auto: 'Car care and parts',
  Other: 'Everything else',
}

/** A household's learned correction: this keyword means this aisle. */
export type CategoryRule = {
  keyword: string
  category: string
}

/**
 * Where does this item belong?
 *
 * The household's own rules win over the built-in catalog, always — they exist
 * precisely because the catalog got something wrong. Rules match whole words
 * (so a rule for "ham" never catches "shampoo"), and the longest rule wins.
 */
export function categorise(name: string, rules: readonly CategoryRule[] = []): Category {
  const rule = matchRule(name, rules)
  return rule ? toCategory(rule.category) : classify(name)
}

/** The household rule that decides this name's aisle, if any (longest wins). */
export function matchRule<R extends CategoryRule>(name: string, rules: readonly R[]): R | null {
  if (rules.length === 0) return null
  const words = ` ${tokenize(name).join(' ')} `
  let best: { length: number; rule: R } | null = null
  for (const rule of rules) {
    const keyword = tokenize(rule.keyword).join(' ')
    if (keyword.length === 0 || !words.includes(` ${keyword} `)) continue
    if (!best || keyword.length > best.length) best = { length: keyword.length, rule }
  }
  return best?.rule ?? null
}

/* ── Re-sorting ───────────────────────────────────────────────────────────── */

export type ResortMove<T> = { item: T; from: Category; to: Category }
/** A household correction that disagrees with what Larder would choose. */
export type Disagreement<R> = { rule: R; ruleSays: Category; larderSays: Category }

/**
 * Items whose aisle no longer matches what Larder (plus the household's own
 * corrections) would choose. Never moves anything INTO Other: if the catalog
 * has no opinion, whatever someone picked stays.
 *
 * `ignoring` lists rules to set aside (corrections being undone), so their
 * items fall back to the catalog.
 */
export function planResort<T extends { name: string; category: string | null }, R extends CategoryRule>(
  items: readonly T[],
  rules: readonly R[],
  ignoring: ReadonlySet<R> = new Set(),
): ResortMove<T>[] {
  const active = ignoring.size > 0 ? rules.filter((r) => !ignoring.has(r)) : rules
  const moves: ResortMove<T>[] = []
  for (const item of items) {
    const to = categorise(item.name, active)
    const from = toCategory(item.category)
    if (to !== 'Other' && to !== from) moves.push({ item, from, to })
  }
  return moves
}

/** Corrections whose aisle differs from the catalog's own (confident) answer. */
export function ruleDisagreements<R extends CategoryRule>(rules: readonly R[]): Disagreement<R>[] {
  const out: Disagreement<R>[] = []
  for (const rule of rules) {
    const larderSays = classify(rule.keyword)
    const ruleSays = toCategory(rule.category)
    if (larderSays !== 'Other' && larderSays !== ruleSays) out.push({ rule, ruleSays, larderSays })
  }
  return out
}

/** Narrow a free-text column value from the database back to a Category. */
export function toCategory(value: string | null): Category {
  if (value === null) return DEFAULT_CATEGORY
  return (CATEGORIES as readonly string[]).includes(value) ? (value as Category) : DEFAULT_CATEGORY
}
