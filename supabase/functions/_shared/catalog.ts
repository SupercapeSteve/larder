/**
 * Larder's item catalog: what an item is, and which aisle it lives in.
 *
 * Shared verbatim by the web app (src/lib/categories.ts) and the Siri edge
 * function, so an item lands in the same aisle however it was added. Pure
 * TypeScript, importing only its sibling phrase files (catalog-food.ts,
 * catalog-shopping.ts) with explicit .ts paths, so it runs under Vite and Deno.
 *
 * How classification works:
 *  1. Normalise: lower-case, strip accents and punctuation, singularise each
 *     word ("tomatoes" → "tomato", "berries" → "berry").
 *  2. Match whole words and phrases, never substrings, so "shampoo" is not ham
 *     and "eggplant" is not eggs.
 *  3. The longest phrase wins ("peanut butter" beats "butter"). Between equally
 *     long matches the later one wins, because English puts the head noun last:
 *     "chocolate milk" is milk, "milk chocolate" is chocolate.
 *  4. Modifiers override: "frozen" anything is Frozen, "canned"/"tinned" meat,
 *     fish or veg is Pantry, "dried" produce is Pantry.
 *  5. No match: try the words joined or split ("tooth brush" / "toothbrush",
 *     "dishsoap" / "dish soap"), then tolerate a typo ("bannana", "brocoli").
 */

import { MORE_FOOD } from './catalog-food.ts'
import { MORE_SHOPPING } from './catalog-shopping.ts'

export const CATEGORIES = [
  'Produce',
  'Bakery',
  'Deli',
  'Dairy',
  'Meat',
  'Seafood',
  'Frozen',
  'Pantry',
  'Snacks',
  'Drinks',
  'Alcohol',
  'Health',
  'Baby',
  'Pets',
  'Household',
  'Beauty',
  'Home & Kitchen',
  'Electronics',
  'Office & School',
  'Clothing',
  'Jewellery',
  'Toys & Games',
  'Books & Media',
  'Party & Gifts',
  'Sports & Outdoors',
  'Garden',
  'Hardware',
  'Auto',
  'Other',
] as const

export type Category = (typeof CATEGORIES)[number]

export const DEFAULT_CATEGORY: Category = 'Other'

/** The food and everyday aisles; everything after these is general shopping. */
export const GROCERY_CATEGORIES: readonly Category[] = [
  'Produce', 'Bakery', 'Deli', 'Dairy', 'Meat', 'Seafood', 'Frozen', 'Pantry', 'Snacks', 'Drinks',
  'Alcohol', 'Health', 'Baby', 'Pets', 'Household',
]

export function isGrocery(category: Category): boolean {
  return GROCERY_CATEGORIES.includes(category)
}

/* ── Normalisation ────────────────────────────────────────────────────────── */

/** Lower-case, accent-free, punctuation-free, single-spaced. */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Words that end in "s" but are already singular (or have no singular). */
const NO_SINGULAR = new Set([
  'hummus', 'houmous', 'asparagus', 'couscous', 'molasses', 'swiss', 'brussels', 'citrus',
  'octopus', 'haggis', 'floss', 'glass', 'grass', 'cress', 'watercress', 'bass', 'lens',
  'christmas', 'grits', 'scissors', 'tongs', 'pants', 'jeans', 'news', 'gas', 'yes', 'plus',
  'hibiscus', 'cactus', 'lotus', 'mucus', 'jus', 'this', 'was', 'has', 'does', 'always',
  'tweezers',
])

const IRREGULAR: Record<string, string> = {
  leaves: 'leaf', loaves: 'loaf', knives: 'knife', halves: 'half', calves: 'calf',
  geese: 'goose', mice: 'mouse', teeth: 'tooth', feet: 'foot', children: 'child',
  potatoes: 'potato', tomatoes: 'tomato', mangoes: 'mango', avocadoes: 'avocado',
  avocados: 'avocado', mangos: 'mango', tomatos: 'tomato', potatos: 'potato',
  cookies: 'cookie', brownies: 'brownie', pies: 'pie', smoothies: 'smoothie',
  veggies: 'veggie', goodies: 'goodie', movies: 'movie', zucchinis: 'zucchini',
  tacos: 'taco', burritos: 'burrito', nachos: 'nacho', echoes: 'echo', heroes: 'hero',
  shoes: 'shoe', toes: 'toe', sloes: 'sloe', dominoes: 'domino', anchovies: 'anchovy',
  wolves: 'wolf', shelves: 'shelf', scarves: 'scarf', lives: 'life', wives: 'wife',
  chives: 'chive', olives: 'olive', cloves: 'clove', sieves: 'sieve', gloves: 'glove',
  stoves: 'stove', grooves: 'groove', rookies: 'rookie', budgies: 'budgie',
  hotdogs: 'hotdog', cheerios: 'cheerio', oreos: 'oreo', doritos: 'dorito', pringles: 'pringle',
  bikkies: 'bikkie', lollies: 'lolly', sweeties: 'sweetie', beanies: 'beanie',
  quiches: 'quiche', panini: 'panini', rotis: 'roti', naans: 'naan', bagels: 'bagel',
  menus: 'menu', tofus: 'tofu', kombuchas: 'kombucha', pastries: 'pastry', ravioli: 'ravioli',
}

/** "berries" → "berry", "peaches" → "peach", "eggs" → "egg". */
export function singular(word: string): string {
  if (word.length <= 3 || NO_SINGULAR.has(word)) return word
  const irregular = IRREGULAR[word]
  if (irregular) return irregular
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`
  if (/(ches|shes|xes|zzes|sses)$/.test(word)) return word.slice(0, -2)
  if (word.endsWith('oes')) return word.slice(0, -2)
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1)
  return word
}

/** Normalised, singularised words. */
export function tokenize(value: string): string[] {
  const text = normalize(value)
  if (text.length === 0) return []
  return text.split(' ').map(singular)
}

/* ── The catalog ──────────────────────────────────────────────────────────── *
 * Written in whatever form reads naturally; every entry goes through the same
 * normalise + singularise pass as the item name, so "eggs" and "egg" are one
 * entry. Multi-word entries exist mostly to beat a shorter, wrong match.
 * ─────────────────────────────────────────────────────────────────────────── */

const CATALOG: Record<Exclude<Category, 'Other'>, readonly string[]> = {
  Produce: [
    // Fruit
    'apple', 'granny smith', 'pink lady', 'royal gala', 'fuji apple', 'banana', 'pear', 'nashi',
    'orange', 'navel orange', 'blood orange', 'mandarin', 'clementine', 'tangerine', 'satsuma',
    'lemon', 'lime', 'grapefruit', 'grape', 'strawberry', 'blueberry', 'raspberry', 'blackberry',
    'boysenberry', 'cranberry', 'gooseberry', 'berry', 'mixed berry', 'cherry', 'peach',
    'nectarine', 'plum', 'apricot', 'mango', 'pineapple', 'kiwi', 'kiwifruit', 'gold kiwi',
    'melon', 'watermelon', 'rockmelon', 'cantaloupe', 'honeydew', 'papaya', 'pawpaw',
    'passionfruit', 'passion fruit', 'pomegranate', 'fig', 'date', 'medjool date', 'coconut',
    'lychee', 'persimmon', 'feijoa', 'tamarillo', 'rhubarb', 'guava', 'dragon fruit',
    'jackfruit', 'starfruit', 'quince', 'kumquat', 'avocado', 'fruit', 'fruit salad',
    // Veg
    'potato', 'baby potato', 'agria', 'sweet potato', 'kumara', 'yam', 'onion', 'red onion',
    'brown onion', 'white onion', 'spring onion', 'green onion', 'scallion', 'shallot', 'leek',
    'garlic', 'ginger', 'turmeric root', 'carrot', 'celery', 'celeriac', 'cucumber',
    'telegraph cucumber', 'lebanese cucumber', 'zucchini', 'courgette', 'eggplant', 'aubergine',
    'capsicum', 'bell pepper', 'red pepper', 'green pepper', 'yellow pepper', 'pepper', 'chilli',
    'chili', 'jalapeno', 'tomato', 'cherry tomato', 'roma tomato', 'truss tomato', 'lettuce',
    'iceberg', 'cos lettuce', 'romaine', 'butter lettuce', 'mesclun', 'salad mix', 'salad leaf',
    'baby spinach', 'spinach', 'silverbeet', 'chard', 'kale', 'rocket', 'arugula', 'watercress',
    'cabbage', 'red cabbage', 'savoy', 'wombok', 'napa cabbage', 'bok choy', 'pak choy',
    'choy sum', 'gai lan', 'broccoli', 'broccolini', 'cauliflower', 'brussels sprout',
    'brussel sprout', 'sprout', 'bean sprout', 'alfalfa', 'microgreen', 'asparagus', 'corn',
    'sweetcorn', 'corn on the cob', 'mushroom', 'button mushroom', 'portobello', 'shiitake',
    'enoki', 'green bean', 'runner bean', 'snow pea', 'sugar snap', 'snap pea', 'pea',
    'beetroot', 'beet', 'radish', 'daikon', 'turnip', 'swede', 'parsnip', 'artichoke',
    'fennel', 'okra', 'pumpkin', 'butternut', 'butternut squash', 'squash', 'marrow',
    'salad', 'coleslaw mix', 'stir fry mix', 'veg', 'vegetable', 'veggie', 'lemongrass',
    // Fresh herbs
    'basil', 'coriander', 'cilantro', 'parsley', 'flat leaf parsley', 'mint', 'rosemary',
    'thyme', 'dill', 'chive', 'sage', 'tarragon', 'oregano bunch', 'herb', 'fresh herb',
    'kaffir lime leaf', 'curry leaf', 'bay leaf fresh',
  ],
  Bakery: [
    'bread', 'loaf', 'white bread', 'wholemeal', 'wholemeal bread', 'whole wheat bread',
    'multigrain', 'sourdough', 'rye bread', 'rye', 'roll', 'bread roll', 'dinner roll', 'bun',
    'burger bun', 'hot dog bun', 'brioche', 'baguette', 'french stick', 'ciabatta', 'focaccia',
    'turkish bread', 'pita', 'pitta', 'naan', 'roti', 'wrap', 'tortilla', 'flatbread',
    'lavash', 'bagel', 'croissant', 'pain au chocolat', 'danish', 'muffin', 'english muffin',
    'crumpet', 'pikelet', 'scone', 'donut', 'doughnut', 'cake', 'cupcake', 'mud cake',
    'sponge cake', 'cheesecake', 'carrot cake', 'banana bread', 'brownie', 'slice', 'tart',
    'pie', 'apple pie', 'mince pie', 'sausage roll', 'pastry', 'eclair', 'macaron',
    'hot cross bun', 'fruit loaf', 'raisin toast', 'garlic bread', 'pizza base', 'taco shell',
    'gluten free bread', 'toast', 'baked good', 'panettone', 'stollen', 'challah', 'pretzel roll',
  ],
  Deli: [
    'ham', 'leg ham', 'shaved ham', 'salami', 'prosciutto', 'pastrami', 'chorizo', 'pepperoni',
    'mortadella', 'pancetta', 'cured meat', 'cold meat', 'luncheon', 'devon', 'polony',
    'olive', 'kalamata', 'hummus', 'houmous', 'dip', 'tzatziki', 'guacamole', 'baba ganoush',
    'pate', 'antipasto', 'sun dried tomato', 'sundried tomato', 'semi dried tomato',
    'marinated artichoke', 'coleslaw', 'potato salad', 'pasta salad', 'chicken salad',
    'quiche', 'sushi', 'rotisserie chicken', 'roast chicken', 'bbq chicken', 'cooked chicken',
    'tofu', 'tempeh', 'falafel', 'dolma', 'stuffed pepper', 'fresh pasta', 'gnocchi',
    'tortellini', 'ravioli', 'fresh pesto', 'brie', 'camembert', 'blue cheese', 'gorgonzola',
    'manchego', 'gruyere', 'goat cheese', 'goats cheese', 'cheese platter', 'deli',
  ],
  Dairy: [
    'milk', 'full cream milk', 'whole milk', 'trim milk', 'skim milk', 'low fat milk',
    'lite milk', 'lactose free milk', 'a2 milk', 'oat milk', 'almond milk', 'soy milk',
    'rice milk', 'cashew milk', 'chocolate milk', 'flavoured milk', 'milkshake', 'buttermilk',
    'cream', 'thickened cream', 'double cream', 'single cream', 'whipping cream',
    'heavy cream', 'sour cream', 'creme fraiche', 'clotted cream', 'whipped cream',
    'butter', 'salted butter', 'unsalted butter', 'margarine', 'spread', 'olivio',
    'cheese', 'cheddar', 'tasty cheese', 'colby', 'edam', 'gouda', 'swiss cheese', 'mozzarella',
    'parmesan', 'parmigiano', 'pecorino', 'feta', 'halloumi', 'ricotta', 'cottage cheese',
    'cream cheese', 'philadelphia', 'mascarpone', 'grated cheese', 'sliced cheese',
    'cheese slice', 'string cheese', 'yogurt', 'yoghurt', 'greek yogurt', 'kefir', 'skyr',
    'dairy dessert', 'custard', 'yoghurt pot', 'yogurt pot', 'egg', 'free range egg', 'dozen egg', 'egg white',
  ],
  Meat: [
    'beef', 'steak', 'scotch fillet', 'sirloin', 'rump', 'eye fillet', 'porterhouse',
    't bone', 'ribeye', 'rib eye', 'mince', 'beef mince', 'ground beef', 'stewing steak',
    'chuck', 'brisket', 'corned beef', 'silverside', 'roast beef', 'beef roast', 'veal',
    'pork', 'pork chop', 'pork belly', 'pork loin', 'pork shoulder', 'pork mince',
    'pulled pork', 'spare rib', 'rib', 'ribs', 'bacon', 'streaky bacon', 'middle bacon',
    'lamb', 'lamb chop', 'lamb shank', 'lamb leg', 'leg of lamb', 'lamb rack', 'lamb mince',
    'mutton', 'goat', 'venison', 'chicken', 'chicken breast', 'chicken thigh',
    'chicken drumstick', 'chicken wing', 'chicken mince', 'whole chicken', 'chicken tender',
    'drumstick', 'thigh', 'turkey', 'turkey breast', 'duck', 'quail', 'sausage', 'snarler',
    'banger', 'bratwurst', 'kransky', 'frankfurter', 'hot dog', 'hotdog', 'saveloy',
    'cheerio', 'meatball', 'burger patty', 'patty', 'hamburger', 'schnitzel', 'kebab',
    'skewer', 'chop', 'cutlet', 'roast', 'meat', 'offal', 'liver', 'kidney', 'oxtail',
    'cocktail sausage', 'chipolata',
  ],
  Seafood: [
    'fish', 'fish fillet', 'white fish', 'salmon', 'salmon fillet', 'smoked salmon',
    'tuna steak', 'tuna', 'cod', 'haddock', 'hake', 'hoki', 'tarakihi', 'snapper', 'gurnard',
    'terakihi', 'blue cod', 'barramundi', 'flathead', 'whiting', 'dory', 'john dory',
    'tilapia', 'basa', 'trout', 'mackerel', 'kingfish', 'swordfish', 'mahi mahi', 'halibut',
    'sole', 'sea bass', 'prawn', 'shrimp', 'king prawn', 'crab', 'crayfish', 'lobster',
    'mussel', 'green lipped mussel', 'oyster', 'scallop', 'clam', 'pipi', 'cockle', 'paua',
    'squid', 'calamari', 'octopus', 'seafood', 'seafood mix', 'marinara mix', 'roe',
    'kipper', 'smoked fish', 'fish cake', 'squid ring', 'calamari ring',
  ],
  Frozen: [
    'ice cream', 'icecream', 'gelato', 'sorbet', 'frozen yogurt', 'ice block', 'ice pop',
    'popsicle', 'ice lolly', 'magnum', 'cornetto', 'ice', 'ice cube', 'bag of ice',
    'fish finger', 'fish stick', 'crumbed fish', 'battered fish', 'chicken nugget', 'nugget',
    'chicken strip', 'oven chip', 'hot chip', 'frozen chip', 'fries', 'french fries',
    'wedges', 'potato wedge', 'hash brown', 'tater tot', 'pizza', 'frozen pizza', 'pie',
    'meat pie', 'mince pie frozen', 'dumpling', 'gyoza', 'wonton', 'spring roll',
    'samosa', 'frozen meal', 'ready meal', 'tv dinner', 'lasagne', 'lasagna', 'edamame',
    'mixed veg', 'mixed vegetable', 'frozen vegetable', 'frozen berry', 'frozen fruit',
    'waffle', 'frozen waffle', 'pastry sheet', 'puff pastry', 'filo', 'shortcrust',
    'garlic bread frozen', 'frozen pea', 'frozen corn', 'frozen spinach', 'ice cream cone',
    'cheesecake frozen', 'pavlova', 'frozen dessert', 'onion ring',
  ],
  Pantry: [
    // Staples
    'flour', 'plain flour', 'self raising flour', 'bread flour', 'cornflour', 'cornstarch',
    'sugar', 'brown sugar', 'caster sugar', 'icing sugar', 'raw sugar', 'sweetener',
    'stevia', 'salt', 'sea salt', 'rock salt', 'black pepper', 'white pepper',
    'ground pepper', 'peppercorn', 'pepper grinder', 'rice', 'basmati', 'jasmine rice',
    'brown rice', 'arborio', 'sushi rice', 'pasta', 'spaghetti', 'penne', 'fusilli',
    'macaroni', 'linguine', 'fettuccine', 'tagliatelle', 'lasagne sheet', 'orzo', 'noodle',
    'egg noodle', 'rice noodle', 'udon', 'soba', 'ramen', 'instant noodle', 'two minute noodle',
    'mi goreng', 'vermicelli', 'quinoa', 'couscous', 'bulgur', 'polenta', 'semolina',
    'barley', 'lentil', 'red lentil', 'chickpea', 'split pea', 'bean', 'baked bean',
    'kidney bean', 'black bean', 'cannellini', 'butter bean', 'borlotti', 'refried bean',
    // Breakfast
    'cereal', 'oat', 'oats', 'rolled oat', 'porridge', 'muesli', 'granola', 'cornflake',
    'corn flake', 'weetbix', 'weet bix', 'weetabix', 'rice bubble', 'rice krispie', 'nutrigrain',
    'special k', 'cheerios cereal', 'coco pop', 'just right',
    // Spreads & sweet
    'peanut butter', 'almond butter', 'nut butter', 'jam', 'jelly', 'marmalade', 'honey',
    'maple syrup', 'golden syrup', 'treacle', 'molasses', 'nutella', 'vegemite', 'marmite',
    'lemon curd', 'biscoff spread', 'tahini',
    // Sauces & condiments
    'sauce', 'tomato sauce', 'ketchup', 'bbq sauce', 'barbecue sauce', 'soy sauce',
    'fish sauce', 'oyster sauce', 'hoisin', 'sweet chilli sauce', 'sriracha', 'hot sauce',
    'tabasco', 'worcestershire', 'mayo', 'mayonnaise', 'aioli', 'mustard', 'dijon',
    'relish', 'chutney', 'pickle', 'gherkin', 'caper', 'salad dressing', 'dressing',
    'vinaigrette', 'pesto', 'pasta sauce', 'passata', 'tomato paste', 'tomato puree',
    'chopped tomato', 'diced tomato', 'crushed tomato', 'curry paste', 'curry sauce',
    'simmer sauce', 'stir fry sauce', 'teriyaki', 'gravy', 'gravy mix', 'stock', 'stock cube',
    'chicken stock', 'beef stock', 'vegetable stock', 'broth', 'bone broth', 'bouillon',
    'soup', 'chicken soup', 'tomato soup', 'salsa', 'taco seasoning', 'taco kit',
    'burrito kit', 'mint sauce', 'apple sauce', 'cranberry sauce', 'horseradish', 'wasabi',
    'miso', 'coconut milk', 'coconut cream', 'evaporated milk', 'condensed milk',
    'powdered milk', 'milk powder', 'lemon juice', 'lime juice',
    // Oils & vinegars
    'oil', 'olive oil', 'extra virgin olive oil', 'vegetable oil', 'canola oil',
    'sunflower oil', 'coconut oil', 'sesame oil', 'rice bran oil', 'cooking spray',
    'avocado oil', 'ghee', 'vinegar', 'balsamic', 'white vinegar', 'apple cider vinegar',
    'malt vinegar', 'rice vinegar', 'red wine vinegar', 'sherry vinegar',
    // Baking
    'baking powder', 'baking soda', 'bicarb', 'bicarbonate of soda', 'yeast', 'vanilla',
    'vanilla essence', 'vanilla extract', 'cocoa', 'cocoa powder', 'chocolate chip',
    'cooking chocolate', 'dark chocolate chip', 'gelatine', 'gelatin', 'cream of tartar',
    'food colouring', 'sprinkle', 'hundreds and thousands', 'icing', 'desiccated coconut',
    'shredded coconut', 'custard powder', 'cake mix', 'pancake mix', 'breadcrumb', 'panko',
    'stuffing', 'ground almond', 'almond meal',
    // Herbs & spices (dried)
    'spice', 'cumin', 'paprika', 'smoked paprika', 'cinnamon', 'nutmeg', 'oregano', 'dried oregano',
    'dried basil', 'dried thyme', 'mixed herb', 'italian herb', 'chilli flake', 'chili flake',
    'chilli powder', 'cayenne', 'curry powder', 'garam masala', 'turmeric', 'ground ginger',
    'garlic powder', 'onion powder', 'coriander seed', 'ground coriander', 'clove',
    'cardamom', 'star anise', 'bay leaf', 'allspice', 'five spice', 'sesame seed', 'chia',
    'chia seed', 'flaxseed', 'linseed', 'pumpkin seed', 'sunflower seed', 'mixed spice',
    'seasoning', 'stock powder', 'msg',
    // Tins & jars
    'canned', 'tinned', 'tin', 'can', 'canned tuna', 'tinned tuna', 'tuna can', 'sardine',
    'anchovy', 'spam', 'canned fruit', 'peach slice', 'tinned peach', 'beetroot can',
    'canned corn', 'creamed corn', 'water chestnut', 'bamboo shoot', 'artichoke heart',
    'olive jar', 'rice paper', 'bow tie pasta', 'farfalle', 'pineapple ring', 'dried fruit', 'sultana', 'currant', 'dried apricot', 'prune', 'dried cranberry',
  ],
  Snacks: [
    'chip', 'chips', 'crisp', 'crisps', 'potato chip', 'corn chip', 'tortilla chip',
    'nacho', 'doritos', 'dorito', 'pringle', 'pringles', 'twisties', 'cheezel', 'burger rings',
    'kettle chip', 'salt and vinegar chip', 'popcorn', 'pretzel', 'cracker', 'rice cracker',
    'water cracker', 'jatz', 'cruskit', 'vita weat', 'ritz', 'shapes', 'biscuit', 'bikkie',
    'cookie', 'digestive', 'tim tam', 'timtam', 'oreo', 'gingernut', 'shortbread', 'anzac',
    'chocolate', 'chocolate bar', 'milk chocolate', 'dark chocolate', 'white chocolate',
    'kitkat', 'kit kat', 'mars bar', 'snickers', 'twix', 'whittakers', 'cadbury', 'lindt',
    'freddo', 'pixie caramel', 'lolly', 'lollies', 'candy', 'sweets', 'gummy', 'gummie',
    'jelly bean', 'jet plane', 'pineapple lump', 'licorice', 'liquorice', 'marshmallow',
    'mint', 'mints', 'chewing gum', 'gum', 'nut', 'mixed nut', 'peanut', 'cashew', 'almond',
    'walnut', 'pecan', 'pistachio', 'macadamia', 'hazelnut', 'brazil nut', 'trail mix',
    'scroggin', 'muesli bar', 'granola bar', 'protein bar', 'snack bar', 'nut bar', 'le snak',
    'roll up', 'fruit roll', 'raisin', 'jerky', 'biltong', 'seaweed snack', 'snack',
    'popcorn kernel', 'cheese ball', 'apple ring', 'bliss ball', 'energy ball', 'rice cake', 'corn thin',
  ],
  Drinks: [
    'water', 'bottled water', 'sparkling water', 'mineral water', 'soda water', 'tonic',
    'tonic water', 'coconut water', 'juice', 'orange juice', 'apple juice', 'oj',
    'cranberry juice', 'pineapple juice', 'tomato juice', 'smoothie', 'cordial', 'syrup',
    'lemonade', 'soft drink', 'fizzy', 'fizzy drink', 'soda', 'pop', 'coke', 'coca cola',
    'diet coke', 'coke zero', 'pepsi', 'sprite', 'fanta', 'l and p', 'lemon and paeroa',
    'ginger ale', 'ginger beer', 'root beer', 'iced tea', 'ice tea', 'kombucha',
    'energy drink', 'red bull', 'monster', 'v energy', 'sports drink', 'gatorade',
    'powerade', 'electrolyte', 'coffee', 'instant coffee', 'ground coffee', 'coffee bean',
    'coffee pod', 'nespresso', 'decaf', 'espresso', 'tea', 'tea bag', 'green tea',
    'black tea', 'herbal tea', 'chai', 'peppermint tea', 'earl grey', 'english breakfast',
    'hot chocolate', 'drinking chocolate', 'milo', 'ovaltine', 'horlicks', 'cold brew',
    'iced coffee', 'drink', 'beverage', 'mixer',
  ],
  Alcohol: [
    'beer', 'lager', 'ale', 'pale ale', 'ipa', 'stout', 'pilsner', 'craft beer', 'cider',
    'wine', 'red wine', 'white wine', 'rose', 'sauvignon blanc', 'chardonnay', 'pinot noir',
    'pinot gris', 'merlot', 'shiraz', 'cabernet', 'riesling', 'malbec', 'prosecco',
    'champagne', 'sparkling wine', 'bubbly', 'port', 'sherry', 'vermouth', 'vodka', 'gin',
    'rum', 'whisky', 'whiskey', 'bourbon', 'scotch', 'tequila', 'mezcal', 'brandy',
    'cognac', 'liqueur', 'baileys', 'kahlua', 'aperol', 'campari', 'sake', 'soju',
    'seltzer', 'hard seltzer', 'rtd', 'premix', 'cooler', 'booze', 'alcohol', 'cooking wine',
  ],
  Health: [
    'toiletry bag', 'toiletries bag',
    'shampoo', 'conditioner', 'body wash', 'shower gel', 'soap', 'hand soap', 'hand wash',
    'deodorant', 'antiperspirant', 'razor', 'razor blade', 'shaving cream', 'shaving gel',
    'aftershave', 'sunscreen', 'sunblock', 'moisturiser', 'moisturizer', 'lotion',
    'body lotion', 'face wash', 'cleanser', 'lip balm', 'chapstick', 'toothpaste',
    'toothbrush', 'floss', 'dental floss', 'mouthwash', 'tampon', 'pad', 'sanitary pad',
    'panty liner', 'menstrual', 'plaster', 'band aid', 'bandaid', 'bandage', 'first aid',
    'paracetamol', 'panadol', 'ibuprofen', 'nurofen', 'aspirin', 'pain relief',
    'painkiller', 'cold and flu', 'cough syrup', 'cough drop', 'lozenge', 'strepsils',
    'antihistamine', 'hayfever', 'allergy tablet', 'vitamin', 'multivitamin', 'vitamin c',
    'vitamin d', 'fish oil', 'probiotic', 'supplement', 'magnesium', 'zinc', 'iron tablet',
    'electrolyte tablet', 'hydrolyte', 'medicine', 'tablet', 'capsule', 'eye drop',
    'contact lens solution', 'cotton bud', 'cotton ball', 'cotton wool', 'q tip',
    'hair gel', 'hair spray', 'hairspray', 'hair tie', 'bobby pin',
    'hand sanitiser', 'hand sanitizer', 'condom', 'lube', 'pregnancy test', 'thermometer',
    'heat pack', 'insect repellent', 'bug spray', 'tissue', 'tissues', 'kleenex',
    'dry shampoo', 'tweezers', 'nappy cream',
  ],
  Baby: [
    'onesie', 'onesies', 'swaddle', 'muslin', 'muslin cloth', 'bib', 'pram', 'stroller', 'car seat', 'baby car seat',
    'bassinet', 'baby bath',
    'nappy', 'nappies', 'diaper', 'pull up', 'huggies', 'pampers', 'baby wipe', 'wet wipe',
    'formula', 'baby formula', 'infant formula', 'baby food', 'baby pouch', 'puree pouch',
    'baby cereal', 'rusk', 'teething', 'teething gel', 'dummy', 'pacifier', 'bottle teat',
    'baby bottle', 'sippy cup', 'baby shampoo', 'baby wash', 'baby oil', 'baby powder',
    'baby lotion', 'swim nappy', 'nappy bag', 'baby', 'toddler snack', 'bib',
  ],
  Pets: [
    'dog food', 'cat food', 'pet food', 'puppy food', 'kitten food', 'kibble', 'dog biscuit',
    'dog treat', 'cat treat', 'pet treat', 'dental stick', 'dentastix', 'rawhide', 'chew',
    'dog roll', 'cat litter', 'kitty litter', 'litter', 'poop bag', 'dog bag', 'whiskas',
    'fancy feast', 'felix', 'friskies', 'pedigree', 'purina', 'royal canin', 'hills science',
    'bird seed', 'birdseed', 'fish food', 'rabbit food', 'guinea pig food', 'hay', 'flea',
    'flea treatment', 'worming', 'wormer', 'pet', 'dog', 'cat', 'dog toy', 'cat toy',
  ],
  Household: [
    'bubble wrap', 'moving box', 'packing box', 'cardboard box', 'storage box', 'cleaning spray',
    'surface spray', 'multipurpose spray', 'spray and wipe',
    'toilet paper', 'toilet roll', 'loo roll', 'paper towel', 'kitchen roll', 'kitchen towel',
    'napkin', 'serviette', 'laundry powder', 'laundry liquid', 'laundry detergent',
    'washing powder', 'washing liquid', 'detergent', 'fabric softener', 'softener',
    'stain remover', 'napisan', 'bleach', 'janola', 'dishwasher tablet', 'dishwasher powder',
    'dishwashing liquid', 'dish soap', 'dishwash', 'washing up liquid', 'rinse aid',
    'finish', 'fairy liquid', 'sponge', 'scourer', 'steel wool', 'cloth', 'dish cloth',
    'chux', 'microfibre', 'mop', 'broom', 'bucket', 'rubber glove', 'cleaning glove', 'cleaner',
    'spray and wipe', 'surface spray', 'multipurpose cleaner', 'glass cleaner', 'windex',
    'toilet cleaner', 'bathroom cleaner', 'oven cleaner', 'disinfectant', 'dettol',
    'jif', 'cif', 'air freshener', 'febreze', 'bin bag', 'bin liner', 'rubbish bag',
    'garbage bag', 'trash bag', 'compost bag', 'cling film', 'cling wrap', 'glad wrap',
    'plastic wrap', 'foil', 'tin foil', 'aluminium foil', 'aluminum foil', 'baking paper',
    'parchment', 'greaseproof paper', 'wax paper', 'sandwich bag', 'ziplock', 'zip lock', 'freezer bag',
    'snap lock', 'container', 'lunch bag', 'battery', 'batteries', 'light bulb', 'bulb',
    'candle', 'match', 'matches', 'lighter', 'firelighter', 'charcoal', 'gas bottle',
    'insect spray', 'fly spray', 'mortein', 'mouse trap', 'rat trap', 'ant bait',
    'wipes', 'cleaning wipe', 'vacuum bag', 'shoe polish', 'peg', 'clothes peg',
    'hanger', 'washing',
  ],
  Beauty: [
    'makeup', 'make up', 'mascara', 'eyeliner', 'eye liner', 'eyeshadow', 'eye shadow',
    'lipstick', 'lip gloss', 'lip liner', 'foundation', 'concealer', 'bronzer', 'blush',
    'primer', 'setting spray', 'powder compact', 'brow pencil', 'makeup brush',
    'beauty blender', 'makeup remover', 'micellar water', 'nail polish', 'nail polish remover',
    'nail file', 'nail clipper', 'false nail', 'press on nail', 'false eyelash',
    'eyelash curler', 'perfume', 'cologne', 'eau de toilette', 'body spray', 'hair dye',
    'hair colour', 'hair color', 'hair mask', 'hair oil', 'hair serum', 'hair dryer',
    'hairdryer', 'hair straightener', 'straightener', 'curling iron', 'curling wand',
    'hair brush', 'hairbrush', 'comb', 'serum', 'face serum', 'face mask', 'sheet mask',
    'toner', 'retinol', 'night cream', 'eye cream', 'face cream', 'bath salt', 'bath bomb',
    'body scrub', 'body butter', 'essential oil', 'fake tan', 'self tanner', 'tanning lotion',
    'beauty', 'skincare', 'skin care', 'cosmetic',
  ],
  'Home & Kitchen': [
    'pan', 'frying pan', 'fry pan', 'saucepan', 'pot', 'stock pot', 'wok', 'dutch oven',
    'casserole dish', 'baking tray', 'baking dish', 'oven tray', 'muffin tin', 'cake tin',
    'mixing bowl', 'bowl', 'plate', 'dinner plate', 'side plate', 'mug', 'cup', 'teacup',
    'wine glass', 'tumbler', 'glass', 'jug', 'teapot', 'cutlery', 'knife', 'kitchen knife',
    'knife set', 'fork', 'spoon', 'teaspoon', 'tablespoon', 'chopping board', 'cutting board',
    'spatula', 'whisk', 'ladle', 'tongs', 'peeler', 'grater', 'can opener', 'tin opener',
    'bottle opener', 'corkscrew', 'colander', 'sieve', 'measuring cup', 'measuring spoon',
    'rolling pin', 'oven mitt', 'tea towel', 'apron', 'lunch box', 'lunchbox', 'drink bottle',
    'water bottle', 'thermos', 'travel mug', 'keep cup', 'storage container', 'tupperware',
    'kettle', 'toaster', 'blender', 'food processor', 'stand mixer', 'hand mixer', 'air fryer',
    'slow cooker', 'pressure cooker', 'instant pot', 'rice cooker', 'microwave',
    'coffee machine', 'coffee maker', 'espresso machine', 'coffee grinder', 'sandwich press',
    'waffle maker', 'towel', 'bath towel', 'hand towel', 'beach towel', 'face cloth',
    'bath mat', 'shower curtain', 'sheet', 'bed sheet', 'fitted sheet', 'sheet set', 'pillow',
    'pillowcase', 'pillow case', 'duvet', 'duvet cover', 'quilt', 'doona', 'blanket', 'throw',
    'mattress protector', 'mattress', 'bed', 'cushion', 'curtain', 'blind', 'rug', 'doormat',
    'lamp', 'desk lamp', 'floor lamp', 'mirror', 'photo frame', 'picture frame', 'frame',
    'vase', 'clock', 'wall clock', 'alarm clock', 'scented candle', 'diffuser',
    'reed diffuser', 'storage box', 'basket', 'laundry basket', 'washing basket', 'shelf',
    'bookshelf', 'drawer', 'hook', 'coat hook', 'clothes horse', 'drying rack',
    'ironing board', 'iron', 'steamer', 'vacuum', 'vacuum cleaner', 'robot vacuum', 'fan',
    'heater', 'dehumidifier', 'humidifier', 'air purifier', 'furniture', 'chair', 'table',
    'desk', 'sofa', 'couch', 'stool', 'homeware', 'kitchenware', 'decor', 'home decor',
  ],
  Electronics: [
    'phone', 'iphone', 'smartphone', 'mobile phone', 'android phone', 'phone case',
    'screen protector', 'charger', 'phone charger', 'wall charger', 'wireless charger',
    'power bank', 'portable charger', 'cable', 'charging cable', 'usb cable', 'usb c cable',
    'lightning cable', 'hdmi cable', 'hdmi', 'adapter', 'adaptor', 'power adapter',
    'travel adapter', 'extension cord', 'extension lead', 'power board', 'power strip',
    'surge protector', 'usb', 'usb stick', 'flash drive', 'thumb drive', 'memory stick',
    'sd card', 'micro sd', 'memory card', 'hard drive', 'external hard drive', 'ssd',
    'laptop', 'macbook', 'chromebook', 'computer', 'pc', 'desktop computer', 'monitor',
    'keyboard', 'mouse', 'wireless mouse', 'computer mouse', 'mouse pad', 'mousepad', 'webcam',
    'printer', 'printer ink', 'ink cartridge', 'toner cartridge', 'router',
    'modem', 'wifi extender', 'ipad', 'tablet computer', 'android tablet', 'kindle',
    'e reader', 'apple watch', 'smart watch', 'smartwatch', 'fitbit', 'fitness tracker',
    'airpods', 'airpod', 'earbud', 'headphone', 'earphone', 'headset', 'speaker',
    'bluetooth speaker', 'soundbar', 'tv', 'television', 'smart tv', 'apple tv', 'chromecast',
    'fire stick', 'roku', 'remote', 'remote control', 'camera', 'gopro', 'tripod',
    'ring light', 'microphone', 'mic', 'smart plug', 'smart bulb', 'alexa', 'echo dot',
    'google home', 'playstation', 'ps5', 'ps4', 'xbox', 'nintendo', 'nintendo switch',
    'controller', 'game controller', 'gaming headset', 'apple pencil', 'stylus',
    'calculator', 'electronics', 'gadget', 'aa battery', 'aaa battery', 'rechargeable battery',
  ],
  'Office & School': [
    'pen', 'ballpoint', 'biro', 'gel pen', 'pencil', 'coloured pencil', 'colored pencil',
    'colouring pencil', 'mechanical pencil', 'pencil case', 'pencil sharpener', 'sharpener',
    'eraser', 'highlighter', 'marker', 'felt tip', 'felt pen', 'sharpie', 'whiteboard marker',
    'crayon', 'notebook', 'exercise book', 'workbook', 'notepad', 'note pad', 'legal pad',
    'sticky note', 'post it', 'post it note', 'index card', 'paper', 'a4 paper', 'copy paper',
    'printing paper', 'graph paper', 'refill pad', 'binder', 'ring binder', 'folder',
    'file folder', 'clear file', 'document wallet', 'divider', 'envelope', 'stamp',
    'postage stamp', 'stapler', 'staple', 'hole punch', 'paper clip', 'bulldog clip',
    'binder clip', 'rubber band', 'elastic band', 'tape', 'sticky tape', 'scotch tape',
    'masking tape', 'packing tape', 'duct tape', 'tape dispenser', 'glue', 'glue stick',
    'pva glue', 'super glue', 'blu tack', 'blu tak', 'scissors', 'ruler', 'protractor',
    'compass', 'set square', 'geometry set', 'whiteboard', 'cork board', 'pin board',
    'drawing pin', 'thumbtack', 'push pin', 'label', 'label maker', 'diary', 'planner',
    'calendar', 'journal', 'sketchbook', 'sketch pad', 'art paper', 'cardboard', 'cardstock',
    'paint brush', 'watercolour', 'watercolor', 'poster paint', 'school bag', 'schoolbag', 'printer paper', 'copy paper', 'book covering', 'contact paper',
    'backpack', 'book bag', 'stationery', 'office supplies',
    'school supplies', 'desk organiser', 'filing cabinet', 'shredder', 'laminator',
    'laminating pouch',
  ],
  Clothing: [
    'school uniform', 'school shoe', 'school jumper', 'school hat',
    'shirt', 't shirt', 'tshirt', 'tee', 'top', 'tank top', 'singlet', 'blouse', 'polo',
    'polo shirt', 'jumper', 'sweater', 'sweatshirt', 'hoodie', 'cardigan', 'jacket', 'coat',
    'raincoat', 'rain jacket', 'puffer', 'puffer jacket', 'vest', 'blazer', 'suit', 'dress',
    'skirt', 'pants', 'trousers', 'jeans', 'chinos', 'leggings', 'tights', 'shorts',
    'track pants', 'trackpants', 'sweatpants', 'joggers', 'pyjamas', 'pajamas', 'pjs',
    'nightie', 'dressing gown', 'robe', 'underwear', 'undies', 'boxers', 'briefs', 'bra',
    'sports bra', 'sock', 'stocking', 'swimsuit', 'swimwear', 'togs', 'bikini', 'boardshorts',
    'board shorts', 'rash shirt', 'shoe', 'sneaker', 'trainer', 'running shoe', 'boot',
    'gumboot', 'rain boot', 'sandal', 'jandal', 'flip flop', 'slipper', 'heel', 'high heel',
    'loafer', 'shoe lace', 'shoelace', 'insole', 'hat', 'beanie', 'cap', 'sun hat', 'scarf',
    'glove', 'mitten', 'tie', 'bow tie', 'belt', 'clothes', 'clothing', 'outfit', 'uniform',
    'onesie', 'baby clothes', 'kids clothes', 'costume',
  ],
  Jewellery: [
    'jewellery', 'jewelry', 'necklace', 'pendant', 'chain', 'gold chain', 'silver chain',
    'locket', 'bracelet', 'bangle', 'charm', 'charm bracelet', 'anklet', 'ring',
    'engagement ring', 'wedding ring', 'wedding band', 'earring', 'stud earring', 'hoop',
    'hoop earring', 'brooch', 'cufflink', 'watch', 'wristwatch', 'watch strap', 'watch band',
    'sunglasses', 'sunnies', 'glasses case', 'handbag', 'purse', 'wallet', 'clutch',
    'tote bag', 'tote', 'crossbody bag', 'keyring', 'key ring', 'key chain', 'keychain',
    'hair clip', 'claw clip', 'scrunchie', 'headband', 'hair accessory', 'accessory',
    'accessories', 'pandora', 'diamond', 'pearl', 'gemstone',
  ],
  'Toys & Games': [
    'toy', 'lego', 'duplo', 'doll', 'barbie', 'action figure', 'teddy', 'teddy bear',
    'soft toy', 'plush', 'plushie', 'puzzle', 'jigsaw', 'jigsaw puzzle', 'board game',
    'card game', 'playing card', 'deck of cards', 'uno', 'monopoly', 'scrabble', 'chess',
    'chess set', 'game', 'video game', 'hot wheels', 'toy car', 'remote control car',
    'rc car', 'drone', 'kite', 'bubble', 'play dough', 'playdough', 'play doh', 'slime',
    'kinetic sand', 'craft kit', 'colouring book', 'coloring book', 'sticker', 'sticker book',
    'nerf', 'water gun', 'water pistol', 'squishy', 'fidget', 'fidget toy', 'rubiks cube',
    'yo yo', 'marble', 'building block', 'train set', 'dollhouse', 'pokemon card',
    'trading card', 'baby toy', 'rattle', 'stacking cup',
  ],
  'Books & Media': [
    'book', 'novel', 'paperback', 'hardcover', 'hardback', 'cookbook', 'cook book',
    'recipe book', 'picture book', 'kids book', 'childrens book', 'textbook', 'text book',
    'comic', 'comic book', 'graphic novel', 'manga', 'magazine', 'newspaper', 'audiobook',
    'ebook', 'dvd', 'blu ray', 'bluray', 'cd', 'vinyl', 'vinyl record', 'record', 'album',
    'bookmark', 'reading light', 'book light',
  ],
  'Party & Gifts': [
    'stocking filler', 'stocking stuffer',
    'gift', 'present', 'gift wrap', 'wrapping paper', 'gift bag', 'gift box', 'gift tag',
    'ribbon', 'bow', 'card', 'birthday card', 'greeting card', 'christmas card',
    'thank you card', 'anniversary card', 'gift card', 'voucher', 'gift voucher',
    'party supplies', 'party pack', 'party bag', 'lolly bag', 'balloon', 'helium balloon',
    'streamer', 'banner', 'bunting', 'confetti', 'party hat', 'party popper',
    'birthday candle', 'cake topper', 'number candle', 'sparkler', 'pinata', 'paper plate',
    'paper cup', 'plastic cup', 'party cup', 'paper napkin', 'straw', 'tablecloth',
    'table cloth', 'christmas tree', 'christmas decoration', 'decoration', 'bauble', 'tinsel',
    'fairy light', 'string light', 'christmas light', 'wreath', 'advent calendar',
    'stocking stuffer', 'christmas cracker', 'easter egg', 'halloween costume', 'face paint',
    'party favour', 'party favor', 'invitation',
  ],
  'Sports & Outdoors': [
    'ball', 'football', 'soccer ball', 'rugby ball', 'basketball', 'netball', 'volleyball',
    'tennis ball', 'cricket ball', 'golf ball', 'cricket bat', 'tennis racket', 'racquet',
    'golf club', 'hockey stick', 'shin pad', 'mouthguard', 'mouth guard', 'helmet',
    'bike helmet', 'bike', 'bicycle', 'bike lock', 'bike light', 'scooter', 'skateboard',
    'roller skate', 'skate', 'yoga mat', 'exercise mat', 'dumbbell', 'kettlebell',
    'resistance band', 'skipping rope', 'jump rope', 'foam roller', 'gym bag', 'swim cap',
    'goggle', 'snorkel', 'flipper', 'boogie board', 'surfboard', 'wetsuit', 'life jacket',
    'paddle', 'kayak', 'fishing rod', 'fishing line', 'tackle', 'fishing bait', 'tent',
    'sleeping bag', 'sleeping mat', 'air mattress', 'camping chair', 'camp chair',
    'camping stove', 'gas canister', 'head torch', 'headlamp', 'torch', 'flashlight',
    'lantern', 'chilly bin', 'cooler box', 'esky', 'ice pack', 'hiking boot', 'tramping boot',
    'day pack', 'tramping pack', 'hiking pack', 'water bladder', 'trekking pole',
    'pocket knife', 'multitool', 'binoculars', 'picnic blanket', 'beach umbrella',
    'beach tent', 'sports', 'camping', 'outdoor gear',
  ],
  Garden: [
    'plant', 'pot plant', 'house plant', 'houseplant', 'succulent', 'seedling', 'seed',
    'flower seed', 'vegetable seed', 'herb seed', 'tulip bulb', 'flower', 'bouquet',
    'rose bush', 'soil', 'potting mix', 'compost', 'mulch', 'bark', 'fertiliser',
    'fertilizer', 'plant food', 'slug bait', 'weed killer', 'weedkiller', 'roundup',
    'plant pot', 'planter', 'garden bed', 'raised bed', 'hose', 'garden hose', 'hose fitting',
    'sprinkler', 'watering can', 'trowel', 'spade', 'shovel', 'rake', 'hoe', 'secateurs',
    'pruner', 'hedge trimmer', 'lawn mower', 'lawnmower', 'mower', 'line trimmer',
    'weed eater', 'leaf blower', 'garden glove', 'gardening glove', 'wheelbarrow',
    'bird feeder', 'garden', 'gardening', 'lawn seed', 'grass seed', 'outdoor furniture',
    'bbq', 'barbecue', 'bbq cover', 'bbq tool', 'gas bbq',
  ],
  Hardware: [
    'hammer', 'screwdriver', 'screw', 'nail', 'bolt', 'nut and bolt', 'washer', 'wall plug',
    'drill', 'drill bit', 'cordless drill', 'saw', 'hand saw', 'circular saw', 'sander',
    'sandpaper', 'sand paper', 'spanner', 'wrench', 'pliers', 'allen key', 'hex key',
    'socket set', 'tool', 'toolbox', 'tool box', 'tape measure', 'measuring tape',
    'spirit level', 'stanley knife', 'utility knife', 'box cutter', 'paint', 'paint roller',
    'paint tray', 'drop sheet', 'undercoat', 'sealant', 'silicone', 'caulk', 'filler',
    'polyfilla', 'wood glue', 'epoxy', 'wd40', 'wd 40', 'lubricant', 'cable tie', 'zip tie',
    'bungee', 'rope', 'padlock', 'lock', 'door handle', 'hinge', 'smoke alarm',
    'smoke detector', 'ladder', 'step ladder', 'stepladder', 'work glove', 'safety glasses',
    'dust mask', 'ear muff', 'timber', 'wood', 'plywood', 'mdf', 'brick', 'concrete',
    'cement', 'plumbing', 'tap washer', 'pipe', 'hardware',
  ],
  Auto: [
    'car', 'car wash', 'car shampoo', 'car wax', 'car polish', 'car vacuum', 'car charger',
    'car seat', 'booster seat', 'car mat', 'seat cover', 'sun shade', 'windscreen',
    'windshield', 'windscreen wash', 'washer fluid', 'wiper', 'wiper blade', 'motor oil',
    'engine oil', 'oil filter', 'coolant', 'antifreeze', 'brake fluid', 'transmission fluid',
    'tyre', 'tire', 'tyre inflator', 'tire inflator', 'tyre gauge', 'jumper lead',
    'jumper cable', 'jump starter', 'car battery', 'car air freshener', 'dashcam', 'dash cam',
    'phone mount', 'phone holder', 'tow rope', 'petrol', 'fuel', 'diesel', 'jerry can',
    'fuel can', 'number plate', 'car part', 'auto',
  ],
}

/* ── Index ────────────────────────────────────────────────────────────────── */

const KNOWN_CATEGORIES = new Set<string>(CATEGORIES)

/** Category names in the extension files that don't exist (should be none). */
export const UNKNOWN_EXTRA_CATEGORIES: readonly string[] = [MORE_FOOD, MORE_SHOPPING]
  .flatMap((source) => Object.keys(source))
  .filter((key) => !KNOWN_CATEGORIES.has(key) || key === 'Other')

/**
 * Ordinary words the extension files list alone (as a brand, a regional name
 * or a cut) that mean something else too often to decide an aisle by
 * themselves: "green", "bell", "power", "runner", "axe". Phrases containing
 * them still count ("green tea", "bell pepper"); the main CATALOG is unaffected.
 */
const AMBIGUOUS_ALONE = new Set([
  'single', 'croc', 'smoky', 'parse', 'uni', 'gem', 'green', 'equal', 'frank', 'prince', 'jordan',
  'power', 'elbow', 'skip', 'lay', 'walker', 'smith', 'bounce', 'mound', 'paul', 'jacob', 'emerge',
  'bell', 'grant', 'ridge', 'monte', 'norton', 'hardy', 'truly', 'murphy', 'lancer', 'grave', 'mac',
  'gordon', 'lark', 'patron', 'beck', 'axe', 'harry', 'hall', 'bic', 'nana', 'nan', 'burn', 'baker',
  'pal', 'dine', 'iam', 'regina', 'origin', 'pond', 'runner', 'beat', 'band', 'bond',
  'pump', 'doc', 'van', 'brook', 'trunk', 'stole', 'shrug', 'brace', 'metal', 'stone',
  'reader', 'proud', 'claire', 'putty', 'tinder', 'mantle', 'billy', 'annual', 'scott', 'thrive',
  'plane', 'hawk', 'meth', 'scribe', 'baba', 'valor', 'kand', 'ramp', 'rachel', 'astro', 'flora',
  'ling', 'chum', 'shout', 'fringe', 'loc', 'nar', 'campo', 'ona', 'lupa', 'merlo', 'ors', 'kim',
  'gim', 'toma', 'niva', 'nando', 'brain', 'tack', 'mesh', 'snip', 'echo', 'decor', 'ninja', 'chilly',
  'bath', 'desk', 'drawer', 'poster', 'quilt', 'iron', 'tray', 'bin', 'timer', 'tie', 'clip',
  'button', 'staple', 'origin', 'skip', 'flor', 'goon', 'steen', 'hansa', 'torre', 'alamo',
])

function buildIndex(): { phrases: Map<string, Category>; words: string[]; maxLen: number } {
  const phrases = new Map<string, Category>()
  let maxLen = 1
  // The main list first, so its deliberate placements always win; the
  // extension files only add phrases it doesn't have.
  const sources = [CATALOG, MORE_FOOD, MORE_SHOPPING] as ReadonlyArray<Readonly<Record<string, readonly string[]>>>
  const all = sources.flatMap((source) =>
    (Object.entries(source) as Array<[string, readonly string[]]>).filter(([key]) => KNOWN_CATEGORIES.has(key) && key !== 'Other'),
  ) as Array<[Category, readonly string[]]>
  const extra = new Set<readonly string[]>([MORE_FOOD, MORE_SHOPPING].flatMap((s) => Object.values(s)))
  for (const [category, entries] of all) {
    const fromExtension = extra.has(entries)
    for (const entry of entries) {
      const tokens = tokenize(entry)
      if (tokens.length === 0) continue
      if (fromExtension && tokens.length === 1 && AMBIGUOUS_ALONE.has(tokens[0])) continue
      const key = tokens.join(' ')
      // First writer wins, so a word listed under two aisles keeps the more
      // deliberate (earlier) placement rather than whichever came last.
      if (!phrases.has(key)) phrases.set(key, category)
      maxLen = Math.max(maxLen, tokens.length)
    }
  }
  const words = [...phrases.keys()].filter((key) => !key.includes(' ') && key.length >= 4)
  return { phrases, words, maxLen }
}

type Lexicon = {
  index: ReturnType<typeof buildIndex>
  /** Single-word phrases. */
  known: ReadonlySet<string>
  /**
   * Every word the catalog uses anywhere, alone or inside a phrase. A word in
   * here is a real word, not a typo, so it is never "corrected" into a
   * look-alike: "switch" is not "swatch", "masala" is not "marsala".
   */
  vocab: ReadonlySet<string>
}

let lexicon: Lexicon | null = null

/** Built on first use rather than at import, so it costs nothing at startup. */
function lex(): Lexicon {
  if (lexicon) return lexicon
  const index = buildIndex()
  const keys = [...index.phrases.keys()]
  lexicon = {
    index,
    known: new Set(keys.filter((key) => !key.includes(' '))),
    vocab: new Set(keys.flatMap((key) => key.split(' '))),
  }
  return lexicon
}

/** How many distinct phrases the catalog recognises. */
export function catalogSize(): number {
  return lex().index.phrases.size
}

/** Words that change the aisle of whatever they describe. */
const NOT_FROZEN: ReadonlySet<Category> = new Set<Category>(['Pets', 'Household', 'Health', 'Baby', 'Alcohol'])
const FROZEN_WORDS = new Set(['frozen', 'freezer'])
const CANNED_WORDS = new Set(['canned', 'tinned', 'tin', 'can', 'jar', 'jarred'])
const DRIED_WORDS = new Set(['dried', 'dehydrated'])

/* ── Typo tolerance ───────────────────────────────────────────────────────── */

/**
 * Optimal-string-alignment edit distance (insert, delete, substitute, swap two
 * neighbours), giving up early once it exceeds `max`.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const rows = a.length + 1
  const cols = b.length + 1
  let prevPrev: number[] = []
  let prev: number[] = Array.from({ length: cols }, (_, j) => j)
  for (let i = 1; i < rows; i++) {
    const current: number[] = [i]
    let rowMin = i
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(prev[j] + 1, current[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, prevPrev[j - 2] + 1)
      }
      current[j] = value
      if (value < rowMin) rowMin = value
    }
    if (rowMin > max) return max + 1
    prevPrev = prev
    prev = current
  }
  return prev[cols - 1]
}

/** How many typos a word of this length can carry and still be recognised. */
export function typoBudget(length: number): number {
  // Four-letter words are one edit away from too much of a big catalog
  // ("misc" → miso, "thin" → thins); only longer words get a typo allowance.
  if (length < 5) return 0
  if (length < 8) return 1
  return 2
}

/** Filler words that are never "corrected" into an item. */
const NEVER_CORRECT = new Set([
  'thing', 'stuff', 'other', 'others', 'extra', 'extras', 'random', 'misc', 'miscellaneous', 'some',
  'something', 'anything', 'everything', 'whatever', 'item', 'items', 'bits', 'bobs', 'odds', 'ends',
  'please', 'thanks', 'maybe', 'later', 'again', 'more', 'another', 'small', 'large', 'medium', 'big',
  'little', 'spare', 'gift', 'present', 'birthday', 'christmas', 'school', 'party', 'house', 'home',
])

function closestWord(token: string): string | null {
  if (NEVER_CORRECT.has(token) || AMBIGUOUS_ALONE.has(token) || lex().vocab.has(token)) return null
  const budget = typoBudget(token.length)
  if (budget === 0) return null
  let best: string | null = null
  let bestDistance = budget + 1
  for (const word of lex().index.words) {
    if (Math.abs(word.length - token.length) > budget) continue
    // Typos almost never change the first letter; checking it keeps "pear"
    // from becoming "beer" and makes the scan cheap.
    if (word[0] !== token[0]) continue
    const distance = editDistance(token, word, budget)
    if (distance < bestDistance) {
      best = word
      bestDistance = distance
      if (distance === 1) break
    }
  }
  return best
}

/* ── Classification ───────────────────────────────────────────────────────── */

type Match = { length: number; end: number; category: Category }

function bestMatch(tokens: readonly string[]): Match | null {
  let best: Match | null = null
  for (let start = 0; start < tokens.length; start++) {
    for (let length = Math.min(lex().index.maxLen, tokens.length - start); length >= 1; length--) {
      const category = lex().index.phrases.get(tokens.slice(start, start + length).join(' '))
      if (!category) continue
      const match = { length, end: start + length - 1, category }
      if (
        !best ||
        match.length > best.length ||
        (match.length === best.length && match.end > best.end)
      ) {
        best = match
      }
      break
    }
  }
  return best
}

/**
 * People write compound words both ways: "tooth brush" / "toothbrush",
 * "dishsoap" / "dish soap", "weetbix" / "weet bix".
 */
const better = (a: Match, b: Match | null) =>
  !b || a.length > b.length || (a.length === b.length && a.end > b.end)

/**
 * Two neighbouring words that are really one ("tooth brush" → toothbrush).
 * Scored in the original word positions, so the joined word counts as the two
 * words it covers and competes fairly with ordinary matches: "kids tooth
 * brush" is a toothbrush, not a brush.
 */
function joinedMatch(tokens: readonly string[]): Match | null {
  let best: Match | null = null
  for (let i = 0; i + 1 < tokens.length; i++) {
    const joined = singular(tokens[i] + tokens[i + 1])
    if (!lex().index.phrases.has(joined)) continue
    const match = bestMatch([...tokens.slice(0, i), joined, ...tokens.slice(i + 2)])
    if (!match) continue
    const start = match.end - match.length + 1
    const covers = start <= i && match.end >= i
    const mapped: Match = {
      category: match.category,
      length: match.length + (covers ? 1 : 0),
      end: match.end >= i ? match.end + 1 : match.end,
    }
    if (better(mapped, best)) best = mapped
  }
  return best
}

/** Long unknown words that are two known ones run together ("dishsoap"). */
function splitMatch(tokens: readonly string[]): Match | null {
  let best: Match | null = null
  const consider = (candidate: readonly string[]) => {
    const match = bestMatch(candidate)
    if (match && (!best || match.length > best.length)) best = match
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.length < 7 || lex().known.has(token)) continue
    for (let cut = 3; cut <= token.length - 3; cut++) {
      const left = token.slice(0, cut)
      const right = singular(token.slice(cut))
      if (lex().index.phrases.has(`${left} ${right}`) || (lex().known.has(left) && lex().known.has(right))) {
        consider([...tokens.slice(0, i), left, right, ...tokens.slice(i + 1)])
      }
    }
  }
  return best
}

/** The built-in aisle for an item name, before any household corrections. */
export function classify(name: string): Category {
  const tokens = tokenize(name)
  if (tokens.length === 0) return DEFAULT_CATEGORY

  let match = bestMatch(tokens)
  const joined = joinedMatch(tokens)
  if (joined && better(joined, match)) match = joined
  if (!match) match = splitMatch(tokens)
  if (!match) {
    const corrected = tokens.map((token) => closestWord(token) ?? token)
    match = bestMatch(corrected)
  }

  const has = (set: ReadonlySet<string>) => tokens.some((token) => set.has(token))
  const base = match?.category ?? DEFAULT_CATEGORY

  // Frozen food goes to the freezer; a Frozen-themed doll or book does not.
  const frozenable = base === 'Other' || (isGrocery(base) && !NOT_FROZEN.has(base))
  if (has(FROZEN_WORDS) && frozenable) return 'Frozen'
  if (has(CANNED_WORDS) && (base === 'Produce' || base === 'Seafood' || base === 'Meat')) {
    return 'Pantry'
  }
  if (has(DRIED_WORDS) && base === 'Produce') return 'Pantry'
  return base
}

/* ── Splitting a spoken or typed phrase into items ────────────────────────── */

/** Dishes and flavours whose "and" is part of the name, not a separator. */
const JOINED_PHRASES = [
  'mac and cheese', 'macaroni and cheese', 'salt and vinegar', 'salt and pepper',
  'fish and chips', 'sweet and sour', 'bread and butter', 'cookies and cream',
  'cookies and cream', 'peaches and cream', 'strawberries and cream', 'lemon and paeroa',
  'l and p', 'cold and flu', 'spray and wipe', 'hundreds and thousands', 'ham and cheese',
  'cheese and onion', 'chicken and mushroom', 'pork and fennel', 'beef and onion',
  'oil and vinegar', 'rock and roll', 'half and half', 'black and white', 'ben and jerrys',
  'head and shoulders', 'mint and lamb', 'sweet and salty', 'bacon and egg',
  'peanut butter and jelly', 'pb and j', 'sour cream and chives', 'sour cream and chive',
]

const JOIN_MARK = '\u0001'

/**
 * "milk, eggs and two loaves of bread" → ["milk", "eggs", "two loaves of bread"].
 * Splits on commas, new lines, semicolons, "and", "&", "plus", "also" and
 * "then" — but keeps "salt and vinegar chips" and "mac and cheese" whole.
 */
export function splitItems(raw: string): string[] {
  let text = ` ${raw.replace(/[ \t]+/g, ' ')} `
  for (const phrase of JOINED_PHRASES) {
    const pattern = new RegExp(`\\b${phrase.replace(/ and /g, '\\s+(?:and|&)\\s+')}\\b`, 'gi')
    text = text.replace(pattern, (found) => found.replace(/\s+(?:and|&)\s+/gi, `${JOIN_MARK}and${JOIN_MARK}`))
  }
  return text
    .split(/\r?\n|,|;|\s+and\s+|\s*&\s*|\s+plus\s+|\s+also\s+|\s+then\s+|\s+as well as\s+/i)
    .map((part) => part.replace(new RegExp(JOIN_MARK, 'g'), ' ').replace(/\s+/g, ' ').trim())
    .filter((part) => part.length > 0)
}

/**
 * "a book for Mia" → { name: "a book", forWhom: "Mia" }, but only when "Mia"
 * is someone the household knows (a member, or a name already used). Anything
 * else stays part of the item: "chips for the party", "food for the dog".
 */
export function splitForWhom(
  item: string,
  knownNames: readonly string[],
): { name: string; forWhom: string | null } {
  const found = /^(.*\S)\s+for\s+(.{1,60})$/i.exec(item.trim())
  if (!found) return { name: item, forWhom: null }
  const said = normalize(found[2])
  const bare = said.replace(/^(?:my|our)\s+/, '')
  const match = knownNames.find((n) => {
    const known = normalize(n)
    return known.length > 0 && (known === said || known === bare)
  })
  return match ? { name: found[1].trim(), forWhom: match.trim() } : { name: item, forWhom: null }
}

/** Names that mean the household's main list rather than one of its lists. */
const MAIN_LIST_WORDS = new Set(['shopping', 'grocery', 'groceries', 'main', 'larder', 'normal', 'usual', 'big'])

/**
 * The list someone asked for by name: "add a stapler to the office list" →
 * "office". Null when they named no list, or the main one ("to the shopping
 * list", "to my list").
 */
export function requestedList(raw: string): string | null {
  const text = raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(?:[\s,]+(?:please|thanks|thank you|cheers))+[.!?\s]*$/i, '')
    .replace(/[.!?]+$/, '')
  const found = /\s(?:to|on|onto|in|into)\s+(?:the|my|our)\s+((?:[\p{L}\p{N}'&-]+\s+){1,3})list$/iu.exec(text)
  if (!found) return null
  const name = found[1].trim()
  const words = tokenize(name)
  if (words.length === 0 || words.every((w) => MAIN_LIST_WORDS.has(w))) return null
  return name
}

/**
 * Which of the household's lists a spoken name means. Exact (ignoring case,
 * plurals and accents) wins; then a list whose name contains every spoken
 * word ("office" → "Office supplies"), or the other way round; then a near
 * miss on a single word ("chrismas" → "Christmas"). Ambiguous → null.
 */
export function matchListName<T extends { name: string }>(spoken: string, lists: readonly T[]): T | null {
  const want = tokenize(spoken).filter((w) => w !== 'list')
  if (want.length === 0) return null
  const key = want.join(' ')
  const named = lists.map((list) => ({ list, words: tokenize(list.name).filter((w) => w !== 'list') }))

  const exact = named.filter((n) => n.words.join(' ') === key)
  if (exact.length === 1) return exact[0].list

  const has = (words: readonly string[], w: string) =>
    words.some((x) => x === w || editDistance(x, w, typoBudget(Math.max(x.length, w.length))) <= typoBudget(Math.max(x.length, w.length)))
  const contains = named.filter(
    (n) => n.words.length > 0 && (want.every((w) => has(n.words, w)) || n.words.every((w) => has(want, w))),
  )
  return contains.length === 1 ? contains[0].list : null
}

/**
 * Strip the request wrapped around the items when someone speaks naturally:
 * "can you add milk and eggs to the shopping list please" → "milk and eggs".
 */
export function stripRequest(raw: string): string {
  let text = raw.replace(/\s+/g, ' ').trim()
  const lead =
    /^(?:hey siri[,\s]*)?(?:ok(?:ay)?[,\s]+)?(?:(?:please|can you|could you|would you|will you|i need you to|i want to|i'd like to|we need to|let's)\s+)*(?:add|put|get|buy|grab|pick up|remember|include|stick|throw|chuck|we need|we're out of|we are out of|i need|need|out of)?\s+/i
  const trail =
    /\s+(?:(?:to|on|onto|in|into)\s+(?:the|my|our)?\s*(?:shopping|grocery|groceries)?\s*(?:list|larder|groceries|shopping)|(?:to|on|onto|in|into)\s+(?:the|my|our)\s+(?:[a-z']+\s+){1,3}list|for (?:me|us)|please|thanks|thank you|cheers|as well|too)[.!?\s]*$/i
  for (let i = 0; i < 3; i++) {
    const before = text
    text = text.replace(lead, '').replace(trail, '').replace(/[.!?]+$/, '').trim()
    if (text === before) break
  }
  return text
}
