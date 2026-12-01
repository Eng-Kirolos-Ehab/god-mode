# Changelog

## 2.3.0
- **Smart install.** God Mode checks what the computer already has (your skills and agents, claude.ai synced skills, the project's `.claude/`, every enabled plugin) and adds only what is missing. A category is installed as a whole plugin when everything is missing; when some items are already there, only the missing ones are copied; your files are never overwritten.
- **Green and red dots.** The picker (`npx kermione@godmode`, the one-line and manual installers, and `/god-mode:setup`) lists the items under each category: green = you have it, red = missing.
- **Updates on every run.** Running any installer again updates the God Mode core and your installed categories to the latest version.
- **One pass.** Every category you pick is installed in a single run. `--scan` only shows the list.
- New `scan.js` (in the setup skill, also shipped in the npm package): `list`, `plan`, `apply`, `update` (refreshes the copies God Mode made, keeps the ones you edited) and `dedupe`.

## 2.2.0
- **What's new note.** After you update God Mode, your next session tells you once what changed and offers the new categories (multi-select, "Not now" allowed). It installs nothing without your pick. The note is driven by `whats-new.txt`, which `tools/build_catalog.py` generates from `categories.json` (`whats_new`, `new_in`).
- **New category: Content & Hooks (`gm-content`).**
  - `hook-writer`: 5 hooks scored with `hookscore.py` (from youtube-agent-skill, MIT), a title + cover pairing, and a 3-column script (words | on screen | sound) in your saved brand voice.
  - `motion-polish`: style presets, spring easing, targeted motion blur, cuts on the beat, right-to-left text rules, a sound pass with earshot, and a self-review contact sheet.
- **New category: Business (`gm-business`).** `contract-review` lists obligations with their dates, ranks the risky clauses with safer wording, and gives a sign / change / don't-sign verdict. It's a practical review, not legal advice.
- **Skill tree** in the router: 10 branches, from the task you have to the skill that does it.
- **Safety gate** for outside skills in EXTERNAL_SKILLS.md: backup, pinned copy, an offline scan with NVIDIA SkillSpector, reading where each finding is, an overlap check, and the narrowest scope. Plus a vetted list: earshot, replica-skill, claude-code-setup, 11 picks from agent-skills, and Ponytail (optional, with its hooks explained).
- Setup asks in groups of 4 (now 10 categories) and marks new categories 🆕.

## 2.1.0
- Router: a tie-break order and a lead-skill table for when several installed skills match the same request.
- EXTERNAL_SKILLS: engineering skills that work well with the router, and how to add them without extra hooks.
- README, GitHub and npm descriptions rewritten: what it does, who it is for, what it needs.

## 2.0.1
- Removed `saudi-news-curator`. SEO & Writing now has `seo-ai-visibility` and `humanizer`.

## 2.0.0

**Pick what you install**
- God Mode is now a small core plugin (`god-mode`: router, rules, token protocol, setup) plus 8 optional category plugins in the same marketplace: `gm-web-design`, `gm-qa-audit`, `gm-seo-writing`, `gm-video`, `gm-career`, `gm-automation`, `gm-study`, `gm-interior`.
- First-run setup (`/god-mode:setup`): Claude asks which categories you want (multi-select, with a description and download size for each), installs only those, and lets you change them later. A removal always needs a yes.
- OpenWolf is set up automatically (pinned to 2.5.3). During setup it runs in the current git project, and the session hook reminds Claude to set it up in new git projects. Your existing CLAUDE.md and `.claude/settings.json` are kept.
- One session-start hook in the core. It only prints a note for Claude. It doesn't download or change anything itself.
- **`npx kermione@godmode`:** the shortest install, on any OS with Node 18+. It has an interactive multi-select menu (arrows, space, enter) showing the description and size of each category. Source in `npm/kermione`, no dependencies.
- **One-line install:** `curl -fsSL https://raw.githubusercontent.com/Eng-Kirolos-Ehab/god-mode/main/get.sh | bash` (or `irm .../get.ps1 | iex` on Windows) adds the marketplace, installs the core, shows the category menu, installs your picks, and sets up OpenWolf. Re-running it adds categories and keeps the ones you had.
- The manual installers (`install.sh`, `install.ps1`) show the same category menu, and also take `--categories` / `--all` / `--no-openwolf`.
- `categories.json` is the single source of truth. `tools/build_catalog.py` regenerates the plugin manifests, the marketplace, the sizes, the setup table and the README tables, and fails if a category's list doesn't match its files.

**Practical descriptions, and ask instead of assume**
- Every category and every skill or agent now says what you'd type, what you get, and what it will ask you first. The README skill map is grouped by the same 8 categories as the picker.
- Agents that used to start without basics now ask first in one message: `mobile-app-qa`, `web-auditor`, `seo-ai-visibility`, `dashboard-reviewer`, `mobile-ui-reviewer`. The router has a new rule: ask for user facts once, never invent them.
- `lecture-summary-pdf`: the author's personal formatting choices are now defaults the skill asks about (question count, recap language, cover page).
- `seo-ai-visibility`: its description had an unquoted `: `, which broke the YAML header, so in 1.x the agent loaded without its description. Fixed.
- `color-palette-swap` was described as recoloring a codebase. It recolors a design image (PSD/PNG/JPG) using a palette image. Fixed in the router and the catalog.

**Upgrading from 1.x:** updating `god-mode@god-mode` now gives you the core only. Your next session asks which categories to add back. Pick the ones you used.

## 1.1.0

**promo-film-maker**
- New "which tool for which job" table covering lemo-opuscar, video-use, ffmpeg-skill, claude-shorts, HyperFrames, Remotion, iart-ai motion skills and auto-editor.
- Transcription runs locally by default. No paid API keys without the user's explicit yes.

**job-hunter**
- Gate before building a CV: keyword coverage of at least 60%, seniority, posting age, the title skill, and no repeat applications to the same company.
- One umbrella identity across the CV and LinkedIn, and the same numbers on every form.
- Missing impact numbers are marked `[ASK USER]`, never invented. Early-stage products are described by the scope that was built.
- The PDF text is checked so keywords survive ligatures.
- Expected salary is researched from the market with sources. Current salary is never fabricated.
- Each easy-apply is paired with a direct message to the recruiter.

**EXTERNAL_SKILLS.md**
- Added the video toolkit (video-use, ffmpeg-skill, claude-shorts, HyperFrames, Remotion skill, motion skills, auto-editor, faster-whisper) and threejs-skills.
- New "Before you install" checklist: review first, install only a few skills, turn off telemetry.
- New Windows notes: a full ffmpeg build, pinning `av<16` for faster-whisper, CPU fallback without CUDA, local transcription for video-use, and claude-shorts without WSL.

## 1.0.0
- First public release: router skill, 8 skills, 9 agents, standing rules, token stats.
