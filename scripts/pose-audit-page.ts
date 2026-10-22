import { characterExamples } from '../src/core/examples';

export function poseAuditPage(): string {
  const examples = characterExamples.filter(item => item.id !== 'hana');
  return `<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>角色動作與眨眼稽核</title><style>
body{font:16px/1.7 system-ui;background:#181824;color:#eee;margin:0;padding:24px;max-width:1500px;margin:auto}
img{max-width:100%;height:auto;display:block}section{margin:40px 0;padding-top:12px;border-top:1px solid #ffffff22}
a{color:#c5b7ff}nav{display:flex;gap:20px;flex-wrap:wrap}summary{cursor:pointer;color:#c5b7ff;padding:12px 0}
details{margin:12px 0}h1{font-size:27px}h2{font-size:22px}p{color:#c2bdd3}.reports{display:flex;gap:16px;flex-wrap:wrap}
</style><h1>角色動作與眨眼稽核 · 2026-10-17</h1>
<p>每位角色 11 個獨立物件、11 種預設與 7 種左右眼狀態。先看眼睛連續閉合，再展開動作與圖層；點圖片可檢查原尺寸。</p>
<nav>${examples.map(item => `<a href="#${item.id}">${item.name}</a>`).join('')}</nav>
<p class="reports"><a href="README.md">操作驗收步驟</a><a href="motion-report.json">數值稽核</a><a href="render-report.json">匯出播放器稽核</a><a href="layers/report.json">物件分割稽核</a></p>
${examples.map(item => `<section id="${item.id}"><h2>${item.name} · ${item.pose} · 11 個獨立物件</h2>
<a href="${item.id}-eyes.png"><img src="${item.id}-eyes.png" alt="${item.name}睜眼、四分之三、半閉、四分之一、閉眼及左右單眼"></a>
<details><summary>檢查 11 種動作 × 7 個時間點</summary><a href="${item.id}-motions.png"><img loading="lazy" src="${item.id}-motions.png" alt="${item.name}11種動作7個時間點"></a></details>
<details><summary>檢查 11 個實際透明物件</summary><a href="layers/${item.id}-parts.png"><img loading="lazy" src="layers/${item.id}-parts.png" alt="${item.name}獨立物件圖層"></a><a href="layers/${item.id}-objects.png">查看每個物件在原畫中的位置</a></details></section>`).join('')}
</html>`;
}
