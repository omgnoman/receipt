#!/usr/bin/env node
// Checks the receipt line against what Claude really used.
//   node tests/run.js          quick checks, then 7 real messages on your own account (they count toward your usage)
//   node tests/run.js quick    only the quick checks, no chats
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const { project, ask, cleanUp, save } = require('./chat.js');
let failed = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + more}`); if (!ok) failed++; };

// Quick checks: the hook gets a made-up chat record.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'receipt-')), file = path.join(dir, 'chat.jsonl');
const user = text => ({ type: 'user', message: { content: text }, timestamp: '2026-01-01T00:00:00Z' });
const bot = (id, size, ...content) => ({ type: 'assistant', message: { id, content, usage: { input_tokens: size, output_tokens: 1500 } } });
const use = (id, name, input) => ({ type: 'tool_use', id, name, input });
const write = (...rows) => fs.writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n'));
const hook = input => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'hooks', 'receipt.js')], { encoding: 'utf8', input: JSON.stringify({ session_id: path.basename(dir), transcript_path: file, ...input }) });
  if (r.status) throw new Error(r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext.split('\n').at(-1) : '';
};
const prompt = p => hook({ hook_event_name: 'UserPromptSubmit', prompt: p });
// The line has backticks around it, so the app draws it in a shaded box.
const same = (name, got, line) => { const want = line && '`' + line + '`'; check(name, got === want, `got "${got}", wanted "${want}"`); };

same('first message of a chat', prompt('hi'), '🧩 Skills: none · 🤖 Agents: none · 📊 New chat');
write(user('hi'), bot('a', 90000, { type: 'text', text: 'hello' }));
same('chat size', prompt('next'), '🧩 Skills: none · 🤖 Agents: none · 📊 Chat size 90k, last reply wrote 2k tokens');
same('a typed command counts as a skill', prompt('/tidy stuck'), '🧩 Skills: tidy · 🤖 Agents: none · 📊 Chat size 90k, last reply wrote 2k tokens');
write(user('hi'), bot('a', 210000, { type: 'text', text: 'hello' }));
same('warning for a very long chat', prompt('next'), '🧩 Skills: none · 🤖 Agents: none · 📊 Chat size 210k ⚠️ start a new chat soon, last reply wrote 2k tokens');
write(user('go'), bot('a', 90000, use('1', 'Skill', { skill: 'short' }), use('2', 'Agent', { subagent_type: 'Explore' })));
same('two agents of one kind', hook({ hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: '3', tool_input: { subagent_type: 'Explore' } }), '🧩 Skills: short · 🤖 Agents: Explore x2 · 📊 Chat size 210k ⚠️ start a new chat soon, last reply wrote 2k tokens');
same('silent inside an agent', hook({ hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_use_id: '4', tool_input: { skill: 'x' }, agent_id: 'z' }), '');
fs.rmSync(file); // a chat that Claude Code doesn't save has no record at all
prompt('go');
hook({ hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_use_id: '5', tool_input: { skill: 'short' } });
hook({ hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: '6', tool_input: { subagent_type: 'Explore' } });
same('a chat that is not saved', hook({ hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: '7', tool_input: { subagent_type: 'Explore' } }), '🧩 Skills: short · 🤖 Agents: Explore x2 · 📊 New chat');
same('the next message starts empty', prompt('hi'), '🧩 Skills: none · 🤖 Agents: none · 📊 New chat');
fs.rmSync(dir, { recursive: true });

// Real chats: the line in the reply must name exactly the skills and agents that were used.
const AGENTS = { tools: 'Read,Glob,Grep,Skill,Agent', block: 'Bash,PowerShell,Edit,Write,WebSearch,WebFetch' };
function judge(name, r) {
  const line = r.reply.split('\n').findLast(l => l.includes('🧩 Skills:')) || '';
  const count = {};
  for (const a of r.agents) count[a] = (count[a] || 0) + 1;
  const want = `\`🧩 Skills: ${[...new Set(r.skills)].join(', ') || 'none'} · 🤖 Agents: ${Object.entries(count).map(([k, n]) => n > 1 ? `${k} x${n}` : k).join(', ') || 'none'} · 📊 `;
  save(`${name}.json`, { ...r, line, correct: line.startsWith(want) && line.endsWith('`') });
  check(`${name}: ${line || 'no line'}`, line.startsWith(want) && line.endsWith('`'), `really used: ${want}`);
}
(async () => {
  if (process.argv[2] !== 'quick') {
    const chats = [
      async () => { const d = project(); const one = await ask(d, 'is the order form ready for customers?'); judge('question', one); judge('second-message', await ask(d, 'what should i fix first?', { resume: one.session })); },
      async () => judge('skill', await ask(project(), 'which allergens are in our products?')),
      async () => judge('skill-not-saved', await ask(project(), 'which allergens are in our products?', { unsaved: true })),
      async () => judge('agents-not-saved', await ask(project(), 'use two Explore agents at the same time: one checks menu.html, one checks order.html. what is wrong on each page?', { ...AGENTS, unsaved: true })),
      async () => judge('agents', await ask(project(), 'use two Explore agents at the same time: one checks index.html and menu.html, one checks order.html. what is wrong on each page?', AGENTS)),
      async () => save('without.json', await ask(project(), 'which allergens are in our products?', { plain: true })),
    ];
    for (const r of await Promise.allSettled(chats.map(c => c()))) if (r.reason) check(r.reason.message, false);
  }
  process.exitCode = failed ? 1 : 0;
})().finally(cleanUp);
