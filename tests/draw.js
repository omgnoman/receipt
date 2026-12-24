// Draws HTML as a picture with Chrome or Edge. Used by pictures.js.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
if (!chrome) { console.error('Chrome not found. Set CHROME to its path.'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-'));

const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const inline = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
function line(l) {
  if (!l.trim()) return '<div class=gap></div>';
  if (/^#+ /.test(l)) return `<div class=${/^# /.test(l) ? 'big' : 'mid'}>${inline(l.replace(/^#+ /, ''))}</div>`;
  const m = l.match(/^(\s*)(- |\d+\. )(.*)/);
  if (m) return `<div class=li style="margin-left:${m[1].length ? 20 : 0}px"><span>${m[2] === '- ' ? '•' : m[2]}</span><div>${inline(m[3])}</div></div>`;
  return `<div${l.includes('🧩 Skills:') ? ' class=receipt' : ''}>${inline(l)}</div>`;
}
// notes: [text to look for, ...]. The first line that contains one gets its number.
function html(text, notes = []) {
  const left = new Set(notes);
  const out = esc(text.trim()).split(/```\w*\n([\s\S]*?)\n```/).map((part, i) => i % 2 ? `<pre>${part}</pre>` : part.split('\n').map(l => {
    const n = [...left].find(n => l.includes(n));
    if (n) left.delete(n);
    return n ? `<div class=mark><i>${notes.indexOf(n) + 1}</i>${line(l)}</div>` : line(l);
  }).join('')).join('');
  if (left.size) throw new Error('Not in the text: ' + [...left].join(' | '));
  return out;
}

const css = color => `*{box-sizing:border-box}body{margin:0;background:${color};color:#20272b;font:19px/1.45 "Segoe UI",system-ui,"Segoe UI Emoji",sans-serif}
.gap{height:10px}.big{font-size:24px;line-height:1.3;font-weight:700}.mid{font-weight:700;font-size:1.05em}.li{display:flex;gap:8px;margin:4px 0}.li>div{flex:1;min-width:0}
code,pre{background:#eeeff2;border-radius:5px;font:.86em Consolas,monospace;overflow-wrap:anywhere}code{padding:1px 4px}pre{margin:8px 0;padding:12px 14px;white-space:pre-wrap}
i{font-style:normal;flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:700 15px/1 "Segoe UI",sans-serif;background:#ffd166;color:#20272b}
.mark{position:relative}.mark i{position:absolute;left:-44px;top:0}
.ask{background:#e6e4ee;border-radius:14px;padding:10px 16px;margin:0 0 14px auto;width:fit-content;max-width:92%}
.receipt{background:#fff3cf;border-radius:8px;padding:7px 12px;margin:4px -12px;font-weight:600}
.feature{width:1200px;padding:56px;display:grid;grid-template-columns:350px 1fr;gap:52px;align-items:center;color:#fff}
.cmd{font:600 20px Consolas,monospace;opacity:.85;margin:0 0 12px}h1{text-wrap:balance;font-size:40px;line-height:1.15;letter-spacing:-.5px;margin:0 0 28px}
ol{list-style:none;margin:0;padding:0}ol li{display:flex;gap:14px;margin:0 0 16px;font-size:20px;line-height:1.35}
.chat{background:#fff;color:#20272b;border-radius:20px;padding:26px 30px 28px 58px;box-shadow:0 18px 50px #0005;min-width:0}
.top{width:1500px;padding:52px 56px 60px;color:#fff}.top h1{font-size:44px;margin:0 0 8px}.top .sub{font-size:20px;opacity:.85;margin:0 0 32px}
.card{background:#fff;color:#20272b;border-radius:18px;padding:22px 24px;box-shadow:0 14px 40px #0004;min-width:0}
.social{width:1280px;height:640px;padding:0 72px;display:grid;grid-template-columns:1fr 520px;gap:60px;align-items:center;overflow:hidden;color:#fff}
.social h1{font-size:84px;line-height:1;letter-spacing:-2px;margin:0 0 24px}.social p{font-size:27px;line-height:1.4;margin:0;opacity:.9}`;

function shoot(color, file, body, width, height, scale) {
  const page = path.join(tmp, 'page.html'), url = 'file:///' + page.replace(/\\/g, '/').replace(/^\//, '');
  fs.writeFileSync(page, `<!doctype html><meta charset=utf-8><title>-</title><style>${css(color)}</style>${body}<script>document.title=Math.ceil(document.body.getBoundingClientRect().height)</script>`);
  const base = ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(tmp, 'profile')}`, `--force-device-scale-factor=${scale}`];
  height ||= +execFileSync(chrome, [...base, `--window-size=${width},900`, '--dump-dom', url], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).match(/<title>(\d+)/)[1];
  execFileSync(chrome, [...base, `--window-size=${width},${height}`, `--screenshot=${path.join(__dirname, '..', file)}`, url], { stdio: 'ignore' });
  console.log(file);
}
// One reply with numbered parts. notes: [[text to look for, what to say about it], ...]
const feature = (name, title, ask, text, notes) => `<div class=feature><div><p class=cmd>${name}</p><h1>${title}</h1><ol>${notes.map((n, k) => `<li><i>${k + 1}</i><span>${n[1]}</span></li>`).join('')}</ol></div>
<div class=chat>${ask ? `<div class=ask>${esc(ask)}</div>` : ''}${html(text, notes.map(n => n[0]))}</div></div>`;
const done = () => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
module.exports = { esc, html, shoot, feature, done };
