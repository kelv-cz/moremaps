// Writes desc, descCs and the Wikipedia link from river-basin-descriptions.json
// into the prepared basin GeoJSON and its compact copy. Run from the repository root.
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');
const ready = 'data/river-basins-ready.geojson', script = 'earth-globe-options.js';
let code = fs.readFileSync(script, 'utf8');
const compact = code.match(/data\/basins-delta-[a-f0-9]{12}\.json\.gz/)[0];
const byId = new Map();
for (const [title, d] of Object.entries(JSON.parse(fs.readFileSync('scripts/river-basin-descriptions.json', 'utf8'))))
  for (const id of d.ids) {
    if (byId.has(id)) throw Error('Duplicate description: ' + id);
    byId.set(id, { ...d, url: 'https://en.wikipedia.org/wiki/' + encodeURI(title.replace(/ /g, '_')) });
  }
function apply(text) {
  const data = JSON.parse(text);
  if (JSON.stringify(data).length !== text.trim().length) throw Error('Number formatting would change');
  let used = 0;
  for (const { properties: p } of data.features) {
    const d = byId.get(p.id);
    if (!d) continue;
    p.desc = d.desc; p.descCs = d.descCs; p.urlwiki = p.urlwiki || d.url; used++;
  }
  if (used !== byId.size) throw Error('Unknown basin ID in descriptions');
  return JSON.stringify(data);
}
const full = apply(fs.readFileSync(ready, 'utf8'));
const packed = zlib.gzipSync(apply(zlib.gunzipSync(fs.readFileSync(compact)).toString()), { level: 9 });
const target = 'data/basins-delta-' + crypto.createHash('sha256').update(packed).digest('hex').slice(0, 12) + '.json.gz';
fs.writeFileSync(ready, full);
fs.writeFileSync(target, packed);
if (target !== compact) {
  fs.unlinkSync(compact);
  code = code.replace(compact, target).replace(/(river-basins-ready\.geojson\?v=)(\d+)/, (_, a, n) => a + (+n + 1));
  fs.writeFileSync(script, code);
}
console.log(byId.size + ' basins described; ' + target);
