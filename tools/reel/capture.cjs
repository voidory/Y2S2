// Draws each frame of a reel with reel.html and pipes it to ffmpeg (or, in preview mode, one PNG per beat).
// Usage: node tools/reel/capture.cjs <out_dir> <fps> video|preview   (make_reel.py calls it)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');

(async () => {
  const [out, fpsArg, mode] = process.argv.slice(2);
  const fps = +fpsArg || 30;
  const R = JSON.parse(fs.readFileSync(path.join(out, 'reel.data.json'), 'utf8'));
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(__dirname, 'reel.html'));
  await page.evaluate(r => { window.REEL = r; }, R);
  await page.evaluate(() => document.fonts.ready);
  // preload every slide image so no frame catches one half-loaded
  await page.evaluate(async srcs => { await Promise.all(srcs.map(s => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = s; }))); }, Object.values(R.pages).map(p => p.src));
  const draw = t => page.evaluate(x => window.render(x), t);
  if (mode === 'preview') {
    for (const [i, b] of R.beats.entries()) {
      for (const [j, s] of b.shots.entries()) {
        const t = s.steps ? s.end - 0.3 : Math.min(s.end - 0.05, s.start + 2.2);  // illustrations: once every step is in
        await draw(t);
        await page.screenshot({ path: path.join(out, `preview-${String(i).padStart(2, '0')}-${j}.png`) });
      }
    }
    await browser.close();
    return;
  }
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', path.join(out, 'voice.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', path.join(out, 'reel.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.ceil(R.duration * fps);
  for (let f = 0; f < n; f++) {
    await draw(f / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(ok => ff.stdin.once('drain', ok));
    if (f % (fps * 10) === 0) process.stdout.write(`  ${Math.round(f / fps)} s / ${Math.round(R.duration)} s\n`);
  }
  ff.stdin.end();
  await new Promise(ok => ff.on('close', ok));
  await browser.close();
})();
