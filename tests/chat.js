// Starts a real Claude Code chat with this plugin and nothing personal: no own settings, skills or CLAUDE.md.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const root = path.join(__dirname, '..');
const claude = process.env.CLAUDE_CODE_EXECPATH || 'claude';
const home = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const dirs = new Set();
const record = dir => path.join(home, 'projects', dir.replace(/[^a-zA-Z0-9]/g, '-')); // where Claude keeps a folder's chats and memory

function project(from) { // a fresh copy of the made-up bakery project, or of an earlier copy with what Claude remembered there
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'oven-')), 'little-oven');
  dirs.add(dir);
  fs.cpSync(from || path.join(__dirname, 'little-oven'), dir, { recursive: true });
  if (from && fs.existsSync(path.join(record(from), 'memory'))) fs.cpSync(path.join(record(from), 'memory'), path.join(record(dir), 'memory'), { recursive: true });
  return dir;
}

function ask(dir, text, { plain, resume, unsaved, tools = 'Read,Glob,Grep,Skill,Edit,Write', block = 'Bash,PowerShell,Agent,WebSearch,WebFetch' } = {}) {
  const args = ['-p', text, ...(plain ? [] : ['--plugin-dir', root]), ...(resume ? ['--resume', resume] : []), ...(unsaved ? ['--no-session-persistence'] : []),
    '--setting-sources', 'project', '--strict-mcp-config', '--effort', 'medium',
    '--settings', JSON.stringify({ claudeMdExcludes: ['**/.claude/CLAUDE.md', path.join(home, 'CLAUDE.md').replace(/\\/g, '/')] }),
    '--output-format', 'stream-json', '--verbose', '--allowedTools', tools, '--disallowedTools', block];
  return new Promise((done, fail) => {
    let out = '';
    const p = spawn(claude, args, { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'], timeout: 240000 });
    p.on('error', fail);
    p.stdout.setEncoding('utf8').on('data', d => { out += d; });
    p.on('close', () => {
      const rows = out.split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
      const end = rows.findLast(r => r.type === 'result'), session = rows.find(r => r.session_id)?.session_id;
      if (!end || end.is_error) return fail(new Error(`No good reply to "${text}": ${end?.result || 'Claude stopped'}`));
      const uses = rows.filter(r => r.type === 'assistant' && !r.parent_tool_use_id).flatMap(r => r.message.content).filter(b => b.type === 'tool_use');
      done({ ask: text, reply: end.result, session, model: rows.find(r => r.subtype === 'init')?.model,
        skills: uses.filter(b => b.name === 'Skill').map(b => b.input.skill),
        agents: uses.filter(b => b.name === 'Agent' || b.name === 'Task').map(b => b.input.subagent_type || 'general-purpose') });
    });
  });
}

// Removes these made-up projects, and nothing else, from Claude's chat history.
function cleanUp() {
  for (const d of dirs) for (const f of [record(d), path.dirname(d)]) fs.rmSync(f, { recursive: true, force: true, maxRetries: 3 });
}
const save = (name, r) => fs.writeFileSync(path.join(__dirname, 'results', name), typeof r === 'string' ? r : JSON.stringify(r, (k, v) => k === 'session' ? undefined : v, 2) + '\n');
module.exports = { project, ask, cleanUp, save };
