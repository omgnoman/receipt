#!/usr/bin/env node
// Receipt: one line at the end of each reply that shows which skills and agents were used, and how big the chat is.
// It reads the chat's own record on this computer. It sends nothing anywhere and changes no project files.
// Runs as two hooks: UserPromptSubmit starts the line, PostToolUse updates it when a skill or agent is used.
// Full receipt of the last request in a chat, by hand: node receipt.js <chat file>.jsonl
const fs = require('fs'), path = require('path'), os = require('os');
const BIG_CHAT = 200000;

const rows = f => !fs.existsSync(f) ? [] : fs.readFileSync(f, 'utf8').split('\n').flatMap(l => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } });
const blocks = e => Array.isArray(e.message?.content) ? e.message.content : [{ type: 'text', text: e.message?.content || '' }];
const textOf = e => blocks(e).filter(b => b.type === 'text').map(b => b.text).join('\n');
const short = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
const list = s => [...s].join(', ') || 'none';

// The request starts at the last message the person typed. Agent results that arrive later belong to it.
function isRequest(e) {
  if (e.type !== 'user' || e.isMeta || e.isSidechain || e.isCompactSummary || !textOf(e).trim()) return false;
  return e.turnOrigin ? ['human', 'sdk'].includes(e.turnOrigin) : !blocks(e).some(b => b.type === 'tool_result');
}

// calls: tool calls the hook saw itself. They count even if the chat isn't saved, or isn't up to date yet. answered: skip a request that has no reply yet.
function facts(file, { calls = [], answered } = {}) {
  const all = rows(file);
  let start = all.findLastIndex(isRequest);
  if (answered) while (start >= 0 && !all.slice(start).some(e => e.type === 'assistant')) start = all.slice(0, start).findLastIndex(isRequest);
  if (start < 0 && !calls.length) return null;
  const main = start < 0 ? [] : all.slice(start), since = main[0]?.timestamp;
  const skills = new Set(), agents = new Map(), usage = new Map();

  const slash = main.length && textOf(main[0]).match(/<command-name>\/?([^<]+)</);
  if (slash) skills.add(slash[1]);

  const scan = (list, who) => {
    for (const e of list) {
      if (e.type !== 'assistant' || !e.message) continue;
      if (e.message.usage) usage.set(who + e.message.id, e.message.usage); // one reply spans several rows
      for (const b of blocks(e)) {
        if (b.type !== 'tool_use') continue;
        if (b.name === 'Skill') skills.add(b.input.skill);
        else if (b.name === 'Agent' || b.name === 'Task') {
          const n = b.input.subagent_type || 'general-purpose';
          agents.set(n, (agents.get(n) || 0) + 1);
        }
      }
    }
  };
  scan(main, 'main');
  const known = new Set(main.flatMap(e => blocks(e).filter(b => b.type === 'tool_use').map(b => b.id)));
  scan([{ type: 'assistant', message: { content: calls.filter(c => !known.has(c.id)).map(c => ({ type: 'tool_use', ...c })) } }], 'main');
  const dir = path.join(file.replace(/\.jsonl$/, ''), 'subagents');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir, { recursive: true }).map(String).filter(f => f.endsWith('.jsonl')))
    scan(rows(path.join(dir, f)).filter(e => e.timestamp >= since), f);

  let fresh = 0, cached = 0, out = 0, chat = 0;
  for (const [k, u] of usage) {
    const c = u.cache_read_input_tokens || 0, n = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    fresh += n; cached += c; out += u.output_tokens || 0;
    if (k.startsWith('main')) chat = c + n;
  }
  return { skills, agents, out, fresh, cached, chat };
}

const used = f => [
  `🧩 Skills: ${list(f.skills)}`,
  `🤖 Agents: ${list([...f.agents].map(([k, v]) => v > 1 ? `${k} x${v}` : k))}`,
].join(' · ');

// Backticks give the line a shaded box in the app, so it stands apart from the reply.
const boxed = line => '`' + line + '`';

const tell = (event, text) => console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } }));

if (process.argv[2]) {
  const f = facts(process.argv[2], { answered: true });
  console.log(f ? `${used(f)}\n📊 Tokens: ${short(f.out)} written, ${short(f.fresh)} new read, ${short(f.cached)} re-read · chat size ${short(f.chat)}` : 'No request found in this chat.');
} else {
  const h = JSON.parse(fs.readFileSync(0, 'utf8'));
  const stats = path.join(os.tmpdir(), `claude-receipt-${h.session_id}.json`);
  const seen = stats.replace(/json$/, 'calls.jsonl'); // one line per skill or agent used for this message
  const saved = () => { try { return JSON.parse(fs.readFileSync(stats, 'utf8')); } catch { return { usage: '', line: '' }; } };

  if (h.agent_id) {
    // Inside an agent: the main chat reports it when the agent returns.
  } else if (h.hook_event_name === 'UserPromptSubmit') {
    const file = fs.existsSync(h.transcript_path) ? h.transcript_path : null;
    if (/^\s*<task-notification>/.test(h.prompt || '')) {
      const f = file && facts(file, { calls: rows(seen) });
      if (f) tell(h.hook_event_name, `Receipt line for this reply is now:\n${boxed(used(f) + saved().usage)}`);
    } else {
      const last = file && facts(file, { answered: true });
      const usage = last ? ` · 📊 Chat size ${short(last.chat)}${last.chat > BIG_CHAT ? ' ⚠️ start a new chat soon' : ''}, last reply wrote ${short(last.out)} tokens` : ' · 📊 New chat';
      const cmd = (h.prompt || '').match(/^\/([\w:-]+)/);
      const line = used({ skills: new Set(cmd ? [cmd[1]] : []), agents: new Map() });
      fs.writeFileSync(stats, JSON.stringify({ usage, line, cmd: cmd?.[1] }));
      fs.writeFileSync(seen, '');
      tell(h.hook_event_name, [
        `End every final reply with the receipt line, on its own line, copied exactly with its backticks (a closing question goes after it). Later messages may update it; use the newest. Never fill it in from memory. Receipt line:`,
        boxed(line + usage)].join('\n'));
    }
  } else if (h.hook_event_name === 'PostToolUse') {
    if (/^(Skill|Agent|Task)$/.test(h.tool_name)) {
      const { skill, subagent_type } = h.tool_input || {};
      fs.appendFileSync(seen, JSON.stringify({ id: h.tool_use_id, name: h.tool_name, input: { skill, subagent_type } }) + '\n');
      const f = facts(h.transcript_path, { calls: rows(seen) }), old = saved();
      if (old.cmd) f.skills = new Set([old.cmd, ...f.skills]);
      const line = used(f);
      if (line !== old.line) {
        fs.writeFileSync(stats, JSON.stringify({ ...old, line }));
        tell(h.hook_event_name, `Receipt line for this reply is now:\n${boxed(line + old.usage)}`);
      }
    }
  }
}
