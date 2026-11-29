#!/usr/bin/env node
// assets/*.svg と assets/slides/*.svg を、同じ名前の PNG（2倍解像度）として隣に書き出す。
// 図を単独で他の資料に貼る用途のため。SVG が原本で、PNG は派生物。scripts/draw_figures.py の後に実行する。
// Playwright の Chromium で描く（npm install playwright && npx playwright install chromium）。
// 文字は sans-serif なので、実行環境の日本語フォント（IPAゴシック、Noto Sans CJK など）で描画される。
'use strict';
const { chromium } = require('playwright');
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = resolve(__dirname, '..');
const DIRS = [join(ROOT, 'assets'), join(ROOT, 'assets', 'slides')];
const SCALE = 2; // PNG の画素数 = SVG の論理サイズ × SCALE

function svgSize(path) {
  const head = readFileSync(path, 'utf8').slice(0, 2000);
  const w = /\swidth="(\d+(?:\.\d+)?)"/.exec(head);
  const h = /\sheight="(\d+(?:\.\d+)?)"/.exec(head);
  if (!w || !h) throw new Error(`${path}: width/height が読めない`);
  return { width: Math.round(Number(w[1])), height: Math.round(Number(h[1])) };
}

async function main() {
  const browser = await chromium.launch();
  try {
    let count = 0;
    for (const dir of DIRS) {
      const files = readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
      for (const f of files) {
        const svgPath = join(dir, f);
        const pngPath = svgPath.replace(/\.svg$/, '.png');
        const { width, height } = svgSize(svgPath);
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: SCALE });
        await page.goto(pathToFileURL(svgPath).href);
        await page.evaluate(() => document.fonts.ready);
        await page.locator('svg').screenshot({ path: pngPath, scale: 'device', omitBackground: false });
        await page.close();
        count += 1;
        console.log('wrote', pngPath.slice(ROOT.length + 1), `${width * SCALE}x${height * SCALE}`, `${statSync(pngPath).size} bytes`);
      }
    }
    console.log(`${count} PNG files`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
