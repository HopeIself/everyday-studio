import { ShaftGame, type GameEvent } from '../assets/scripts/core/ShaftGame';
import { ShaftRenderer } from '../assets/scripts/view/ShaftRenderer';
import { ShaftAudio } from './ShaftAudio';
import { progress, save, settle, scoreFor, storageAvailable } from './progress';

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const svg = (id: string) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const number = (n: number, width = 2) => String(Math.floor(n)).padStart(width, '0');
const dial = byId<HTMLDialogElement>('panel-dialog');
const shaft = byId<HTMLCanvasElement>('shaft');
const stage = byId('stage');
const ctx = shaft.getContext('2d', { alpha: false })!;
const renderer = new ShaftRenderer();
let readyAtlas: HTMLImageElement | null = null;
let atlasRequest: Promise<void> | null = null;
function loadAtlas() {
  if (readyAtlas) return Promise.resolve();
  if (!atlasRequest) atlasRequest = new Promise<void>((resolve,reject) => {
    const img = new Image();
    img.onload = () => { readyAtlas = img; renderer.setAtlas(img); resolve(); };
    img.onerror = () => { atlasRequest = null; reject(new Error('无法载入矿井模型')); };
    img.src = 'assets/resources/models/shaft-atlas.png';
  });
  return atlasRequest;
}
const audio = new ShaftAudio();
const testimony = '地面说这口井早就封了。可昨晚，还有人从下面敲了三下。';
let game: ShaftGame | null = null;
let baseDepth = 0, practice = false, panel = '', previous = 0, frame = 0;
let width = 0, height = 0, pixelRatio = 1, signalUntil = 0;
let trace: { depth: number; x: number }[] = [];
let contact: { id: number; x: number; y: number; moved: boolean; since: number } | null = null;
let touchX = 0, brakeHeld: number | null = null;
const keys = new Set<string>();
const brakeKeys = ['ShiftLeft', 'ShiftRight', 'ArrowUp'];
const settings = {
  sound: ['游戏音效', '播放晶层碎裂、连穿和抵舱提示音。'],
  reducedMotion: ['减弱动态效果', '减少粒子，关闭冲击位移和速度线。'],
  mirrored: ['镜像触控', '将穿透键与气囊键移到屏幕左侧。']
} as const;
const soundButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.sound'));
const chargeBars = Array.from(document.querySelectorAll<HTMLElement>('.charge-bars i'));
const dashPad = document.querySelector<HTMLButtonElement>('.dash-pad')!;
const brakePad = document.querySelector<HTMLButtonElement>('.brake-pad')!;
let lastHint = '';

function syncPreferences() {
  audio.setEnabled(progress.sound);
  stage.classList.toggle('mirrored', progress.mirrored);
  for (const button of soundButtons) {
    button.innerHTML = svg(progress.sound ? 'sound' : 'mute');
    button.setAttribute('aria-label', progress.sound ? '关闭声音' : '开启声音');
    button.setAttribute('aria-pressed', String(progress.sound));
    button.title = progress.sound ? '关闭声音' : '开启声音';
  }
}
function refreshLobby() {
  const n = progress.stop ? progress.stop.station + 1 : 1;
  byId('start-label').textContent = progress.stop ? '继续下潜' : '开始下潜';
  byId('sector-name').textContent = '第 ' + number(n) + ' 井区';
  byId('layout-id').textContent = '井段 ' + number(n);
  byId('best-depth').textContent = number(progress.bestDepth, 3);
  byId('best-combo').textContent = number(progress.bestCombo);
  byId('record-count').textContent = progress.testimony ? '1' : '0';
}
function setSignal(message: string) {
  byId('live-signal').textContent = message;
  signalUntil = performance.now() + 1050;
}
function updateInput() {
  if (!game) return;
  const has = (code: string) => Number(keys.has(code));
  game.setMove(touchX + has('KeyD') + has('ArrowRight') - has('KeyA') - has('ArrowLeft'), 0);
  const held = brakeHeld !== null || brakeKeys.some(code => keys.has(code));
  game.setBrake(held);
  brakePad.classList.toggle('held', held);
  byId('stick').style.transform = 'translateX(' + (touchX * 13) + 'px)';
}
function releaseInputs() {
  keys.clear();
  touchX = 0;
  brakeHeld = contact = null;
  updateInput();
}
function hidePanel() {
  panel = '';
  if (dial.open) dial.close();
  document.querySelectorAll('.nav').forEach(el => el.classList.toggle('active', el.getAttribute('data-act') === 'lobby'));
}
function openPanel(name: string, code: string, title: string, body: string) {
  if (game?.status === 'playing') {
    releaseInputs();
    game.pause();
    audio.silence();
  }
  panel = name;
  document.querySelectorAll('.nav').forEach(el => el.classList.toggle('active', el.getAttribute('data-act') === (name === 'archive' ? 'archive' : 'lobby')));
  byId('dialog-content').innerHTML = '<p class="dialog-code">' + code + '</p><h2 id="dialog-title">' + title + '</h2>' + body;
  if (!dial.open) dial.showModal();
}
function button(action: string, text: string, primary = false) {
  return '<button class="' + (primary ? 'primary' : 'secondary') + '" data-act="' + action + '">' + text + '</button>';
}
function actions(...buttons: string[]) { return '<div class="dialog-actions">' + buttons.join('') + '</div>'; }
function reportRow(label: string, value: string) { return '<div class="report-row"><small>' + label + '</small><strong>' + value + '</strong></div>'; }
function pauseMenu() {
  openPanel('pause', 'SIGNAL ON HOLD', '下潜已暂停',
    '<p class="dialog-intro">收音机保持连接。继续时从当前位置下坠。</p>' +
    actions(button('resume', '继续下潜', true), button('restart', '重打本井'), button('home', '返回大厅')));
}
function showGuide() {
  const rows = [['左右移动', '在井内水平拖动', 'A / D 或 ← →'], ['穿透', '对准白框，点「穿」', '空格 / ↓'],
    ['回声弹', '轻点操纵区，射开圆环闸扣', 'E'], ['缓降', '按住气囊，松手恢复', 'Shift / ↑']];
  openPanel('guide', 'FIELD MANUAL', '操作指南',
    '<p class="dialog-intro">双脚会在岩台上站稳。左右走到洞口即可落到下一层，也可以击碎脚下发亮的晶面。对着实岩冲刺会损伤护甲。</p>' +
    rows.map(([label, touch, key]) => '<div class="guide-row"><b>' + label + '</b><span>' + touch + '　<kbd>' + key + '</kbd></span></div>').join('') +
    '<p class="entry-copy">相邻两次手动命中间隔不超过 2.5 秒，连穿三次即可蓄满。对准三道金纹再按「穿」，一击打通整束矿脉。</p>' +
    actions(button('close', '明白了', true)));
}
function showSettings() {
  openPanel('settings', 'TERMINAL SETTINGS', '终端设置',
    '<p class="dialog-intro">设置自动保存在当前浏览器。</p>' +
    (Object.keys(settings) as (keyof typeof settings)[]).map(key => '<div class="pref"><span><b>' + settings[key][0] +
      '</b><small>' + settings[key][1] + '</small></span><button class="switch" role="switch" aria-label="' +
      settings[key][0] + '" aria-checked="' + progress[key] + '" data-pref="' + key + '"></button></div>').join(''));
}
function showArchive() {
  const stop = progress.stop;
  const archived = progress.testimony;
  openPanel('archive', 'EXPLORATION ARCHIVE', '勘探档案',
    '<p class="dialog-intro">' + (stop ? '最近抵达第 ' + number(stop.station) + ' 中继舱。可以从这里继续远征。' : '中继舱会把下潜成绩与带回的证词写入本机档案。') + '</p>' +
    reportRow('最深远征', progress.bestDepth + ' m') + reportRow('最长手动连穿', progress.bestCombo + ' 次') +
    '<div class="dialog-sub">' + svg('radio') + '证词 01 · 旧信号室的呼叫</div><p class="entry-copy">' +
    (archived ? '“' + testimony + '”' : '尚未归档。攒满贯穿后，打进金色侧井，把呼叫带回中继舱。') + '</p>' +
    actions(...(archived && 'speechSynthesis' in window ? [button('listen', '重听证词')] : []),
      ...(!game && stop ? [button('start', '继续下潜', true), button('new-prompt', '新开一井')] : [button('close','返回',true)])));
}
function showResult() {
  if (!game) return;
  const g = game, won = g.status === 'won';
  const score = scoreFor(g);
  const resultTitle = won ? '抵达中继舱' : '下潜信号中断';
  const sideNote = g.testimony ? (won ? '旧信号室的呼叫已归档。' : '收到了侧井呼叫，抵舱后才能归档。') :
    g.depth > 108 ? '你经过了第一束金矿脉。重打本井时，靠近侧壁可以寻找旧信号室。' : '同一口井的晶层与侧缝会出现在相同位置。';
  const points = trace.map(p => (3 + p.depth / g.totalDepth * 294).toFixed(1) + ',' + (28 - p.x * 24).toFixed(1)).join(' ');
  const buttons = [button(won && !practice ? 'start' : 'retry', won && !practice ? '继续下潜' : '免费重打本井', true)];
  if (won && !practice) buttons.push(button('retry','重打本井'));
  if (!progress.stop) buttons.push(button('new','新开一井'));
  buttons.push(button('home', practice && progress.stop ? '回到原舱' : won ? '收工' : '返回大厅'));
  openPanel('result', practice ? 'PRACTICE REPORT' : 'EXPEDITION REPORT', resultTitle,
    '<p class="dialog-intro">' + sideNote + '</p>' +
    '<svg class="route-plot" viewBox="0 0 300 56" preserveAspectRatio="none" aria-label="本局轨迹，横轴为下潜深度"><polyline fill="none" stroke="#82d6c3" stroke-width="2" points="' + points + '"/></svg>' +
    reportRow(practice ? '单练井深' : '远征深度', Math.floor((practice ? 0 : baseDepth) + g.depth) + ' m') +
    reportRow('本井用时 / 最快抵舱', g.elapsed.toFixed(1) + ' s / ' + (score?.fastest ? score.fastest.toFixed(1) + ' s' : '—')) +
    reportRow('本局最长连穿', g.maxCombo + ' 次') +
    (!storageAvailable ? '<p class="storage-note">浏览器限制写入，成绩只保留在本次打开期间。</p>' : '') + actions(...buttons));
}
function closeCurrentPanel() {
  if (panel === 'result') { lobby(); return; }
  if (panel === 'pause') { resume(); return; }
  if (game?.status === 'paused') { pauseMenu(); return; }
  if (game && (game.status === 'won' || game.status === 'lost')) { showResult(); return; }
  hidePanel();
}
function lobby() {
  releaseInputs();
  game = null;
  audio.silence();
  cancelAnimationFrame(frame);
  hidePanel();
  document.body.classList.remove('in-game');
  byId('expedition').hidden = true;
  byId('lobby').hidden = false;
  refreshLobby();
  window.scrollTo(0, 0);
}
function resize() {
  if (!game) return;
  width = shaft.clientWidth; height = shaft.clientHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  shaft.width = Math.max(1, Math.round(width * pixelRatio));
  shaft.height = Math.max(1, Math.round(height * pixelRatio));
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}
function launch(seed: number, station: number, depth: number, practiceMode: boolean) {
  if (!readyAtlas) {
    openPanel('loading','MODEL ASSETS','正在载入矿井模型','<p class="dialog-intro">正在准备矿工与岩台。</p>');
    void loadAtlas().then(() => {
      if (panel === 'loading') launch(seed, station, depth, practiceMode);
    }).catch(() => {
      if (panel === 'loading') openPanel('asset-error','MODEL ASSETS','模型载入失败',
        '<p class="dialog-intro">请将 assets 文件夹和 index.html 放在同一目录，再开始下潜。</p>' + actions(button('close','返回大厅',true)));
    });
    return;
  }
  hidePanel();
  releaseInputs();
  audio.silence(); audio.unlock();
  game = new ShaftGame(seed, station);
  baseDepth = depth; practice = practiceMode;
  trace = [{ depth: 0, x: 0 }];
  renderer.reset();
  lastHint = '';
  byId('live-signal').textContent = '';
  byId('lobby').hidden = true;
  byId('expedition').hidden = false;
  document.body.classList.add('in-game');
  byId('run-mark').textContent = (practice ? '单练井段 ' : '井段 ') + number(station);
  byId('field-sector').textContent = '断层井 · ' + number(station);
  window.scrollTo(0, 0);
  resize();
  cancelAnimationFrame(frame);
  previous = performance.now();
  frame = requestAnimationFrame(tick);
}
function fresh() {
  const seed = progress.started ? Math.floor(Math.random() * 0x7ffffffe) + 2 : 1;
  progress.started = true; progress.stop = null; save();
  launch(seed, 1, 0, false);
}
function start() {
  const stop = progress.stop;
  if (!stop) { fresh(); return; }
  const next = (Math.imul(stop.seed, 1664525) + 1013904223) >>> 0;
  launch(next || 1, stop.station + 1, stop.depth, false);
}
function resume() {
  if (!game || game.status !== 'paused') return;
  hidePanel(); releaseInputs(); audio.unlock();
  previous = performance.now();
  game.resume();
}
function handleEvent(event: GameEvent, g: ShaftGame) {
  audio.play(event, g.combo);
  switch (event.type) {
    case 'ready': setSignal('三连完成 · 贯穿就绪'); break;
    case 'burst': setSignal(g.route === 'side' ? '侧壁贯穿' : '三层贯穿'); break;
    case 'break': if (g.combo >= 1) setSignal('手动连穿 × ' + g.combo); break;
    case 'record': setSignal('收到旧信号室的呼叫'); break;
    case 'net': setSignal('回收网接住了你 · 再试一次'); break;
    case 'hit': setSignal('护甲破损'); break;
    case 'shot': if (event.gateId) setSignal('闸扣已打开'); break;
    case 'miss': setSignal('穿空 · 等待白框锁定'); break;
  }
}
function tick(now: number) {
  const g = game;
  if (!g) return;
  const dt = Math.min(.12, Math.max(0, (now - previous) / 1000));
  previous = now;
  if (g.status === 'playing') {
    g.step(dt);
    if (Math.abs(g.depth - trace[trace.length - 1].depth) >= 5) trace.push({ depth: g.depth, x: g.x });
    // A long wait on the teaching net should not grow telemetry indefinitely.
    if (trace.length > 900) trace = trace.filter((_, i) => i % 2 === 0);
  }
  const events = g.drainEvents();
  if (events.length) {
    renderer.effects(events);
    events.forEach(e => handleEvent(e, g));
  }
  if (g.status !== 'paused') {
    renderer.render(ctx, width, height, g, dt, { reducedMotion: progress.reducedMotion });
    byId('depth').textContent = number(Math.floor((practice ? 0 : baseDepth) + g.depth), 3);
    byId('floor-mark').textContent = '第 ' + number(g.currentFloor?.id ?? g.floors.length) + ' 层 / ' + g.floors.length;
    byId('air').style.transform = 'scaleX(' + (g.air / 1.5) + ')';
    byId('armor').textContent = String(g.armor);
    const hint = g.hint;
    if (hint !== lastHint) { byId('hint').textContent = hint; lastHint = hint; }
    chargeBars.forEach((bar, i) => bar.classList.toggle('lit', i < g.charge));
    dashPad.classList.toggle('ready', g.charge === 3);
    if (now >= signalUntil && byId('live-signal').textContent) byId('live-signal').textContent = '';
    if (g.status === 'won' || g.status === 'lost') {
      releaseInputs(); trace.push({ depth: g.depth, x: g.x }); settle(g, baseDepth, practice); showResult(); return;
    }
  }
  frame = requestAnimationFrame(tick);
}

document.addEventListener('click', e => {
  const el = (e.target as Element).closest<HTMLElement>('[data-act],[data-pref]');
  if (!el) return;
  e.preventDefault();
  audio.unlock();
  if (el.dataset.pref && Object.hasOwnProperty.call(settings, el.dataset.pref)) {
    const key = el.dataset.pref as keyof typeof settings;
    progress[key] = !progress[key]; save(); syncPreferences();
    el.setAttribute('aria-checked', String(progress[key]));
    return;
  }
  switch (el.dataset.act) {
    case 'start': start(); break;
    case 'home': lobby(); break;
    case 'lobby': if (game?.status === 'playing' || game?.status === 'paused') pauseMenu(); else lobby(); break;
    case 'guide': showGuide(); break;
    case 'settings': showSettings(); break;
    case 'archive': showArchive(); break;
    case 'sound': progress.sound = !progress.sound; save(); syncPreferences(); audio.unlock(); break;
    case 'pause': pauseMenu(); break;
    case 'resume': resume(); break;
    case 'close': closeCurrentPanel(); break;
    case 'retry': if (game) launch(game.seed, game.station, baseDepth, true); break;
    case 'restart': if (game) launch(game.seed, game.station, baseDepth, practice); break;
    case 'new': fresh(); break;
    case 'new-prompt':
      openPanel('new-prompt','NEW EXPEDITION','从井口重新出发？',
        '<p class="dialog-intro">新远征将替换当前中继舱存档，保留已有成绩与证词。</p>' +
        actions(button('new','新开一井',true),button('archive','返回档案'))); break;
    case 'listen': {
      const line = new SpeechSynthesisUtterance(testimony); line.lang = 'zh-CN'; line.rate = .88;
      speechSynthesis.cancel(); speechSynthesis.speak(line); break;
    }
  }
});
dial.addEventListener('cancel', e => { e.preventDefault(); closeCurrentPanel(); });
dial.addEventListener('click', e => { if (e.target === dial) closeCurrentPanel(); });

document.addEventListener('keydown', e => {
  if (!game || !['playing','paused'].includes(game.status)) return;
  if (e.code === 'Escape' && !dial.open) { e.preventDefault(); pauseMenu(); return; }
  if (dial.open) return;
  const allowed = ['KeyA','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','ShiftLeft','ShiftRight','KeyE'];
  if (!allowed.includes(e.code)) return;
  e.preventDefault(); if (e.repeat) return;
  audio.unlock();
  keys.add(e.code); updateInput();
  if (e.code === 'Space' || e.code === 'ArrowDown' ||
    (e.ctrlKey && (e.code === 'ArrowRight' || e.code === 'ArrowLeft') && game.target?.side)) game.dash();
  if (e.code === 'KeyE') game.shoot();
});
document.addEventListener('keyup', e => { keys.delete(e.code); updateInput(); });
stage.addEventListener('pointerdown', e => {
  if (!game || game.status !== 'playing' || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const target = (e.target as Element).closest<HTMLElement>('button');
  if (target && !target.dataset.play) return;
  e.preventDefault(); audio.unlock();
  if (target?.dataset.play === 'dash') { game.dash(); return; }
  if (target?.dataset.play === 'brake') {
    if (brakeHeld === null) { stage.setPointerCapture(e.pointerId); brakeHeld = e.pointerId; updateInput(); }
    return;
  }
  if (!contact) {
    contact = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, since: performance.now() };
    stage.setPointerCapture(e.pointerId);
  }
});
stage.addEventListener('pointermove', e => {
  if (contact?.id !== e.pointerId) return;
  const dx = e.clientX - contact.x, dy = contact.y - e.clientY;
  if (!contact.moved && Math.hypot(dx,dy) < 8) return;
  contact.moved = true;
  const scale = Math.max(35, Math.abs(dx));
  touchX = dx/scale; updateInput();
});
function endPointer(e: PointerEvent) {
  if (contact?.id === e.pointerId) {
    if (e.type === 'pointerup' && !contact.moved && Math.hypot(e.clientX-contact.x,e.clientY-contact.y) < 8 && performance.now()-contact.since < 350) game?.shoot();
    touchX = 0; contact = null;
  }
  if (brakeHeld === e.pointerId) brakeHeld = null;
  updateInput();
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);
stage.addEventListener('lostpointercapture', endPointer);
// Screen readers and keyboard activation can trigger a click without pointer events.
dashPad.addEventListener('click', e => { if (e.detail === 0) game?.dash(); });
function backgroundPause() { if (game?.status === 'playing') pauseMenu(); }
window.addEventListener('blur', backgroundPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) backgroundPause(); });
new ResizeObserver(resize).observe(stage);
syncPreferences();
refreshLobby();
void loadAtlas().catch(() => {});
