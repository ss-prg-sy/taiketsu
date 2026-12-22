// 音：録音や音楽ファイルは使わず、全部この場で計算して作る（Web Audio）。外から持ってきた音はない
//   前半＝音の作り方、後半＝ゲームの場面を見て、いつ鳴らすか

// ---------------- 音の材料 ----------------
// 「ザー」という音（ノイズ）。ミット・歓声などは、これを削って作る
const noiseCache = new WeakMap();
function noiseOf(ac) {
  let b = noiseCache.get(ac);
  if (!b) {
    b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ac, b);
  }
  return b;
}
// 音量の動き：points＝[何秒後, 音量] の並び
function envelope(ac, t, points) {
  const g = ac.createGain();
  g.gain.setValueAtTime(points[0][1], t + points[0][0]);
  for (const [dt, v] of points.slice(1)) g.gain.linearRampToValueAtTime(v, t + dt);
  return g;
}
// ノイズを、ある高さ（freq → freq2）のあたりだけ残して鳴らす
function noiseHit(ac, out, t, { type = 'bandpass', freq, freq2 = freq, q = 1, env }) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = envelope(ac, t, env);
  const end = env[env.length - 1][0];
  s.buffer = noiseOf(ac); s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq2, t + end);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 2); s.stop(t + end + 0.02);
}
// 「ポーン」という音（高さ freq → freq2）
function tone(ac, out, t, { type = 'sine', freq, freq2 = freq, env }) {
  const o = ac.createOscillator(), g = envelope(ac, t, env), end = env[env.length - 1][0];
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq2, t + end);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + end + 0.02);
}
// 観客の声：高さのちがうノイズを重ねる。size＝人数の多さ（0〜1）、sec＝長さ
function crowdVoice(ac, out, t, size, sec, up) {
  for (const [f, v] of [[520, 0.5], [1000, 0.45], [2100, 0.2]]) {
    const peak = v * size * 2.6;     // ノイズは削ると小さくなるので、その分大きくする
    noiseHit(ac, out, t, {
      freq: f * (up ? 0.85 : 1.05), freq2: f * (up ? 1.12 : 0.6), q: 1.1,
      env: [[0, 0], [up ? 0.18 : 0.3, peak], [sec * 0.45, peak * 0.75], [sec, 0]],
    });
  }
}

const SOUNDS = {
  // ミットに収まる「バシッ」
  mitt(ac, out, t) {
    noiseHit(ac, out, t, { type: 'lowpass', freq: 2600, freq2: 500, env: [[0, 0.9], [0.03, 0.4], [0.12, 0]] });
    tone(ac, out, t, { freq: 190, freq2: 75, env: [[0, 0.7], [0.1, 0]] });
  },
  // 野手が捕る音（遠いので小さめ）
  catch(ac, out, t) {
    noiseHit(ac, out, t, { type: 'lowpass', freq: 1500, freq2: 400, env: [[0, 0.4], [0.09, 0]] });
    tone(ac, out, t, { freq: 160, freq2: 80, env: [[0, 0.25], [0.08, 0]] });
  },
  // 芯でとらえた「カキーン」
  crack(ac, out, t) {
    noiseHit(ac, out, t, { type: 'highpass', freq: 2500, env: [[0, 0.6], [0.03, 0]] });
    tone(ac, out, t, { type: 'triangle', freq: 1750, freq2: 1690, env: [[0, 0.36], [0.05, 0.18], [0.42, 0]] });
    tone(ac, out, t, { freq: 2930, freq2: 2850, env: [[0, 0.25], [0.3, 0]] });
    tone(ac, out, t, { freq: 420, freq2: 210, env: [[0, 0.5], [0.07, 0]] });
  },
  // 詰まった当たり・ファウルの「コツッ」
  dull(ac, out, t) {
    noiseHit(ac, out, t, { freq: 1300, q: 0.8, env: [[0, 0.7], [0.05, 0]] });
    tone(ac, out, t, { type: 'triangle', freq: 640, freq2: 330, env: [[0, 0.5], [0.09, 0]] });
  },
  // バットの風切り「ブンッ」
  swing(ac, out, t) {
    noiseHit(ac, out, t, { freq: 450, freq2: 1500, q: 1.6, env: [[0, 0], [0.07, 1.3], [0.2, 0]] });
  },
  // 歓声とため息
  cheer(ac, out, t) { crowdVoice(ac, out, t, 0.55, 1.9, true); },
  bigCheer(ac, out, t) { crowdVoice(ac, out, t, 0.9, 4.2, true); crowdVoice(ac, out, t + 0.7, 0.4, 3.2, true); },
  groan(ac, out, t) { crowdVoice(ac, out, t, 0.4, 1.4, false); },
  // 花火（ドーンを5発。間かくは少しずつ変える）
  fireworks(ac, out, t) {
    for (let i = 0; i < 5; i++) {
      const s = t + i * 0.42 + Math.random() * 0.12;
      noiseHit(ac, out, s, { type: 'lowpass', freq: 900, freq2: 120, env: [[0, 0.55], [0.08, 0.25], [0.55, 0]] });
      tone(ac, out, s, { freq: 95, freq2: 42, env: [[0, 0.5], [0.35, 0]] });
    }
  },
  // 勝ったとき：和音が下から順に鳴るだけの短い音（既存の曲ではない）
  win(ac, out, t) {
    [392, 494, 587, 784].forEach((f, i) =>
      tone(ac, out, t + i * 0.13, { type: 'triangle', freq: f, env: [[0, 0], [0.02, 0.32], [0.3, 0.2], [0.9, 0]] }));
  },
  // ボタンの「コッ」
  tick(ac, out, t) { tone(ac, out, t, { type: 'triangle', freq: 880, freq2: 660, env: [[0, 0.18], [0.05, 0]] }); },
};

// ---------------- 鳴らすしくみ ----------------
let audio = null;          // { ac, master, ambient, murmur }。最初に画面へさわったときに作る（スマホの決まりで、さわる前は鳴らせない）
let soundOn = true;
try { soundOn = localStorage.getItem('taiketsu-sound') !== 'off'; } catch (e) {}   // 保存できない設定のブラウザでも動くように
const soundLog = [];       // 鳴らした音の記録（テストで順番を確かめる）

function wakeAudio() {
  if (!soundOn) return;
  if (!audio) {
    const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return;
    const ac = new AC(), master = ac.createGain(), limit = ac.createDynamicsCompressor();
    master.gain.value = 0.55;
    master.connect(limit); limit.connect(ac.destination);       // 音が重なっても割れないように
    // 球場のざわめき（ずっと小さく流す）
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), ambient = ac.createGain();
    s.buffer = noiseOf(ac); s.loop = true; f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.7; ambient.gain.value = 0;
    s.connect(f); f.connect(ambient); ambient.connect(master); s.start();
    audio = { ac, master, ambient, murmur: 0 };
  }
  if (audio.ac.state !== 'running' && !document.hidden) audio.ac.resume().catch(() => {});
}
function playSound(name) {
  soundLog.push(name);
  if (soundLog.length > 60) soundLog.shift();
  if (soundOn && audio && audio.ac.state === 'running') SOUNDS[name](audio.ac, audio.master, audio.ac.currentTime + 0.005);
}
function setSound(on) {
  soundOn = on;
  try { localStorage.setItem('taiketsu-sound', on ? 'on' : 'off'); } catch (e) {}
  if (on) wakeAudio(); else if (audio) audio.ac.suspend().catch(() => {});
  updateSoundBtn();
}
function updateSoundBtn() {
  const b = document.getElementById('soundBtn');
  b.textContent = soundOn ? '音ON' : '音OFF';
  b.setAttribute('aria-label', soundOn ? '音を消す' : '音を出す');
}
for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(ev, wakeAudio);
document.addEventListener('click', e => { if (/** @type {HTMLElement} */ (e.target).closest('button')) playSound('tick'); });
document.addEventListener('visibilitychange', () => {        // ほかのアプリに移ったら止める
  if (!audio) return;
  if (document.hidden) audio.ac.suspend().catch(() => {}); else wakeAudio();
});
document.getElementById('soundBtn').addEventListener('click', () => setSound(!soundOn));
updateSoundBtn();

// ---------------- いつ鳴らすか：毎フレーム、場面の変わり目を見つける ----------------
const heard = { state: '', swing: null, hit: null, mitt: false, plays: null, step: 0, settled: false };

// 観客の反応。1人用はあなたの味方（良いことは歓声、悪いことはため息）、2人用はいつも歓声
function crowdReact(goodForBatter, big) {
  const happy = mode === 2 || goodForBatter === humanBats();
  playSound(happy ? (big ? 'bigCheer' : 'cheer') : 'groan');
}

function soundTick(now) {
  // ざわめきの音量は、変わるときだけ指示する（毎フレーム指示すると、たまって重くなる）
  const murmur = state === 'menu' ? 0 : 0.045;
  if (audio && audio.murmur !== murmur) { audio.murmur = murmur; audio.ambient.gain.setTargetAtTime(murmur, audio.ac.currentTime, 0.4); }
  const changed = state !== heard.state;
  heard.state = state;
  if (state === 'windup') heard.mitt = false;

  // バットを振った・当たった
  if (swingAt !== null && swingAt !== heard.swing) playSound('swing');
  heard.swing = swingAt;
  if (hitFlash && hitFlash.t !== heard.hit) { heard.hit = hitFlash.t; playSound(hitFlash.clean ? 'crack' : 'dull'); }

  // ミット：空振りはすぐ、見送りは「もう打てない」と決まってから（遅れて当たることがあるので）
  const caught = (state === 'pitch' && swungMiss && now > phaseStart + travel + 50)
    || (state === 'result' && changed && !play && msg !== 'ファウル');
  if (caught && !heard.mitt) { heard.mitt = true; playSound('mitt'); }
  if (state === 'result' && changed && !play) {
    if (msg === '三振！') crowdReact(false, false);
    if (msg === 'フォアボール') crowdReact(true, false);
  }

  // 打ったあと：捕る音 → 決着したら歓声・ため息
  if (play !== heard.plays) { heard.plays = play; heard.step = 0; heard.settled = false; }
  if (state === 'result' && play) {
    const tw = (now - wideAt) / 1000, fielded = play.kind === 'GO' || play.kind === 'FLY' || play.kind === 'POP';
    let end = 0;
    for (let i = 0; i <= heard.step && i < play.segs.length; i++) end += play.segs[i].dur;
    if (heard.step < play.segs.length && tw >= end) { heard.step++; if (fielded) playSound('catch'); }
    if (!heard.settled && now >= settleAt) {
      heard.settled = true;
      const scored = before && runs[half] > before.runs[half], hit = !fielded;
      if (play.kind === 'HR') { crowdReact(true, true); playSound('fireworks'); }
      else crowdReact(hit || scored, scored || play.kind === '3B');
    }
  }

  // 試合終了
  if (changed && state === 'end') {
    const won = mode === 2 || runs[0] > runs[1];
    playSound(won ? 'win' : 'groan');
    if (won) playSound('bigCheer');
  }
}
