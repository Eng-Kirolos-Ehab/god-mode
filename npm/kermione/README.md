# kermione

One-command installer for [God Mode](https://github.com/Eng-Kirolos-Ehab/god-mode), a plugin for Claude Code. God Mode routes each request to one fitting skill or agent, and works under fixed safety and token-saving rules.

```bash
npx kermione@godmode
```

Works on Windows, macOS and Linux. Run it inside your project folder.

## What happens

1. Adds the God Mode marketplace to Claude Code and installs the core (router, rules, setup). If you already have God Mode, it is updated to the latest version.
2. Checks which skills and agents your computer already has, and lists the items under each category: green = you have it, red = missing. Move with the arrows, select with space, `a` for all, enter to install.
3. Installs all your picks in one go, adding only what is missing. Your own files are never overwritten.
4. Sets up [OpenWolf](https://www.npmjs.com/package/openwolf), a local project index, in the current git project. Your existing settings and CLAUDE.md are kept.

## Categories

Web & Design · QA & Audit · SEO & Writing · Video & Marketing · Career · Automation & Agents · Study · Interior Design · Content & Hooks · Business

## Options

| Option | Effect |
|---|---|
| `--all` | install every category without the menu |
| `--categories gm-career,gm-video` | install these categories |
| `--scan` | only show what you have (green) and what is missing (red) |
| `--no-openwolf` | skip OpenWolf |
| `--help` | show help |

## Requirements and safety

Node 18+ and the Claude Code CLI. The installer has no dependencies and needs no API keys. It runs `claude plugin` and `npx openwolf`, reads your Claude config folder to see what you already have, and copies missing skills there when a category is only partly installed.

To change categories later, type `/god-mode:setup` in Claude Code. To remove it, use `/plugin uninstall god-mode` and the `gm-*` plugins.

## بالعربي

أمر واحد يسطّب God Mode على Claude Code: موزّع بيختار المهارة أو الوكيل المناسب لكل طلب، مع قواعد أمان وتوفير توكنز. بتختار الأقسام اللي محتاجها بس، ومن غير مفاتيح API.

MIT license.
