#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

function traceDir(cwd) { return path.join(cwd, '.sentinellayer', 'trace'); }
function eventsPath(dir) { return path.join(dir, 'events.jsonl'); }

function listEvents(dir) {
  const p = eventsPath(dir);
  if (!fs.existsSync(p)) return [];
  const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean);
  return lines.map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

function findCardById(dir, id) {
  const file = path.join(dir, `${id.replace(/[^a-zA-Z0-9#._-]+/g, '_')}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function summarize(events) {
  const scores = [];
  for (const e of events) {
    const id = e?.id || e?.event_id;
    let score = 0;
    if (e?.cor?.score != null) score = Number(e.cor.score) || 0;
    else if (e?.cor_v0_score != null) score = Number(e.cor_v0_score) || 0;
    scores.push({ id, score, ts: e.ts });
  }
  const avg = scores.length ? scores.reduce((a,b)=>a+b.score,0) / scores.length : 0;
  return { count: scores.length, avg, scores };
}

function parseArgs(argv) {
  const args = { _: [] };
  for (const a of argv.slice(2)) {
    if (a.startsWith('--')) {
      const [k, v = ''] = a.slice(2).split('=');
      args[k] = v;
    } else {
      args._.push(a);
    }
  }
  return args;
}

function filterEvents(events, { from, to, kind }) {
  const fromTs = from ? Date.parse(from) : undefined;
  const toTs = to ? Date.parse(to) : undefined;
  return events.filter(e => {
    const t = Date.parse(e.ts || '');
    if (Number.isFinite(fromTs) && t < fromTs) return false;
    if (Number.isFinite(toTs) && t > toTs) return false;
    if (kind && e.kind !== kind) return false;
    return true;
  });
}

function toCsvLine(e) {
  const id = e.id || '';
  const ts = e.ts || '';
  const kind = e.kind || '';
  const score = e?.cor?.score ?? e?.cor_v0_score ?? '';
  const novelty = e?.cor ? (1 - Number(score || 0)) : (e?.novelty_ratio ?? '');
  const sourceCount = Array.isArray(e.sources) ? e.sources.length : '';
  return `${id},${ts},${kind},${score},${novelty},${sourceCount}`;
}

function main() {
  const cwd = process.cwd();
  const dir = traceDir(cwd);
  const args = parseArgs(process.argv);
  const cmd = args._[0] || 'help';
  if (!fs.existsSync(dir)) {
    console.error('No trace directory found at', dir);
    process.exit(1);
  }

  if (cmd === 'list') {
    let events = listEvents(dir);
    events = filterEvents(events, { from: args.from, to: args.to, kind: args.kind });
    for (const e of events) console.log(`${e.id}\t${e.kind}\t${e.output?.chars ?? 0} chars`);
    return;
  }
  if (cmd === 'show') {
    const id = args.id;
    if (!id) { console.error('Usage: sl-report show --id=<event_id>'); process.exit(1); }
    const card = findCardById(dir, id);
    if (!card) { console.error('Card not found for id', id); process.exit(1); }
    console.log(JSON.stringify(card, null, 2));
    return;
  }
  if (cmd === 'summary') {
    let events = listEvents(dir);
    events = filterEvents(events, { from: args.from, to: args.to, kind: args.kind });
    const s = summarize(events);
    console.log(JSON.stringify(s, null, 2));
    return;
  }
  if (cmd === 'export-md') {
    const out = args.out || 'cor-summary.md';
    const events = listEvents(dir);
    const s = summarize(events);
    const lines = ['# SentinelLayer Summary', '', `Events: ${s.count}`, `Average COR: ${s.avg.toFixed(3)}`, '', '## Events', ...s.scores.map(sc => `- ${sc.id} — ${sc.score.toFixed(3)}`)];
    fs.writeFileSync(out, lines.join('\n'), 'utf8');
    console.log('Wrote', out);
    return;
  }
  if (cmd === 'export-csv') {
    const out = args.out || 'cor-events.csv';
    let events = listEvents(dir);
    events = filterEvents(events, { from: args.from, to: args.to, kind: args.kind });
    const header = 'event_id,timestamp,kind,cor_score,novelty_ratio,source_count\n';
    const csv = header + events.map(toCsvLine).join('\n') + '\n';
    fs.writeFileSync(out, csv, 'utf8');
    console.log('Wrote', out);
    return;
  }

  console.log('Usage: sl-report <list|show --id=...|summary|export-md --out=...|export-csv [--from=ISO] [--to=ISO] [--kind=...] --out=...>');
}

if (require.main === module) main();

module.exports = { listEvents, summarize, filterEvents, parseArgs, toCsvLine, traceDir };
