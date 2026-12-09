import { classify, splitItems, stripRequest } from '../supabase/functions/_shared/catalog.ts'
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
]
let fail = 0
for (const [name, want] of cases) { const got = classify(name); if (got !== want) { fail++; console.log('FAIL', name, '->', got, 'want', want) } }
console.log(`${cases.length - fail}/${cases.length} pass`)
for (const t of ['milk, eggs and two loaves of bread','salt and vinegar chips and mac and cheese','bananas & apples plus yoghurt','milk\neggs']) console.log(JSON.stringify(splitItems(t)))
for (const t of ['can you add milk and eggs to the shopping list please','Add bread to Larder','we need toilet paper','we\'re out of coffee','Milk.','put 2 avocados on the list thanks']) console.log(JSON.stringify(stripRequest(t)))
