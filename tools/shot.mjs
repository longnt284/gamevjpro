// usage: node tools/shot.mjs <url path> <out.png> [w] [h]   (needs a running vite dev server on 5173)
// PW = path of playwright-core, CHROME = path of a Chromium binary
const { chromium } = await import(process.env.PW || 'playwright-core');
export const launch = () => chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[2] && process.argv[1].endsWith('shot.mjs')) {
  const [, , p, out, w = 1400, h = 700] = process.argv; const b = await launch(); const g = await b.newPage({ viewport: { width: +w, height: +h } });
  g.on('console', (m) => console.log(m.text().slice(0, 600))); g.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await g.goto('http://localhost:5173/' + p); await g.waitForFunction(() => document.title === 'ok', null, { timeout: 60000 }).catch(() => console.log('timeout')); await g.screenshot({ path: out, omitBackground: true }); await b.close();
}
