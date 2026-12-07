// Đóng gói plugin GD Soát thành gd_soat.rbz (cài trong SketchUp: Extensions > Extension Manager > Install Extension).
// Chép tu-core.js mới nhất vào plugin (luật dùng chung với web, không sửa bản chép). Chạy: node sketchup/build.cjs
const fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
const D = __dirname, out = path.join(D, 'gd_soat.rbz'), zip = out.replace(/\.rbz$/, '.zip');
fs.copyFileSync(path.join(D, '..', 'tu-core.js'), path.join(D, 'gd_soat', 'tu-core.js'));
for (const f of [out, zip]) fs.rmSync(f, {force: true});
// shortcut: dùng Compress-Archive của Windows, máy khác thì nén tay gd_soat.rb + thư mục gd_soat
execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${path.join(D, 'gd_soat.rb')}','${path.join(D, 'gd_soat')}' -DestinationPath '${zip}'`], {stdio: 'inherit'});
fs.renameSync(zip, out);
console.log('Đã tạo ' + out);
