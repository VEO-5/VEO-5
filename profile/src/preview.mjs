// Writes .preview/index.html: a local page that shows the cards in light and
// dark at GitHub's README width (880px), side by side (or one theme at a time),
// served by profile/serve.mjs.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { esc } from './kit.mjs';
import { renderCardsHtml } from './readme.mjs';

export function writePreview({ outFile, config, manifest, isSample }) {
  const light = renderCardsHtml({ manifest, urlBase: '/profile/cards', forceMode: 'light' });
  const dark = renderCardsHtml({ manifest, urlBase: '/profile/cards', forceMode: 'dark' });
  const title = `Profile cards preview - ${config.name} (@${config.username})`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23E1141A'/%3E%3Crect x='16' y='16' width='32' height='32' rx='6' fill='%23FBF3EC'/%3E%3C/svg%3E">
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #e7e1dc; color: #1e0b0c; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  .bar { position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; justify-content: space-between; padding: 12px 22px; background: #1b1213; color: #fbf3ec; box-shadow: 0 2px 14px rgba(0,0,0,.25); }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; }
  .brand .sq { width: 12px; height: 12px; border-radius: 3px; background: #ff5a5e; display: inline-block; }
  .brand .soft { font-weight: 400; color: #c9b3af; }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .controls button { font: 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #fbf3ec; background: transparent; border: 1px solid #5b4643; border-radius: 8px; padding: 7px 12px; cursor: pointer; }
  .controls button:hover { border-color: #ff5a5e; }
  .controls button.on { background: #e1141a; border-color: #e1141a; color: #fff; }
  .controls .sep { width: 1px; height: 22px; background: #5b4643; margin: 0 4px; }
  .hint { width: 100%; font-size: 12px; color: #c9b3af; margin: 0; }
  main { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 28px; padding: 26px 22px 60px; }
  body[data-view="light"] .pane[data-pane="dark"], body[data-view="dark"] .pane[data-pane="light"] { display: none; }
  .pane { width: 928px; max-width: 100%; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 30px rgba(30,11,12,.16); }
  .pane-head { display: flex; align-items: center; gap: 10px; padding: 12px 24px; font: 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; border-bottom: 1px solid; }
  .pane-head .tag { font-weight: 700; }
  .pane-head .right { margin-left: auto; opacity: .85; }
  .pane.light { background: #ffffff; }
  .pane.light .pane-head { background: #f6f8fa; color: #57606a; border-color: #d0d7de; }
  .pane.light .readme { color: #1f2328; }
  .pane.dark { background: #0d1117; }
  .pane.dark .pane-head { background: #161b22; color: #8b949e; border-color: #30363d; }
  .pane.dark .readme { color: #e6edf3; }
  .readme { width: 880px; max-width: calc(100% - 24px); margin: 0 auto; padding: 18px 0 6px; }
  .readme p { margin: 0 0 16px; text-align: center; }
  .readme img { display: inline-block; vertical-align: middle; max-width: 100%; height: auto; }
  .readme a { text-decoration: none; }
  footer.note { text-align: center; font-size: 12px; color: #6b5652; padding: 0 22px 40px; }
</style>
</head>
<body data-view="side">
<header class="bar">
  <div class="brand"><span class="sq"></span> Profile cards preview <span class="soft">/ GitHub README width 880px / ${esc(config.username)}</span></div>
  <div class="controls">
    <button type="button" data-view-btn="side" class="on">Light + Dark</button>
    <button type="button" data-view-btn="light">Light</button>
    <button type="button" data-view-btn="dark">Dark</button>
    <span class="sep"></span>
    <button type="button" id="replay">Replay animations</button>
  </div>
  <p class="hint">${isSample ? 'Showing SAMPLE DATA - the data cards carry a "Sample data" label until real numbers are fetched.' : 'Showing fetched GitHub data.'} Each card loops on its own (10-14 s per loop); "Replay animations" restarts them all. Link clicks are disabled on this local preview page.</p>
</header>
<main>
  <section class="pane light" data-pane="light" aria-label="Light theme preview">
    <div class="pane-head"><span class="tag">Light</span><span>prefers-color-scheme: light</span><span class="right">${manifest.length} cards</span></div>
    <article class="readme">
${light}
    </article>
  </section>
  <section class="pane dark" data-pane="dark" aria-label="Dark theme preview">
    <div class="pane-head"><span class="tag">Dark</span><span>prefers-color-scheme: dark</span><span class="right">${manifest.length} cards</span></div>
    <article class="readme">
${dark}
    </article>
  </section>
</main>
<footer class="note">Local preview only - generated by profile/render.mjs. Not committed, not published.</footer>
<script>
  (function () {
    var body = document.body;
    document.querySelectorAll('[data-view-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        body.dataset.view = btn.dataset.viewBtn;
        document.querySelectorAll('[data-view-btn]').forEach(function (b) { b.classList.toggle('on', b === btn); });
      });
    });
    document.querySelectorAll('.readme a').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); });
    });
    var replay = document.getElementById('replay');
    replay.addEventListener('click', function () {
      var stamp = Date.now();
      document.querySelectorAll('.readme img').forEach(function (img) {
        var base = img.getAttribute('src').split('?')[0];
        img.setAttribute('src', base + '?r=' + stamp);
      });
    });
  })();
</script>
</body>
</html>
`;
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, html);
}
