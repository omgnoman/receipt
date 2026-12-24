# receipt

**A small add-on (a hook) for [Claude Code](https://claude.com/claude-code). Each reply ends with one line: which skills and agents were used, and how big the chat is.**

[![Release](https://img.shields.io/github/v/release/omgnoman/receipt?color=6b3324)](https://github.com/omgnoman/receipt/releases) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-555555)](LICENSE)

![The last line of four real replies: no skill used, a skill used, two agents used, and the chat size later in the chat](docs/receipt-lines.png)

[Install](#install) · [Read the line](#read-the-line) · [What it does on your computer](#what-it-does-on-your-computer) · [Tests](#tests) · [Good to know](#good-to-know)

## Install

You need [Node.js](https://nodejs.org) 18 or newer. In Claude Code:

```
/plugin marketplace add omgnoman/receipt
/plugin install receipt@receipt
```

Then start a new chat. There is nothing to type: it runs by itself.

**Remove it:** `/plugin uninstall receipt@receipt`

## Read the line

```
🧩 Skills: tidy · 🤖 Agents: Explore x2 · 📊 Chat size 90k, last reply wrote 2k tokens
```

| Part | What it tells you |
|---|---|
| 🧩 **Skills** | the skills used for this reply |
| 🤖 **Agents** | the agents that helped, and how many of each |
| 📊 **Chat size** | how much Claude had to read for the last reply, in tokens (pieces of words) |
| ✍️ **last reply wrote** | how many tokens the last reply cost to write, agents included |
| ⚠️ **start a new chat soon** | shows when the chat is over 200k tokens |

The two numbers are about the reply before this one, because this one isn't finished yet.

![A real reply about allergens that ends with the receipt line](docs/in-a-reply.png)

## What it does on your computer

- **Reads** the record that Claude Code already keeps of your chat.
- **Writes** two tiny files per chat in your computer's temporary folder, to remember the current line and what was used.
- **Sends nothing** anywhere itself. It gives Claude the line and asks it to end the reply with it, which adds a short instruction to each message.

It is one script you can read: [hooks/receipt.js](hooks/receipt.js).

## Tests

| Check | Result |
|---|---|
| Real replies where the line named exactly the skills and agents that were used | 6 of 6 |
| Quick checks with made-up chat records, such as the 200k warning | 8 of 8 |

- **Small test:** December 2026, Claude Opus 5.6, on Windows. Mac and Linux are not tested yet.
- **The pictures** show real replies, drawn in a clean layout, with the line coloured in. They are not photos of the app.

<details>
<summary>Run the tests yourself</summary>

```
node tests/run.js quick
node tests/run.js
node tests/pictures.js
```

The first is free. The second also starts real chats on your own account, so it counts toward your usage. The third needs Chrome or Edge. Every reply is in [tests/results](tests/results).

</details>

## Good to know

- **Claude writes the line itself**, so it can now and then forget it. A question for you may come after the line.
- **Only skills and agents** are listed, not other tools such as web search.
- **More detail:** `node hooks/receipt.js <chat file>.jsonl` prints the full count for the last request. Chat files are in `~/.claude/projects`.

Found a problem or have an idea? [Open an issue](https://github.com/omgnoman/receipt/issues). See also [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

**Goes well with** [short-and-tidy](https://github.com/omgnoman/short-and-tidy): replies you can scan, and one step at a time.

## Licence

[MIT](LICENSE)
