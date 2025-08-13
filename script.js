/* ========= State & DOM ========= */
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const skipBtn = document.getElementById('skipBtn');

const focusInput = document.getElementById('focusMin');
const breakInput = document.getElementById('breakMin');
const autoBreak = document.getElementById('autoBreak');

const timeDisplay = document.getElementById('timeDisplay');
const modeLabel = document.getElementById('modeLabel');

const progressCircle = document.getElementById('progressCircle');
const circleRadius = 96;
const circumference = 2 * Math.PI * circleRadius;
progressCircle.style.strokeDasharray = `${circumference}`;

const soundToggle = document.getElementById('soundToggle');
const newQuoteBtn = document.getElementById('newQuoteBtn');
const quoteText = document.getElementById('quoteText');
const quoteWho = document.getElementById('quoteWho');
const histList = document.getElementById('histList');

const STORAGE_KEY = 'mmf:timer:v1';

/* ========= Quotes ========= */
const QUOTES = [
  {q:"Breathe. Small steps compound.", a:"Mindful Prompt"},
  {q:"Focus on the process, not the outcome.", a:"Coach"},
  {q:"One session at a time — progress follows.", a:"Reminder"},
  {q:"Attention is the most valuable resource you have.", a:"Thought"},
  {q:"Begin where you are. Use what you have. Do what you can.", a:"Arthur Ashe"},
  {q:"Reduce the noise. Do one thing well.", a:"Practice"},
  {q:"Rest is productive. Breaks are part of the work.", a:"Balance"}
];

function pickQuote(){
  const item = QUOTES[Math.floor(Math.random()*QUOTES.length)];
  quoteText.textContent = `“${item.q}”`;
  quoteWho.textContent = `— ${item.a}`;
}
pickQuote();

/* ========= Timer logic ========= */
let state = {
  mode: 'focus',
  focusSec: 25*60,
  breakSec: 5*60,
  remaining: 25*60,
  running: false,
  lastTick: null,
  history: []
};

// Restore from storage if present
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && typeof saved === 'object') {
    state = {...state, ...saved};
    state.focusSec = Number(state.focusSec) || 25*60;
    state.breakSec = Number(state.breakSec) || 5*60;
    state.remaining = Number(state.remaining) || (state.mode === 'focus' ? state.focusSec : state.breakSec);
  }
} catch(e){}

/* persist state */
function persist(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* update UI */
function formatTime(s){
  const m = Math.floor(s/60).toString().padStart(2,'0');
  const sec = Math.floor(s%60).toString().padStart(2,'0');
  return `${m}:${sec}`;
}

function updateDisplay(){
  timeDisplay.textContent = formatTime(state.remaining);
  modeLabel.textContent = state.mode === 'focus' ? 'Focus' : 'Break';
  const total = state.mode === 'focus' ? state.focusSec : state.breakSec;
  const perc = Math.max(0, Math.min(1, (total - state.remaining)/total ));
  const offset = circumference * (1 - perc);
  progressCircle.style.strokeDashoffset = `${offset}`;
  startBtn.disabled = state.running;
  pauseBtn.disabled = !state.running;
}

/* ticking */
let rafId = null;
function tick(timestamp){
  if (!state.running) return;
  const now = Date.now();
  const elapsed = state.lastTick ? (now - state.lastTick)/1000 : 0;
  state.lastTick = now;
  state.remaining = Math.max(0, state.remaining - elapsed);
  if (state.remaining <= 0.001){
    state.running = false;
    state.remaining = 0;
    onSessionEnd();
  }
  updateDisplay();
  persist();
  rafId = requestAnimationFrame(tick);
}

/* Session end behavior */
function onSessionEnd(){
  playBell();
  state.history.unshift({
    mode: state.mode,
    durationSec: (state.mode === 'focus' ? state.focusSec : state.breakSec),
    endedAt: Date.now()
  });
  if (state.history.length > 8) state.history.length = 8;
  renderHistory();
  pickQuote();
  if (state.mode === 'focus'){
    if (autoBreak.value === 'yes'){
      startBreak();
    } else {
      state.mode = 'break';
      state.remaining = state.breakSec;
    }
  } else {
    state.mode = 'focus';
    state.remaining = state.focusSec;
  }
  persist();
  updateDisplay();
}

/* control helpers */
function startFocus(){
  state.mode = 'focus';
  state.remaining = Number(state.focusSec);
  state.running = true;
  state.lastTick = Date.now();
  updateDisplay();
  persist();
  rafId = requestAnimationFrame(tick);
}
function startBreak(){
  state.mode = 'break';
  state.remaining = Number(state.breakSec);
  state.running = true;
  state.lastTick = Date.now();
  updateDisplay();
  persist();
  rafId = requestAnimationFrame(tick);
}

/* event handlers */
startBtn.addEventListener('click', () => {
  const f = Number(focusInput.value) || 25;
  const b = Number(breakInput.value) || 5;
  state.focusSec = f*60;
  state.breakSec = b*60;
  if (state.mode === 'focus'){
    state.remaining = state.remaining > 1 ? state.remaining : state.focusSec;
  } else {
    state.remaining = state.remaining > 1 ? state.remaining : state.breakSec;
  }
  state.running = true;
  state.lastTick = Date.now();
  rafId = requestAnimationFrame(tick);
  updateDisplay();
  persist();
});

pauseBtn.addEventListener('click', () => {
  state.running = false;
  state.lastTick = null;
  updateDisplay();
  persist();
  if (rafId) cancelAnimationFrame(rafId);
});

resetBtn.addEventListener('click', () => {
  state.running = false;
  state.mode = 'focus';
  state.focusSec = (Number(focusInput.value) || 25) * 60;
  state.breakSec = (Number(breakInput.value) || 5) * 60;
  state.remaining = state.focusSec;
  state.lastTick = null;
  updateDisplay();
  persist();
  if (rafId) cancelAnimationFrame(rafId);
});

skipBtn.addEventListener('click', () => {
  state.running = false;
  if (state.mode === 'focus'){ state.mode = 'break'; state.remaining = state.breakSec; }
  else { state.mode = 'focus'; state.remaining = state.focusSec; }
  updateDisplay();
  persist();
});

/* inputs update */
focusInput.addEventListener('change', () => {
  const v = Math.max(1, Number(focusInput.value) || 25);
  focusInput.value = v;
  state.focusSec = v*60;
  if (state.mode === 'focus' && !state.running) state.remaining = state.focusSec;
  updateDisplay(); persist();
});
breakInput.addEventListener('change', () => {
  const v = Math.max(1, Number(breakInput.value) || 5);
  breakInput.value = v;
  state.breakSec = v*60;
  if (state.mode === 'break' && !state.running) state.remaining = state.breakSec;
  updateDisplay(); persist();
});
autoBreak.addEventListener('change', () => persist());

/* history render */
function renderHistory(){
  histList.innerHTML = '';
  state.history.forEach(item => {
    const d = new Date(item.endedAt);
    const t = d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    const mode = item.mode === 'focus' ? 'Focus' : 'Break';
    const li = document.createElement('li');
    li.textContent = `${mode} • ${Math.round(item.durationSec/60)}m @ ${t}`;
    histList.appendChild(li);
  });
}
renderHistory();

/* init UI from state */
function initFromState(){
  focusInput.value = Math.round(state.focusSec/60);
  breakInput.value = Math.round(state.breakSec/60);
  timeDisplay.textContent = formatTime(state.remaining);
  updateDisplay();
}
initFromState();

/* ========= Ambient sound (WebAudio noise generator) ========= */
let audioCtx = null;
let noiseNode = null;
let filterNode = null;
let gainNode = null;

function createAmbient(){
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const bufferSize = 2 * audioCtx.sampleRate;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0;i<bufferSize;i++){
    data[i] = (Math.random()*2-1) * 0.25;
  }
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;

  const gain = audioCtx.createGain();
  gain.gain.value = 0.0;

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  noiseNode = src;
  filterNode = filter;
  gainNode = gain;

  src.start();
}
function startAmbient(){
  if (!noiseNode) createAmbient();
  gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
  gainNode.gain.linearRampToValueAtTime(0.07, audioCtx.currentTime + 1.2);
}
function stopAmbient(){
  if (!gainNode) return;
  gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
  gainNode.gain.linearRampToValueAtTime(0.0, audioCtx.currentTime + 0.6);
}

soundToggle.addEventListener('change', (e) => {
  if (soundToggle.checked){
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    startAmbient();
  } else {
    stopAmbient();
  }
});

/* ========= Bell / end sound ========= */
function playBell(){
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const ctx = audioCtx;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(880, ctx.currentTime);
  o.connect(g);
  g.connect(ctx.destination);
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.02);
  o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
  o.start();
  o.stop(ctx.currentTime + 1.2);
}

/* ========= persistent ticking after reload (if running) ========= */
(function resumeIfRunning(){
  updateDisplay();
  if (state.running){
    state.lastTick = Date.now();
    rafId = requestAnimationFrame(tick);
  }
})();

/* ========= quote button ========= */
newQuoteBtn.addEventListener('click', () => pickQuote());

/* ========= beforeunload persist ========= */
window.addEventListener('beforeunload', () => {
  persist();
  if (audioCtx && audioCtx.state !== 'closed') audioCtx.suspend?.();
});
