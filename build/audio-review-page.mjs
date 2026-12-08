// Builds audio-review/index.html: a listening page that plays each live clip
// (audio/<key>.mp3) next to its new take in audio-review/<area>/<key>.mp3, so
// the owner can compare them from any computer before anything is swapped.
// Run: node build/audio-review-page.mjs   (after new takes land in audio-review/)
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const groups = JSON.parse(readFileSync(join(root, 'audio/voice-lines.json'), 'utf8'));
const text = {};
for (const g of groups) for (const l of g.lines) text[l.key] = l.text;

// Clips the owner recorded or approved herself: never replaced without her say-so.
const APPROVED = { 'floor-4': 'You approved the current clip (Blake Harlow, Nov 27).' };

const AREAS = [
  ['lobby', 'Lobby concierge (Veda Sky)'],
  ['elevator', 'Elevator (Blake Harlow)'],
  ['217', 'Madam Allure receptionist (Kai)'],
  ['305', 'Allure Fusions receptionist (Bhee)'],
  ['412', 'AI AuthoriTech receptionist (Tanika_Real)'],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let total = 0;
const sections = AREAS.map(([area, title]) => {
  const dir = join(root, 'audio-review', area);
  if (!existsSync(dir)) return '';
  const files = readdirSync(dir).filter((f) => f.endsWith('.mp3')).sort();
  const when = files.length ? statSync(join(dir, files[0])).mtime.toISOString().slice(0, 10) : '';
  const rows = files.map((f) => {
    total++;
    const key = f.replace(/\.mp3$/, '');
    const live = existsSync(join(root, 'audio', f));
    return `<li class="clip" data-key="${esc(key)}">
  <div class="line"><code>${esc(key)}</code><p>${esc(text[key] || '')}</p>${APPROVED[key] ? `<p class="approved">${esc(APPROVED[key])}</p>` : ''}</div>
  <div class="players">
    <label>On the site now${live ? `<audio controls preload="none" src="../audio/${esc(f)}"></audio>` : '<span class="none">(none yet)</span>'}</label>
    <label>New take<audio controls preload="none" src="${esc(area)}/${esc(f)}"></audio></label>
  </div>
  <div class="pick" role="group" aria-label="Choice for ${esc(key)}">
    <button type="button" data-v="keep">Keep current</button><button type="button" data-v="new">Use new</button>
  </div>
</li>`;
  }).join('\n');
  return `<section><h2>${esc(title)} <small>${files.length} clips · new takes recorded ${esc(when)}</small></h2><ol>${rows}</ol></section>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Voice Review</title>
<style>
:root{--bg:#141012;--card:#1f191c;--ink:#f3e9e2;--muted:#b9aaa1;--accent:#d99b84;--line:#3a2f33}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Georgia,serif}
header{position:sticky;top:0;z-index:2;background:rgba(20,16,18,.96);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between}
h1{margin:0;font-size:1.25rem;letter-spacing:.04em}header p{margin:0;color:var(--muted);font-size:.85rem}
header button{background:var(--accent);color:#1b1012;border:0;border-radius:4px;padding:8px 14px;font:600 .85rem Georgia,serif;cursor:pointer}
main{max-width:1100px;margin:0 auto;padding:8px 16px 48px}
h2{font-size:1.05rem;margin:28px 0 10px;color:var(--accent)}h2 small{color:var(--muted);font-weight:400;font-size:.8rem;margin-left:6px}
ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.clip{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px;display:grid;grid-template-columns:1.3fr 1.6fr auto;gap:12px;align-items:center}
.clip.keep{border-color:#7fa58a}.clip.new{border-color:var(--accent)}
.line code{font-size:.75rem;color:var(--muted)}.line p{margin:.2em 0 0}.approved{color:#e8c48a;font-size:.85rem}
.players{display:grid;gap:6px}.players label{display:grid;gap:2px;font-size:.75rem;color:var(--muted)}audio{width:100%;height:34px}.none{color:var(--muted)}
.pick{display:flex;flex-direction:column;gap:6px}.pick button{background:none;color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:6px 10px;font:inherit;font-size:.8rem;cursor:pointer;white-space:nowrap}
.clip.keep [data-v=keep]{background:#7fa58a;color:#101;border-color:#7fa58a}.clip.new [data-v=new]{background:var(--accent);color:#101;border-color:var(--accent)}
@media (max-width:760px){.clip{grid-template-columns:1fr}.pick{flex-direction:row}}
</style></head><body>
<header><div><h1>Voice Review</h1><p>${total} new takes. Play both, pick one per line, then copy your choices and paste them to Claude. Nothing on the site changes until you do.</p></div>
<button type="button" id="copy">Copy my choices</button></header>
<main>${sections}</main>
<script>
const KEY='ccs-voice-review';let picks={};try{picks=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const paint=()=>document.querySelectorAll('.clip').forEach(c=>{c.classList.remove('keep','new');if(picks[c.dataset.key])c.classList.add(picks[c.dataset.key])});
document.addEventListener('click',e=>{const b=e.target.closest('.pick button');if(!b)return;const k=b.closest('.clip').dataset.key;picks[k]=picks[k]===b.dataset.v?undefined:b.dataset.v;try{localStorage.setItem(KEY,JSON.stringify(picks))}catch(e){}paint()});
document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()}),true);
document.getElementById('copy').addEventListener('click',async()=>{const n=Object.entries(picks).filter(([,v])=>v==='new').map(([k])=>k),k=Object.entries(picks).filter(([,v])=>v==='keep').map(([k])=>k);const t='Use new: '+(n.join(', ')||'none')+'\\nKeep current: '+(k.join(', ')||'none');try{await navigator.clipboard.writeText(t);document.getElementById('copy').textContent='Copied'}catch(e){prompt('Copy this:',t)}});
paint();
</script></body></html>
`;
writeFileSync(join(root, 'audio-review/index.html'), html);
console.log(`audio-review/index.html: ${total} clips`);
