-- Valori nutriționale ESTIMATIVE (generat de tools/nutritie/calc.mjs; nu edita de mână).
-- Actualizează doar rândurile unde id-ul ȘI numele se potrivesc; rezultatul arată ce s-a schimbat.
with v(id, name, nutrition, grams) as (values
  (1, 'Pub Burger', '{"kcal":254,"fat":14.8,"sat_fat":3.5,"carbs":20.3,"sugar":2.4,"protein":9.7,"salt":0.8}'::jsonb, '530 g'),
  (2, 'BLT Burger', '{"kcal":250,"fat":15.3,"sat_fat":3.9,"carbs":17.4,"sugar":2.1,"protein":10.7,"salt":1}'::jsonb, '625 g'),
  (3, 'Juicy Burger', '{"kcal":247,"fat":13.7,"sat_fat":3.4,"carbs":21.1,"sugar":3.5,"protein":9.7,"salt":0.9}'::jsonb, '545 g'),
  (4, 'Patrik Burger', '{"kcal":247,"fat":14,"sat_fat":3.3,"carbs":21,"sugar":4,"protein":9.1,"salt":0.9}'::jsonb, '570 g'),
  (5, 'Fire Ball Burger', '{"kcal":235,"fat":13.1,"sat_fat":3.1,"carbs":20.2,"sugar":4,"protein":8.7,"salt":0.9}'::jsonb, '600 g'),
  (6, 'Jackass Burger', '{"kcal":260,"fat":15.4,"sat_fat":4.3,"carbs":19.7,"sugar":3.8,"protein":10.6,"salt":1.1}'::jsonb, '615 g'),
  (7, 'Sweet Baby Burger', '{"kcal":256,"fat":14.4,"sat_fat":3.6,"carbs":21.6,"sugar":4.7,"protein":9.6,"salt":0.8}'::jsonb, '565 g'),
  (8, 'Big Daddy Burger', '{"kcal":258,"fat":16.7,"sat_fat":5,"carbs":12.9,"sugar":1.6,"protein":13.8,"salt":1}'::jsonb, '855 g'),
  (9, 'Nachos & sos cașcaval', '{"kcal":406,"fat":21.5,"sat_fat":4.2,"carbs":46.1,"sugar":1.3,"protein":7,"salt":1.2}'::jsonb, '170 g'),
  (10, 'Batonașe mozzarella', '{"kcal":238,"fat":13.6,"sat_fat":5.3,"carbs":19,"sugar":2.1,"protein":10.1,"salt":1.2}'::jsonb, '200 g'),
  (11, 'Bulete de cartofi cu chiftele', '{"kcal":241,"fat":14.4,"sat_fat":3.4,"carbs":18.9,"sugar":1,"protein":9,"salt":1}'::jsonb, '350 g'),
  (12, 'Bruschetta', '{"kcal":167,"fat":5.1,"sat_fat":0.8,"carbs":26,"sugar":2.7,"protein":4.6,"salt":0.6}'::jsonb, '220 g'),
  (13, 'Crostini cu roșii', '{"kcal":177,"fat":5.1,"sat_fat":0.8,"carbs":28.1,"sugar":2.7,"protein":5,"salt":0.6}'::jsonb, '200 g'),
  (14, 'Salată cu pui', '{"kcal":105,"fat":4.3,"sat_fat":0.7,"carbs":6.1,"sugar":1.6,"protein":10.5,"salt":0.4}'::jsonb, '435 g'),
  (15, 'Salată Pub', '{"kcal":126,"fat":2.1,"sat_fat":0.4,"carbs":16.3,"sugar":1.7,"protein":10.3,"salt":0.3}'::jsonb, '420 g'),
  (16, 'Salată grecească', '{"kcal":74,"fat":5.1,"sat_fat":2.8,"carbs":4.3,"sugar":2.7,"protein":3.1,"salt":0.5}'::jsonb, '350 g'),
  (17, 'Ciorbă bănățeană', '{"kcal":45,"fat":2,"sat_fat":0.7,"carbs":3.5,"sugar":1,"protein":3.5,"salt":0.8}'::jsonb, '400 ml'),
  (18, 'Ham & cheese „The Classic”', '{"kcal":214,"fat":10.7,"sat_fat":2.5,"carbs":21.5,"sugar":2,"protein":7.6,"salt":1.1}'::jsonb, '390 g'),
  (19, 'Platou wedges & salată', '{"kcal":188,"fat":8.1,"sat_fat":1.2,"carbs":21.4,"sugar":1.1,"protein":7.4,"salt":0.7}'::jsonb, '900 g'),
  (20, 'Cartofi de casă', '{"kcal":260,"fat":13,"sat_fat":1.3,"carbs":33,"sugar":0.3,"protein":3.4,"salt":0.5}'::jsonb, '200 g'),
  (21, 'Guinness draft 500 ml', '{"kcal":35,"fat":0,"sat_fat":0,"carbs":3,"sugar":0.2,"protein":0.3,"salt":0}'::jsonb, '500 ml'),
  (22, 'Guinness draft 250 ml', '{"kcal":35,"fat":0,"sat_fat":0,"carbs":3,"sugar":0.2,"protein":0.3,"salt":0}'::jsonb, '250 ml'),
  (23, 'Berea casei 400 ml', '{"kcal":43,"fat":0,"sat_fat":0,"carbs":3.6,"sugar":0.2,"protein":0.4,"salt":0}'::jsonb, '400 ml'),
  (24, 'Berea casei 1 L', '{"kcal":43,"fat":0,"sat_fat":0,"carbs":3.6,"sugar":0.2,"protein":0.4,"salt":0}'::jsonb, '1000 ml'),
  (25, 'Bucur 400 ml', '{"kcal":43,"fat":0,"sat_fat":0,"carbs":3.6,"sugar":0.2,"protein":0.4,"salt":0}'::jsonb, '400 ml'),
  (26, 'Paulaner N.A.', '{"kcal":25,"fat":0,"sat_fat":0,"carbs":5.3,"sugar":3.2,"protein":0.4,"salt":0}'::jsonb, '500 ml'),
  (27, 'Shot cozonac spirtos', '{"kcal":308,"fat":9.8,"sat_fat":6,"carbs":35.5,"sugar":31.3,"protein":2.3,"salt":0.2}'::jsonb, '40 ml'),
  (28, 'Cocktail Mojito', '{"kcal":59,"fat":0,"sat_fat":0,"carbs":5.2,"sugar":4.5,"protein":0.1,"salt":0}'::jsonb, '300 ml'),
  (29, 'Espresso italian', '{"kcal":82,"fat":3.5,"sat_fat":1.6,"carbs":11.3,"sugar":5,"protein":1.1,"salt":0.1}'::jsonb, '30 ml')
)
update public.menu_items m set nutrition = v.nutrition, grams = v.grams
from v where m.id = v.id and m.name = v.name
returning m.id, m.name, m.grams;
