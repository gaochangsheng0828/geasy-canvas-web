#!/usr/bin/env node
/*
 * Builds the single-file copy published to EdgeOne's anonymous Pages share.
 * The normal GitHub Pages site does not use this file.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformSync } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')

const svgUri = `data:image/svg+xml;base64,${fs.readFileSync(path.join(root, 'icons/icon.svg')).toString('base64')}`
const pngUri = `data:image/png;base64,${fs.readFileSync(path.join(root, 'icons/icon-192.png')).toString('base64')}`
html = html.replace(/\s*<link rel="manifest"[^>]*>\n/, '\n')
html = html.replace('href="./icons/icon.svg"', () => `href="${svgUri}"`)
html = html.replace('href="./icons/icon-192.png"', () => `href="${pngUri}"`)
html = html.replace('src="./icons/icon.svg"', () => `src="${svgUri}"`)
html = html.replace('src="./guide.webp"', () => 'src="https://gaochangsheng0828.github.io/geasy-canvas-web/guide.webp"')

let css = fs.readFileSync(path.join(root, 'theme.css'), 'utf8')
css = transformSync(css, { loader: 'css', minify: true }).code
html = html.replace('<link rel="stylesheet" href="./theme.css">', () => `<style>\n${css}\n</style>`)

for (const name of ['version.js', 'vendor/react.production.min.js', 'vendor/react-dom.production.min.js', 'db.js', 'files.js', 'host.js', 'app.js', 'client.js']) {
  let code = fs.readFileSync(path.join(root, ...name.split('/')), 'utf8')
  if (name === 'app.js') code = code.replace('void installServiceWorker()', 'void 0')
  if (name !== 'version.js') code = transformSync(code, { loader: 'js', minify: true, target: 'es2020', legalComments: 'inline' }).code
  html = html.replace(`<script src="./${name}"></script>`, () => `<script>\n${code}\n</script>`)
}

// The ordinary page has sw.js + version.json right next to it. The EdgeOne
// share is one immutable HTML file, so use the app's existing update banner by
// answering /update-check from the mutable manifest on GitHub Pages instead.
const override = String.raw`<script>
(function () {
  var h = window.GeasyHost, orig = h.request;
  var sources = [
    'https://gaochangsheng0828.github.io/geasy-canvas-web/version.json',
    'https://cdn.jsdelivr.net/gh/gaochangsheng0828/geasy-canvas-web@main/version.json',
    'https://raw.githubusercontent.com/gaochangsheng0828/geasy-canvas-web/main/version.json'
  ];
  async function fetchManifest() {
    for (var i = 0; i < sources.length; i++) {
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, 8000);
      try {
        var res = await fetch(sources[i] + '?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
        if (res.ok) {
          var info = await res.json();
          if (info && typeof info.version === 'string') return info;
        }
      } catch (e) {}
      finally { clearTimeout(timer); }
    }
    return null;
  }
  h.request = async function (path, options) {
    if (typeof path === 'string' && path.indexOf('/update-check') === 0) {
      var cur = String(window.GEASY_VERSION || '0.0.0');
      var info = await fetchManifest();
      if (!info) return { ok: false, current: cur, latest: cur, newer: false, notes: '', page: '', source: 'share' };
      var latest = String(info.version);
      return { ok: true, current: cur, latest: latest,
        newer: latest.localeCompare(cur, undefined, { numeric: true }) > 0,
        notes: String(info.notes || ''), page: String(info.share || info.page || ''), source: 'share' };
    }
    return orig.call(h, path, options);
  };
})();
</script>
`;
html = html.replace('</body>', () => override + '</body>')

const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(os.tmpdir(), 'geasy-canvas-single-share.html')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, html, 'utf8')
console.log(`${out} (${Buffer.byteLength(html)} bytes)`)
