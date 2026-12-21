/**
 * The catalogue of every nutrient Nutriscape tracks.
 *
 * This file is pure description: names, units, grouping and the plain-English
 * explanations shown on each nutrient's detail page. The numbers a person
 * should aim for live in `targets.ts`, because they depend on the profile.
 *
 * Every nutrient has exactly one canonical unit. All food data, supplement
 * data and targets are stored in that unit so totals never need conversion.
 */

export type Unit = 'kcal' | 'g' | 'mg' | 'µg' | 'ml';

export type NutrientGroup =
  | 'energy'
  | 'macros'
  | 'fats'
  | 'vitamins'
  | 'minerals'
  | 'trace'
  | 'amino'
  | 'other';

export const GROUPS: { id: NutrientGroup; title: string; blurb: string }[] = [
  { id: 'energy', title: 'Energy', blurb: 'The fuel behind everything else.' },
  { id: 'macros', title: 'Macronutrients', blurb: 'Protein, carbohydrate, fibre and sugar.' },
  { id: 'fats', title: 'Fats & lipids', blurb: 'Which fats you eat matters more than how much.' },
  { id: 'vitamins', title: 'Vitamins', blurb: 'Small amounts, big jobs.' },
  { id: 'minerals', title: 'Minerals', blurb: 'The elements your body is built and run on.' },
  { id: 'amino', title: 'Amino acids', blurb: 'The building blocks of every protein in you.' },
  { id: 'other', title: 'Other', blurb: 'Water, caffeine and alcohol.' },
  { id: 'trace', title: 'Trace elements (limited data)', blurb: 'Needed in tiny amounts and rarely measured in food.' },
];

export interface NutrientDef {
  id: string;
  name: string;
  /** Compact label for tight spaces. */
  short?: string;
  unit: Unit;
  group: NutrientGroup;
  /** One friendly line shown under the bar. */
  tagline: string;
  /** What it does, in plain language. */
  roles: string[];
  /** What tends to happen if you get too little over time. */
  low: string;
  /** What tends to happen if you get too much, or why it is hard to overdo. */
  high: string;
  /** Good everyday sources, roughly in order of how useful they are. */
  foods: string[];
  /** Extra context shown on the detail page (absorption, interactions…). */
  notes?: string[];
  /** True when food composition data rarely includes it. */
  sparseData?: boolean;
  /** Hidden from the dashboard (used for sub-components like retinol). */
  hidden?: boolean;
}

const N = (d: NutrientDef) => d;

export const NUTRIENTS: NutrientDef[] = [
  // ───────────────────────────── Energy ─────────────────────────────
  N({
    id: 'energy', name: 'Calories', unit: 'kcal', group: 'energy',
    tagline: 'Your total fuel for the day.',
    roles: [
      'Powers your heart, brain, muscles and every cell.',
      'Roughly 60–70% goes on simply keeping you alive (your resting metabolism).',
      'The rest covers movement, training and digesting food.',
    ],
    low: 'Consistently eating well under your needs leads to fatigue, muscle loss, low mood, poor recovery and, over time, hormonal disruption.',
    high: 'A sustained surplus is stored, mostly as body fat. A small surplus is useful when building muscle.',
    foods: ['Everything you eat and drink, apart from water.'],
    notes: ['Protein and carbohydrate give about 4 kcal per gram, fat about 9, alcohol about 7.'],
  }),

  // ──────────────────────────── Macros ─────────────────────────────
  N({
    id: 'protein', name: 'Protein', unit: 'g', group: 'macros',
    tagline: 'Builds and repairs muscle, skin, hair and enzymes.',
    roles: [
      'Supplies the amino acids used to build and repair muscle and every other tissue.',
      'Makes enzymes, hormones, antibodies and transport proteins.',
      'Keeps you fuller for longer than carbohydrate or fat.',
    ],
    low: 'Muscle loss, slow recovery and wound healing, weaker immunity, brittle hair and nails.',
    high: 'Healthy kidneys handle high intakes well. Beyond about 2.2 g per kg there is little extra muscle benefit; the extra is simply used as energy.',
    foods: ['Chicken, turkey, fish', 'Eggs, Greek yoghurt, cottage cheese', 'Lentils, beans, tofu, tempeh', 'Lean beef, pork', 'Whey or plant protein'],
    notes: ['Spreading protein across 3–5 meals of about 0.4 g per kg each is the most effective pattern for muscle growth.'],
  }),
  N({
    id: 'carbs', name: 'Carbohydrate', short: 'Carbs', unit: 'g', group: 'macros',
    tagline: 'Your muscles’ and brain’s preferred fuel.',
    roles: [
      'The main fuel for high-intensity exercise and the brain.',
      'Refills glycogen, the energy store in your muscles and liver.',
      'Whole-food sources come packaged with fibre, vitamins and minerals.',
    ],
    low: 'Flat, heavy training sessions, poor concentration and low energy, especially if you train hard.',
    high: 'Excess adds to total calories. Refined sources cause sharper blood sugar swings.',
    foods: ['Oats, wholegrain bread, rice, pasta', 'Potatoes, sweet potatoes', 'Fruit', 'Beans and lentils'],
  }),
  N({
    id: 'fibre', name: 'Fibre', unit: 'g', group: 'macros',
    tagline: 'Feeds your gut bacteria and keeps things moving.',
    roles: [
      'Feeds the beneficial bacteria in your gut.',
      'Keeps digestion regular and helps you feel full.',
      'Lowers LDL cholesterol and steadies blood sugar.',
    ],
    low: 'Constipation and a higher long-term risk of heart disease, type 2 diabetes and bowel cancer. Most UK adults eat only about 20 g a day.',
    high: 'Ramping up quickly can cause bloating and wind, so increase gradually and drink enough water.',
    foods: ['Oats, wholegrain bread, bran', 'Beans, lentils, chickpeas', 'Vegetables with skins, berries, pears', 'Nuts and seeds'],
  }),
  N({
    id: 'sugars', name: 'Total sugars', short: 'Sugars', unit: 'g', group: 'macros',
    tagline: 'All sugars, including those naturally in fruit and milk.',
    roles: ['Quick energy.', 'Naturally present in fruit, vegetables and milk alongside other nutrients.'],
    low: 'There is no requirement for sugar; your body makes the glucose it needs.',
    high: 'Natural sugars in whole fruit and milk are not a concern. It is free sugars (below) that UK guidelines limit.',
    foods: ['Fruit, milk, yoghurt (natural sugars)', 'Sweets, soft drinks, cakes (added sugars)'],
  }),
  N({
    id: 'freeSugars', name: 'Free sugars', unit: 'g', group: 'macros',
    tagline: 'Added sugars plus honey, syrups and juice.',
    roles: ['Provide energy with few other nutrients.'],
    low: 'No minimum: less is better.',
    high: 'Linked to tooth decay and weight gain. UK guidance: no more than 5% of your calories, about 30 g for most adults.',
    foods: ['Fizzy drinks, sweets, chocolate, biscuits', 'Fruit juice and smoothies', 'Honey, syrups, table sugar'],
    notes: ['Food labels rarely list free sugars separately, so Nutriscape estimates them from the food type.'],
  }),

  // ───────────────────────────── Fats ──────────────────────────────
  N({
    id: 'fat', name: 'Total fat', short: 'Fat', unit: 'g', group: 'fats',
    tagline: 'Essential for hormones, cell walls and absorbing vitamins.',
    roles: [
      'Needed to absorb vitamins A, D, E and K.',
      'Forms the walls of every cell and much of your brain.',
      'Raw material for hormones, including testosterone and oestrogen.',
    ],
    low: 'Very low intakes can disrupt hormones and reduce vitamin absorption.',
    high: 'Easy to overshoot calories with. UK guidance: no more than 35% of energy from fat.',
    foods: ['Olive oil, avocado', 'Nuts and seeds', 'Oily fish', 'Dairy and meat'],
  }),
  N({
    id: 'satFat', name: 'Saturated fat', short: 'Saturates', unit: 'g', group: 'fats',
    tagline: 'The fat to keep in check for heart health.',
    roles: ['Provides energy and is part of cell membranes.'],
    low: 'No minimum requirement.',
    high: 'Raises LDL cholesterol, a major cause of heart disease. UK guidance: no more than 10% of energy.',
    foods: ['Butter, cheese, cream', 'Fatty and processed meats', 'Coconut and palm oil', 'Pastries, cakes, biscuits'],
  }),
  N({
    id: 'monoFat', name: 'Monounsaturated fat', short: 'Mono fat', unit: 'g', group: 'fats',
    tagline: 'Heart-friendly fat from olive oil, nuts and avocado.',
    roles: ['Helps lower LDL cholesterol when it replaces saturated fat.'],
    low: 'No strict minimum, but it is a good replacement for saturated fat.',
    high: 'Only a concern as part of total calories.',
    foods: ['Olive and rapeseed oil', 'Avocado', 'Almonds, cashews, hazelnuts'],
  }),
  N({
    id: 'polyFat', name: 'Polyunsaturated fat', short: 'Poly fat', unit: 'g', group: 'fats',
    tagline: 'Includes the essential omega-3 and omega-6 fats.',
    roles: ['Contains the two fats your body cannot make: omega-3 ALA and omega-6 linoleic acid.'],
    low: 'Missing essential fats can cause dry, scaly skin and poor healing.',
    high: 'Only a concern as part of total calories.',
    foods: ['Oily fish', 'Walnuts, flaxseed, chia', 'Sunflower and rapeseed oil'],
  }),
  N({
    id: 'transFat', name: 'Trans fat', unit: 'g', group: 'fats',
    tagline: 'The one fat with no safe benefit.',
    roles: ['No useful role in the body.'],
    low: 'Zero is ideal.',
    high: 'Raises LDL and lowers HDL cholesterol. UK guidance: under 2% of energy (UK intakes are now usually well below this).',
    foods: ['Some processed baked goods and fried foods', 'Small natural amounts in meat and dairy'],
  }),
  N({
    id: 'omega3ALA', name: 'Omega-3 (ALA)', short: 'ALA', unit: 'g', group: 'fats',
    tagline: 'The plant omega-3 your body cannot make.',
    roles: ['An essential fat; a small amount is converted to EPA and DHA.', 'Supports heart health.'],
    low: 'Rare deficiency; shows as dry skin and poor wound healing.',
    high: 'No known harm from food.',
    foods: ['Flaxseed (linseed)', 'Chia seeds', 'Walnuts', 'Rapeseed oil'],
  }),
  N({
    id: 'omega3EPADHA', name: 'Omega-3 (EPA + DHA)', short: 'EPA+DHA', unit: 'g', group: 'fats',
    tagline: 'Marine omega-3s for your heart, brain and eyes.',
    roles: [
      'Part of the structure of the brain and the retina.',
      'Lowers blood triglycerides and supports heart rhythm.',
      'Helps regulate inflammation.',
    ],
    low: 'Linked to higher heart disease risk. Humans convert very little ALA into EPA and DHA, so diets without fish are often low.',
    high: 'Very high supplement doses (over 5 g a day) can thin the blood.',
    foods: ['Salmon, mackerel, sardines, herring, trout', 'Algae oil (vegan source)'],
    notes: ['UK advice is two portions of fish a week, one of them oily: about 0.45 g of EPA+DHA a day.'],
  }),
  N({
    id: 'omega6LA', name: 'Omega-6 (linoleic acid)', short: 'Omega-6', unit: 'g', group: 'fats',
    tagline: 'An essential fat found in most seeds and oils.',
    roles: ['An essential fat used in cell membranes and skin.', 'Helps lower LDL cholesterol.'],
    low: 'Deficiency is rare on a normal diet.',
    high: 'No clear harm at normal intakes.',
    foods: ['Sunflower and corn oil', 'Sunflower seeds, walnuts', 'Chicken, eggs'],
  }),
  N({
    id: 'cholesterol', name: 'Cholesterol', unit: 'mg', group: 'fats',
    tagline: 'Made by your body; food cholesterol matters less than once thought.',
    roles: ['Used to make cell membranes, vitamin D and steroid hormones.'],
    low: 'Your liver makes all you need, so there is no requirement.',
    high: 'For most people dietary cholesterol has only a small effect on blood cholesterol. Saturated fat matters more. The UK sets no limit.',
    foods: ['Eggs', 'Shellfish', 'Liver and organ meats'],
  }),

  // ──────────────────────────── Vitamins ───────────────────────────
  N({
    id: 'vitA', name: 'Vitamin A', unit: 'µg', group: 'vitamins',
    tagline: 'For night vision, skin and a strong immune system.',
    roles: ['Lets your eyes adjust to dim light.', 'Keeps skin and the linings of your nose, gut and lungs healthy.', 'Supports immune defences.'],
    low: 'Poor night vision, dry eyes and skin, more infections.',
    high: 'Too much preformed vitamin A (retinol, from liver and supplements) can harm the liver and bones, and during pregnancy can harm the baby. Beta-carotene from plants does not carry this risk.',
    foods: ['Liver (very high)', 'Carrots, sweet potato, spinach, kale (as beta-carotene)', 'Eggs, cheese, oily fish'],
    notes: ['Measured as retinol activity equivalents (RAE), which combines retinol and carotenoids.'],
  }),
  N({
    id: 'retinol', name: 'Retinol (preformed vitamin A)', unit: 'µg', group: 'vitamins', hidden: true,
    tagline: 'The animal form of vitamin A, the one with an upper limit.',
    roles: ['Active vitamin A.'], low: 'See vitamin A.', high: 'See vitamin A.', foods: ['Liver', 'Eggs', 'Dairy'],
  }),
  N({
    id: 'vitD', name: 'Vitamin D', unit: 'µg', group: 'vitamins',
    tagline: 'The sunshine vitamin: strong bones, muscles and immunity.',
    roles: ['Lets you absorb calcium and phosphorus to build strong bones and teeth.', 'Supports muscle strength.', 'Plays a part in immune function.'],
    low: 'Weak, aching bones and muscles. In the UK about 1 in 6 adults are low, mostly in winter.',
    high: 'Over 100 µg a day for long periods can raise blood calcium and damage the kidneys. It almost always comes from supplements, never from sunlight.',
    foods: ['Sunlight on your skin (April–September in the UK)', 'Oily fish, egg yolks, red meat', 'Fortified cereals and spreads', 'A 10 µg supplement in autumn and winter'],
    notes: [
      'From October to March the sun in the UK is too weak to make vitamin D, so the NHS advises everyone to consider a 10 µg supplement.',
      'People with darker skin, those who cover up or rarely go outside are advised to take it all year.',
    ],
  }),
  N({
    id: 'vitE', name: 'Vitamin E', unit: 'mg', group: 'vitamins',
    tagline: 'An antioxidant that shields your cells.',
    roles: ['Protects cell membranes from oxidative damage.', 'Supports skin, eyes and immunity.'],
    low: 'Rare; can cause nerve and muscle problems.',
    high: 'Very high supplement doses can interfere with blood clotting.',
    foods: ['Sunflower seeds, almonds, hazelnuts', 'Plant oils', 'Avocado, spinach'],
  }),
  N({
    id: 'vitK', name: 'Vitamin K', unit: 'µg', group: 'vitamins',
    tagline: 'Helps blood clot and keeps bones strong.',
    roles: ['Needed to make clotting proteins so cuts stop bleeding.', 'Helps lay down calcium in bone.'],
    low: 'Bruising easily and bleeding for longer.',
    high: 'No harm known from food. If you take warfarin, keep your intake steady rather than low.',
    foods: ['Kale, spinach, broccoli, sprouts', 'Plant oils', 'Cheese, fermented foods'],
  }),
  N({
    id: 'vitC', name: 'Vitamin C', unit: 'mg', group: 'vitamins',
    tagline: 'For skin, healing, immunity and iron absorption.',
    roles: ['Makes collagen, the protein that holds skin, gums and joints together.', 'Helps wounds heal.', 'Greatly boosts absorption of iron from plants.', 'An antioxidant.'],
    low: 'Tiredness, bleeding gums, slow healing; scurvy in extreme cases.',
    high: 'Over 1,000 mg a day from supplements can cause stomach pain and diarrhoea. Excess is mostly passed in urine.',
    foods: ['Peppers, kiwi, oranges, strawberries', 'Broccoli, sprouts', 'Potatoes'],
    notes: ['Smokers use up vitamin C faster and need more.'],
  }),
  N({
    id: 'thiamin', name: 'Thiamin (B1)', short: 'B1', unit: 'mg', group: 'vitamins',
    tagline: 'Turns carbohydrate into usable energy.',
    roles: ['Releases energy from carbohydrate.', 'Keeps nerves and the heart working properly.'],
    low: 'Fatigue, irritability, nerve damage. Heavy drinkers are most at risk.',
    high: 'No harm known from food.',
    foods: ['Pork, wholegrains, fortified cereals', 'Peas, beans, nuts'],
  }),
  N({
    id: 'riboflavin', name: 'Riboflavin (B2)', short: 'B2', unit: 'mg', group: 'vitamins',
    tagline: 'Releases energy and keeps skin and eyes healthy.',
    roles: ['Helps release energy from food.', 'Keeps skin, eyes and the nervous system healthy.'],
    low: 'Cracks at the corners of the mouth, a sore tongue, tired eyes.',
    high: 'No harm known; excess turns urine bright yellow.',
    foods: ['Milk, yoghurt, eggs', 'Fortified cereals', 'Mushrooms, almonds'],
  }),
  N({
    id: 'niacin', name: 'Niacin (B3)', short: 'B3', unit: 'mg', group: 'vitamins',
    tagline: 'Energy release and healthy skin and nerves.',
    roles: ['Used in hundreds of energy-releasing reactions.', 'Keeps skin and the nervous system healthy.'],
    low: 'Rare in the UK; severe deficiency causes skin rashes and confusion.',
    high: 'High-dose supplements (nicotinic acid) cause skin flushing and can harm the liver. Not a concern from food.',
    foods: ['Chicken, tuna, beef', 'Peanuts', 'Wholegrains, fortified cereals'],
    notes: ['Includes niacin your body makes from the amino acid tryptophan.'],
  }),
  N({
    id: 'pantothenic', name: 'Pantothenic acid (B5)', short: 'B5', unit: 'mg', group: 'vitamins',
    tagline: 'Helps make energy, fats and hormones.',
    roles: ['Part of coenzyme A, central to energy production.', 'Helps make fats and hormones.'],
    low: 'Very rare; it is in almost every food.',
    high: 'No harm known from food.',
    foods: ['Chicken, beef, liver', 'Eggs, mushrooms, avocado', 'Wholegrains'],
  }),
  N({
    id: 'vitB6', name: 'Vitamin B6', short: 'B6', unit: 'mg', group: 'vitamins',
    tagline: 'Helps use protein and make red blood cells.',
    roles: ['Helps your body use and store energy from protein.', 'Makes haemoglobin, which carries oxygen in blood.', 'Supports brain chemistry and immunity.'],
    low: 'Anaemia, a sore tongue, low mood and confusion.',
    high: 'Long-term high-dose supplements (over 10 mg a day) can cause loss of feeling in the arms and legs.',
    foods: ['Poultry, fish, pork', 'Chickpeas, bananas, potatoes', 'Fortified cereals'],
  }),
  N({
    id: 'biotin', name: 'Biotin (B7)', short: 'B7', unit: 'µg', group: 'vitamins',
    tagline: 'Supports energy, hair, skin and nails.',
    roles: ['Helps break down fat, carbohydrate and protein.', 'Linked with healthy hair, skin and nails.'],
    low: 'Rare: hair thinning and skin rashes.',
    high: 'No harm known, but high-dose supplements can distort some blood test results.',
    foods: ['Eggs (cooked)', 'Liver', 'Nuts, seeds, sweet potato'],
    sparseData: true,
  }),
  N({
    id: 'folate', name: 'Folate (B9)', short: 'Folate', unit: 'µg', group: 'vitamins',
    tagline: 'For new cells, red blood cells and healthy pregnancies.',
    roles: ['Needed to make DNA and new cells.', 'Makes healthy red blood cells.', 'Prevents neural tube defects in early pregnancy.'],
    low: 'Tiredness and anaemia. In pregnancy, a higher risk of spina bifida.',
    high: 'High doses of folic acid supplements (over 1 mg) can mask a B12 deficiency. Food folate is not a concern.',
    foods: ['Leafy greens, broccoli, sprouts', 'Chickpeas, lentils, beans', 'Fortified cereals, and UK white flour (fortified from late 2026)'],
    notes: ['Anyone who could become pregnant is advised to take 400 µg of folic acid daily.'],
  }),
  N({
    id: 'vitB12', name: 'Vitamin B12', short: 'B12', unit: 'µg', group: 'vitamins',
    tagline: 'Keeps nerves healthy and makes red blood cells.',
    roles: ['Makes red blood cells.', 'Maintains the protective coating around nerves.', 'Releases energy from food.'],
    low: 'Fatigue, pins and needles, memory problems, anaemia. Vegans must supplement because it is found almost only in animal foods.',
    high: 'No upper limit has been set: your body absorbs only a small fraction of large doses and no harm has been seen.',
    foods: ['Meat, fish, shellfish', 'Eggs, milk, cheese', 'Fortified plant milks, nutritional yeast'],
  }),
  N({
    id: 'choline', name: 'Choline', unit: 'mg', group: 'vitamins',
    tagline: 'For your brain, liver and muscle control.',
    roles: ['Makes acetylcholine, a messenger for memory and muscle control.', 'Helps the liver move fat around the body.', 'Builds cell membranes.'],
    low: 'Fatty liver and muscle damage. Many people fall short without realising.',
    high: 'Very high intakes (over 3.5 g a day) can cause low blood pressure and a fishy body odour.',
    foods: ['Eggs (an egg has about 150 mg)', 'Liver, beef, chicken, fish', 'Soya, broccoli'],
  }),

  // ──────────────────────────── Minerals ───────────────────────────
  N({
    id: 'calcium', name: 'Calcium', unit: 'mg', group: 'minerals',
    tagline: 'Strong bones and teeth, and every muscle contraction.',
    roles: ['Builds and maintains bones and teeth.', 'Needed for every muscle contraction, including your heartbeat.', 'Helps blood clot and nerves signal.'],
    low: 'Weaker bones over time and higher osteoporosis risk.',
    high: 'Over 1,500 mg a day from supplements can cause stomach pain and, long-term, kidney stones.',
    foods: ['Milk, yoghurt, cheese', 'Fortified plant milks, tofu set with calcium', 'Sardines with bones, kale, almonds'],
  }),
  N({
    id: 'phosphorus', name: 'Phosphorus', unit: 'mg', group: 'minerals',
    tagline: 'Partners with calcium in bone and powers energy.',
    roles: ['Builds bone alongside calcium.', 'Part of ATP, the energy molecule in every cell.', 'Part of DNA.'],
    low: 'Very rare on a normal diet.',
    high: 'Long-term excess from supplements can affect calcium balance.',
    foods: ['Meat, fish, dairy, eggs', 'Nuts, seeds, wholegrains'],
  }),
  N({
    id: 'magnesium', name: 'Magnesium', unit: 'mg', group: 'minerals',
    tagline: 'Muscle relaxation, energy, sleep and nerves.',
    roles: ['Involved in over 300 enzyme reactions, including energy production.', 'Lets muscles relax after contracting.', 'Supports nerves, sleep and bone.'],
    low: 'Muscle cramps, twitches, fatigue and poor sleep. Many UK adults fall short.',
    high: 'Over 400 mg a day from supplements causes diarrhoea. Food sources do not.',
    foods: ['Pumpkin seeds, almonds, cashews', 'Spinach, wholegrains, dark chocolate', 'Beans, lentils'],
  }),
  N({
    id: 'sodium', name: 'Sodium (salt)', short: 'Sodium', unit: 'mg', group: 'minerals',
    tagline: 'Needed for fluid balance, but most people get too much.',
    roles: ['Controls fluid balance and blood volume.', 'Needed for nerve signals and muscle contraction.'],
    low: 'Rare; can happen after heavy sweating without replacing salt.',
    high: 'Raises blood pressure, a major cause of strokes and heart disease. UK limit: 6 g salt (2.4 g sodium) a day.',
    foods: ['Bread, cheese, processed meats', 'Sauces, crisps, ready meals', 'Table salt'],
    notes: ['Salt = sodium × 2.5. Heavy sweaters who train for long periods may need more on training days.'],
  }),
  N({
    id: 'potassium', name: 'Potassium', unit: 'mg', group: 'minerals',
    tagline: 'Balances sodium and keeps your heartbeat steady.',
    roles: ['Balances fluids alongside sodium.', 'Helps lower blood pressure.', 'Needed for muscle contraction and a steady heartbeat.'],
    low: 'Most adults fall short. Low intake is linked with higher blood pressure; severe deficiency causes weakness and cramps.',
    high: 'No harm from food if your kidneys are healthy. Supplements above 3.7 g a day can be dangerous.',
    foods: ['Potatoes, bananas, avocado', 'Beans, lentils, spinach', 'Yoghurt, salmon, dried apricots'],
  }),
  N({
    id: 'chloride', name: 'Chloride', unit: 'mg', group: 'minerals',
    tagline: 'Fluid balance and stomach acid.',
    roles: ['Works with sodium to balance fluids.', 'Used to make stomach acid.'],
    low: 'Very rare.',
    high: 'Comes mostly with salt; follows sodium.',
    foods: ['Table salt (sodium chloride)', 'Seaweed, tomatoes, olives'],
    notes: ['Often not measured, so it is estimated from the sodium content.'],
  }),
  N({
    id: 'iron', name: 'Iron', unit: 'mg', group: 'minerals',
    tagline: 'Carries oxygen around your body.',
    roles: ['Part of haemoglobin, which carries oxygen in your blood.', 'Stores oxygen in muscle.', 'Needed for energy and immunity.'],
    low: 'Tiredness, breathlessness, pale skin, feeling cold. Common in women with periods and in plant-based diets.',
    high: 'Over 17 mg a day from supplements can cause constipation and nausea. Iron builds up in the body, so don’t supplement unless you need to.',
    foods: ['Red meat, liver', 'Lentils, beans, tofu, spinach', 'Fortified cereals, dried fruit'],
    notes: ['Plant iron absorbs much better with vitamin C. Tea and coffee with meals reduce absorption.'],
  }),
  N({
    id: 'zinc', name: 'Zinc', unit: 'mg', group: 'minerals',
    tagline: 'Immunity, healing, skin and testosterone.',
    roles: ['Supports immune defences and wound healing.', 'Needed for growth, skin, taste and smell.', 'Involved in testosterone and sperm production.'],
    low: 'More infections, slow healing, hair loss, poor sense of taste.',
    high: 'Over 25 mg a day long-term blocks copper absorption and can cause anaemia.',
    foods: ['Oysters (very high), beef, lamb', 'Pumpkin seeds, cashews', 'Chickpeas, lentils, cheese'],
  }),
  N({
    id: 'copper', name: 'Copper', unit: 'mg', group: 'minerals',
    tagline: 'Helps use iron and keeps nerves and connective tissue strong.',
    roles: ['Helps your body use iron to make red blood cells.', 'Maintains nerves, connective tissue and the immune system.'],
    low: 'Anaemia and nerve problems; can be caused by high-dose zinc.',
    high: 'Over 5 mg a day long-term can harm the liver.',
    foods: ['Liver, shellfish', 'Nuts, seeds, dark chocolate', 'Wholegrains, mushrooms'],
  }),
  N({
    id: 'selenium', name: 'Selenium', unit: 'µg', group: 'minerals',
    tagline: 'Antioxidant defence and thyroid health.',
    roles: ['Part of antioxidant enzymes that protect cells.', 'Needed to activate thyroid hormone.', 'Supports immunity and fertility.'],
    low: 'Common in the UK because UK soils are low in selenium.',
    high: 'Over 255 µg a day long-term can cause hair and nail loss. Two or three Brazil nuts can contain 150 µg or more.',
    foods: ['Brazil nuts (very high)', 'Fish, shellfish', 'Eggs, meat, mushrooms'],
  }),
  N({
    id: 'iodine', name: 'Iodine', unit: 'µg', group: 'minerals',
    tagline: 'Fuels your thyroid, which sets your metabolism.',
    roles: ['Used to make thyroid hormones, which control metabolism.', 'Crucial for the baby’s brain development in pregnancy.'],
    low: 'Tiredness, weight gain, goitre. UK salt is not iodised, so dairy-free and plant-based diets often fall short.',
    high: 'Over 600 µg a day can disturb thyroid function.',
    foods: ['Milk, yoghurt, cheese', 'White fish, shellfish', 'Eggs, iodised plant milks, seaweed (variable, can be very high)'],
  }),
  N({
    id: 'manganese', name: 'Manganese', unit: 'mg', group: 'minerals',
    tagline: 'Bone formation and antioxidant protection.',
    roles: ['Involved in bone formation.', 'Part of antioxidant enzymes.', 'Helps process carbohydrate and cholesterol.'],
    low: 'Very rare.',
    high: 'Supplements over 4 mg a day may affect nerves over time.',
    foods: ['Oats, wholegrains, brown rice', 'Nuts, tea', 'Pineapple, spinach'],
  }),

  // ──────────────────── Trace (rarely in food data) ─────────────────
  N({
    id: 'chromium', name: 'Chromium', unit: 'µg', group: 'trace', sparseData: true,
    tagline: 'Helps insulin work.',
    roles: ['Helps insulin move glucose into cells.'],
    low: 'Deficiency is extremely rare.',
    high: 'No harm known from food.',
    foods: ['Broccoli, wholegrains', 'Meat, potatoes'],
  }),
  N({
    id: 'molybdenum', name: 'Molybdenum', unit: 'µg', group: 'trace', sparseData: true,
    tagline: 'Helps break down certain amino acids and toxins.',
    roles: ['Part of enzymes that process sulphur-containing amino acids and break down toxins.'],
    low: 'Deficiency is practically unknown.',
    high: 'Not a concern from food.',
    foods: ['Beans, lentils, peas', 'Wholegrains, nuts'],
  }),
  N({
    id: 'fluoride', name: 'Fluoride', unit: 'mg', group: 'trace', sparseData: true,
    tagline: 'Protects teeth from decay.',
    roles: ['Strengthens tooth enamel.'],
    low: 'More tooth decay.',
    high: 'Excess over years can mottle teeth.',
    foods: ['Tea', 'Fluoridated water (some UK areas)', 'Fish eaten with bones'],
  }),

  // ────────────────────────── Amino acids ──────────────────────────
  N({ id: 'histidine', name: 'Histidine', unit: 'mg', group: 'amino', tagline: 'Essential. Makes histamine and helps carry oxygen.',
    roles: ['Precursor to histamine, used in immunity and digestion.', 'Helps make haemoglobin.'], low: 'Rare on a varied diet.', high: 'No harm known from food.', foods: ['Meat, fish, dairy', 'Soya, wholegrains'] }),
  N({ id: 'isoleucine', name: 'Isoleucine', unit: 'mg', group: 'amino', tagline: 'Essential BCAA. Muscle energy and blood sugar control.',
    roles: ['A branched-chain amino acid (BCAA) used for muscle energy.', 'Helps regulate blood sugar.'], low: 'Rare on a varied diet.', high: 'No harm known from food.', foods: ['Chicken, fish, eggs', 'Lentils, soya, cheese'] }),
  N({ id: 'leucine', name: 'Leucine', unit: 'mg', group: 'amino', tagline: 'Essential BCAA. The main switch for muscle growth.',
    roles: ['Directly switches on muscle protein synthesis.', 'A branched-chain amino acid (BCAA).'], low: 'Below about 2.5 g per meal, muscle building is less effective.', high: 'No harm known from food.', foods: ['Whey, milk, cheese', 'Chicken, beef, fish', 'Soya, lentils'],
    notes: ['About 2.5–3 g of leucine per meal maximises muscle protein synthesis. That is roughly 25–30 g of protein from animal sources, or more from plants.'] }),
  N({ id: 'lysine', name: 'Lysine', unit: 'mg', group: 'amino', tagline: 'Essential. Collagen, calcium absorption and immunity.',
    roles: ['Helps make collagen for skin and joints.', 'Improves calcium absorption.', 'Supports antibodies.'], low: 'Most likely on diets heavy in grains with few legumes.', high: 'No harm known from food.', foods: ['Meat, fish, dairy', 'Lentils, beans, tofu, quinoa'] }),
  N({ id: 'methionine', name: 'Methionine', unit: 'mg', group: 'amino', tagline: 'Essential. Starts every protein and helps detox.',
    roles: ['The first amino acid in every new protein.', 'Supplies sulphur for antioxidants and detoxification.'], low: 'Most likely on legume-heavy diets with few grains.', high: 'No harm known from food.', foods: ['Eggs, fish, meat', 'Brazil nuts, sesame, oats'] }),
  N({ id: 'cysteine', name: 'Cysteine', unit: 'mg', group: 'amino', tagline: 'Makes glutathione, your master antioxidant.',
    roles: ['Builds glutathione.', 'Gives strength to hair, skin and nails (keratin).'], low: 'Made from methionine, so counted together with it.', high: 'No harm known from food.', foods: ['Poultry, eggs, dairy', 'Oats, sunflower seeds, lentils'] }),
  N({ id: 'phenylalanine', name: 'Phenylalanine', unit: 'mg', group: 'amino', tagline: 'Essential. Makes dopamine and adrenaline.',
    roles: ['Converted to tyrosine, then to dopamine, adrenaline and thyroid hormone.'], low: 'Rare on a varied diet.', high: 'Must be restricted only by people with PKU.', foods: ['Meat, fish, dairy', 'Soya, nuts, seeds'] }),
  N({ id: 'tyrosine', name: 'Tyrosine', unit: 'mg', group: 'amino', tagline: 'Makes focus and stress chemicals.',
    roles: ['Makes dopamine, noradrenaline and thyroid hormone.', 'Makes melanin, the pigment in skin and hair.'], low: 'Made from phenylalanine, so counted together with it.', high: 'No harm known from food.', foods: ['Cheese, chicken, fish', 'Soya, pumpkin seeds'] }),
  N({ id: 'threonine', name: 'Threonine', unit: 'mg', group: 'amino', tagline: 'Essential. For collagen, gut lining and immunity.',
    roles: ['Builds collagen and elastin.', 'Protects the gut lining (mucus).', 'Supports immunity.'], low: 'Rare on a varied diet.', high: 'No harm known from food.', foods: ['Meat, fish, dairy', 'Lentils, seeds'] }),
  N({ id: 'tryptophan', name: 'Tryptophan', unit: 'mg', group: 'amino', tagline: 'Essential. Makes serotonin and melatonin for mood and sleep.',
    roles: ['Makes serotonin, which affects mood.', 'Makes melatonin, which controls sleep.', 'Can be turned into niacin (B3).'], low: 'Rare on a varied diet.', high: 'No harm known from food.', foods: ['Turkey, chicken, milk, oats', 'Pumpkin seeds, tofu, eggs'] }),
  N({ id: 'valine', name: 'Valine', unit: 'mg', group: 'amino', tagline: 'Essential BCAA. Muscle repair and energy.',
    roles: ['A branched-chain amino acid (BCAA) for muscle repair and energy.'], low: 'Rare on a varied diet.', high: 'No harm known from food.', foods: ['Dairy, meat, fish', 'Soya, peanuts, mushrooms'] }),
  N({ id: 'arginine', name: 'Arginine', unit: 'mg', group: 'amino', tagline: 'Opens blood vessels and supports healing.',
    roles: ['Makes nitric oxide, which widens blood vessels.', 'Supports wound healing and immunity.'], low: 'Your body makes enough in most situations.', high: 'Large supplement doses can cause stomach upset.', foods: ['Nuts, seeds', 'Meat, fish, soya'] }),
  N({ id: 'glycine', name: 'Glycine', unit: 'mg', group: 'amino', tagline: 'A third of your collagen; may aid sleep.',
    roles: ['Makes up about a third of collagen.', 'Calms nerve signals; may improve sleep quality.'], low: 'Your body makes it, but possibly not as much as it would like.', high: 'No harm known.', foods: ['Bone broth, gelatine, skin-on meat', 'Fish, legumes'] }),
  N({ id: 'proline', name: 'Proline', unit: 'mg', group: 'amino', tagline: 'A key building block of collagen.',
    roles: ['Builds collagen for skin, tendons and joints.'], low: 'Your body makes it.', high: 'No harm known.', foods: ['Gelatine, bone broth', 'Dairy, meat, eggs'] }),
  N({ id: 'alanine', name: 'Alanine', unit: 'mg', group: 'amino', tagline: 'Helps make glucose and fuels muscle.',
    roles: ['Shuttles energy between muscle and liver.'], low: 'Your body makes it.', high: 'No harm known.', foods: ['Meat, fish, eggs, dairy'] }),
  N({ id: 'asparticAcid', name: 'Aspartic acid', unit: 'mg', group: 'amino', tagline: 'Involved in energy and hormone production.',
    roles: ['Part of the energy cycle in cells.', 'Helps make other amino acids.'], low: 'Your body makes it.', high: 'No harm known.', foods: ['Soya, legumes', 'Meat, fish'] }),
  N({ id: 'glutamicAcid', name: 'Glutamic acid', unit: 'mg', group: 'amino', tagline: 'Fuels your gut and is a brain messenger.',
    roles: ['A main messenger in the brain.', 'Fuel for gut cells.', 'Gives food its savoury “umami” taste.'], low: 'Your body makes it.', high: 'No harm known from food.', foods: ['Cheese (especially parmesan), meat', 'Tomatoes, mushrooms, soy sauce'] }),
  N({ id: 'serine', name: 'Serine', unit: 'mg', group: 'amino', tagline: 'Builds cell membranes and brain chemicals.',
    roles: ['Builds cell membranes.', 'Helps make brain messengers.'], low: 'Your body makes it.', high: 'No harm known.', foods: ['Soya, eggs, dairy, meat'] }),

  // ───────────────────────────── Other ─────────────────────────────
  N({
    id: 'water', name: 'Water', unit: 'ml', group: 'other',
    tagline: 'From drinks and food. Roughly 20% comes from what you eat.',
    roles: ['Regulates body temperature through sweat.', 'Carries nutrients and removes waste.', 'Cushions joints and the brain.'],
    low: 'Even 2% dehydration reduces strength, endurance and focus. Dark urine and headaches are early signs.',
    high: 'Very large amounts in a short time can dangerously dilute blood sodium, mainly a risk in endurance events.',
    foods: ['Water, tea, coffee, milk', 'Fruit, vegetables, soups'],
  }),
  N({
    id: 'caffeine', name: 'Caffeine', unit: 'mg', group: 'other',
    tagline: 'Alertness and performance, best kept moderate.',
    roles: ['Blocks tiredness signals in the brain.', 'Can improve endurance and strength performance.'],
    low: 'No requirement.',
    high: 'Over 400 mg a day (200 mg in pregnancy) can cause anxiety, a racing heart and poor sleep. It stays in your system for 5–6 hours.',
    foods: ['Coffee (80–200 mg a cup)', 'Energy drinks, pre-workout', 'Tea (around 50 mg), cola, dark chocolate'],
  }),
  N({
    id: 'creatine', name: 'Creatine', unit: 'g', group: 'other',
    tagline: 'Fuels short, hard efforts like lifting and sprints.',
    roles: ['Recycles ATP, the energy your muscles use for the first few seconds of hard effort.', 'Over weeks, helps you do a little more work per set, which adds up to more strength and muscle.', 'Pulls water into muscle cells, so expect 1–2 kg on the scale in the first weeks. That is water, not fat.'],
    low: 'Your body makes about 1 g a day and meat and fish add up to about 1 g more, so there is no deficiency. Vegetarians and vegans have lower stores and tend to respond most to supplements.',
    high: 'Doses of 3–5 g a day are among the most studied supplements, with no harm found in healthy people. Big “loading” doses can upset your stomach. If you have kidney problems, ask your GP first.',
    foods: ['Supplements: 3–5 g of creatine monohydrate a day', 'Beef, pork (about 0.4–0.5 g per 100 g raw)', 'Herring, salmon, tuna'],
    notes: ['Only creatine from supplements is counted. Food databases don’t list it, and cooking destroys some of it.', 'Timing doesn’t matter much: taking it every day does.'],
  }),
  // ── Supplement-only compounds: no UK reference value, counted from supplements only ──
  N({
    id: 'betaCarotene', name: 'Beta-carotene', unit: 'µg', group: 'other', sparseData: true,
    tagline: 'Plant pigment your body turns into vitamin A.',
    roles: ['Your body converts it into vitamin A as needed, so it counts towards your vitamin A bar: 6 µg of beta-carotene = 1 µg of vitamin A (the UK conversion).', 'Gives orange and dark green vegetables their colour.'],
    low: 'There is no separate requirement: what matters is your total vitamin A.',
    high: 'Unlike preformed vitamin A, your body only converts what it needs, so it does not cause vitamin A poisoning. The UK Expert Group on Vitamins and Minerals (2003) set a safe level of 7 mg (7,000 µg) a day from supplements for the general population, not for smokers. High-dose supplements (20 mg a day or more) raised lung cancer risk in heavy smokers in trials, so smokers should avoid beta-carotene supplements.',
    foods: ['Carrots, sweet potato, butternut squash', 'Spinach, kale', 'Mango, apricots'],
    notes: ['Only beta-carotene from supplements is counted here. In food it is already included in each food’s vitamin A figure.', 'EFSA (2012) found supplement and additive intakes below 15 mg a day raise no concern, including for heavy smokers; the stricter UK 7 mg level is used here.'],
  }),
  N({
    id: 'carnitine', name: 'L-carnitine', unit: 'mg', group: 'other', sparseData: true,
    tagline: 'Carries fat into your cells to be burned for energy.',
    roles: ['Moves fatty acids into mitochondria, the parts of cells that burn them for energy.', 'Your liver and kidneys make it from the amino acids lysine and methionine.'],
    low: 'Healthy people, including strict vegetarians and vegans, make enough to prevent deficiency (Linus Pauling Institute). Deficiency is limited to rare genetic conditions and some medical treatments.',
    high: 'No UK or EU upper limit has been set. Your body absorbs only about 14–18% of supplemental L-carnitine, much less than from food (NIH Office of Dietary Supplements).',
    foods: ['Beef and other red meat (the richest source)', 'Pork, fish, chicken', 'Milk and dairy (smaller amounts)'],
    notes: ['Only carnitine from supplements is counted: food databases don’t list it.', 'Not essential, so there is no target to reach.'],
  }),
  N({
    id: 'coq10', name: 'Coenzyme Q10', short: 'CoQ10', unit: 'mg', group: 'other', sparseData: true,
    tagline: 'Helps your cells make energy and acts as an antioxidant.',
    roles: ['Part of the chain in mitochondria that turns food into usable energy (ATP).', 'Works as an antioxidant in cell membranes.', 'Your body makes it in every cell.'],
    low: 'No deficiency is recognised in healthy people because your body makes it. Statin medicines lower blood levels, but the evidence does not support CoQ10 for statin-related muscle pain (US NCCIH).',
    high: 'No serious side effects have been reported; mild insomnia or stomach upset can happen (NCCIH). It may interact with warfarin, insulin and some cancer treatments, so ask your GP or pharmacist first if you take those.',
    foods: ['Organ meats such as heart and liver', 'Beef, pork, chicken', 'Oily fish such as sardines and mackerel'],
    notes: ['Only CoQ10 from supplements is counted: food databases don’t list it, and food amounts are too small to raise blood levels much (Mayo Clinic).'],
  }),
  N({
    id: 'silicon', name: 'Silicon', unit: 'mg', group: 'other', sparseData: true,
    tagline: 'A trace element linked to bone and connective tissue.',
    roles: ['Found in bone, skin, hair and connective tissue, where it is thought to help build collagen.', 'It has no proven essential role in humans, so there is no requirement.'],
    low: 'No deficiency has been shown in people. Typical diets provide about 20–50 mg a day (EFSA).',
    high: 'EFSA couldn’t set an upper limit for lack of data. The UK Expert Group on Vitamins and Minerals (2003) set a safe upper level of 700 mg a day from supplements, which is what the app warns against.',
    foods: ['Whole grains, oats, rice bran', 'Beer (from the barley)', 'Green beans, bananas, drinking water'],
    notes: ['Only silicon from supplements is counted: food databases don’t list it.'],
  }),
  N({
    id: 'eleuthero', name: 'Siberian ginseng', unit: 'mg', group: 'other', sparseData: true,
    tagline: 'A herbal root traditionally used for tiredness.',
    roles: ['Eleutherococcus senticosus root. Not a true ginseng and not a nutrient.', 'The European Medicines Agency recognises it only as a traditional herbal medicine for symptoms of tiredness and weakness, based on long use rather than proof from trials.'],
    low: 'Not a nutrient, so you can’t be short of it.',
    high: 'The European Medicines Agency’s monograph says: adults and over-12s only, no more than 2 months in a row, and 0.5–4 g of dried root a day. The app tracks the root amount, so check whether your label gives root or an extract.',
    foods: ['Not found in normal food: supplements and herbal teas only'],
    notes: ['Extracts are concentrated, so 100 mg of extract can come from much more root. Enter what the label gives as root equivalent if it lists one.'],
  }),
  N({
    id: 'bioflavonoids', name: 'Bioflavonoids', unit: 'mg', group: 'other', sparseData: true,
    tagline: 'Plant compounds found in citrus fruit and many vegetables.',
    roles: ['A large family of plant compounds (such as hesperidin and rutin) that give fruit and vegetables some of their colour.', 'Often sold alongside vitamin C because they come together in citrus.'],
    low: 'There is no UK or EU reference value: they are not classed as essential nutrients.',
    high: 'No upper limit has been set. Specific health claims for citrus flavonoids (diosmin, troxerutin and hesperidin) were rejected in the EU and UK because the evidence did not show an effect.',
    foods: ['Oranges, lemons, grapefruit', 'Berries, apples, onions', 'Tea, cocoa'],
    notes: ['Only bioflavonoids from supplements are counted: food databases don’t list them.'],
  }),
  N({
    id: 'alcohol', name: 'Alcohol', unit: 'g', group: 'other',
    tagline: 'Adds calories and gets in the way of recovery.',
    roles: ['Provides 7 kcal per gram with no nutrients.'],
    low: 'No requirement.',
    high: 'UK guidance: no more than 14 units (112 g) a week, spread over 3 or more days. Alcohol reduces muscle building and sleep quality.',
    foods: ['A pint of 4% beer ≈ 2.3 units (18 g)', 'A 175 ml glass of 13% wine ≈ 2.3 units', 'A 25 ml spirit ≈ 1 unit (8 g)'],
  }),
];

export const NUTRIENT_BY_ID: Record<string, NutrientDef> = Object.fromEntries(
  NUTRIENTS.map((n) => [n.id, n]),
);

export type NutrientId = (typeof NUTRIENTS)[number]['id'];

/** A bag of nutrient amounts in each nutrient's canonical unit. */
export type NutrientAmounts = Partial<Record<string, number>>;

export function formatAmount(value: number, unit: Unit): string {
  if (!isFinite(value)) return '–';
  const abs = Math.abs(value);
  let s: string;
  if (abs >= 100) s = Math.round(value).toLocaleString('en-GB');
  else if (abs >= 10) s = value.toFixed(0);
  else if (abs >= 1) s = value.toFixed(1).replace(/\.0$/, '');
  else if (abs === 0) s = '0';
  else s = value.toFixed(2).replace(/0$/, '');
  return unit === 'kcal' ? `${s} kcal` : `${s} ${unit}`;
}
