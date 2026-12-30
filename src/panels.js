// Contents of the window beside the icons. Each panel builds its markup once with
// `html()`, then `update()` only touches what changed: replacing a button under the
// finger would restart its dwell timer and click it again.

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const GLYPHS = {
  sword: svg('<path d="M20 2l2 2-1 4-10 10-3-3L18 5zM5.5 12.5l6 6-1.5 1.5-2-2-3.5 3.5-2-2L6 16l-2-2z"/>'),
  coat: svg('<path d="M8 2l4 4 4-4 5 4-2 7-2-1 1 10h-5l-1-12-1 12H6l1-10-2 1-2-7z"/>'),
  boot: svg('<path d="M7 2h7v11l7 4v5H7z"/>'),
  ring: svg('<path d="M9 2h6l2 3-3 3a7 7 0 1 1-4 0L7 5zM12 10a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" fill-rule="evenodd"/>'),
  glove: svg('<path d="M6 11V5h2.5v5h1V2.5H12V10h1V3.5h2.5V11h1V6H19v9l-3 4v3H8v-3l-5-6 1.5-1.5z"/>'),
  crystal: svg('<path d="M12 1l6 7-6 15L6 8z"/>'),
  bread: svg('<path d="M3 11c0-4 4-6 9-6s9 2 9 6c0 1.5-1 2-2 2.5V20H5v-6.5c-1-.5-2-1-2-2.5z"/>'),
  bag: svg('<path d="M8 7V5a4 4 0 0 1 8 0v2h4v15H4V7zm2 0h4V5a2 2 0 0 0-4 0z" fill-rule="evenodd"/>'),
  star: svg('<path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>'),
  eye: svg('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zm11-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill-rule="evenodd"/>'),
  shield: svg('<path d="M12 1l9 3v8c0 6-4 9-9 11-5-2-9-5-9-11V4z"/>'),
};

// Edit these to change the contents.
const player = { name: 'Player', level: 1, hp: 180, maxHp: 250 };
const EQUIPMENT = [
  { slot: '主手', name: '闡釋者', stat: '單手直劍　攻擊 +700', glyph: 'sword', x: 38, y: 48, to: [112, 150] },
  { slot: '手套', name: '黑革手套', stat: '手部　敏捷 +12', glyph: 'glove', x: 38, y: 132, to: [112, 146] },
  { slot: '戒指', name: '銀戒', stat: '飾品　力量 +8', glyph: 'ring', x: 38, y: 216, to: [114, 152] },
  { slot: '副手', name: '逐暗者', stat: '單手直劍　攻擊 +680', glyph: 'sword', x: 262, y: 132, to: [188, 150] },
  { slot: '身體', name: '午夜大衣', stat: '輕裝　防禦 +240', glyph: 'coat', x: 262, y: 48, to: [168, 84] },
  { slot: '靴子', name: '黑革長靴', stat: '腳部　敏捷 +20', glyph: 'boot', x: 262, y: 216, to: [163, 236] },
];
const ITEMS = [
  { name: '回復水晶', glyph: 'crystal', count: 5, text: '立即回復全部 HP。', use: () => { player.hp = player.maxHp; } },
  { name: '黑麥麵包', glyph: 'bread', count: 3, text: '回復 20 HP。', use: () => { player.hp = Math.min(player.maxHp, player.hp + 20); } },
  { name: '轉移水晶', glyph: 'star', count: 2, text: '傳送到指定的城鎮。' },
];
const SKILLS = [
  { name: '單手劍', glyph: 'sword', value: 1000 },
  { name: '二刀流', glyph: 'star', value: 1000 },
  { name: '武器防禦', glyph: 'shield', value: 1000 },
  { name: '搜敵', glyph: 'eye', value: 967 },
];

const BODY = `<g class="body"><circle cx="150" cy="34" r="19"/>
  <path d="M143 52h14v9l22 7c7 2 9 7 10 13l7 66c1 8-9 9-11 2l-11-49-2 44 5 98c0 7 3 9 9 13v5h-26l-9-104h-2l-9 104h-26v-5c6-4 9-6 9-13l5-98-2-44-11 49c-2 7-12 6-11-2l7-66c1-6 3-11 10-13l22-7z"/></g>`;
const figure = (extra = '') => `<svg class="figure" viewBox="0 0 300 268" aria-hidden="true">${BODY}${extra}</svg>`;
const hpBar = `<div class="vital"><span>HP</span><div class="hp"><i></i></div><span class="hp-text"></span></div>`;

function updateHp(el) {
  const ratio = player.hp / player.maxHp;
  const bar = el.querySelector('.hp i');
  bar.style.width = `${ratio * 100}%`;
  bar.className = ratio > 0.5 ? '' : ratio > 0.2 ? 'warn' : 'danger';
  el.querySelector('.hp-text').textContent = `${player.hp} / ${player.maxHp}`;
}
const select = (el, index) =>
  el.querySelectorAll('[data-pick]').forEach((b, i) => b.classList.toggle('active', i === index));

export const PANELS = {
  status: {
    title: player.name,
    html: () => `${figure()}<div class="detail"><p class="stat"><span>LV</span><span>${player.level}</span></p>${hpBar}</div>`,
    update: updateHp,
  },
  equipment: {
    title: '裝備',
    html: () => `<div class="doll">
      ${figure(EQUIPMENT.map((e) => `<path class="link" d="M${e.x} ${e.y}L${e.to}"/><circle class="joint" cx="${e.to[0]}" cy="${e.to[1]}" r="3.5"/>`).join(''))}
      ${EQUIPMENT.map((e, i) => `<button class="slot" data-pick="${i}" aria-label="${e.slot}：${e.name}" style="left:${e.x / 3}%;top:${e.y / 2.68}%">${GLYPHS[e.glyph]}</button>`).join('')}
      </div><div class="detail"><small></small><strong></strong><p></p></div>`,
    update(el, pick) {
      const e = EQUIPMENT[pick];
      select(el, pick);
      el.querySelector('small').textContent = e.slot;
      el.querySelector('strong').textContent = e.name;
      el.querySelector('.detail p').textContent = e.stat;
    },
  },
  items: {
    title: '道具',
    html: () => `<div class="list">${ITEMS.map((it, i) => `
      <button class="entry" data-pick="${i}">${GLYPHS[it.glyph]}<span>${it.name}</span><b></b></button>`).join('')}</div>
      <div class="detail"><p></p>${hpBar}<button class="use" data-use="1">使用</button></div>`,
    update(el, pick) {
      const it = ITEMS[pick];
      select(el, pick);
      el.querySelectorAll('.entry b').forEach((b, i) => { b.textContent = `×${ITEMS[i].count}`; });
      el.querySelector('.detail p').textContent = it.use ? it.text : `${it.text}目前無法使用。`;
      el.querySelector('.use').disabled = !it.use || it.count === 0 || player.hp === player.maxHp;
      updateHp(el);
    },
    use(pick) {
      ITEMS[pick].use();
      ITEMS[pick].count -= 1;
    },
  },
  skills: {
    title: '技能',
    html: () => `<div class="list">${SKILLS.map((s) => `
      <div class="skill">${GLYPHS[s.glyph]}<span>${s.name}</span><b>${s.value}<small> / 1000</small></b>
      <div class="gauge"><i style="width:${s.value / 10}%"></i></div></div>`).join('')}</div>`,
    update() {},
  },
};
