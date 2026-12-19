"""
Everyday meals and dishes, built from their ingredients by cooked weight.

Each meal's nutrients are the weighted sum of its ingredients, so vitamins,
minerals, amino acids and fats all come through, not just the calories.
Weights are for a typical UK home-cooked or shop-bought portion.

(name, extra search words, [(ingredient, grams)], [(portion label, grams)])
An ingredient is a curated UK food name (see uk_foods.py) or a USDA FDC id.
"""

# USDA ingredients not in the curated UK list
WRAP = 167535          # Tortilla, wheat flour
CORN_TORTILLA = 175036
NAAN = 171845
PITTA = 174915
CHAPATI = 171844
PUFF = 172738           # Puff pastry, baked
SHORTCRUST = 167930     # Pie crust, baked
COCONUT_MILK = 170173
SOY = 174277
GRAVY = 171564          # Beef gravy, ready to serve
PESTO = 171579
SWEETCORN = 169216
GARLIC = 169230
CURRY_POWDER = 170924
PAPRIKA = 171329
CUMIN = 170923
PASTA_SAUCE = 171192    # Tomato pasta sauce
CHOPPED_TOMS = 170051
BATTERED_FISH = 169846
NUGGETS = 173297
BREADED_CHICKEN = 173346
TACO_SHELL = 172800
EGG_FRIED_RICE = 167668
RICE_NOODLES = 168914
CAESAR = 169055
COLESLAW = 170340
PANCAKE = 175009
WAFFLE = 175039
OMELETTE = 172185
FALAFEL = 172455
SOUR_CREAM = 2346387
SALSA = 174524
CREAM_CHEESE = 173418
BRIE = 172177
MUSTARD = 172234
COS = 169247
SPRING_ONION = 170005
CHILLI = 170106
GINGER = 169231
CHEESE_SAUCE = 172200
APPLE_PIE = 175012
BROWNIE = 172713
CHEESECAKE = 172711
ENGLISH_MUFFIN = 172761
HASH_BROWN = 173298
MUSHROOMS_FRIED = 169253
TUNA_MAYO = 175160      # Tuna salad (tuna + mayo)
FRANKFURTER = 172964
BUN = 172796
MASH = 170493
STUFFING = 174931
CRANBERRY = 173961
BAGUETTE = 172675
ROCKET = 169387
SWISS = 171251
BBQ = 174523
GHERKIN = 324653
CHORIZO = 746781
PEPPERONI = 174575
HOISIN = 172886
STICKY_RICE = 169711
NORI = 168458
SRIRACHA = 171186
FISH_FINGERS = 174195
NATURAL_YOG = 171284
GREEK_YOG = 171304
BEEF_PATTY = 174032
GREEN_PEPPER = 170427
OLIVES = 169096
BASIL = 172232
LIME = 168156
LEMON = 167747
MAPLE = 169661
CHOC_SPREAD = 168000
EDAMAME = 170530
WEDGES = 168443
SESAME_OIL = 171016
PEANUT_SAUCE = 174070
MISO = 172442
LEEK = 169246
CELERY = 169988
GREEN_BEANS = 169965
MIXED_VEG = 170472
RICOTTA = 170851
TORTELLINI = 172094
SALAMI = 2759005
PIZZA_SAUCE = 172880
TARTARE = 171826
TURKEY = 171496
LAMB_ROAST = 174313
PORK_SHOULDER = 167846
DUCK = 172411
ROAST_BEEF = 170218
SPONGE = 172707
CUSTARD = 168787
CHOC_ICE_CREAM = 168809
CHOC_PUDDING = 168778
BLUEBERRY_MUFFIN = 172765
DOUGHNUT = 172759
CHIPS = 170118          # chip-shop chips
PEPPERONI_PIZZA = 173280
ITALIAN_DRESSING = 171022
TOFU = 'Tofu, firm'

MEALS = [
    # ── Sandwiches, toasties and wraps ──────────────────────────────────
    ('Ham and cheese toastie', 'toasted sandwich cheese and ham toasty grilled cheese croque', [('White bread', 80), ('Ham, sliced', 40), ('Cheddar cheese', 40), ('Butter', 10)], [('Toastie (170 g)', 170)]),
    ('Cheese toastie', 'toasted sandwich cheese toasty grilled cheese', [('White bread', 80), ('Cheddar cheese', 50), ('Butter', 10)], [('Toastie (140 g)', 140)]),
    ('Cheese and tomato toastie', 'toasted sandwich toasty', [('White bread', 80), ('Cheddar cheese', 40), ('Tomato', 40), ('Butter', 10)], [('Toastie (170 g)', 170)]),
    ('Tuna melt', 'toastie toasted tuna cheese', [('White bread', 80), (TUNA_MAYO, 70), ('Cheddar cheese', 30), ('Butter', 8)], [('Toastie (190 g)', 190)]),
    ('Ham sandwich', 'ham butty sarnie', [('White bread', 80), ('Ham, sliced', 50), ('Butter', 7)], [('Sandwich (137 g)', 137)]),
    ('Ham salad sandwich', 'ham sarnie', [('Wholemeal bread', 80), ('Ham, sliced', 45), ('Iceberg lettuce', 15), ('Tomato', 30), ('Mayonnaise', 10)], [('Sandwich (180 g)', 180)]),
    ('Cheese and pickle sandwich', 'ploughmans sarnie branston', [('White bread', 80), ('Cheddar cheese', 45), (168561, 15), ('Butter', 7)], [('Sandwich (147 g)', 147)]),
    ('Tuna mayo sandwich', 'tuna mayonnaise sarnie', [('White bread', 80), (TUNA_MAYO, 80), ('Cucumber', 15)], [('Sandwich (175 g)', 175)]),
    ('Tuna sweetcorn sandwich', 'tuna mayo sweetcorn sarnie', [('Wholemeal bread', 80), (TUNA_MAYO, 70), (SWEETCORN, 20)], [('Sandwich (170 g)', 170)]),
    ('Chicken mayo sandwich', 'chicken mayonnaise sarnie', [('White bread', 80), ('Chicken breast, roasted', 60), ('Mayonnaise', 15), ('Iceberg lettuce', 10)], [('Sandwich (165 g)', 165)]),
    ('Chicken salad sandwich', 'chicken sarnie', [('Wholemeal bread', 80), ('Chicken breast, roasted', 60), ('Iceberg lettuce', 15), ('Tomato', 30), ('Mayonnaise', 8)], [('Sandwich (193 g)', 193)]),
    ('Chicken and bacon sandwich', 'chicken bacon mayo sarnie', [('White bread', 80), ('Chicken breast, roasted', 50), ('Bacon, cooked', 20), ('Mayonnaise', 15)], [('Sandwich (165 g)', 165)]),
    ('Egg mayo sandwich', 'egg mayonnaise sarnie egg and cress', [('White bread', 80), ('Boiled egg', 70), ('Mayonnaise', 15)], [('Sandwich (165 g)', 165)]),
    ('BLT sandwich', 'bacon lettuce tomato sarnie', [('White bread', 80), ('Bacon, cooked', 30), ('Iceberg lettuce', 15), ('Tomato', 40), ('Mayonnaise', 10)], [('Sandwich (175 g)', 175)]),
    ('Bacon sandwich', 'bacon butty bacon roll bacon sarnie bap', [('White bread', 80), ('Bacon, cooked', 45), ('Butter', 7), ('Tomato ketchup', 15)], [('Sandwich (147 g)', 147)]),
    ('Sausage sandwich', 'sausage butty sausage roll bap sarnie', [('White bread', 80), ('Pork sausages, cooked', 90), ('Butter', 7), ('Tomato ketchup', 15)], [('Sandwich (192 g)', 192)]),
    ('Egg sandwich', 'fried egg butty sarnie', [('White bread', 80), ('Fried egg', 50), ('Butter', 7)], [('Sandwich (137 g)', 137)]),
    ('Bacon and egg sandwich', 'bacon egg butty muffin sarnie', [('White bread', 80), ('Bacon, cooked', 30), ('Fried egg', 50), ('Butter', 5)], [('Sandwich (165 g)', 165)]),
    ('Club sandwich', 'chicken bacon club triple decker', [('White bread', 110), ('Chicken breast, roasted', 60), ('Bacon, cooked', 25), ('Tomato', 30), ('Iceberg lettuce', 15), ('Mayonnaise', 15)], [('Sandwich (255 g)', 255)]),
    ('Prawn mayo sandwich', 'prawn cocktail marie rose sarnie', [('Wholemeal bread', 80), ('Prawns, cooked', 60), ('Mayonnaise', 20), ('Iceberg lettuce', 10)], [('Sandwich (170 g)', 170)]),
    ('Smoked salmon and cream cheese bagel', 'bagel lox', [('Bagel, plain', 90), ('Smoked salmon', 40), (CREAM_CHEESE, 30)], [('Bagel (160 g)', 160)]),
    ('Peanut butter sandwich', 'pb sandwich', [('White bread', 80), ('Peanut butter', 30)], [('Sandwich (110 g)', 110)]),
    ('Peanut butter and jam sandwich', 'pb and j jelly sandwich', [('White bread', 80), ('Peanut butter', 25), ('Jam', 20)], [('Sandwich (125 g)', 125)]),
    ('Jam on toast', 'toast jam', [('White bread', 72), ('Butter', 7), ('Jam', 20)], [('Two slices (99 g)', 99)]),
    ('Buttered toast', 'toast butter', [('White bread', 72), ('Butter', 10)], [('Two slices (82 g)', 82)]),
    ('Peanut butter on toast', 'toast peanut butter', [('Wholemeal bread', 72), ('Peanut butter', 25)], [('Two slices (97 g)', 97)]),
    ('Chocolate spread on toast', 'nutella toast', [('White bread', 72), (CHOC_SPREAD, 25)], [('Two slices (97 g)', 97)]),
    ('Chicken wrap', 'chicken wrap', [(WRAP, 65), ('Chicken breast, roasted', 80), ('Iceberg lettuce', 20), ('Tomato', 30), ('Mayonnaise', 12)], [('Wrap (207 g)', 207)]),
    ('Chicken Caesar wrap', 'caesar wrap', [(WRAP, 65), ('Chicken breast, roasted', 80), (COS, 30), ('Parmesan, grated', 8), (CAESAR, 20)], [('Wrap (203 g)', 203)]),
    ('Falafel wrap', 'falafel houmous wrap vegan', [(WRAP, 65), (FALAFEL, 90), ('Houmous', 30), ('Iceberg lettuce', 20), ('Tomato', 30)], [('Wrap (235 g)', 235)]),
    ('Halloumi wrap', 'halloumi', [(WRAP, 65), ('Feta', 70), (ROCKET, 15), ('Red pepper', 40), ('Houmous', 20)], [('Wrap (210 g)', 210)]),
    ('Hot dog', 'hotdog frankfurter bun', [(BUN, 50), (FRANKFURTER, 55), ('Tomato ketchup', 15), (MUSTARD, 5)], [('Hot dog (125 g)', 125)]),
    ('Cheese and ham baguette', 'baguette sub', [(BAGUETTE, 120), ('Ham, sliced', 50), ('Cheddar cheese', 40), ('Butter', 10)], [('Baguette (220 g)', 220)]),
    ('Chicken baguette', 'chicken mayo baguette sub', [(BAGUETTE, 120), ('Chicken breast, roasted', 70), ('Mayonnaise', 15), ('Iceberg lettuce', 15)], [('Baguette (220 g)', 220)]),
    ('Meatball sub', 'meatball marinara sub', [(BAGUETTE, 120), ('Beef mince, cooked', 100), (PASTA_SAUCE, 60), ('Mozzarella', 30)], [('Sub (310 g)', 310)]),

    # ── Breakfast ────────────────────────────────────────────────────────
    ('Full English breakfast', 'fry up full english cooked breakfast big breakfast', [('Bacon, cooked', 40), ('Pork sausages, cooked', 90), ('Fried egg', 50), ('Baked beans', 135), (MUSHROOMS_FRIED, 50), ('Tomato', 60), ('White bread', 36), ('Butter', 5), (HASH_BROWN, 55)], [('Plate (521 g)', 521)]),
    ('Scrambled eggs on toast', 'eggs toast', [('Scrambled eggs', 120), ('White bread', 72), ('Butter', 7)], [('Plate (199 g)', 199)]),
    ('Poached eggs on toast', 'eggs toast poached', [('Boiled egg', 100), ('Wholemeal bread', 72), ('Butter', 7)], [('Plate (179 g)', 179)]),
    ('Avocado toast', 'smashed avocado toast avo', [('Wholemeal bread', 72), ('Avocado', 80), ('Olive oil', 3), (LEMON, 3)], [('Two slices (158 g)', 158)]),
    ('Avocado toast with poached eggs', 'smashed avo eggs', [('Wholemeal bread', 72), ('Avocado', 80), ('Boiled egg', 100)], [('Plate (252 g)', 252)]),
    ('Eggs Benedict', 'eggs benny hollandaise', [(ENGLISH_MUFFIN, 60), ('Ham, sliced', 40), ('Boiled egg', 100), ('Butter', 20), ('Egg, raw', 15)], [('Plate (235 g)', 235)]),
    ('Cheese omelette', 'omelet', [(OMELETTE, 130), ('Cheddar cheese', 30)], [('Omelette (160 g)', 160)]),
    ('Ham and cheese omelette', 'omelet', [(OMELETTE, 130), ('Ham, sliced', 30), ('Cheddar cheese', 25)], [('Omelette (185 g)', 185)]),
    ('Mushroom omelette', 'omelet', [(OMELETTE, 130), (MUSHROOMS_FRIED, 50)], [('Omelette (180 g)', 180)]),
    ('Pancakes with maple syrup', 'american pancakes stack', [(PANCAKE, 150), (MAPLE, 30), ('Butter', 7)], [('Stack of 3 (187 g)', 187)]),
    ('Pancakes with lemon and sugar', 'crepes shrove tuesday', [(PANCAKE, 120), (LEMON, 10), ('Sugar', 10)], [('Two pancakes (140 g)', 140)]),
    ('Pancakes with banana and Nutella', 'crepes chocolate', [(PANCAKE, 120), ('Banana', 60), (CHOC_SPREAD, 20)], [('Two pancakes (200 g)', 200)]),
    ('Waffles with syrup', 'waffle', [(WAFFLE, 150), (MAPLE, 30)], [('Two waffles (180 g)', 180)]),
    ('French toast', 'eggy bread', [('White bread', 72), ('Egg, raw', 60), ('Semi-skimmed milk', 30), ('Butter', 10)], [('Two slices (172 g)', 172)]),
    ('Porridge with banana and honey', 'oats oatmeal', [('Porridge oats (dry)', 40), ('Semi-skimmed milk', 250), ('Banana', 60), ('Honey', 10)], [('Bowl (360 g)', 360)]),
    ('Porridge with berries', 'oats oatmeal blueberries', [('Porridge oats (dry)', 40), ('Semi-skimmed milk', 250), ('Blueberries', 50)], [('Bowl (340 g)', 340)]),
    ('Overnight oats', 'oats yoghurt', [('Porridge oats (dry)', 45), ('Semi-skimmed milk', 120), ('Greek yoghurt, low-fat', 60), ('Chia seeds', 8), ('Blueberries', 40)], [('Jar (273 g)', 273)]),
    ('Yoghurt with granola and berries', 'yogurt parfait bowl', [('Greek yoghurt, low-fat', 150), ('Granola', 40), ('Blueberries', 40), ('Honey', 8)], [('Bowl (238 g)', 238)]),
    ('Cornflakes with milk', 'cereal', [('Cornflakes', 30), ('Semi-skimmed milk', 125)], [('Bowl (155 g)', 155)]),
    ('Bran flakes with milk', 'cereal', [('Bran flakes', 30), ('Semi-skimmed milk', 125)], [('Bowl (155 g)', 155)]),
    ('Granola with milk', 'cereal', [('Granola', 45), ('Semi-skimmed milk', 125)], [('Bowl (170 g)', 170)]),
    ('Shredded Wheat with milk', 'cereal', [('Shredded Wheat', 45), ('Semi-skimmed milk', 150)], [('Bowl (195 g)', 195)]),
    ('Breakfast burrito', 'burrito eggs', [(WRAP, 65), ('Scrambled eggs', 100), ('Bacon, cooked', 20), ('Cheddar cheese', 25), (SALSA, 30)], [('Burrito (240 g)', 240)]),
    ('Sausage and egg muffin', 'mcmuffin breakfast muffin', [(ENGLISH_MUFFIN, 60), ('Pork sausages, cooked', 50), ('Fried egg', 50), ('Cheddar cheese', 15)], [('Muffin (175 g)', 175)]),
    ('Bacon and egg muffin', 'mcmuffin breakfast muffin', [(ENGLISH_MUFFIN, 60), ('Bacon, cooked', 25), ('Fried egg', 50), ('Cheddar cheese', 15)], [('Muffin (150 g)', 150)]),
    ('Croissant with jam', 'croissant', [('Croissant', 60), ('Jam', 20), ('Butter', 7)], [('One (87 g)', 87)]),
    ('Fruit smoothie', 'smoothie banana berry', [('Banana', 100), ('Strawberries', 80), ('Blueberries', 50), ('Orange juice', 150), ('Greek yoghurt, low-fat', 50)], [('Glass (300 ml)', 300), ('Large (430 ml)', 430)]),
    ('Protein shake with milk', 'whey shake protein drink', [('Whey protein isolate', 30), ('Semi-skimmed milk', 300)], [('Shake (330 ml)', 330)]),
    ('Protein shake with water', 'whey shake protein drink', [('Whey protein isolate', 30), ('Water', 300)], [('Shake (330 ml)', 330)]),
    ('Banana protein smoothie', 'protein shake smoothie peanut butter', [('Whey protein isolate', 30), ('Semi-skimmed milk', 250), ('Banana', 100), ('Peanut butter', 15), ('Porridge oats (dry)', 30)], [('Glass (425 ml)', 425)]),

    # ── British classics ─────────────────────────────────────────────────
    ('Fish and chips', 'chippy fish n chips battered cod chip shop', [(BATTERED_FISH, 170), (CHIPS, 250)], [('Portion (420 g)', 420)]),
    ('Fish and chips with mushy peas', 'chippy peas', [(BATTERED_FISH, 170), (CHIPS, 250), ('Peas, boiled', 80)], [('Portion (500 g)', 500)]),
    ('Sausage and mash', 'bangers and mash gravy', [('Pork sausages, cooked', 135), (MASH, 250), (GRAVY, 80), ('Peas, boiled', 70)], [('Plate (535 g)', 535)]),
    ('Shepherd\'s pie', 'shepherds pie lamb mince mash', [('Lamb mince, cooked', 120), ('Carrots', 40), ('Onion', 40), ('Peas, boiled', 30), (GRAVY, 60), (MASH, 200)], [('Portion (490 g)', 490)]),
    ('Cottage pie', 'cottage pie beef mince mash', [('Beef mince, cooked', 120), ('Carrots', 40), ('Onion', 40), ('Peas, boiled', 30), (GRAVY, 60), (MASH, 200)], [('Portion (490 g)', 490)]),
    ('Roast chicken dinner', 'sunday roast chicken roast', [('Chicken breast, roasted', 140), ('Boiled potatoes', 200), ('Olive oil', 10), ('Carrots', 60), ('Broccoli, boiled', 60), (STUFFING, 50), (GRAVY, 80)], [('Plate (600 g)', 600)]),
    ('Roast beef dinner', 'sunday roast beef yorkshire pudding', [(ROAST_BEEF, 120), ('Boiled potatoes', 200), ('Olive oil', 10), ('Carrots', 60), ('Peas, boiled', 60), (PANCAKE, 40), (GRAVY, 80)], [('Plate (570 g)', 570)]),
    ('Roast lamb dinner', 'sunday roast lamb', [(LAMB_ROAST, 120), ('Boiled potatoes', 200), ('Olive oil', 10), ('Carrots', 60), (GREEN_BEANS, 60), (GRAVY, 80)], [('Plate (530 g)', 530)]),
    ('Roast pork dinner', 'sunday roast pork crackling', [(PORK_SHOULDER, 120), ('Boiled potatoes', 200), ('Olive oil', 10), ('Cabbage', 60), ('Carrots', 60), (GRAVY, 80)], [('Plate (530 g)', 530)]),
    ('Christmas dinner', 'turkey dinner roast turkey', [(TURKEY, 130), ('Boiled potatoes', 200), ('Olive oil', 12), ('Brussels sprouts, boiled', 60), ('Carrots', 60), ('Pork sausages, cooked', 40), ('Bacon, cooked', 15), (STUFFING, 50), (CRANBERRY, 25), (GRAVY, 80)], [('Plate (672 g)', 672)]),
    ('Toad in the hole', 'sausages yorkshire pudding batter', [('Pork sausages, cooked', 135), (PANCAKE, 120), (GRAVY, 60)], [('Portion (315 g)', 315)]),
    ('Bangers, beans and chips', 'sausage beans chips', [('Pork sausages, cooked', 135), ('Baked beans', 135), ('Oven chips', 165)], [('Plate (435 g)', 435)]),
    ('Steak and chips', 'steak frites sirloin', [('Sirloin steak, grilled', 200), ('Oven chips', 200), (MUSHROOMS_FRIED, 50), ('Tomato', 60)], [('Plate (510 g)', 510)]),
    ('Steak pie', 'steak and ale pie beef pie', [(ROAST_BEEF, 110), (GRAVY, 80), ('Onion', 30), (PUFF, 70)], [('Pie (290 g)', 290)]),
    ('Chicken and mushroom pie', 'chicken pie', [('Chicken breast, roasted', 100), (MUSHROOMS_FRIED, 50), ('Double cream', 30), (SHORTCRUST, 80)], [('Pie (260 g)', 260)]),
    ('Pie, mash and peas', 'pie and mash', [(ROAST_BEEF, 100), (GRAVY, 100), (SHORTCRUST, 70), (MASH, 200), ('Peas, boiled', 70)], [('Plate (540 g)', 540)]),
    ('Cornish pasty', 'pasty steak pasty', [(ROAST_BEEF, 60), ('Boiled potatoes', 50), ('Onion', 20), ('Carrots', 15), (SHORTCRUST, 105)], [('Pasty (250 g)', 250)]),
    ('Sausage roll', 'sausage roll greggs', [('Pork sausages, cooked', 55), (PUFF, 50)], [('One (105 g)', 105)]),
    ('Fish finger sandwich', 'fish finger butty', [('White bread', 80), (FISH_FINGERS, 84), ('Tomato ketchup', 15), ('Butter', 7)], [('Sandwich (186 g)', 186)]),
    ('Fish fingers, chips and beans', 'fish fingers chips beans', [(FISH_FINGERS, 112), ('Oven chips', 165), ('Baked beans', 135)], [('Plate (412 g)', 412)]),
    ('Jacket potato with beans and cheese', 'baked potato beans cheese', [('Jacket potato', 220), ('Baked beans', 135), ('Cheddar cheese', 40), ('Butter', 7)], [('Plate (402 g)', 402)]),
    ('Jacket potato with tuna mayo', 'baked potato tuna', [('Jacket potato', 220), (TUNA_MAYO, 100), ('Butter', 7)], [('Plate (327 g)', 327)]),
    ('Jacket potato with cheese', 'baked potato cheese', [('Jacket potato', 220), ('Cheddar cheese', 50), ('Butter', 10)], [('Plate (280 g)', 280)]),
    ('Jacket potato with chilli', 'baked potato chilli con carne', [('Jacket potato', 220), ('Beef mince, cooked', 80), ('Kidney beans, tinned', 50), (CHOPPED_TOMS, 80)], [('Plate (430 g)', 430)]),
    ('Cheese on toast', 'welsh rarebit', [('White bread', 72), ('Cheddar cheese', 50)], [('Two slices (122 g)', 122)]),
    ('Egg and chips', 'chips egg', [('Fried egg', 100), ('Oven chips', 200)], [('Plate (300 g)', 300)]),
    ('Ploughman\'s lunch', 'ploughmans', [('Cheddar cheese', 60), ('Ham, sliced', 40), (BAGUETTE, 80), ('Apple', 80), (GHERKIN, 30), ('Butter', 10), ('Iceberg lettuce', 20)], [('Plate (320 g)', 320)]),
    ('Beef stew with dumplings', 'beef casserole stew', [(ROAST_BEEF, 120), ('Carrots', 60), ('Onion', 40), ('Boiled potatoes', 100), (GRAVY, 120), (PANCAKE, 50)], [('Bowl (490 g)', 490)]),
    ('Fish pie', 'fish pie mash', [('Cod, cooked', 80), ('Salmon fillet, cooked', 50), ('Prawns, cooked', 30), (CHEESE_SAUCE, 100), (MASH, 180)], [('Portion (440 g)', 440)]),
    ('Kedgeree', 'smoked haddock rice', [('Haddock, cooked', 100), ('White rice, cooked', 180), ('Boiled egg', 50), ('Butter', 10), (CURRY_POWDER, 2)], [('Plate (342 g)', 342)]),

    # ── Italian ──────────────────────────────────────────────────────────
    ('Lasagne', 'lasagna beef lasagne', [('Pasta, cooked', 120), ('Beef mince, cooked', 100), (PASTA_SAUCE, 100), (CHEESE_SAUCE, 80), ('Cheddar cheese', 20)], [('Portion (420 g)', 420)]),
    ('Spaghetti carbonara', 'carbonara pasta bacon egg', [('Pasta, cooked', 230), ('Bacon, cooked', 40), ('Egg, raw', 50), ('Parmesan, grated', 20), ('Double cream', 20)], [('Plate (360 g)', 360)]),
    ('Macaroni cheese', 'mac and cheese mac n cheese', [('Pasta, cooked', 220), (CHEESE_SAUCE, 130), ('Cheddar cheese', 20)], [('Bowl (370 g)', 370)]),
    ('Pasta bake', 'chicken pasta bake tomato', [('Pasta, cooked', 220), ('Chicken breast, roasted', 80), (PASTA_SAUCE, 120), ('Cheddar cheese', 30)], [('Bowl (450 g)', 450)]),
    ('Tuna pasta bake', 'tuna pasta', [('Pasta, cooked', 220), ('Tuna, tinned in spring water', 80), (CHEESE_SAUCE, 80), (SWEETCORN, 40), ('Cheddar cheese', 25)], [('Bowl (445 g)', 445)]),
    ('Tuna pasta salad', 'tuna pasta mayo', [('Pasta, cooked', 180), ('Tuna, tinned in spring water', 80), (SWEETCORN, 40), ('Mayonnaise', 20)], [('Bowl (320 g)', 320)]),
    ('Pesto pasta', 'pasta pesto', [('Pasta, cooked', 230), (PESTO, 40), ('Parmesan, grated', 10)], [('Bowl (280 g)', 280)]),
    ('Chicken pesto pasta', 'pesto pasta chicken', [('Pasta, cooked', 230), ('Chicken breast, roasted', 100), (PESTO, 35)], [('Bowl (365 g)', 365)]),
    ('Pasta with tomato sauce', 'pasta arrabbiata napoli marinara', [('Pasta, cooked', 230), (PASTA_SAUCE, 120), ('Parmesan, grated', 8)], [('Bowl (358 g)', 358)]),
    ('Spaghetti and meatballs', 'meatballs pasta', [('Pasta, cooked', 230), ('Beef mince, cooked', 120), (PASTA_SAUCE, 120), ('Parmesan, grated', 8)], [('Plate (478 g)', 478)]),
    ('Creamy chicken pasta', 'chicken pasta cream sauce alfredo', [('Pasta, cooked', 230), ('Chicken breast, roasted', 100), ('Double cream', 50), ('Parmesan, grated', 15), (MUSHROOMS_FRIED, 40)], [('Bowl (435 g)', 435)]),
    ('Prawn linguine', 'prawn pasta garlic chilli', [('Pasta, cooked', 230), ('Prawns, cooked', 100), ('Olive oil', 15), (GARLIC, 5), ('Tomato', 60)], [('Plate (410 g)', 410)]),
    ('Cheese tortellini', 'tortellini pasta', [(TORTELLINI, 250), (PASTA_SAUCE, 80)], [('Bowl (330 g)', 330)]),
    ('Mushroom risotto', 'risotto', [('White rice, cooked', 250), (MUSHROOMS_FRIED, 80), ('Parmesan, grated', 20), ('Butter', 15), ('Onion', 30)], [('Bowl (395 g)', 395)]),
    ('Chicken risotto', 'risotto', [('White rice, cooked', 250), ('Chicken breast, roasted', 100), ('Parmesan, grated', 15), ('Butter', 10), ('Onion', 30), ('Peas, boiled', 40)], [('Bowl (445 g)', 445)]),
    ('Margherita pizza', 'pizza cheese tomato', [('Cheese pizza', 300)], [('Half a 12" pizza (300 g)', 300), ('Whole 12" pizza (600 g)', 600), ('Slice (100 g)', 100)]),
    ('Pepperoni pizza', 'pizza', [(PEPPERONI_PIZZA, 300)], [('Half a 12" pizza (300 g)', 300), ('Whole 12" pizza (600 g)', 600), ('Slice (110 g)', 110)]),
    ('Ham and pineapple pizza', 'hawaiian pizza', [('Cheese pizza', 240), ('Ham, sliced', 35), ('Pineapple', 35)], [('Half a 12" pizza (310 g)', 310), ('Slice (105 g)', 105)]),
    ('Garlic bread', 'garlic baguette', [(BAGUETTE, 70), ('Butter', 15), (GARLIC, 4)], [('Four slices (89 g)', 89)]),
    ('Chicken parmigiana', 'chicken parmo parmesan', [(BREADED_CHICKEN, 180), (PASTA_SAUCE, 80), ('Mozzarella', 50)], [('Portion (310 g)', 310)]),
    ('Caprese salad', 'tomato mozzarella basil', [('Tomato', 150), ('Mozzarella', 125), (BASIL, 5), ('Olive oil', 10)], [('Plate (290 g)', 290)]),

    # ── Curries and South Asian ─────────────────────────────────────────
    ('Chicken tikka masala with rice', 'tikka masala curry ctm', [('Chicken breast, roasted', 150), (CHOPPED_TOMS, 100), ('Double cream', 40), (NATURAL_YOG, 30), ('Onion', 40), ('Olive oil', 10), (CURRY_POWDER, 5), ('White rice, cooked', 250)], [('Plate (625 g)', 625)]),
    ('Chicken tikka masala', 'tikka masala curry ctm', [('Chicken breast, roasted', 150), (CHOPPED_TOMS, 100), ('Double cream', 40), (NATURAL_YOG, 30), ('Onion', 40), ('Olive oil', 10), (CURRY_POWDER, 5)], [('Portion (375 g)', 375)]),
    ('Chicken korma with rice', 'korma curry mild', [('Chicken breast, roasted', 150), (COCONUT_MILK, 60), ('Double cream', 40), ('Almonds', 15), ('Onion', 40), ('Olive oil', 10), (CURRY_POWDER, 4), ('White rice, cooked', 250)], [('Plate (569 g)', 569)]),
    ('Chicken curry with rice', 'curry chicken jalfrezi madras balti bhuna', [('Chicken thigh, roasted', 150), (CHOPPED_TOMS, 120), ('Onion', 60), ('Red pepper', 40), ('Olive oil', 12), (CURRY_POWDER, 6), ('White rice, cooked', 250)], [('Plate (638 g)', 638)]),
    ('Butter chicken with rice', 'murgh makhani', [('Chicken thigh, roasted', 150), (CHOPPED_TOMS, 100), ('Butter', 20), ('Double cream', 40), (CURRY_POWDER, 5), ('White rice, cooked', 250)], [('Plate (565 g)', 565)]),
    ('Lamb rogan josh with rice', 'lamb curry', [(LAMB_ROAST, 140), (CHOPPED_TOMS, 120), ('Onion', 60), (NATURAL_YOG, 30), ('Olive oil', 12), (CURRY_POWDER, 6), ('White rice, cooked', 250)], [('Plate (618 g)', 618)]),
    ('Chickpea curry with rice', 'chana masala vegan curry', [('Chickpeas, tinned', 150), (CHOPPED_TOMS, 120), ('Onion', 60), ('Spinach', 40), ('Olive oil', 12), (CURRY_POWDER, 6), ('White rice, cooked', 250)], [('Plate (638 g)', 638)]),
    ('Dal with rice', 'dhal lentil curry tarka', [('Lentils, boiled', 200), (CHOPPED_TOMS, 60), ('Onion', 40), ('Olive oil', 10), (CURRY_POWDER, 5), ('White rice, cooked', 250)], [('Plate (565 g)', 565)]),
    ('Thai green curry with rice', 'green curry chicken thai', [('Chicken breast, roasted', 130), (COCONUT_MILK, 120), (GREEN_BEANS, 50), ('Courgette', 50), ('Olive oil', 8), ('White rice, cooked', 250)], [('Plate (608 g)', 608)]),
    ('Thai red curry with rice', 'red curry chicken thai', [('Chicken breast, roasted', 130), (COCONUT_MILK, 120), ('Red pepper', 60), ('Olive oil', 8), ('White rice, cooked', 250)], [('Plate (568 g)', 568)]),
    ('Chicken biryani', 'biryani', [('Chicken thigh, roasted', 140), ('White rice, cooked', 300), ('Onion', 50), (NATURAL_YOG, 30), ('Olive oil', 15), (CURRY_POWDER, 5)], [('Plate (540 g)', 540)]),
    ('Naan bread', 'naan nan plain', [(NAAN, 90)], [('Half a naan (45 g)', 45), ('Whole naan (90 g)', 90)]),
    ('Garlic naan', 'naan nan garlic', [(NAAN, 90), ('Butter', 8), (GARLIC, 3)], [('Whole naan (101 g)', 101)]),
    ('Pilau rice', 'pilau pilaf rice', [('White rice, cooked', 250), ('Olive oil', 8), ('Onion', 15)], [('Portion (273 g)', 273)]),
    ('Onion bhaji', 'bhajis', [('Onion', 50), ('Chickpeas, tinned', 30), ('Olive oil', 12)], [('Two bhajis (92 g)', 92)]),

    # ── Chinese, Japanese, Thai, other Asian ────────────────────────────
    ('Egg fried rice', 'fried rice chinese', [(EGG_FRIED_RICE, 250), ('Egg, raw', 25)], [('Portion (275 g)', 275)]),
    ('Chicken fried rice', 'fried rice chinese', [(EGG_FRIED_RICE, 250), ('Chicken breast, roasted', 80)], [('Portion (330 g)', 330)]),
    ('Chicken chow mein', 'chow mein noodles chinese', [('Egg noodles, cooked', 200), ('Chicken breast, roasted', 100), ('Onion', 40), ('Red pepper', 40), (SOY, 15), (SESAME_OIL, 8)], [('Portion (403 g)', 403)]),
    ('Sweet and sour chicken with rice', 'sweet and sour chinese', [(BREADED_CHICKEN, 150), (174066, 80), ('Pineapple', 40), ('Red pepper', 40), ('White rice, cooked', 250)], [('Plate (560 g)', 560)]),
    ('Chicken stir fry with noodles', 'stir fry noodles', [('Egg noodles, cooked', 200), ('Chicken breast, roasted', 120), ('Broccoli, boiled', 60), ('Red pepper', 50), (SOY, 15), (SESAME_OIL, 8)], [('Plate (453 g)', 453)]),
    ('Beef stir fry with rice', 'stir fry beef black bean', [('Sirloin steak, grilled', 120), ('Red pepper', 50), ('Onion', 40), ('Broccoli, boiled', 50), (SOY, 15), (SESAME_OIL, 8), ('White rice, cooked', 250)], [('Plate (533 g)', 533)]),
    ('Tofu stir fry with rice', 'vegan stir fry tofu', [(TOFU, 150), ('Broccoli, boiled', 60), ('Red pepper', 50), (SOY, 15), (SESAME_OIL, 8), ('White rice, cooked', 250)], [('Plate (533 g)', 533)]),
    ('Crispy chilli beef', 'chilli beef chinese takeaway', [('Sirloin steak, grilled', 100), ('Olive oil', 20), ('Sugar', 20), (SRIRACHA, 15), ('Red pepper', 30)], [('Portion (185 g)', 185)]),
    ('Crispy duck pancakes', 'peking duck hoisin', [(DUCK, 100), (HOISIN, 30), (CORN_TORTILLA, 40), ('Cucumber', 30), (SPRING_ONION, 15)], [('Portion (215 g)', 215)]),
    ('Pad Thai', 'pad thai noodles prawn chicken', [(RICE_NOODLES, 200), ('Chicken breast, roasted', 80), ('Egg, raw', 30), ('Peanut butter', 10), (SOY, 10), (LIME, 10), ('Sugar', 8), ('Olive oil', 10)], [('Plate (358 g)', 358)]),
    ('Chicken katsu curry', 'katsu curry japanese', [(BREADED_CHICKEN, 150), ('White rice, cooked', 250), ('Carrots', 30), ('Onion', 30), (CURRY_POWDER, 5), ('Olive oil', 8)], [('Plate (473 g)', 473)]),
    ('Chicken teriyaki with rice', 'teriyaki', [('Chicken thigh, roasted', 150), (171167, 40), ('Broccoli, boiled', 60), ('White rice, cooked', 250)], [('Plate (500 g)', 500)]),
    ('Salmon sushi', 'sushi nigiri maki', [(STICKY_RICE, 150), ('Smoked salmon', 50), (NORI, 5), (SOY, 10)], [('8 pieces (215 g)', 215)]),
    ('Vegetable sushi', 'sushi maki cucumber avocado', [(STICKY_RICE, 150), ('Cucumber', 30), ('Avocado', 30), (NORI, 5), (SOY, 10)], [('8 pieces (225 g)', 225)]),
    ('Chicken ramen', 'ramen noodle soup', [('Egg noodles, cooked', 200), ('Chicken breast, roasted', 80), ('Boiled egg', 50), (MISO, 20), ('Spinach', 30), (SPRING_ONION, 10), ('Water', 300)], [('Bowl (690 g)', 690)]),
    ('Poke bowl', 'poke salmon rice bowl', [(STICKY_RICE, 180), ('Salmon fillet, cooked', 100), (EDAMAME, 40), ('Avocado', 50), ('Cucumber', 40), (SOY, 10)], [('Bowl (420 g)', 420)]),
    ('Spring rolls', 'vegetable spring rolls', [(WRAP, 40), ('Cabbage', 40), ('Carrots', 20), ('Olive oil', 12)], [('Four mini rolls (112 g)', 112)]),

    # ── Mexican and American ────────────────────────────────────────────
    ('Chilli con carne with rice', 'chili chilli con carne', [('Beef mince, cooked', 120), ('Kidney beans, tinned', 80), (CHOPPED_TOMS, 120), ('Onion', 40), (CUMIN, 2), (PAPRIKA, 2), ('White rice, cooked', 250)], [('Plate (614 g)', 614)]),
    ('Chilli con carne', 'chili chilli', [('Beef mince, cooked', 120), ('Kidney beans, tinned', 80), (CHOPPED_TOMS, 120), ('Onion', 40), (CUMIN, 2), (PAPRIKA, 2)], [('Bowl (364 g)', 364)]),
    ('Chicken fajitas', 'fajita wraps', [(WRAP, 130), ('Chicken breast, roasted', 130), ('Red pepper', 60), ('Onion', 40), (SOUR_CREAM, 30), (SALSA, 30), ('Cheddar cheese', 20)], [('Two fajitas (440 g)', 440)]),
    ('Chicken burrito', 'burrito', [(WRAP, 80), ('Chicken breast, roasted', 100), ('White rice, cooked', 100), ('Kidney beans, tinned', 50), ('Cheddar cheese', 25), (SALSA, 40), (SOUR_CREAM, 20)], [('Burrito (415 g)', 415)]),
    ('Beef burrito', 'burrito', [(WRAP, 80), ('Beef mince, cooked', 100), ('White rice, cooked', 100), ('Kidney beans, tinned', 50), ('Cheddar cheese', 25), (SALSA, 40)], [('Burrito (395 g)', 395)]),
    ('Burrito bowl', 'chicken burrito bowl chipotle', [('Chicken breast, roasted', 120), ('Brown rice, cooked', 150), ('Kidney beans, tinned', 60), (SWEETCORN, 40), (SALSA, 40), ('Avocado', 50), ('Iceberg lettuce', 30), ('Cheddar cheese', 20)], [('Bowl (510 g)', 510)]),
    ('Beef tacos', 'tacos', [(TACO_SHELL, 39), ('Beef mince, cooked', 90), ('Cheddar cheese', 25), ('Iceberg lettuce', 20), ('Tomato', 30), (SALSA, 20)], [('Three tacos (224 g)', 224)]),
    ('Chicken quesadilla', 'quesadilla', [(WRAP, 130), ('Chicken breast, roasted', 90), ('Cheddar cheese', 60), ('Red pepper', 30)], [('Quesadilla (310 g)', 310)]),
    ('Nachos with cheese', 'nachos', [(173143, 80), ('Cheddar cheese', 50), (SALSA, 40), (SOUR_CREAM, 20)], [('Plate (190 g)', 190)]),
    ('Loaded nachos', 'nachos beef chilli', [(173143, 80), ('Beef mince, cooked', 60), ('Kidney beans, tinned', 40), ('Cheddar cheese', 50), (SALSA, 40), (SOUR_CREAM, 25), ('Avocado', 40)], [('Plate (335 g)', 335)]),
    ('Cheeseburger', 'burger cheese burger', [(BUN, 60), (BEEF_PATTY, 110), ('Cheddar cheese', 20), ('Iceberg lettuce', 10), ('Tomato', 20), ('Tomato ketchup', 15), (GHERKIN, 10)], [('Burger (245 g)', 245)]),
    ('Beef burger', 'hamburger burger', [(BUN, 60), (BEEF_PATTY, 110), ('Iceberg lettuce', 10), ('Tomato', 20), ('Onion', 10), ('Tomato ketchup', 15)], [('Burger (225 g)', 225)]),
    ('Burger and chips', 'burger fries meal', [(BUN, 60), (BEEF_PATTY, 110), ('Cheddar cheese', 20), ('Iceberg lettuce', 10), ('Tomato ketchup', 15), (CHIPS, 150)], [('Meal (365 g)', 365)]),
    ('Bacon cheeseburger', 'burger bacon', [(BUN, 60), (BEEF_PATTY, 110), ('Cheddar cheese', 20), ('Bacon, cooked', 20), ('Tomato ketchup', 15), ('Iceberg lettuce', 10)], [('Burger (235 g)', 235)]),
    ('Chicken burger', 'crispy chicken burger fillet', [(BUN, 60), (BREADED_CHICKEN, 120), ('Iceberg lettuce', 15), ('Mayonnaise', 15)], [('Burger (210 g)', 210)]),
    ('Veggie burger', 'bean burger vegetarian', [(BUN, 60), (FALAFEL, 100), ('Iceberg lettuce', 15), ('Tomato', 20), ('Mayonnaise', 10)], [('Burger (205 g)', 205)]),
    ('Chicken nuggets and chips', 'nuggets fries', [(NUGGETS, 120), (CHIPS, 150), ('Tomato ketchup', 20)], [('Meal (290 g)', 290)]),
    ('Fried chicken and chips', 'kfc chicken bucket', [(BREADED_CHICKEN, 200), (CHIPS, 150), (COLESLAW, 80)], [('Meal (430 g)', 430)]),
    ('Chicken wings', 'wings bbq buffalo', [('Chicken thigh, roasted', 150), (BBQ, 30)], [('Six wings (180 g)', 180)]),
    ('Pulled pork bun', 'pulled pork burger bbq', [(BUN, 60), (173344, 120), (COLESLAW, 40)], [('Bun (220 g)', 220)]),
    ('BBQ ribs', 'ribs spare ribs barbecue', [(167854, 200), (BBQ, 40)], [('Half rack (240 g)', 240)]),

    # ── Kebabs, Mediterranean, Middle Eastern ───────────────────────────
    ('Doner kebab', 'kebab doner wrap takeaway', [(PITTA, 90), ('Lamb mince, cooked', 150), ('Iceberg lettuce', 30), ('Onion', 20), ('Tomato', 30), (NATURAL_YOG, 30), (SRIRACHA, 10)], [('Kebab (360 g)', 360)]),
    ('Chicken shish kebab', 'shish kebab chicken pitta', [(PITTA, 90), ('Chicken breast, roasted', 150), ('Iceberg lettuce', 30), ('Tomato', 30), (NATURAL_YOG, 30)], [('Kebab (330 g)', 330)]),
    ('Chicken gyros', 'gyros pitta souvlaki', [(PITTA, 90), ('Chicken thigh, roasted', 130), ('Tomato', 30), ('Onion', 15), (GREEK_YOG, 30), ('Cucumber', 20), (CHIPS, 40)], [('Pitta (355 g)', 355)]),
    ('Falafel and houmous', 'falafel mezze', [(FALAFEL, 120), ('Houmous', 60), (PITTA, 60), ('Cucumber', 40), ('Tomato', 40)], [('Plate (320 g)', 320)]),
    ('Greek salad', 'feta salad horiatiki', [('Tomato', 120), ('Cucumber', 80), ('Feta', 60), (OLIVES, 25), ('Onion', 20), ('Olive oil', 15)], [('Bowl (320 g)', 320)]),
    ('Moussaka', 'moussaka aubergine lamb', [('Lamb mince, cooked', 110), ('Aubergine', 100), (CHOPPED_TOMS, 80), (CHEESE_SAUCE, 80), ('Olive oil', 10)], [('Portion (380 g)', 380)]),
    ('Paella', 'seafood paella chicken chorizo', [('White rice, cooked', 220), ('Chicken thigh, roasted', 60), ('Prawns, cooked', 50), (CHORIZO, 25), ('Peas, boiled', 30), ('Red pepper', 30), ('Olive oil', 10)], [('Plate (425 g)', 425)]),
    ('Shakshuka', 'eggs tomato', [('Egg, raw', 100), (CHOPPED_TOMS, 200), ('Red pepper', 50), ('Onion', 40), ('Olive oil', 10), (CUMIN, 2)], [('Pan (402 g)', 402)]),

    # ── Salads and bowls ─────────────────────────────────────────────────
    ('Chicken Caesar salad', 'caesar salad', [(COS, 100), ('Chicken breast, roasted', 120), ('Parmesan, grated', 15), (CAESAR, 30), (174925, 20)], [('Bowl (285 g)', 285)]),
    ('Tuna Niçoise salad', 'nicoise salad tuna', [('Tuna, tinned in spring water', 100), ('Boiled egg', 50), ('Boiled potatoes', 100), (GREEN_BEANS, 50), ('Tomato', 50), (OLIVES, 15), (ITALIAN_DRESSING, 20)], [('Bowl (385 g)', 385)]),
    ('Chicken salad', 'grilled chicken salad', [('Chicken breast, roasted', 120), ('Iceberg lettuce', 60), ('Tomato', 60), ('Cucumber', 50), ('Red pepper', 30), (ITALIAN_DRESSING, 20)], [('Bowl (340 g)', 340)]),
    ('Quinoa salad', 'quinoa bowl', [('Quinoa, cooked', 180), ('Chickpeas, tinned', 60), ('Cucumber', 50), ('Tomato', 50), ('Feta', 30), ('Olive oil', 10)], [('Bowl (380 g)', 380)]),
    ('Chicken, rice and broccoli', 'meal prep chicken rice gym', [('Chicken breast, roasted', 150), ('White rice, cooked', 200), ('Broccoli, boiled', 100)], [('Box (450 g)', 450)]),
    ('Salmon, rice and veg', 'meal prep salmon', [('Salmon fillet, cooked', 130), ('Brown rice, cooked', 180), ('Broccoli, boiled', 80), ('Carrots', 50)], [('Plate (440 g)', 440)]),
    ('Steak, sweet potato and greens', 'meal prep steak', [('Sirloin steak, grilled', 170), ('Sweet potato, baked', 200), (GREEN_BEANS, 80), ('Olive oil', 5)], [('Plate (455 g)', 455)]),
    ('Coleslaw', 'slaw', [(COLESLAW, 100)], [('Side (80 g)', 80), ('Tub (300 g)', 300)]),
    ('Potato salad', 'potato mayo salad', [('Boiled potatoes', 150), ('Mayonnaise', 30), (SPRING_ONION, 10)], [('Side (190 g)', 190)]),

    # ── Soups ────────────────────────────────────────────────────────────
    ('Tomato soup', 'cream of tomato soup heinz', [(172882, 150), ('Water', 150)], [('Bowl (300 g)', 300), ('Tin (400 g)', 400)]),
    ('Chicken noodle soup', 'soup', [(171543, 150), ('Water', 150)], [('Bowl (300 g)', 300)]),
    ('Minestrone soup', 'soup', [(171153, 150), ('Water', 150)], [('Bowl (300 g)', 300)]),
    ('Lentil soup', 'red lentil soup', [('Lentils, boiled', 120), ('Carrots', 50), ('Onion', 30), (CHOPPED_TOMS, 60), ('Olive oil', 5), ('Water', 100)], [('Bowl (365 g)', 365)]),
    ('Leek and potato soup', 'soup', [(LEEK, 80), ('Boiled potatoes', 120), ('Semi-skimmed milk', 60), ('Butter', 8), ('Water', 100)], [('Bowl (368 g)', 368)]),
    ('Vegetable soup', 'veg soup', [(MIXED_VEG, 150), ('Boiled potatoes', 60), (CHOPPED_TOMS, 60), ('Water', 100)], [('Bowl (370 g)', 370)]),
    ('Soup and a roll', 'soup bread roll', [(172882, 150), ('Water', 150), (BUN, 50), ('Butter', 7)], [('Bowl and roll (357 g)', 357)]),

    # ── Snacks, sides and desserts ──────────────────────────────────────
    ('Chips and cheese', 'cheesy chips', [(CHIPS, 200), ('Cheddar cheese', 40)], [('Portion (240 g)', 240)]),
    ('Chips and gravy', 'chips gravy', [(CHIPS, 200), (GRAVY, 80)], [('Portion (280 g)', 280)]),
    ('Cheesy beans on toast', 'beans toast cheese', [('Baked beans', 207), ('White bread', 72), ('Cheddar cheese', 30), ('Butter', 7)], [('Two slices (316 g)', 316)]),
    ('Apple crumble and custard', 'crumble custard', [('Apple', 120), ('Sugar', 15), ('Butter', 20), (SHORTCRUST, 30), (CUSTARD, 120)], [('Bowl (305 g)', 305)]),
    ('Apple pie and custard', 'apple pie', [(APPLE_PIE, 125), (CUSTARD, 120)], [('Bowl (245 g)', 245)]),
    ('Sticky toffee pudding', 'sticky toffee', [(SPONGE, 100), ('Sugar', 25), ('Butter', 15), ('Double cream', 30)], [('Portion (170 g)', 170)]),
    ('Victoria sponge', 'sponge cake jam cream', [(SPONGE, 70), ('Jam', 15), ('Double cream', 15)], [('Slice (100 g)', 100)]),
    ('Chocolate brownie', 'brownie', [(BROWNIE, 60)], [('Brownie (60 g)', 60)]),
    ('Cheesecake', 'cheesecake slice', [(CHEESECAKE, 110)], [('Slice (110 g)', 110)]),
    ('Strawberries and cream', 'wimbledon strawberries', [('Strawberries', 150), ('Double cream', 30)], [('Bowl (180 g)', 180)]),
    ('Ice cream sundae', 'sundae', [('Vanilla ice cream', 120), (CHOC_ICE_CREAM, 60), ('Strawberries', 40), ('Double cream', 15)], [('Sundae (235 g)', 235)]),
    ('Chocolate pudding', 'chocolate mousse pot', [(CHOC_PUDDING, 120)], [('Pot (120 g)', 120)]),
    ('Blueberry muffin', 'muffin', [(BLUEBERRY_MUFFIN, 110)], [('Muffin (110 g)', 110)]),
    ('Jam doughnut', 'donut doughnut', [(DOUGHNUT, 85)], [('Doughnut (85 g)', 85)]),
    ('Fruit salad', 'fruit bowl', [('Apple', 60), ('Banana', 60), ('Orange', 60), ('Grapes', 50), ('Strawberries', 50)], [('Bowl (280 g)', 280)]),
    ('Houmous and veg sticks', 'hummus crudites dip', [('Houmous', 60), ('Carrots', 60), ('Cucumber', 60), ('Red pepper', 40)], [('Snack (220 g)', 220)]),
    ('Apple and peanut butter', 'snack', [('Apple', 150), ('Peanut butter', 20)], [('Snack (170 g)', 170)]),
    ('Cheese and crackers', 'crackers cheese', [('Cheddar cheese', 40), (174925, 30), ('Grapes', 50)], [('Plate (120 g)', 120)]),
    ('Trail mix', 'nuts and raisins', [('Almonds', 15), ('Cashews', 10), ('Raisins', 15), ('Dark chocolate, 70–85%', 10)], [('Handful (50 g)', 50)]),
]
