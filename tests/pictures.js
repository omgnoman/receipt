#!/usr/bin/env node
// Turns the replies in tests/results/ into the pictures in docs/ and the plugin icon.
//   node tests/pictures.js        needs Google Chrome or Edge; set CHROME to its path if it isn't found
const path = require('path');
const { esc, html, shoot, feature, done } = require('./draw.js');
const COLOR = '#6b3324', reply = n => require(path.join(__dirname, 'results', n + '.json'));
const draw = (f, body, w, h, s) => shoot(COLOR, f, body, w, h, s);

const row = ([name, title]) => { const r = reply(name); return `<div style="display:grid;grid-template-columns:290px 1fr;gap:28px;align-items:center;margin:0 0 20px"><b style="font-size:23px;line-height:1.25">${title}</b>
<div class=card style="padding:18px 26px"><div class=ask style="margin-bottom:10px">${esc(r.ask)}</div><div style="color:#8a8f98">…the reply…</div>${html(r.line)}</div></div>`; };
draw('docs/receipt-lines.png', `<div class=top><h1>What did Claude just use?</h1><p class=sub>The last line of four real replies, in chats on a made-up bakery website.</p>
${[['question', 'A plain question'], ['skill', 'A skill was used'], ['agents', 'Two agents did the work'], ['second-message', 'Later in the chat: its size']].map(row).join('')}</div>`, 1500, 0, 1.4);

const s = reply('skill');
draw('docs/in-a-reply.png', feature('receipt', 'One line at the end', s.ask, s.reply, [['🧩 Skills:', 'Skills, agents and chat size, each time']]), 1200, 0, 2);

const c = reply('second-message').line.match(/Chat size (\S+), last reply wrote (\S+)/), a = reply('agents');
const item = (k, v) => `<div style="display:flex;justify-content:space-between;border-bottom:2px dashed #d8d2c4;padding:15px 0"><span>${k}</span><b>${v}</b></div>`;
draw('docs/social-preview.png', `<div class=social><div><h1>receipt</h1><p>One line at the end of each Claude Code reply: the skills and agents it used, and how big the chat is.</p></div>
<div style="background:#fffdf6;color:#20272b;font:25px Consolas,'Segoe UI Emoji',monospace;padding:40px 40px 56px;transform:rotate(2deg);box-shadow:0 24px 60px #0007;clip-path:polygon(0 0,100% 0,100% 96%,${Array.from({ length: 19 }, (_, k) => `${95 - k * 5}% ${k % 2 ? 96 : 100}%`).join(',')},0 96%)">
<div style="text-align:center;font-weight:700;letter-spacing:6px;margin:0 0 14px">RECEIPT</div>${item('🧩 Skills', 'none')}${item('🤖 Agents', 'Explore x2')}${item('📊 Chat size', c[1])}${item('✍️ Last reply', c[2] + ' tokens')}</div></div>`, 1280, 640, 2);
draw('.claude-plugin/icon.png', `<svg style="display:block" width=512 height=512 viewBox="0 0 512 512" fill=none stroke=#fff stroke-width=36 stroke-linecap=round stroke-linejoin=round>
<path d="M136 96h240v320l-40-32-40 32-40-32-40 32-40-32-40 32z"/><path d="M200 184h112M200 264h112"/></svg>`, 512, 512, 1);
done();
