// Calculează valorile nutriționale estimative din data/nutritie/{ingrediente,retete}.json.
// Rulare: node tools/nutritie/calc.mjs
// Scrie (și setează gramajul afișat = suma ingredientelor): data/nutritie/rezultate.md (tabel de verificat) și supabase/nutritie-estimari.sql (de rulat în SQL Editor).
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const ING = JSON.parse(readFileSync(new URL('data/nutritie/ingrediente.json', root)))
const { produse } = JSON.parse(readFileSync(new URL('data/nutritie/retete.json', root)))
const K = ['kcal', 'fat', 'sat', 'carbs', 'sugar', 'protein', 'salt']
const r1 = (x) => Math.round(x * 10) / 10

const rows = produse.map((p) => {
  const tot = Object.fromEntries(K.map((k) => [k, 0]))
  let g = 0
  for (const [key, grams] of Object.entries(p.ingrediente)) {
    const i = ING[key]
    if (!i) throw new Error(`${p.nume}: ingredient necunoscut „${key}”`)
    g += grams
    K.forEach((k) => (tot[k] += (i[k] * grams) / 100))
  }
  const per100 = Object.fromEntries(K.map((k) => [k, (tot[k] * 100) / g]))
  // Câmpurile folosite de site și de admin (menu_items.nutrition, la 100 g / 100 ml)
  const nutrition = {
    kcal: Math.round(per100.kcal), fat: r1(per100.fat), sat_fat: r1(per100.sat), carbs: r1(per100.carbs),
    sugar: r1(per100.sugar), protein: r1(per100.protein), salt: r1(per100.salt),
  }
  return { ...p, g, tot, nutrition }
})

const u = (p) => (p.ml ? 'ml' : 'g')
const md = [
  '# Valori nutriționale estimative — rezultat calculat',
  '',
  'Generat de `node tools/nutritie/calc.mjs` din `ingrediente.json` + `retete.json`. Nu edita de mână.',
  'Valorile sunt **estimări** (rețete și gramaje presupuse), nu analize de laborator și nici rețetele barului.',
  '',
  '| id | Produs | Porție | kcal/porție | /100 g: kcal | kJ | grăsimi | saturate | carbo | zaharuri | proteine | sare |',
  '|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...rows.map((p) => {
    const n = p.nutrition
    return `| ${p.id} | ${p.nume} | ${p.g} ${u(p)} | ${Math.round(p.tot.kcal)} | ${n.kcal} | ${Math.round(n.kcal * 4.184)} | ${n.fat} | ${n.sat_fat} | ${n.carbs} | ${n.sugar} | ${n.protein} | ${n.salt} |`
  }),
  '',
  '## Rețetele presupuse',
  '',
  ...rows.map((p) => `- **${p.nume}** (${p.g} ${u(p)}): ${Object.entries(p.ingrediente).map(([k, g]) => `${ING[k].nume} ${g}`).join(', ')}${p.nota ? `. _${p.nota}_` : ''}`),
  '',
].join('\n')
writeFileSync(new URL('data/nutritie/rezultate.md', root), md)

const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const sql = [
  '-- Valori nutriționale ESTIMATIVE (generat de tools/nutritie/calc.mjs; nu edita de mână).',
  '-- Actualizează doar rândurile unde id-ul ȘI numele se potrivesc; rezultatul arată ce s-a schimbat.',
  'with v(id, name, nutrition, grams) as (values',
  rows.map((p) => `  (${p.id}, ${q(p.nume)}, ${q(JSON.stringify(p.nutrition))}::jsonb, ${q(p.gramaj_afisat || `${p.g} ${u(p)}`)})`).join(',\n'),
  ')',
  'update public.menu_items m set nutrition = v.nutrition, grams = v.grams',
  'from v where m.id = v.id and m.name = v.name',
  'returning m.id, m.name, m.grams;',
  '',
].join('\n')
writeFileSync(new URL('supabase/nutritie-estimari.sql', root), sql)
console.log(md.split('\n').slice(5, 8 + rows.length).join('\n'))
