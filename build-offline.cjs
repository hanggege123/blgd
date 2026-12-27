'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const asset = name => path.join(__dirname, 'dist', name);
const text = name => fs.readFileSync(asset(name), 'utf8');
const output = path.join(__dirname, '爆裂掼蛋-v2.0-离线版.html');
const css = text('style.css').replace(/url\('?([a-z]+\.webp)'?\)/g, (_, name) => {
  const image = fs.readFileSync(asset(name)).toString('base64');
  return "url('data:image/webp;base64," + image + "')";
});
const html = text('index.html')
  .replace(/<link rel="preload"[^>]+>/g, '')
  .replace('爆裂掼蛋 · 霓虹街机', '爆裂掼蛋 v2.0 · 离线版')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(/<script src="(.*?)"><\/script>/g, (_, name) => {
    const js = text(name);
    new vm.Script(js, { filename: name });
    return '<script>\n' + js + '\n</script>';
  });

assert.doesNotMatch(html, /<script src|<link rel=|url\((?!'data:)/);
assert.equal((html.match(/data:image\/webp;base64/g) || []).length, 3);
fs.writeFileSync(output, html);
console.log('已生成 ' + path.basename(output));
