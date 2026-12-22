// 速さを測る道具（テストではない）。ゲームのページで読み込んで await benchGame() すると、1コマにかかる時間（ミリ秒）を場面ごとに出す
//   くらべられるように、打球の方向やカメラを毎回同じにしている。終わったらページを開き直すこと（ゲームの動きを止めるため）
async function benchGame() {
  window.requestAnimationFrame = () => 0;                 // ゲーム自身の描画を止める
  await new Promise(r => setTimeout(r, 100));
  const real = Math.random; let seed = 7;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gl = renderer.getContext(), px = new Uint8Array(4), out = [];
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // 描き終わるまで待つ
  const med = a => a.sort((x, y) => x - y)[a.length >> 1].toFixed(2);
  let clock = performance.now();
  const tick = ms => { clock += ms; render3D(clock); };
  const run = async name => {
    const cpu = [], all = [];
    for (let r = 0; r < 25; r++) {
      wait(); const t = performance.now();
      for (let i = 0; i < 20; i++) tick(0.01);
      const c = performance.now(); wait();
      if (r > 4) { cpu.push((c - t) / 20); all.push((performance.now() - t) / 20); }
      await new Promise(x => setTimeout(x, 5));
    }
    out.push(`${name} 計算${med(cpu)} 全体${med(all)} 回数${renderer.info.render.calls} 三角形${renderer.info.render.triangles}`);
  };
  startGame(1); show('intro', false); bases = [true, true, true]; state = 'aim'; play = null;
  for (let i = 0; i < 90; i++) tick(16);
  await run('対決');
  for (const kind of ['2B', 'GO']) {
    bases = [true, true, true]; state = 'pitch'; phaseStart = clock; travel = 1000; pitch = PITCHES[0]; aim = { x: HIT.x, y: HIT.y };
    seed = 7; inPlay(kind, 0, { x: HIT.x, y: HIT.y, r: 16 }); clock = wideAt;
    for (let i = 0; i < 90; i++) tick(16);
    await run('打ったあと ' + kind);
  }
  Math.random = real;
  return out;
}
