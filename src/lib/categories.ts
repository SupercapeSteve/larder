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
  classify,
  tokenize,
  type Category,
} from '../../supabase/functions/_shared/catalog.ts'

export { CATEGORIES, DEFAULT_CATEGORY, type Category }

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
  Other: 15,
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
  if (rules.length > 0) {
    const words = ` ${tokenize(name).join(' ')} `
    let best: { length: number; category: Category } | null = null
    for (const rule of rules) {
      const keyword = tokenize(rule.keyword).join(' ')
      if (keyword.length === 0 || !words.includes(` ${keyword} `)) continue
      if (!best || keyword.length > best.length) {
        best = { length: keyword.length, category: toCategory(rule.category) }
      }
    }
    if (best) return best.category
  }
  return classify(name)
}

/** Narrow a free-text column value from the database back to a Category. */
export function toCategory(value: string | null): Category {
  if (value === null) return DEFAULT_CATEGORY
  return (CATEGORIES as readonly string[]).includes(value) ? (value as Category) : DEFAULT_CATEGORY
}
