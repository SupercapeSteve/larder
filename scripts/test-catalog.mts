import { readFileSync, readdirSync } from 'node:fs'
import { CATALOG_SIZE, UNKNOWN_EXTRA_CATEGORIES, classify, matchListName, requestedList, splitForWhom, splitItems, stripRequest } from '../supabase/functions/_shared/catalog.ts'
import { LIST_TEMPLATES } from '../src/lib/listTemplates.ts'
const cases: Array<[string, string]> = [
  ['shampoo','Health'],['ham','Deli'],['eggplant','Produce'],['eggs','Dairy'],['chocolate milk','Dairy'],
  ['milk chocolate','Snacks'],['peanut butter','Pantry'],['butter','Dairy'],['frozen peas','Frozen'],
  ['peas','Produce'],['chickpeas','Pantry'],['tin of tomatoes','Pantry'],['tomatoes','Produce'],
  ['can of coke','Drinks'],['corn chips','Snacks'],['popcorn','Snacks'],['coconut milk','Pantry'],
  ['almond milk','Dairy'],['chicken stock','Pantry'],['chicken thighs','Meat'],['chicken nuggets','Frozen'],
  ['banana bread','Bakery'],['bannana','Produce'],['brocoli','Produce'],['avacado','Produce'],
  ['parmasan','Dairy'],['toilet paper','Household'],['paper towels','Household'],['dog food','Pets'],
  ['baby wipes','Baby'],['dish soap','Household'],['hand soap','Health'],['spring rolls','Frozen'],
  ['sausage rolls','Bakery'],['bread rolls','Bakery'],['fish fingers','Frozen'],['fish sauce','Pantry'],
  ['smoked salmon','Seafood'],['ice cream','Frozen'],['sour cream','Dairy'],['ginger beer','Drinks'],
  ['beer','Alcohol'],['salt and vinegar chips','Snacks'],['potato salad','Deli'],['2 loaves of bread','Bakery'],
  ['500g beef mince','Meat'],['Weet-Bix','Pantry'],['Tim Tams','Snacks'],['olive oil','Pantry'],
  ['olives','Deli'],['berries','Produce'],['frozen berries','Frozen'],['dried apricots','Pantry'],
  ['red onion','Produce'],['garlic bread','Bakery'],['green beans','Produce'],['baked beans','Pantry'],
  ['cat litter','Pets'],['vitamin c','Health'],['dishwasher tablets','Household'],['jalapeños','Produce'],
  ['crème fraîche','Dairy'],['bell peppers','Produce'],['black pepper','Pantry'],['tea bags','Drinks'],
  ['oat milk','Dairy'],['rolled oats','Pantry'],['pizza','Frozen'],['pizza base','Bakery'],['widget','Other'],
  // General shopping, and the grocery words that must not be pulled into it.
  ['apple','Produce'],['apple watch','Electronics'],['mouse','Electronics'],['mouse trap','Household'],
  ['tablets','Health'],['iron tablets','Health'],['ipad','Electronics'],['chips','Snacks'],['rings','Jewellery'],
  ['onion rings','Frozen'],['burger rings','Snacks'],['squid rings','Seafood'],['earrings','Jewellery'],
  ['necklace','Jewellery'],['watch','Jewellery'],['notebook','Office & School'],['notebooks','Office & School'],
  ['laptop','Electronics'],['laptp','Electronics'],['pens','Office & School'],['pencils','Office & School'],
  ['printer ink','Electronics'],['airpods','Electronics'],['phone charger','Electronics'],['stapler','Office & School'],
  ['glue sticks','Office & School'],['sticky tape','Office & School'],['A4 paper','Office & School'],
  ['birthday card','Party & Gifts'],['wrapping paper','Party & Gifts'],['balloons','Party & Gifts'],
  ['baking paper','Household'],['rice paper','Pantry'],['socks','Clothing'],['shoes','Clothing'],
  ['running shoes','Clothing'],['rubber gloves','Household'],['gloves','Clothing'],['hoodie','Clothing'],
  ['hair ties','Health'],['frying pan','Home & Kitchen'],['pancake mix','Pantry'],['kettle chips','Snacks'],
  ['kettle','Home & Kitchen'],['tea towel','Home & Kitchen'],['puff pastry sheets','Frozen'],
  ['lasagne sheets','Pantry'],['bed sheets','Home & Kitchen'],['batteries','Household'],['light bulbs','Household'],
  ['lego','Toys & Games'],['board game','Toys & Games'],['book','Books & Media'],['cookbook','Books & Media'],
  ['tent','Sports & Outdoors'],['potting mix','Garden'],['hose','Garden'],['pot plant','Garden'],
  ['drill bits','Hardware'],['screws','Hardware'],['nails','Hardware'],['nail polish','Beauty'],
  ['makeup','Beauty'],['perfume','Beauty'],['shampoo','Health'],['motor oil','Auto'],['wiper blades','Auto'],
  ['ice pack','Sports & Outdoors'],['ice','Frozen'],['cooler','Alcohol'],['cooler box','Sports & Outdoors'],
  ['mint','Produce'],['pepper','Produce'],['block of cheese','Dairy'],['cheese block','Dairy'],
  ['chocolate block','Snacks'],['yoghurt pots','Dairy'],['bow tie pasta','Pantry'],['coffee','Drinks'],
  ['sesame seeds','Pantry'],['seeds','Garden'],['bbq sauce','Pantry'],['hand wash refill','Health'],
]
// Every template suggestion must land somewhere specific, never in Other.
const EXPECT: Record<string, string> = {
  'School shoes': 'Clothing', 'Book covering': 'Office & School', 'Printer paper': 'Office & School',
  'Stocking fillers': 'Party & Gifts', 'Bubble wrap': 'Household', 'Moving boxes': 'Household',
  'Baby bottles': 'Baby', 'Onesies': 'Baby', 'Swaddles': 'Baby', 'Car seat': 'Baby', 'Toiletry bag': 'Health',
  'Paper cups': 'Party & Gifts', 'Paper plates': 'Party & Gifts', 'Birthday candles': 'Party & Gifts',
}
for (const t of LIST_TEMPLATES) for (const s of t.suggestions) cases.push([s, EXPECT[s] ?? '!Other'])
// Bulk cases that came with the extension phrase files.
const caseDir = new URL('./catalog-cases/', import.meta.url)
for (const file of readdirSync(caseDir).filter((f) => f.endsWith('.json')).sort()) {
  for (const pair of JSON.parse(readFileSync(new URL(file, caseDir), 'utf8')) as Array<[string, string]>) cases.push(pair)
}
// Compound words written either way.
cases.push(['tooth brush', 'Health'], ['toothbrush', 'Health'], ['dishsoap', 'Household'], ['weetbix', 'Pantry'])
if (UNKNOWN_EXTRA_CATEGORIES.length > 0) { console.log('UNKNOWN CATEGORIES', UNKNOWN_EXTRA_CATEGORIES); process.exitCode = 1 }
console.log(`catalog knows ${CATALOG_SIZE} phrases`)
let fail = 0
for (const [name, want] of cases) { const got = classify(name); if (want === '!Other' ? got === 'Other' : got !== want) { fail++; console.log('FAIL', name, '->', got, 'want', want) } }
console.log(`${cases.length - fail}/${cases.length} pass`)
for (const t of ['milk, eggs and two loaves of bread','salt and vinegar chips and mac and cheese','bananas & apples plus yoghurt','milk\neggs']) console.log(JSON.stringify(splitItems(t)))
for (const t of ['can you add milk and eggs to the shopping list please','Add bread to Larder','we need toilet paper','we\'re out of coffee','Milk.','put 2 avocados on the list thanks','add a stapler to the office supplies list','add wrapping paper to our christmas list please']) console.log(JSON.stringify(stripRequest(t)))

// Named lists for Siri: which one was asked for, and which of ours it means.
const lists = [{ name: 'Office supplies' }, { name: 'Christmas' }, { name: 'Taco night' }, { name: 'Birthday – Mia' }, { name: 'Back to school' }]
const listCases: Array<[string, string | null]> = [
  ['add a stapler to the office supplies list', 'Office supplies'],
  ['add a stapler to the office list', 'Office supplies'],
  ['add wrapping paper to our christmas list please', 'Christmas'],
  ['put tortillas on the taco night list', 'Taco night'],
  ['add pens to the back to school list', 'Back to school'],
  ['add a card to the chrismas list', 'Christmas'],
  ['add milk to the shopping list', null],
  ['add milk to the list', null],
  ['add milk to my grocery list', null],
  ['add milk', null],
  ['add rope to the camping list', null],
]
let listFail = 0
for (const [said, want] of listCases) {
  const spoken = requestedList(said)
  const got = spoken ? (matchListName(spoken, lists)?.name ?? null) : null
  if (got !== want) { listFail++; console.log('LIST FAIL', said, '->', spoken, '->', got, 'want', want) }
}
if (requestedList('add rope to the camping list') !== 'camping') { listFail++; console.log('LIST FAIL camping not heard') }
console.log(`${listCases.length + 1 - listFail}/${listCases.length + 1} named-list cases pass`)
if (fail + listFail > 0) process.exitCode = 1

// Siri: "for <name>" only when the household knows the name.
const known = ['Mia', 'Dad', 'Nicolas']
const forCases: Array<[string, string, string | null]> = [
  ['a book for Mia', 'a book', 'Mia'],
  ['lego for mia', 'lego', 'Mia'],
  ['socks for my dad', 'socks', 'Dad'],
  ['chips for the party', 'chips for the party', null],
  ['food for the dog', 'food for the dog', null],
  ['a present for Sam', 'a present for Sam', null],
  ['milk', 'milk', null],
]
let forFail = 0
for (const [said, name, who] of forCases) {
  const got = splitForWhom(said, known)
  if (got.name !== name || got.forWhom !== who) { forFail++; console.log('FOR FAIL', said, JSON.stringify(got)) }
}
// Together with a named list: "add a book for Mia to the Christmas list".
{
  const said = 'add a book for Mia to the christmas list'
  const item = splitForWhom(splitItems(stripRequest(said))[0], known)
  const list = matchListName(requestedList(said) ?? '', lists)?.name
  if (item.name !== 'a book' || item.forWhom !== 'Mia' || list !== 'Christmas') { forFail++; console.log('FOR+LIST FAIL', JSON.stringify(item), list) }
}
console.log(`${forCases.length + 1 - forFail}/${forCases.length + 1} for-whom cases pass`)
if (forFail > 0) process.exitCode = 1
