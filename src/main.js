import './style.css';
import { GestureEngine, OneEuro } from './gestures.js';
import { Menu, settings } from './menu.js';
import { play, unlock } from './sound.js';
import { closeCamera, detect, loadModel, openCamera } from './tracker.js';

const DWELL_MS = 900;
// Pinching drags the fingertip toward the thumb, so aim is read from just before the pinch.
const AIM_LOOKBACK_MS = 130;
const BONES = [
  [0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17],
];

const $ = (s) => document.querySelector(s);
const video = $('video');
const canvas = $('canvas');
const cursor = $('.cursor');
const hint = $('.hint');
const notice = $('.notice');
const retry = $('.notice button');
const g = canvas.getContext('2d');

const engine = new GestureEngine();
const filters = [new OneEuro(), new OneEuro()];
const menu = new Menu($('#menu'));

let running = false;
let lastFrame = -1;
let lastSeen = 0;
let aims = []; // recent {x, y, t}
let locked = null; // aim held still while pinching
let hovered = null;
let hoverStart = 0;

function hover(target, now) {
  if (target === hovered) return;
  hovered?.classList.remove('hover');
  target?.classList.add('hover');
  if (target) play('hover');
  hovered = target;
  hoverStart = now;
}

/** Landmark -> screen, matching the mirrored, `object-fit: cover` video. */
function toScreen({ x, y }) {
  const scale = Math.max(innerWidth / video.videoWidth, innerHeight / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  return { x: (innerWidth - w) / 2 + (1 - x) * w, y: (innerHeight - h) / 2 + y * h };
}

function drawHand(points) {
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!points || !settings.skeleton) return;
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(150, 215, 255, .55)';
  g.fillStyle = 'rgba(225, 245, 255, .9)';
  g.beginPath();
  for (const chain of BONES) chain.forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](points[i].x, points[i].y));
  g.stroke();
  for (const p of points) {
    g.beginPath();
    g.arc(p.x, p.y, 3, 0, Math.PI * 2);
    g.fill();
  }
}

function step({ landmarks, world }, now) {
  const { pinching, gap, events } = engine.update(landmarks, video.videoWidth / video.videoHeight, now, menu.isOpen ? 'up' : 'down', world);
  const points = landmarks?.map(toScreen);
  drawHand(points);

  if (!points) {
    if (now - lastSeen > 250) {
      cursor.hidden = true;
      hover(null, now);
      filters.forEach((f) => f.reset());
      aims = [];
      locked = null;
    }
  } else {
    lastSeen = now;
    const aim = { x: filters[0].filter(points[8].x, now), y: filters[1].filter(points[8].y, now), t: now };
    aims.push(aim);
    aims = aims.filter((a) => now - a.t <= AIM_LOOKBACK_MS);
    if (!pinching) locked = null;
    else locked ??= aims[0];
    const at = locked ?? aim;

    cursor.hidden = false;
    cursor.style.transform = `translate(${at.x}px, ${at.y}px)`;
    cursor.classList.toggle('pinching', pinching);
    // The ring closes as the fingers do, showing how near a pinch is to registering.
    cursor.style.setProperty('--ring', Math.max(0.55, Math.min(1, gap)));
    hover(menu.hitTest(at.x, at.y), now);

    if (events.includes('pinch') && hovered) {
      hoverStart = Infinity;
      hovered.click();
    }
    if (events.includes('swipe-down')) menu.open(at.x);
    if (events.includes('swipe-up')) menu.close();
  }

  // hoverStart becomes Infinity after any click: move off the button to re-arm it.
  const dwell = settings.dwell && hovered ? (now - hoverStart) / DWELL_MS : 0;
  cursor.style.setProperty('--dwell', Math.max(0, Math.min(1, dwell)));
  if (dwell >= 1) {
    hoverStart = Infinity;
    hovered.click();
  }

  hint.textContent = !points && now - lastSeen > 250
    ? menu.isOpen ? '看不到手了，把手抬高或離鏡頭遠一點' : '把手舉到鏡頭前'
    : menu.isOpen
      ? settings.dwell
        ? '食指停在按鈕上，或拇指與食指捏合點選。兩指往上揮關閉選單'
        : '食指瞄準，拇指與食指捏合點選。兩指往上揮關閉選單'
      : '伸出食指與中指，往下揮開啟選單';
}

function loop(now) {
  if (!running) return;
  if (video.currentTime !== lastFrame && video.readyState >= 2) {
    lastFrame = video.currentTime;
    step(detect(video, now), now);
  }
  requestAnimationFrame(loop);
}

const CAMERA_ERRORS = {
  NotAllowedError: '攝影機權限被拒絕。請在網址列左側允許攝影機，再按一次。',
  NotFoundError: '找不到攝影機。請接上攝影機後再按一次。',
  NotReadableError: '攝影機正被其他程式使用。請關閉該程式後再按一次。',
};

/** Message bar; with `action` it also offers a button that starts the camera again. */
function notify(text, action = '') {
  notice.hidden = !text;
  $('.notice [role=status]').textContent = text;
  retry.textContent = action;
  retry.hidden = !action;
}

async function start() {
  notify('正在啟動攝影機…');
  try {
    await Promise.all([openCamera(video), loadModel()]);
  } catch (err) {
    console.error(err);
    closeCamera(video);
    notify(CAMERA_ERRORS[err.name] ?? `啟動失敗：${err.message}`, '再試一次');
    return;
  }
  notify('');
  engine.reset();
  running = true;
  requestAnimationFrame(loop);
}

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}

addEventListener('resize', resize);
addEventListener('keydown', (e) => {
  if (!running) return;
  if (e.key === 'm') menu.isOpen ? menu.close() : menu.open();
  if (e.key === 'Escape') menu.close();
});
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
retry.addEventListener('click', start);
resize();
start();
