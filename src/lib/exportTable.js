import { downloadBlob } from './download.js';
import { shortName } from './names.js';
import { formatDate } from './whatsapp.js';
import { drawFacts, factsHeight, layoutFacts } from './drawFacts.js';
import { tableFacts } from './facts.js';
import { drawBadge, loadBadges } from './badges.js';
import { matchWord, qualifiedFirst } from './seasons.js';
import { standings } from './standings.js';
import { outcome } from './weeks.js';

// The league table as one image, with a few talking points under it, laid out at phone
// width and rendered at 3× like the results card. It aims to stay within 2:3, so a chat
// app shows it whole, but every qualified player is always on it: to make room, rows
// shrink, then the players still short of the minimum are summed up in one line, then
// talking points go, and only past that does the image grow taller.

const W = 390;
const SCALE = 3;
const PAD = 18;
const MAX_H = W * 1.5;
const FONT = 'Inter,sans-serif';
const COL = {
  bg: '#1a222c',
  panel: '#232c38',
  line: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  muted: 'rgba(255,255,255,0.6)',
  faint: 'rgba(255,255,255,0.38)',
  win: '#4fb26b',
  loss: '#e0644d',
  gold: '#e8b73a',
  brand: '#4b9e5f',
};
const HEAD_H = 72;
const COLHEAD_H = 20;
const FACT_S = 0.82;
const LABEL_H = 18;
const LEGEND_H = 18;
const SPLIT_H = 18;
const ROW_MAX = 25;
const ROW_MIN = 17;

function fontsReady() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const loads = [400, 500, 600, 700].map((w) => document.fonts.load(w + ' 16px Inter').catch(() => null));
  return Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 1500))]);
}

// Positions shown: qualified players ranked, ties sharing a number; the rest unranked.
function ranks(rows) {
  let rank = 0;
  let seen = 0;
  let prev = null;
  return rows.map((r) => {
    if (r.short) return null;
    seen += 1;
    const key = r.pct == null ? 'none' : r.pct.toFixed(3);
    if (key !== prev) {
      rank = seen;
      prev = key;
    }
    return rank;
  });
}

// How tall the image is for a given set of rows, row height and talking points.
function heightFor({ shown, rowH, split, more, factsH, legend }) {
  const tableH = COLHEAD_H + shown * rowH + (split ? SPLIT_H : 0) + (more ? rowH : 0) + (legend ? LEGEND_H : 0);
  return { tableH, H: Math.ceil(HEAD_H + tableH + factsH + PAD) };
}

// Picks the biggest rows that fit, keeping every qualified player.
function fit(rows, facts, measure, legend) {
  const qualified = rows.filter((r) => !r.short).length;
  const splitAt = rows.findIndex((r) => r.short);
  const tries = [];
  for (let n = facts.length; n >= 0; n -= 1) {
    tries.push({ factCount: n, shown: rows.length });
    if (qualified < rows.length) tries.push({ factCount: n, shown: Math.max(1, qualified) });
  }
  const layouts = new Map();
  const factsFor = (n) => {
    if (!layouts.has(n)) {
      const lay = n ? layoutFacts(measure, facts.slice(0, n), W - PAD * 2 - 12 * FACT_S, FACT_S, FONT) : [];
      layouts.set(n, { lay, h: lay.length ? LABEL_H + factsHeight(lay) + 4 : 0 });
    }
    return layouts.get(n);
  };
  const shape = (t, rowH) => {
    const more = rows.length - t.shown;
    const split = splitAt > 0 && splitAt < t.shown;
    const f = factsFor(t.factCount);
    return { ...t, rowH, more, split, factLayout: f.lay, ...heightFor({ shown: t.shown, rowH, split, more, factsH: f.h, legend }) };
  };
  for (const t of tries) {
    const base = shape(t, ROW_MIN);
    if (base.H > MAX_H) continue;
    // As tall as the room allows, up to the full row height.
    const spare = MAX_H - base.H;
    const lines = t.shown + (base.more ? 1 : 0);
    return shape(t, Math.min(ROW_MAX, ROW_MIN + Math.floor((spare / lines) * 10) / 10));
  }
  // Too many qualified players for 2:3 even at the smallest rows: the image grows.
  return shape({ factCount: 0, shown: Math.max(1, qualified) }, ROW_MIN);
}

// Each player's results in the season's last five game weeks, oldest first: wins and
// losses that night, or null if they weren't playing.
function lastWeeks(weeks, id) {
  return weeks.map((w) => {
    let won = 0;
    let lost = 0;
    let there = false;
    (w.matches || []).forEach((m) => {
      const side = (m.red || []).some((p) => p.id === id) ? 'red' : (m.blue || []).some((p) => p.id === id) ? 'blue' : null;
      if (!side) return;
      there = true;
      const o = outcome(m);
      if (o === 'red' || o === 'blue') {
        if (o === side) won += 1;
        else lost += 1;
      }
    });
    return there ? { won, lost } : null;
  });
}

function draw(rows, { title, sub, min, recent, moves, since }, facts, badges) {
  const measure = document.createElement('canvas').getContext('2d');
  const legend = recent.length > 0 || !!moves;
  const { shown, rowH, more, split: splitShown, factLayout, tableH, H } = fit(rows, facts, measure, legend);
  const splitAt = rows.findIndex((r) => r.short);
  const visible = rows.slice(0, shown);

  const c = document.createElement('canvas');
  c.width = W * SCALE;
  c.height = H * SCALE;
  const g = c.getContext('2d');
  g.scale(SCALE, SCALE);
  g.fillStyle = COL.bg;
  g.fillRect(0, 0, W, H);

  // Header
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.font = '800 12px ' + FONT;
  g.fillStyle = COL.brand;
  g.fillText('FUFA', PAD, 24);
  g.font = '700 20px ' + FONT;
  g.fillStyle = COL.text;
  g.fillText(title, PAD, 46);
  g.font = '500 11px ' + FONT;
  g.fillStyle = COL.muted;
  g.fillText(sub, PAD, 60);

  // Columns: position, movement, name, games, W–L, PCT, POTM, last five weeks
  const X = { pos: PAD + 8, move: PAD + 20, name: PAD + 42, g: 198, wl: 232, pct: 270, potm: 302, form: 334 };
  const BAR_W = 5;
  const BAR_GAP = 2.6;
  let y = HEAD_H;
  g.fillStyle = COL.panel;
  g.fillRect(PAD - 6, y, W - PAD * 2 + 12, tableH);
  g.font = '700 9px ' + FONT;
  g.fillStyle = COL.faint;
  g.textAlign = 'center';
  g.fillText('#', X.pos, y + 13);
  g.fillText('G', X.g, y + 13);
  g.fillText('W–L', X.wl, y + 13);
  g.fillText('PCT', X.pct, y + 13);
  g.fillText('POTM', X.potm, y + 13);
  g.textAlign = 'left';
  g.fillText('PLAYER', X.name, y + 13);
  g.textAlign = 'center';
  g.font = '700 8px ' + FONT;
  const formMid = X.form + (5 * (BAR_W + BAR_GAP) - BAR_GAP) / 2;
  g.fillText(recent.length === 1 ? 'LAST WK' : 'LAST ' + recent.length + ' WKS', formMid, y + 13);
  y += COLHEAD_H;

  const pos = ranks(rows);
  visible.forEach((r, i) => {
    if (splitShown && i === splitAt) {
      g.fillStyle = COL.line;
      g.fillRect(PAD - 6, y + 1, W - PAD * 2 + 12, 1);
      g.font = '700 8.5px ' + FONT;
      g.fillStyle = COL.faint;
      g.textAlign = 'left';
      g.fillText('NOT YET QUALIFIED · NEEDS ' + matchWord(min).toUpperCase(), X.name, y + 13);
      y += SPLIT_H;
    }
    const mid = y + rowH / 2 + 4;
    const dim = r.short > 0;
    if (i % 2 === 1) {
      g.fillStyle = 'rgba(255,255,255,0.03)';
      g.fillRect(PAD - 6, y, W - PAD * 2 + 12, rowH);
    }
    g.textAlign = 'center';
    g.font = '700 11px ' + FONT;
    g.fillStyle = dim ? COL.faint : pos[i] === 1 ? COL.gold : COL.muted;
    g.fillText(dim ? '–' : String(pos[i]), X.pos, mid);
    // Places gained or lost since the table stood before the latest game week.
    const mv = moves && !dim ? moves.get(r.id) : undefined;
    if (mv != null && mv !== 0) {
      g.textAlign = 'left';
      g.font = '700 8.5px ' + FONT;
      g.fillStyle = mv === 'new' || mv > 0 ? COL.win : COL.loss;
      g.fillText(mv === 'new' ? 'NEW' : (mv > 0 ? '▲' : '▼') + Math.abs(mv), X.move, mid - 0.5);
    } else if (moves && !dim) {
      g.textAlign = 'left';
      g.font = '700 8.5px ' + FONT;
      g.fillStyle = COL.faint;
      g.fillText('–', X.move + 2, mid - 0.5);
    }
    let nx = X.name;
    if (r.club && badges[r.club] !== undefined) {
      drawBadge(g, r.club, badges[r.club], nx + 6, mid - 4, 10);
      nx += 16;
    }
    g.textAlign = 'left';
    g.font = (pos[i] === 1 ? '700' : '600') + ' 12px ' + FONT;
    g.fillStyle = dim ? COL.muted : COL.text;
    let label = shortName(r.name);
    while (g.measureText(label).width > X.g - 16 - nx && label.length > 3) label = label.slice(0, -2) + '…';
    g.fillText(label, nx, mid);
    g.textAlign = 'center';
    g.font = '500 11px ' + FONT;
    g.fillStyle = dim ? COL.faint : COL.muted;
    g.fillText(String(r.games), X.g, mid);
    g.fillStyle = dim ? COL.faint : COL.text;
    g.fillText(r.won + '–' + r.lost, X.wl, mid);
    g.font = '600 11px ' + FONT;
    g.fillText(r.pct == null ? '–' : r.pct.toFixed(3).replace(/^0/, ''), X.pct, mid);
    g.font = '500 11px ' + FONT;
    g.fillStyle = r.potm ? COL.gold : COL.faint;
    g.fillText(String(r.potm || 0), X.potm, mid);
    // One bar per game week, split into a block per game: wins green from the bottom,
    // losses red above. A short faint tick where they didn't play that week.
    const barH = Math.min(15, rowH - 7);
    const base = y + rowH / 2 + barH / 2;
    g.globalAlpha = dim ? 0.5 : 1;
    lastWeeks(recent, r.id).forEach((wk, k) => {
      const bx = X.form + k * (BAR_W + BAR_GAP);
      if (!wk) {
        g.fillStyle = COL.faint;
        g.fillRect(bx, base - 1.5, BAR_W, 1.5);
        return;
      }
      const n = wk.won + wk.lost;
      if (!n) {
        g.strokeStyle = COL.faint;
        g.lineWidth = 0.8;
        g.strokeRect(bx + 0.4, base - barH + 0.4, BAR_W - 0.8, barH - 0.8);
        return;
      }
      const gap = n > 1 ? 0.8 : 0;
      const block = (barH - gap * (n - 1)) / n;
      for (let j = 0; j < n; j += 1) {
        g.fillStyle = j < wk.won ? COL.win : COL.loss;
        g.fillRect(bx, base - (j + 1) * block - j * gap, BAR_W, block);
      }
    });
    g.globalAlpha = 1;
    y += rowH;
  });
  if (more) {
    g.textAlign = 'left';
    g.font = '500 10.5px ' + FONT;
    g.fillStyle = COL.faint;
    const unq = rows.slice(shown).every((r) => r.short);
    g.fillText('and ' + more + ' more' + (unq ? ' not yet qualified' : ''), X.name, y + rowH / 2 + 4);
    y += rowH;
  }
  if (legend) {
    // What the bars and arrows mean, along the foot of the table.
    const ly = y + 12;
    let lx = X.name;
    g.font = '500 8.5px ' + FONT;
    g.textAlign = 'left';
    const key = (color, text) => {
      g.fillStyle = color;
      g.fillRect(lx, ly - 6.5, 5, 7);
      lx += 8;
      g.fillStyle = COL.faint;
      g.fillText(text, lx, ly);
      lx += g.measureText(text).width + 10;
    };
    if (recent.length) {
      key(COL.win, 'won');
      key(COL.loss, 'lost');
      g.fillStyle = COL.faint;
      g.fillText('· a block per game', lx - 6, ly);
    }
    if (moves && since) {
      g.textAlign = 'right';
      g.fillStyle = COL.faint;
      g.fillText('▲▼ places since ' + since, W - PAD, ly);
    }
    y += LEGEND_H;
  }

  if (factLayout.length) {
    y += 14;
    g.textAlign = 'left';
    g.font = '700 9px ' + FONT;
    g.fillStyle = COL.faint;
    g.fillText('TALKING POINTS', PAD, y);
    y += LABEL_H - 6;
    drawFacts(g, factLayout, PAD, y, W - PAD * 2, FACT_S, FONT);
  }
  return c;
}

// Where each qualified player stood before the latest game week, compared with now:
// places gained (positive) or lost, or 'new' for someone who has just qualified. Null
// when there is no earlier week to compare with.
export function tableMoves(rows, weeks, players, min) {
  if (!weeks || weeks.length < 2) return null;
  const prev = qualifiedFirst(standings(weeks.slice(1), players), min || 0);
  const before = ranks(prev);
  const was = new Map(prev.map((r, i) => [r.id, before[i]]));
  const now = ranks(rows);
  const out = new Map();
  rows.forEach((r, i) => {
    if (now[i] == null) return;
    const then = was.get(r.id);
    out.set(r.id, then == null ? 'new' : then - now[i]);
  });
  return out;
}

// `rows` is the table as the page shows it (qualified first, each row's `short` set);
// `weeks` the season's game weeks, newest first.
export async function exportTable(rows, { seasonLabel, weeks = [], players = [], min = 0, completedOn = null, facts = true } = {}) {
  await fontsReady();
  const badges = await loadBadges(rows);
  const n = weeks.length;
  const title = 'League table' + (seasonLabel ? ' · ' + seasonLabel : '');
  const sub = (completedOn ? 'Final table · completed ' + formatDate(completedOn) : n + ' week' + (n === 1 ? '' : 's') + ' played') + (min ? ' · ' + matchWord(min) + ' to take a place' : '');
  const recent = weeks.slice(0, 5).reverse();
  const moves = tableMoves(rows, weeks, players, min);
  // The week before the latest, short: "22 Oct".
  const since = moves ? new Date(weeks[1].date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
  const talk = facts ? tableFacts(rows, { min, max: 3, moves, since }) : [];
  const canvas = draw(rows, { title, sub, min, recent, moves, since }, talk, badges);
  const name = 'fufa-table' + (seasonLabel ? '-' + seasonLabel.replace(/[^\w-]+/g, '-') : '') + '.png';
  canvas.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'FUFA · ' + title }).catch(() => downloadBlob(blob, name));
    } else {
      downloadBlob(blob, name);
    }
  }, 'image/png');
}
