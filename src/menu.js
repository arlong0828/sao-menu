import { GLYPHS, PANELS } from './panels.js';
import { play, sound } from './sound.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONS = {
  player: svg('<circle cx="12" cy="7.5" r="4"/><path d="M4 21c0-5 3.5-8 8-8s8 3 8 8z"/>'),
  party: svg('<circle cx="8" cy="8.5" r="3.3"/><circle cx="16.5" cy="8.5" r="2.8"/><path d="M1.5 20c0-4.3 2.8-6.5 6.5-6.5s6.5 2.2 6.5 6.5zM16 20c0-2.8-.8-5-2-6.3 4.5-1.2 8.5 1.3 8.5 6.3z"/>'),
  message: svg('<path d="M3 4h18v12H11l-5 5v-5H3z"/>'),
  map: svg('<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/>'),
  settings: svg('<path d="M10.3 2h3.4l.5 2.7 1.9.8 2.3-1.6 2.4 2.4-1.6 2.3.8 1.9 2.7.5v3.4l-2.7.5-.8 1.9 1.6 2.3-2.4 2.4-2.3-1.6-1.9.8-.5 2.7h-3.4l-.5-2.7-1.9-.8-2.3 1.6-2.4-2.4 1.6-2.3-.8-1.9L1.3 14.4V11l2.7-.5.8-1.9-1.6-2.3 2.4-2.4 2.3 1.6 1.9-.8zM12 9a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill-rule="evenodd"/>'),
};

// Edit this to change what the menu contains.
// A row has either `panel` (a key of PANELS), `info` (plain text for the window) or `toggle` (a settings key).
const SECTIONS = [
  { id: 'player', label: '角色', rows: [
    { label: '裝備', panel: 'equipment', glyph: 'coat' },
    { label: '道具', panel: 'items', glyph: 'bag' },
    { label: '技能', panel: 'skills', glyph: 'star' },
  ] },
  { id: 'party', label: '隊伍', rows: [
    { label: '好友', info: '目前沒有好友在線上。' },
    { label: '組隊', info: '尚未加入隊伍。' },
    { label: '公會', info: '尚未加入公會。' },
  ] },
  { id: 'message', label: '訊息', rows: [
    { label: '收件匣', info: '歡迎來到艾恩葛朗特。\n祝你旅途平安。' },
    { label: '寄件備份', info: '沒有寄出的訊息。' },
  ] },
  { id: 'map', label: '地圖', rows: [
    { label: '目前位置', info: '第 1 層　起始之城\n安全區域' },
    { label: '任務', info: '目前沒有進行中的任務。' },
  ] },
  { id: 'settings', label: '設定', rows: [
    { label: '音效', toggle: 'sound' },
    { label: '手部骨架', toggle: 'skeleton' },
    { label: '停留點選', toggle: 'dwell' },
  ] },
];

export const settings = { sound: true, skeleton: true, dwell: true };

export class Menu {
  constructor(root) {
    this.root = root;
    this.isOpen = false;
    this.section = null;
    this.row = null;
    this.pick = 0;
    root.innerHTML = `
      <div class="menu" hidden>
        <section class="info"></section>
        <nav class="icons">${SECTIONS.map((s, i) => `
          <button class="icon" data-section="${s.id}" aria-label="${s.label}" style="--i:${i}">${ICONS[s.id]}</button>`).join('')}
        </nav>
        <div class="rows"></div>
      </div>`;
    this.el = root.querySelector('.menu');
    this.info = root.querySelector('.info');
    this.rows = root.querySelector('.rows');
    // Mouse, keyboard and finger all arrive here as ordinary clicks.
    root.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button) this.activate(button.dataset);
    });
  }

  /** Opens with the icon column under the finger, kept fully on screen. */
  open(x = innerWidth / 2) {
    if (this.isOpen) return;
    this.isOpen = true;
    this.section = this.row = null;
    this.el.hidden = false;
    const half = this.el.offsetWidth / 2;
    const min = half + 12;
    this.el.style.left = `${Math.max(min, Math.min(innerWidth - min, x))}px`;
    this.render();
    play('open');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.hidden = true;
    play('close');
  }

  activate({ section, row, pick, use }) {
    play('click');
    if (section) {
      this.section = this.section === section ? null : section;
      this.row = null;
    } else if (row) {
      const item = this.current.rows[row];
      if (item.toggle) {
        settings[item.toggle] = !settings[item.toggle];
        sound.enabled = settings.sound;
      } else {
        this.row = Number(row);
        this.pick = 0;
      }
    } else if (pick) {
      this.pick = Number(pick);
    } else if (use) {
      PANELS[this.current.rows[this.row].panel].use(this.pick);
    }
    this.render();
  }

  get current() {
    return SECTIONS.find((s) => s.id === this.section);
  }

  render() {
    const { current } = this;
    for (const b of this.root.querySelectorAll('.icon')) b.classList.toggle('active', b.dataset.section === this.section);
    // Rebuild rows only when the section changes, so their entrance animation does not replay.
    if (this.rows.dataset.for !== (this.section ?? '')) {
      this.rows.dataset.for = this.section ?? '';
      this.rows.innerHTML = (current?.rows ?? [])
        .map((r, i) => `<button class="row" data-row="${i}" style="--i:${i}">${GLYPHS[r.glyph] ?? ''}<span>${r.label}</span><b></b></button>`)
        .join('');
    }
    this.rows.querySelectorAll('.row').forEach((b, i) => {
      const item = current.rows[i];
      b.classList.toggle('active', this.row === i);
      b.querySelector('b').textContent = item.toggle ? (settings[item.toggle] ? 'ON' : 'OFF') : '';
      if (item.toggle) b.setAttribute('aria-pressed', settings[item.toggle]);
    });
    const item = this.row === null ? null : current.rows[this.row];
    const panel = item?.info ? null : PANELS[item?.panel ?? 'status'];
    const key = item ? `${this.section}/${this.row}` : '';
    if (this.info.dataset.for !== key) {
      this.info.dataset.for = key;
      const title = panel?.title ?? item.label;
      this.info.innerHTML = `<div class="window"><h2>${title}</h2>${panel ? panel.html() : `<p class="text">${item.info}</p>`}</div>`;
    }
    panel?.update(this.info, this.pick);
  }

  /** Nearest button to a screen point, forgiving small misses. */
  hitTest(x, y, slack = 24) {
    if (!this.isOpen) return null;
    let best = null;
    let bestDistance = slack;
    for (const b of this.el.querySelectorAll('button:not(:disabled)')) {
      const r = b.getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < bestDistance) [best, bestDistance] = [b, d];
    }
    return best;
  }
}
