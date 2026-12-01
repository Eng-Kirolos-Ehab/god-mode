#!/usr/bin/env node
// God Mode smart install: see which skills and agents this computer already has, and install only what is missing.
//
//   node scan.js list [ids...]            every category with a green (you have it) or red (missing) dot per item
//   node scan.js plan <ids...|--all>      what "apply" would do, without changing anything
//   node scan.js apply <ids...|--all>     install the chosen categories in one go, skipping what you already have
//   node scan.js update                   refresh the copies God Mode made (never touches files you edited)
//   node scan.js upgrade                  update the installed God Mode plugins and copies to the latest version
//   node scan.js dedupe [--yes]           list God Mode copies that something else now provides; --yes removes them
//
// Options: --json  --source <repo folder>  --config <claude folder>  --project <folder>  --copy-only  --openwolf auto|off
// No dependencies. It reads the Claude config folder and, for "apply", runs `claude plugin install` or copies files.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const MARKET = 'god-mode';
const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', '.venv', 'venv']);

const configDir = (o = {}) => path.resolve(o.config || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'));
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const key = (s) => String(s || '').trim().toLowerCase().replace(/^.*:/, '');

function frontName(file) {
  try {
    const head = fs.readFileSync(file, 'utf8').slice(0, 4000);
    const m = head.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
    const n = m && m[1].match(/^name:\s*["']?([^"'\r\n]+)/m);
    return n ? n[1].trim() : null;
  } catch { return null; }
}

function walk(dir, depth, onFile, skip = SKIP_DIRS) {
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const d of list) {
    const p = path.join(dir, d.name);
    if (d.isDirectory() || (d.isSymbolicLink() && isDir(p))) { if (depth > 0 && !skip.has(d.name)) walk(p, depth - 1, onFile, skip); }
    else onFile(p, d.name);
  }
}

/** Everything Claude Code can already use on this computer: name -> [{type, where, path}] */
function inventory(o = {}) {
  const cfg = configDir(o);
  const project = path.resolve(o.project || process.cwd());
  const map = new Map();
  const add = (name, entry) => {
    const k = key(name);
    if (!k) return;
    if (!map.has(k)) map.set(k, []);
    if (!map.get(k).some((e) => e.path === entry.path)) map.get(k).push(entry);
  };
  const skills = (dir, where, skip) => walk(dir, 5, (p, base) => {
    if (base !== 'SKILL.md') return;
    const folder = path.basename(path.dirname(p));
    add(folder, { type: 'skill', where, path: path.dirname(p) });
    const n = frontName(p);
    if (n) add(n, { type: 'skill', where, path: path.dirname(p) });
  }, skip);
  const agents = (dir, where) => walk(dir, 3, (p, base) => {
    if (!base.endsWith('.md') || /^readme\.md$/i.test(base)) return;
    add(frontName(p) || base.slice(0, -3), { type: 'agent', where, path: p });
  });

  skills(path.join(cfg, 'skills'), 'your skills', new Set([...SKIP_DIRS, 'synced']));
  agents(path.join(cfg, 'agents'), 'your agents');
  // skills synced from claude.ai: only the newest account folder (older ones belong to other sign-ins)
  const synced = path.join(cfg, 'skills', 'synced');
  if (isDir(synced)) {
    const newest = fs.readdirSync(synced).map((n) => path.join(synced, n)).filter(isDir).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    if (newest) skills(newest, 'claude.ai skills');
  }
  const projCfg = path.join(project, '.claude');
  if (projCfg !== cfg && isDir(projCfg)) {
    skills(path.join(projCfg, 'skills'), 'this project');
    agents(path.join(projCfg, 'agents'), 'this project');
  }

  const plugins = new Set();
  const disabled = new Set();
  const enabled = Object.assign({}, (readJson(path.join(cfg, 'settings.json')) || {}).enabledPlugins,
    (readJson(path.join(projCfg, 'settings.json')) || {}).enabledPlugins, (readJson(path.join(projCfg, 'settings.local.json')) || {}).enabledPlugins);
  const reg = readJson(path.join(cfg, 'plugins', 'installed_plugins.json'));
  for (const [id, val] of Object.entries((reg && reg.plugins) || {})) {
    const entries = [].concat(val).filter((e) => e && (!e.projectPath || path.resolve(e.projectPath) === project));
    if (!entries.length) continue;
    if (enabled[id] === false) { disabled.add(id); continue; }
    plugins.add(id);
    for (const e of entries) {
      if (!e.installPath) continue;
      skills(path.join(e.installPath, 'skills'), `plugin ${id.split('@')[0]}`);
      agents(path.join(e.installPath, 'agents'), `plugin ${id.split('@')[0]}`);
    }
  }
  return { map, plugins, disabled, config: cfg, project };
}

/** The God Mode repository on disk: --source, GM_SOURCE, the repo this file sits in, or Claude's marketplace copy. */
function sourceDir(o = {}) {
  const tries = [o.source, process.env.GM_SOURCE, path.resolve(__dirname, '..', '..', '..', '..'), path.join(configDir(o), 'plugins', 'marketplaces', MARKET)];
  return tries.find((d) => d && fs.existsSync(path.join(d, 'catalog.generated.json'))) || null;
}
function loadCatalog(o = {}) {
  const src = sourceDir(o);
  return src ? readJson(path.join(src, 'catalog.generated.json')) : null;
}

function itemStatus(item, inv) {
  const found = [item.name, ...(item.aliases || [])].flatMap((n) => inv.map.get(key(n)) || []);
  return { name: item.name, type: item.type, get: item.get, have: found.length > 0, where: [...new Set(found.map((f) => f.where))] };
}
/** Per category: which items you have, and what installing it would do. */
function plan(catalog, inv, ids) {
  const wanted = ids && ids.length ? ids : catalog.categories.map((c) => c.id);
  const unknown = wanted.filter((id) => !catalog.categories.some((c) => c.id === id));
  if (unknown.length) throw new Error(`Unknown category: ${unknown.join(', ')}. Valid: ${catalog.categories.map((c) => c.id).join(', ')}`);
  return wanted.map((id) => {
    const c = catalog.categories.find((x) => x.id === id);
    const items = c.items.map((i) => itemStatus(i, inv));
    const missing = items.filter((i) => !i.have);
    const installed = inv.plugins.has(`${id}@${MARKET}`);
    const action = installed ? 'installed' : !missing.length ? 'skip' : missing.length === items.length ? 'plugin' : 'copy';
    return { id, name: c.name, size: c.size, description: c.description, extras: c.extras, new_in: c.new_in, items, have: items.length - missing.length, total: items.length, action };
  });
}

// ---------- files ----------
function hashPath(p) {
  const h = crypto.createHash('sha1');
  const one = (f, rel) => { h.update(rel); h.update(fs.readFileSync(f).toString('binary').replace(/\r\n/g, '\n'), 'binary'); };
  if (!isDir(p)) { one(p, ''); return h.digest('hex'); }
  const files = [];
  walk(p, 8, (f) => files.push(f));
  files.sort().forEach((f) => one(f, path.relative(p, f).split(path.sep).join('/')));
  return h.digest('hex');
}
const relFor = (item) => (item.type === 'agent' ? `agents/${item.name}.md` : `skills/${item.name}`);
const markFile = (cfg) => path.join(cfg, 'god-mode', 'setup.json');
const readMark = (cfg) => readJson(markFile(cfg)) || {};
function writeMark(cfg, mark) {
  fs.mkdirSync(path.dirname(markFile(cfg)), { recursive: true });
  fs.writeFileSync(markFile(cfg), JSON.stringify(mark, null, 2) + '\n');
}

function claudeInstall(id) {
  const r = spawnSync('claude', ['plugin', 'install', `${id}@${MARKET}`], { stdio: 'pipe', encoding: 'utf8', shell: process.platform === 'win32' });
  return { ok: r.status === 0, detail: String(r.stderr || r.stdout || (r.error && r.error.message) || '').trim().split('\n').slice(-1)[0] };
}

/** Install every chosen category in one pass. Only missing items are added; nothing of yours is overwritten. */
function apply(catalog, planned, o = {}) {
  const cfg = configDir(o);
  const src = sourceDir(o);
  const mark = readMark(cfg);
  const copied = Object.assign({}, mark.copied);
  const done = new Set(mark.categories || []);
  const added = new Set(); // names added in this run, so two categories never add the same item twice
  const results = [];
  for (const c of planned) {
    const r = { id: c.id, name: c.name, installed: [], skipped: c.items.filter((i) => i.have).map((i) => i.name), failed: [], how: c.action };
    let action = c.action;
    if (o.copyOnly && action === 'plugin') action = r.how = 'copy';
    if (action === 'installed') r.skipped = c.items.map((i) => i.name);
    if (action === 'plugin') {
      const p = (o.install || claudeInstall)(c.id);
      if (p.ok) { r.installed = c.items.map((i) => i.name); r.installed.forEach((n) => added.add(key(n))); }
      else r.failed = [`${c.id}: ${p.detail || 'claude plugin install failed'}`];
    }
    if (action === 'copy') {
      for (const item of c.items) {
        if (item.have) continue;
        if (added.has(key(item.name))) { r.skipped.push(item.name); continue; }
        const rel = relFor(item);
        const from = src && path.join(src, 'plugins', c.id, rel);
        const to = path.join(cfg, rel);
        if (!from || !fs.existsSync(from)) { r.failed.push(`${item.name}: source files not found (run: claude plugin marketplace update ${MARKET})`); continue; }
        if (fs.existsSync(to)) { r.skipped.push(item.name); continue; }
        try {
          fs.mkdirSync(path.dirname(to), { recursive: true });
          fs.cpSync(from, to, { recursive: true });
          copied[rel] = { category: c.id, version: catalog.version, hash: hashPath(to) };
          r.installed.push(item.name); added.add(key(item.name));
        } catch (e) { r.failed.push(`${item.name}: ${e.message}`); }
      }
    }
    if (!r.failed.length) done.add(c.id);
    results.push(r);
  }
  writeMark(cfg, Object.assign({}, mark, {
    version: catalog.version, categories: [...done], copied, openwolf: o.openwolf || mark.openwolf || 'auto',
    updated: new Date().toISOString(), install: o.via || mark.install || 'setup',
  }));
  return results;
}

/** Refresh God Mode's own copies after an update. Files you changed are left as they are. */
function update(catalog, o = {}) {
  const cfg = configDir(o);
  const src = sourceDir(o);
  const mark = readMark(cfg);
  const copied = Object.assign({}, mark.copied);
  const out = [];
  for (const [rel, info] of Object.entries(copied)) {
    const to = path.join(cfg, rel);
    const from = src && path.join(src, 'plugins', info.category, rel);
    if (!fs.existsSync(to)) { delete copied[rel]; out.push({ rel, state: 'removed by you' }); continue; }
    if (!from || !fs.existsSync(from)) { out.push({ rel, state: 'no longer in God Mode, kept' }); continue; }
    if (hashPath(to) === hashPath(from)) { out.push({ rel, state: 'up to date' }); continue; }
    if (hashPath(to) !== info.hash) { out.push({ rel, state: 'you changed it, kept' }); continue; }
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(from, to, { recursive: true });
    copied[rel] = { category: info.category, version: catalog.version, hash: hashPath(to) };
    out.push({ rel, state: 'updated' });
  }
  if (mark.copied) writeMark(cfg, Object.assign({}, mark, { copied }));
  return out;
}

/** God Mode copies whose name is now also provided somewhere else. Only unchanged copies are ever removed. */
function dedupe(o = {}) {
  const inv = inventory(o);
  const mark = readMark(inv.config);
  const copied = Object.assign({}, mark.copied);
  const out = [];
  for (const [rel, info] of Object.entries(copied)) {
    const to = path.join(inv.config, rel);
    if (!fs.existsSync(to)) continue;
    const name = path.basename(rel).replace(/\.md$/, '');
    const others = (inv.map.get(key(name)) || []).filter((e) => path.resolve(e.path) !== path.resolve(to));
    if (!others.length) continue;
    const unchanged = hashPath(to) === info.hash;
    if (unchanged && o.yes) { fs.rmSync(to, { recursive: true, force: true }); delete copied[rel]; }
    out.push({ rel, alsoIn: [...new Set(others.map((e) => e.where))], state: !unchanged ? 'you changed it, kept' : o.yes ? 'removed' : 'can be removed (--yes)' });
  }
  if (o.yes && mark.copied) writeMark(inv.config, Object.assign({}, mark, { copied }));
  return out;
}

/** Bring the God Mode plugins already on this computer (core and categories) to the latest published version. */
function upgradePlugins(o = {}) {
  const reg = readJson(path.join(configDir(o), 'plugins', 'installed_plugins.json'));
  const ids = Object.keys((reg && reg.plugins) || {}).filter((id) => id.endsWith(`@${MARKET}`));
  const run = o.run || ((args) => spawnSync('claude', args, { stdio: 'pipe', shell: process.platform === 'win32' }).status === 0);
  return ids.map((id) => ({ id, ok: run(['plugin', 'update', id]) }));
}

// ---------- text ----------
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const dot = (have) => (color ? (have ? '\x1b[32m●\x1b[0m' : '\x1b[31m●\x1b[0m') : have ? '🟢' : '🔴');
function formatList(planned) {
  const rows = [];
  planned.forEach((c, i) => {
    rows.push(`${i + 1}. ${c.name} (${c.id}) · ${c.size} · you have ${c.have} of ${c.total}${c.action === 'installed' ? ' · installed' : ''}`);
    c.items.forEach((x) => rows.push(`   ${dot(x.have)} ${x.name} (${x.type})${x.have ? ` · in ${x.where.join(', ')}` : ''}`));
  });
  rows.push('', `${dot(true)} you already have it   ${dot(false)} not on this computer yet`);
  return rows.join('\n');
}
function formatPlan(planned) {
  return planned.map((c) => {
    const miss = c.items.filter((i) => !i.have).map((i) => i.name);
    const how = { installed: 'already installed, nothing to do', skip: 'you already have every item, nothing to do', plugin: `install the whole category (${miss.length} items)`, copy: `add only the missing: ${miss.join(', ')}` }[c.action];
    return `- ${c.name}: ${how}`;
  }).join('\n');
}
function formatResults(results) {
  return results.map((r) => {
    const parts = [];
    if (r.installed.length) parts.push(`added ${r.installed.join(', ')}`);
    if (r.skipped.length) parts.push(`skipped (you have it) ${r.skipped.join(', ')}`);
    if (r.failed.length) parts.push(`FAILED ${r.failed.join('; ')}`);
    return `- ${r.name}: ${parts.join(' · ') || 'nothing to do'}`;
  }).join('\n');
}

function main(argv) {
  const o = {};
  const ids = [];
  let cmd = 'list';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--all') o.all = true;
    else if (a === '--yes') o.yes = true;
    else if (a === '--copy-only') o.copyOnly = true;
    else if (['--source', '--config', '--project', '--openwolf', '--via'].includes(a)) o[a.slice(2)] = argv[++i];
    else if (a.startsWith('--')) throw new Error(`unknown option: ${a}`);
    else if (i === 0) cmd = a;
    else ids.push(...a.split(',').filter(Boolean));
  }
  const print = (data, text) => console.log(o.json ? JSON.stringify(data, null, 2) : text);
  if (cmd === 'upgrade') {
    spawnSync('claude', ['plugin', 'marketplace', 'update', MARKET], { stdio: 'pipe', shell: process.platform === 'win32' });
    const plugins = upgradePlugins(o);
    const cat = loadCatalog(o);
    const copies = cat ? update(cat, o) : [];
    return print({ plugins, copies }, [...plugins.map((x) => `- ${x.id}: ${x.ok ? 'up to date' : 'update failed'}`), ...copies.map((x) => `- ${x.rel}: ${x.state}`)].join('\n') || 'God Mode is not installed.');
  }
  if (cmd === 'dedupe') { const r = dedupe(o); return print(r, r.map((x) => `- ${x.rel}: ${x.state} (also in ${x.alsoIn.join(', ')})`).join('\n') || 'No duplicates among God Mode copies.'); }
  const catalog = loadCatalog(o);
  if (!catalog) throw new Error(`God Mode catalog not found. Run: claude plugin marketplace add Eng-Kirolos-Ehab/god-mode`);
  if (cmd === 'update') { const r = update(catalog, o); return print(r, r.map((x) => `- ${x.rel}: ${x.state}`).join('\n') || 'No copies to update.'); }
  if (!['list', 'plan', 'apply'].includes(cmd)) throw new Error(`unknown command: ${cmd}`);
  if (cmd !== 'list' && !ids.length && !o.all) throw new Error(`name the categories (or --all)`);
  const planned = plan(catalog, inventory(o), o.all ? [] : ids);
  if (cmd === 'list') return print({ version: catalog.version, categories: planned }, formatList(planned));
  if (cmd === 'plan') return print(planned, formatPlan(planned));
  const results = apply(catalog, planned, o);
  print(results, formatResults(results));
  if (results.some((r) => r.failed.length)) process.exitCode = 1;
}

module.exports = { upgradePlugins, inventory, loadCatalog, sourceDir, plan, apply, update, dedupe, formatList, formatPlan, formatResults, dot, readMark, configDir };

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`Error: ${e.message}`); process.exit(1); }
}
