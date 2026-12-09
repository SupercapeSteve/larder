/**
 * Larder's item catalog: what an item is, and which aisle it lives in.
 *
 * Shared verbatim by the web app (src/lib/categories.ts) and the Siri edge
 * function, so an item lands in the same aisle however it was added. Pure
 * TypeScript with no imports, because it has to run under both Vite and Deno.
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
 *  5. No match: tolerate a typo ("bannana", "brocoli", "yoghurt" spelt any way).
 */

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
  'Other',
] as const

export type Category = (typeof CATEGORIES)[number]

export const DEFAULT_CATEGORY: Category = 'Other'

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
    'dairy dessert', 'custard', 'egg', 'free range egg', 'dozen egg', 'egg white',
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
    'kipper', 'smoked fish', 'fish cake',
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
    'cheesecake frozen', 'pavlova', 'frozen dessert',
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
    'olive jar', 'dried fruit', 'sultana', 'currant', 'dried apricot', 'prune', 'dried cranberry',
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
    'popcorn kernel', 'bliss ball', 'energy ball', 'rice cake', 'corn thin',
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
    'makeup', 'mascara', 'lipstick', 'foundation', 'nail polish', 'nail polish remover',
    'hair gel', 'hair spray', 'hairspray', 'hair tie', 'bobby pin', 'hair dye',
    'hand sanitiser', 'hand sanitizer', 'condom', 'lube', 'pregnancy test', 'thermometer',
    'heat pack', 'insect repellent', 'bug spray', 'tissue', 'tissues', 'kleenex',
    'bath salt', 'bath bomb', 'body scrub', 'dry shampoo', 'tweezers', 'nappy cream',
  ],
  Baby: [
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
    'toilet paper', 'toilet roll', 'loo roll', 'paper towel', 'kitchen roll', 'kitchen towel',
    'napkin', 'serviette', 'laundry powder', 'laundry liquid', 'laundry detergent',
    'washing powder', 'washing liquid', 'detergent', 'fabric softener', 'softener',
    'stain remover', 'napisan', 'bleach', 'janola', 'dishwasher tablet', 'dishwasher powder',
    'dishwashing liquid', 'dish soap', 'dishwash', 'washing up liquid', 'rinse aid',
    'finish', 'fairy liquid', 'sponge', 'scourer', 'steel wool', 'cloth', 'dish cloth',
    'chux', 'microfibre', 'mop', 'broom', 'bucket', 'rubber glove', 'glove', 'cleaner',
    'spray and wipe', 'surface spray', 'multipurpose cleaner', 'glass cleaner', 'windex',
    'toilet cleaner', 'bathroom cleaner', 'oven cleaner', 'disinfectant', 'dettol',
    'jif', 'cif', 'air freshener', 'febreze', 'bin bag', 'bin liner', 'rubbish bag',
    'garbage bag', 'trash bag', 'compost bag', 'cling film', 'cling wrap', 'glad wrap',
    'plastic wrap', 'foil', 'tin foil', 'aluminium foil', 'aluminum foil', 'baking paper',
    'parchment', 'greaseproof paper', 'sandwich bag', 'ziplock', 'zip lock', 'freezer bag',
    'snap lock', 'container', 'lunch bag', 'battery', 'batteries', 'light bulb', 'bulb',
    'candle', 'match', 'matches', 'lighter', 'firelighter', 'charcoal', 'gas bottle',
    'insect spray', 'fly spray', 'mortein', 'mouse trap', 'ant bait', 'tape', 'glue',
    'paper plate', 'paper cup', 'plastic cup', 'straw', 'party supplies', 'gift wrap',
    'card', 'wipes', 'cleaning wipe', 'vacuum bag', 'shoe polish', 'peg', 'clothes peg',
    'hanger', 'washing',
  ],
}

/* ── Index ────────────────────────────────────────────────────────────────── */

function buildIndex(): { phrases: Map<string, Category>; words: string[]; maxLen: number } {
  const phrases = new Map<string, Category>()
  let maxLen = 1
  for (const [category, entries] of Object.entries(CATALOG) as Array<[Category, readonly string[]]>) {
    for (const entry of entries) {
      const tokens = tokenize(entry)
      if (tokens.length === 0) continue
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

const INDEX = buildIndex()

/** Words that change the aisle of whatever they describe. */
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
  if (length < 4) return 0
  if (length < 8) return 1
  return 2
}

function closestWord(token: string): string | null {
  const budget = typoBudget(token.length)
  if (budget === 0) return null
  let best: string | null = null
  let bestDistance = budget + 1
  for (const word of INDEX.words) {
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
    for (let length = Math.min(INDEX.maxLen, tokens.length - start); length >= 1; length--) {
      const category = INDEX.phrases.get(tokens.slice(start, start + length).join(' '))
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

/** The built-in aisle for an item name, before any household corrections. */
export function classify(name: string): Category {
  const tokens = tokenize(name)
  if (tokens.length === 0) return DEFAULT_CATEGORY

  let match = bestMatch(tokens)
  if (!match) {
    const corrected = tokens.map((token) => closestWord(token) ?? token)
    match = bestMatch(corrected)
  }

  const has = (set: ReadonlySet<string>) => tokens.some((token) => set.has(token))
  const base = match?.category ?? DEFAULT_CATEGORY

  if (has(FROZEN_WORDS) && base !== 'Pets' && base !== 'Household') return 'Frozen'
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
 * Strip the request wrapped around the items when someone speaks naturally:
 * "can you add milk and eggs to the shopping list please" → "milk and eggs".
 */
export function stripRequest(raw: string): string {
  let text = raw.replace(/\s+/g, ' ').trim()
  const lead =
    /^(?:hey siri[,\s]*)?(?:ok(?:ay)?[,\s]+)?(?:(?:please|can you|could you|would you|will you|i need you to|i want to|i'd like to|we need to|let's)\s+)*(?:add|put|get|buy|grab|pick up|remember|include|stick|throw|chuck|we need|we're out of|we are out of|i need|need|out of)?\s+/i
  const trail =
    /\s+(?:(?:to|on|onto|in|into)\s+(?:the|my|our)?\s*(?:shopping|grocery|groceries)?\s*(?:list|larder|groceries|shopping)|for (?:me|us)|please|thanks|thank you|cheers|as well|too)[.!?\s]*$/i
  for (let i = 0; i < 3; i++) {
    const before = text
    text = text.replace(lead, '').replace(trail, '').replace(/[.!?]+$/, '').trim()
    if (text === before) break
  }
  return text
}
