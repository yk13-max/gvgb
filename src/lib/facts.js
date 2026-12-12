// Talking points for the shared images: a few facts that make a team sheet or a results
// card worth a second look in the group chat. Pre-match facts come from the two line-ups
// against everything played before; post-match facts from the night against everything
// before it.
//
// Ratings never appear as numbers. The upset meter compares the sides' ratings behind
// the scenes and says only that the lower-rated side won, and how much of a surprise that
// was — the image goes to everyone, password or not.
import { formula } from './formula.js';
import { overall } from './model.js';
import { clubOf } from './clubs.js';
import { firstName, shortName } from './names.js';
import { currentSeason, seasonOf, weeksIn } from './seasons.js';
import { standings } from './standings.js';
import { outcome } from './weeks.js';

export const CATEGORY = {
  h2h: { tag: 'Head to head', tone: 'gold' },
  form: { tag: 'In form', tone: 'green' },
  duo: { tag: 'Partnerships', tone: 'violet' }, // pairs, and groups of three or four
  story: { tag: 'Milestone', tone: 'blue' },
  streak: { tag: 'Streak', tone: 'green' },
  record: { tag: 'Record', tone: 'gold' },
  table: { tag: 'Table', tone: 'blue' },
  upset: { tag: 'Upset meter', tone: 'red' },
  qual: { tag: 'Qualifying', tone: 'blue' },
  rival: { tag: 'Rivalry', tone: 'red' },
  honours: { tag: 'Honours', tone: 'gold' },
  due: { tag: 'Due a win', tone: 'blue' },
  club: { tag: 'Club colours', tone: 'violet' },
  exp: { tag: 'Experience', tone: 'green' },
  move: { tag: 'On the move', tone: 'green' },
};

// Derbies and grudge matches between sides people can pick as the team they support.
const DERBIES = [
  ['ARS', 'TOT'], ['LIV', 'EVE'], ['MUN', 'MCI'], ['MUN', 'LIV'], ['CHE', 'TOT'], ['NEW', 'SUN'], ['AVL', 'BIR'],
  ['WHU', 'MLW'], ['SOU', 'POR'], ['LEE', 'MUN'], ['NFO', 'DER'], ['BRC', 'CAR'], ['CRY', 'BHA'], ['WBA', 'WOL'],
  ['RMA', 'BAR'], ['RMA', 'ATM'], ['BET', 'SEV'], ['MIL', 'INT'], ['ROM', 'LAZ'], ['JUV', 'INT'], ['JUV', 'TOR'],
  ['BVB', 'FCB'], ['BVB', 'S04'], ['PSG', 'MAR'], ['LYO', 'ASM'], ['MAR', 'LYO'],
  ['N-ENG', 'N-SCO'], ['N-ENG', 'N-GER'], ['N-ENG', 'N-ARG'], ['N-ARG', 'N-BRA'], ['N-ESP', 'N-POR'], ['N-NED', 'N-GER'],
  ['N-IND', 'N-PAK'], ['N-WAL', 'N-ENG'], ['N-IRL', 'N-ENG'], ['N-MAR', 'N-ALG'], ['N-EGY', 'N-ALG'], ['N-KOR', 'N-JPN'], ['N-USA', 'N-MEX'],
];
const isDerby = (a, b) => DERBIES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

const MILESTONES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const ids = (list) => (list || []).map((p) => p.id);
const has = (list, id) => (list || []).some((p) => p.id === id);
const sameSet = (list, want) => {
  const got = ids(list);
  return got.length === want.length && want.every((id) => got.includes(id));
};

function namer(players, extra) {
  const all = [...players, ...(extra || [])];
  return (id) => {
    const p = all.find((x) => x.id === id);
    if (!p) return 'Unknown';
    const clash = players.some((o) => o.id !== id && firstName(o.name).toLowerCase() === firstName(p.name).toLowerCase());
    return clash ? shortName(p.name) : firstName(p.name);
  };
}

// Every played match, oldest first.
function chrono(weeks) {
  const out = [];
  weeks
    .slice()
    .reverse()
    .forEach((w) =>
      (w.matches || []).forEach((m, i) => {
        const o = outcome(m);
        if (o === 'off') return;
        out.push({ m, o, date: w.date, n: i + 1, week: w });
      })
    );
  return out;
}

// A player's decided results, oldest first: 'W' / 'L'.
function resultsOf(id, list) {
  const out = [];
  list.forEach(({ m, o }) => {
    if (o !== 'red' && o !== 'blue') return;
    const side = has(m.red, id) ? 'red' : has(m.blue, id) ? 'blue' : null;
    if (side) out.push(side === o ? 'W' : 'L');
  });
  return out;
}

// Every group of three or more within a side, up to the whole side, for streaks shared
// by more than a pair. The biggest group sharing a run is the one worth naming.
// On a big side (8 or more) the whole side, and groups of more than six, are left out: the
// subsets run into thousands, and a run shared by seven players is rare enough not to miss.
function groupsOf(side) {
  const out = [];
  const n = side.length;
  const most = n <= 7 ? n : 6;
  for (let mask = 1; mask < 1 << n; mask++) {
    let bits = 0;
    for (let m = mask; m; m &= m - 1) bits += 1;
    if (bits < 3 || bits > most) continue;
    out.push(side.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

// A group's results in the matches they all played on the same side, oldest first.
function groupResults(group, list) {
  const out = [];
  list.forEach(({ m, o }) => {
    if (o !== 'red' && o !== 'blue') return;
    const side = group.every((id) => has(m.red, id)) ? 'red' : group.every((id) => has(m.blue, id)) ? 'blue' : null;
    if (side) out.push(side === o ? 'W' : 'L');
  });
  return out;
}

// The best shared winning run among the groups of three or more on these sides: the
// longest run first, a bigger group breaking ties. Only runs of three or more count.
function bestGroupRun(sides, list, minRun = 3) {
  let best = null;
  sides.forEach((side) =>
    groupsOf(side).forEach((group) => {
      const r = runOf(groupResults(group, list));
      if (r.kind !== 'W' || r.n < minRun) return;
      if (!best || r.n > best.n || (r.n === best.n && group.length > best.group.length)) best = { group, n: r.n };
    })
  );
  return best;
}

const listNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

function runOf(results) {
  if (!results.length) return { kind: null, n: 0 };
  const last = results[results.length - 1];
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) n += 1;
  return { kind: last, n };
}

const gamesOf = (id, list) => list.filter(({ m }) => has(m.red, id) || has(m.blue, id)).length;

// Takes the strongest fact in each category first, so the image tells a few different
// stories, then fills the rest by weight.
function pick(facts, max) {
  const sorted = facts.filter(Boolean).sort((a, b) => b.weight - a.weight);
  const out = [];
  const seen = new Set();
  sorted.forEach((f) => {
    if (out.length < max && !seen.has(f.cat)) {
      out.push(f);
      seen.add(f.cat);
    }
  });
  sorted.forEach((f) => {
    if (out.length < max && !out.includes(f)) out.push(f);
  });
  return out.sort((a, b) => b.weight - a.weight).map((f) => ({ ...f, ...CATEGORY[f.cat] }));
}

// --- before kick-off -------------------------------------------------------------------

export function preMatchFacts(teams, weeks, players, { seasons = [], today, max = 8 } = {}) {
  const red = ids(teams && teams.red);
  const blue = ids(teams && teams.blue);
  if (!red.length || !blue.length) return [];
  const all = chrono(weeks || []);
  const name = namer(players, [...(teams.red || []), ...(teams.blue || [])]);
  const both = [...red, ...blue];
  const facts = [];

  // Talking points lean on this season. Each one that counts past matches is worked out
  // for the current season first, and ranked a little higher for it; only when the season
  // has nothing to say does it fall back to earlier seasons, worded as such and ranked lower.
  const nowISO = today || new Date().toISOString().slice(0, 10);
  const seasonCur = currentSeason(seasons, nowISO);
  const seasonList = seasonCur ? chrono(weeksIn(weeks || [], String(seasonCur.id), seasons)) : null;
  const scopes = seasonList
    ? [
        { list: seasonList, now: true, bonus: 8 },
        { list: all, now: false, bonus: -10 },
      ]
    : [{ list: all, now: null, bonus: 0 }];
  // The first scope that has something, or null.
  const first = (fn) => {
    for (const sc of scopes) {
      const r = fn(sc.list);
      if (r) return { ...r, sc };
    }
    return null;
  };

  // Head to head: the exact sides first, then sides that were mostly these players.
  const total = both.length;
  const meetings = (list) => {
  const exact = { n: 0, red: 0, blue: 0 };
  const close = { n: 0, red: 0, blue: 0, min: total };
  list.forEach(({ m, o }) => {
    const straight = red.filter((id) => has(m.red, id)).length + blue.filter((id) => has(m.blue, id)).length;
    const swapped = red.filter((id) => has(m.blue, id)).length + blue.filter((id) => has(m.red, id)).length;
    const aligned = straight >= swapped;
    const overlap = Math.max(straight, swapped);
    const ours = (side) => (aligned ? side : side === 'red' ? 'blue' : 'red'); // their colour -> our side
    const isExact = (sameSet(m.red, red) && sameSet(m.blue, blue)) || (sameSet(m.red, blue) && sameSet(m.blue, red));
    const tally = (t) => {
      t.n += 1;
      if (o === 'red' || o === 'blue') t[ours(o)] += 1;
    };
    if (isExact) tally(exact);
    else if (overlap >= Math.ceil(total * 0.7)) {
      tally(close);
      close.min = Math.min(close.min, overlap);
    }
  });
  return exact.n || close.n ? { exact, close } : null;
  };
  const lead = (t, past) =>
    t.red === t.blue
      ? (past ? 'level at ' : 'level at ') + t.red + '–' + t.blue
      : (t.red > t.blue ? 'Red' : 'Blue') + (past ? ' led ' : ' lead ') + Math.max(t.red, t.blue) + '–' + Math.min(t.red, t.blue);
  const h2h = first(meetings);
  if (h2h) {
    const { exact, close, sc } = h2h;
    const past = sc.now === false;
    // This season's meetings, with the all-time count alongside when there is more of it.
    const allTime = sc.now ? meetings(all) : null;
    const more = (t, key) => (allTime && allTime[key].n > t.n ? ' (' + lead(allTime[key]).replace(/ lead /, ' ').replace(/^level at /, 'level ') + ' all-time)' : '');
    const when = sc.now ? ' this season' : past ? ' in past seasons' : '';
    if (exact.n)
      facts.push({ cat: 'h2h', weight: 95 + sc.bonus, text: 'Rematch! These exact sides ' + (past ? 'met ' : 'have met ') + plural(exact.n, 'time') + when + ' — ' + lead(exact, past) + more(exact, 'exact') + '.' });
    else
      facts.push({
        cat: 'h2h',
        weight: 72 + sc.bonus,
        text: 'Familiar foes: sides with at least ' + close.min + ' of these ' + total + ' players ' + (past ? 'met ' : 'have met ') + plural(close.n, 'time') + when + ' — ' + lead(close, past) + '.',
      });
  } else if (all.length >= 5) facts.push({ cat: 'h2h', weight: 30, text: 'A fresh fixture: these sides have never lined up like this before.' });

  // In form: the player on each side with the most wins in their last five this season.
  // Only someone with three or more counts as in form; a side with nobody is left out,
  // and the fact is dropped altogether if neither side has anyone.
  const seasonNow = currentSeason(seasons, today || new Date().toISOString().slice(0, 10));
  const formList = chrono(seasonNow ? weeksIn(weeks || [], String(seasonNow.id), seasons) : weeks || []);
  const inForm = (side) => {
    let best = null;
    side.forEach((id) => {
      const res = resultsOf(id, formList);
      const last = res.slice(-5);
      const wins = last.filter((x) => x === 'W').length;
      if (wins < 3) return;
      const run = runOf(res);
      const streak = run.kind === 'W' ? run.n : 0;
      if (!best || wins > best.wins || (wins === best.wins && (streak > best.streak || (streak === best.streak && last.length < best.of)))) best = { id, wins, of: last.length, streak };
    });
    return best;
  };
  const describe = (f) =>
    name(f.id) +
    (f.wins === f.of
      ? ', won their last ' + Math.max(f.streak, f.of)
      : ', ' + f.wins + ' wins in their last ' + f.of + (f.streak >= 3 ? ' (the last ' + f.streak + ' in a row)' : ''));
  const rf = inForm(red);
  const bf = inForm(blue);
  if (rf || bf) {
    const text =
      rf && bf
        ? 'Red’s in-form player: ' + describe(rf) + '. Blue’s: ' + describe(bf) + '.'
        : (rf ? 'Red' : 'Blue') + '’s in-form player: ' + describe(rf || bf) + '.';
    const top = Math.max(rf ? rf.wins + rf.streak : 0, bf ? bf.wins + bf.streak : 0);
    facts.push({ cat: 'form', who: rf && !bf ? rf.id : bf && !rf ? bf.id : null, weight: 58 + top, text });
  }

  // Partnerships: each side's best duo on record, and team-mates for the first time.
  const duo = (side, list) => {
    let best = null;
    for (let i = 0; i < side.length; i++)
      for (let j = i + 1; j < side.length; j++) {
        let w = 0;
        let l = 0;
        list.forEach(({ m, o }) => {
          const together = (has(m.red, side[i]) && has(m.red, side[j])) ? 'red' : has(m.blue, side[i]) && has(m.blue, side[j]) ? 'blue' : null;
          if (!together || (o !== 'red' && o !== 'blue')) return;
          if (o === together) w += 1;
          else l += 1;
        });
        if (w + l < 3) continue;
        const pct = w / (w + l);
        if (pct < 0.5) continue; // a losing partnership is not one to brag about
        if (!best || pct > best.pct || (pct === best.pct && w + l > best.w + best.l)) best = { a: side[i], b: side[j], w, l, pct };
      }
    return best;
  };
  const duos = first((list) => {
    const rd = duo(red, list);
    const bd = duo(blue, list);
    return rd || bd ? { rd, bd } : null;
  });
  if (duos) {
    const { rd, bd, sc } = duos;
    const part = (label, d) => (d ? label + ': ' + name(d.a) + ' & ' + name(d.b) + ' (' + d.w + '–' + d.l + ' together)' : null);
    const head = sc.now ? 'Best duos this season — ' : sc.now === false ? 'Best duos on record — ' : 'Best duos — ';
    facts.push({ cat: 'duo', weight: 58 + sc.bonus + Math.round(((rd ? rd.pct : 0) + (bd ? bd.pct : 0)) * 5), text: head + [part('Red', rd), part('Blue', bd)].filter(Boolean).join(' · ') + '.' });
  }
  const firsts = [];
  [red, blue].forEach((side) => {
    for (let i = 0; i < side.length; i++)
      for (let j = i + 1; j < side.length; j++) {
        if (gamesOf(side[i], all) < 3 || gamesOf(side[j], all) < 3) continue;
        const ever = all.some(({ m }) => (has(m.red, side[i]) && has(m.red, side[j])) || (has(m.blue, side[i]) && has(m.blue, side[j])));
        if (!ever) firsts.push(name(side[i]) + ' & ' + name(side[j]));
      }
  });
  // Bigger than a pair: three or four on the same side tonight who are on a run together.
  const crew = bestGroupRun([red, blue], all);
  if (crew) {
    const sideName = red.includes(crew.group[0]) ? 'Red' : 'Blue';
    facts.push({ cat: 'duo', weight: 66 + crew.n + crew.group.length, text: listNames(crew.group.map(name)) + ' have won their last ' + crew.n + ' together — and they’re all on ' + sideName + ' again.' });
    // The group's run is the story; one of them on the same run would just repeat it.
    for (let i = facts.length - 1; i >= 0; i--) if (facts[i].who != null && crew.group.includes(facts[i].who)) facts.splice(i, 1);
  }
  if (firsts.length) facts.push({ cat: 'duo', weight: 54, text: 'First time on the same side: ' + firsts.slice(0, 2).join(', ') + (firsts.length > 2 ? ' and ' + (firsts.length - 2) + ' more pairs' : '') + '.' });

  // Milestones and storylines.
  both.forEach((id) => {
    const g = gamesOf(id, all);
    if (g === 0 && all.length) facts.push({ cat: 'story', weight: 76, text: name(id) + '’s first recorded match.' });
    else if (MILESTONES.includes(g + 1)) facts.push({ cat: 'story', weight: g + 1 >= 50 ? 88 : 70, text: name(id) + ' plays their ' + ordinal(g + 1) + ' match.' });
    const lastIdx = (weeks || []).findIndex((w) => (w.matches || []).some((m) => has(m.red, id) || has(m.blue, id)));
    if (lastIdx >= 3) facts.push({ cat: 'story', weight: 52 + lastIdx, text: name(id) + ' is back after ' + lastIdx + ' nights out.' });
  });
  const now = today || new Date().toISOString().slice(0, 10);
  const cur = currentSeason(seasons, now);
  const tableWeeks = cur ? weeksIn(weeks || [], String(cur.id), seasons) : weeks || [];
  const minNow = cur ? cur.minGames || 0 : 0;
  const rows = standings(tableWeeks, players).filter((r) => r.pct != null && r.won + r.lost >= 3 && r.games >= minNow);
  if (rows.length >= 4) {
    const top = rows[0];
    const bottom = rows[rows.length - 1];
    const sideOf = (id) => (red.includes(id) ? 'red' : blue.includes(id) ? 'blue' : null);
    const ts = sideOf(top.id);
    const bs = sideOf(bottom.id);
    if (ts && bs && ts !== bs) facts.push({ cat: 'story', weight: 74, text: 'Top v bottom: league leader ' + name(top.id) + ' faces bottom-placed ' + name(bottom.id) + '.' });
    else if (ts) facts.push({ cat: 'story', weight: 50, text: 'League leader ' + name(top.id) + ' lines up for ' + (ts === 'red' ? 'Red' : 'Blue') + '.' });
  }

  // Rivalry: the most one-sided personal record among players facing each other tonight.
  // Three meetings are enough within a season; across seasons it takes four.
  const rivalIn = (list, least) => {
  let rival = null;
  red.forEach((r) =>
    blue.forEach((bl) => {
      let rw = 0;
      let bw = 0;
      list.forEach(({ m, o }) => {
        if (o !== 'red' && o !== 'blue') return;
        const rSide = has(m.red, r) ? 'red' : has(m.blue, r) ? 'blue' : null;
        const bSide = has(m.red, bl) ? 'red' : has(m.blue, bl) ? 'blue' : null;
        if (!rSide || !bSide || rSide === bSide) return;
        if (o === rSide) rw += 1;
        else bw += 1;
      });
      const n = rw + bw;
      if (n < least) return;
      const top = Math.max(rw, bw);
      if (top / n < 0.75) return;
      const score = top * 2 - n + n / 10;
      if (!rival || score > rival.score) rival = rw >= bw ? { a: r, b: bl, w: rw, n, score } : { a: bl, b: r, w: bw, n, score };
    })
  );
  return rival;
  };
  const rival = first((list) => rivalIn(list, list === all ? 4 : 3));
  if (rival) {
    const when = rival.sc.now ? ' this season' : rival.sc.now === false ? ' all-time' : '';
    const text =
      rival.w === rival.n
        ? name(rival.a) + ' has never lost to ' + name(rival.b) + ' in ' + rival.n + ' meetings' + when + '. Tonight they’re on opposite sides again.'
        : name(rival.a) + ' has won ' + rival.w + ' of ' + rival.n + ' against ' + name(rival.b) + when + '. A chance for revenge tonight.';
    facts.push({ cat: 'rival', weight: 60 + rival.sc.bonus + rival.n, text });
  }

  // Honours: player-of-the-match awards each side brings — this season's when there are
  // enough to talk about, everyone's career haul otherwise.
  const weeksOf = (list) => [...new Set(list.map((x) => x.week))];
  const awardsIn = (list, least) => {
    const potm = new Map();
    weeksOf(list).forEach((w) => {
      const id = w.awards && w.awards.potm;
      if (id != null) potm.set(id, (potm.get(id) || 0) + 1);
    });
    const haul = (side) => side.reduce((sum, id) => sum + (potm.get(id) || 0), 0);
    const rh = haul(red);
    const bh = haul(blue);
    return rh + bh >= least ? { potm, rh, bh } : null;
  };
  const honours = first((list) => awardsIn(list, list === all ? 3 : 2));
  if (honours) {
    const { potm, rh, bh, sc } = honours;
    const when = sc.now ? ' this season' : sc.now === false ? ' all-time' : '';
    const star = both.filter((id) => potm.get(id)).sort((x, y) => potm.get(y) - potm.get(x))[0];
    const most = potm.get(star);
    const lead = rh === bh ? 'Both sides bring ' + plural(rh, 'player-of-the-match award') + when : (rh > bh ? 'Red' : 'Blue') + ' bring ' + plural(Math.max(rh, bh), 'player-of-the-match award') + when + ' to ' + (rh > bh ? 'Blue' : 'Red') + '’s ' + Math.min(rh, bh);
    facts.push({ cat: 'honours', weight: 52 + sc.bonus + Math.min(12, rh + bh), text: lead + (most >= 2 ? '. ' + name(star) + ' has the most on the pitch, with ' + most + '.' : '.') });
  }

  // Due a win: the longest losing run on the pitch, three or more.
  let due = null;
  both.forEach((id) => {
    const run = runOf(resultsOf(id, all));
    if (run.kind === 'L' && run.n >= 3 && (!due || run.n > due.n)) due = { id, n: run.n };
  });
  if (due) facts.push({ cat: 'due', weight: 50 + due.n * 2, text: name(due.id) + ' has lost their last ' + due.n + '. Surely due a win.' });

  // Club colours: a derby across the halfway line, fans of the same side split up, or a
  // side that is mostly one club's supporters.
  const byId = new Map([...(players || []), ...(teams.red || []), ...(teams.blue || [])].map((p) => [p.id, p]));
  const club = (id) => (byId.get(id) && byId.get(id).club) || null;
  const clubName = (code) => (clubOf(code) ? clubOf(code).name : code);
  let derby = null;
  let split = null;
  red.forEach((r) =>
    blue.forEach((bl) => {
      const a = club(r);
      const c = club(bl);
      if (!a || !c) return;
      if (!derby && isDerby(a, c)) derby = { r, bl, a, c };
      if (!split && a === c) split = { code: a };
    })
  );
  if (derby) facts.push({ cat: 'club', weight: 62, text: 'Derby day: ' + name(derby.r) + ' (' + clubName(derby.a) + ') v ' + name(derby.bl) + ' (' + clubName(derby.c) + ').' });
  else if (split) {
    const fans = both.filter((id) => club(id) === split.code);
    const onRed = fans.filter((id) => red.includes(id)).map(name);
    const onBlue = fans.filter((id) => blue.includes(id)).map(name);
    facts.push({ cat: 'club', weight: 52, text: 'Divided loyalties: ' + clubName(split.code) + ' fans ' + listNames([...onRed, ...onBlue]) + ' on opposite sides.' });
  }
  [
    ['Red', red],
    ['Blue', blue],
  ].forEach(([label, side]) => {
    const counts = new Map();
    side.forEach((id) => club(id) && counts.set(club(id), (counts.get(club(id)) || 0) + 1));
    counts.forEach((n, code) => {
      if (n >= 3) facts.push({ cat: 'club', weight: 48 + n, text: label + ' has a ' + clubName(code) + ' feel: ' + listNames(side.filter((id) => club(id) === code).map(name)) + ' are all fans.' });
    });
  });

  // Experience: matches on record between each side's players, when one side has clearly more.
  const expIn = (list, least) => {
    const exp = (side) => side.reduce((sum, id) => sum + gamesOf(id, list), 0);
    const re = exp(red);
    const be = exp(blue);
    return re + be >= least && Math.max(re, be) >= Math.min(re, be) * 1.3 ? { re, be } : null;
  };
  const xp = first((list) => expIn(list, list === all ? 30 : 15));
  if (xp) {
    const { re, be, sc } = xp;
    const text = sc.now
      ? (re > be ? 'Red' : 'Blue') + ' have played ' + Math.max(re, be) + ' matches between them this season to ' + (re > be ? 'Blue' : 'Red') + '’s ' + Math.min(re, be) + '.'
      : (re > be ? 'Red' : 'Blue') + ' bring ' + Math.max(re, be) + ' matches of experience to ' + (re > be ? 'Blue' : 'Red') + '’s ' + Math.min(re, be) + '.';
    facts.push({ cat: 'exp', weight: 46 + sc.bonus, text });
  }

  // Table: the season's top four leaning to one side.
  if (rows.length >= 6) {
    const top4 = rows.slice(0, 4).map((r) => r.id);
    const nr = top4.filter((id) => red.includes(id)).length;
    const nb = top4.filter((id) => blue.includes(id)).length;
    if (Math.max(nr, nb) >= 3) facts.push({ cat: 'table', weight: 56, text: (Math.max(nr, nb) === 4 ? 'All four' : 'Three') + ' of the table’s top four are on ' + (nr > nb ? 'Red' : 'Blue') + ' tonight.' });
  }

  return pick(facts, max);
}

// Who the formula expects to win, for the meter at the top of the team sheet's talking
// points. The chance comes from the sides' average strength — ratings, nudged by results
// when the balancer is counting them — on the team formula's odds scale. Only the side and
// a word for how clear it is ever reach the image; the chance itself sets the meter.
export function favourite(teams, sf = overall) {
  const red = (teams && teams.red) || [];
  const blue = (teams && teams.blue) || [];
  if (!red.length || !blue.length) return null;
  const avg = (t) => t.reduce((s, p) => s + sf(p), 0) / t.length;
  const p = 1 / (1 + Math.exp(-(avg(red) - avg(blue)) / formula().suggest.odds));
  const edge = Math.abs(p - 0.5);
  const side = edge < 0.04 ? null : p > 0.5 ? 'red' : 'blue';
  const how = !side ? 'Too close to call' : edge < 0.1 ? 'Slight favourites' : edge < 0.2 ? 'Favourites' : 'Clear favourites';
  return { side, p, how };
}

// --- after the night ---------------------------------------------------------------------

export function postMatchFacts(week, weeks, players, { seasons = [], max = 4 } = {}) {
  if (!week) return [];
  const before = (weeks || []).filter((w) => w.date < week.date);
  const upto = [week, ...before];
  const pre = chrono(before);
  const post = chrono(upto);
  const tonight = chrono([week]);
  const squad = [];
  (week.matches || []).forEach((m) => [...(m.red || []), ...(m.blue || [])].forEach((p) => !squad.some((x) => x.id === p.id) && squad.push(p)));
  const name = namer(players, squad);
  const facts = [];

  // Streaks extended, ended and broken.
  squad.forEach(({ id }) => {
    const was = runOf(resultsOf(id, pre));
    const now = runOf(resultsOf(id, post));
    const playedTonight = resultsOf(id, tonight).length > 0;
    if (!playedTonight) return;
    if (now.kind === 'W' && now.n >= 3) facts.push({ cat: 'streak', who: id, weight: 55 + now.n, text: name(id) + ' has now won ' + now.n + ' in a row.' });
    if (was.kind === 'W' && was.n >= 3 && now.kind === 'L') facts.push({ cat: 'streak', who: id, weight: 58 + was.n, text: name(id) + '’s ' + was.n + '-match winning run is over.' });
    if (was.kind === 'L' && was.n >= 3 && now.kind === 'W') facts.push({ cat: 'streak', weight: 57 + was.n, text: name(id) + ' finally won, ending a ' + was.n + '-match losing run.' });
    if (now.kind === 'L' && now.n >= 4) facts.push({ cat: 'streak', weight: 45 + now.n, text: name(id) + ' has now lost ' + now.n + ' in a row.' });
  });

  // Groups of three or four who were on the same side tonight: a shared run extended, or ended.
  const sidesTonight = [];
  (week.matches || []).forEach((m) => {
    [m.red, m.blue].forEach((list) => {
      const key = ids(list).sort((a, b) => a - b).join(',');
      if (list && list.length >= 3 && !sidesTonight.some((x) => x.key === key)) sidesTonight.push({ key, ids: ids(list) });
    });
  });
  const crewNow = bestGroupRun(sidesTonight.map((x) => x.ids), post);
  if (crewNow && resultsOf(crewNow.group[0], tonight).length) {
    const extended = groupResults(crewNow.group, tonight).length > 0;
    if (extended) {
      facts.push({ cat: 'duo', weight: 64 + crewNow.n + crewNow.group.length, text: listNames(crewNow.group.map(name)) + ' have now won ' + crewNow.n + ' in a row together.' });
      for (let i = facts.length - 1; i >= 0; i--) if (facts[i].who != null && crewNow.group.includes(facts[i].who)) facts.splice(i, 1);
    }
  }
  let ended = null;
  sidesTonight.forEach(({ ids: side }) =>
    groupsOf(side).forEach((group) => {
      const before = runOf(groupResults(group, pre));
      const after = runOf(groupResults(group, post));
      if (before.kind === 'W' && before.n >= 3 && after.kind === 'L' && (!ended || before.n > ended.n || (before.n === ended.n && group.length > ended.group.length))) ended = { group, n: before.n };
    })
  );
  if (ended) {
    facts.push({ cat: 'duo', weight: 60 + ended.n + ended.group.length, text: listNames(ended.group.map(name)) + '’s ' + ended.n + '-match winning run together is over.' });
    for (let i = facts.length - 1; i >= 0; i--) if (facts[i].who != null && ended.group.includes(facts[i].who)) facts.splice(i, 1);
  }

  // Records: tonight against everything before.
  const scored = (list) => list.filter(({ m, o }) => (o === 'red' || o === 'blue') && m.redScore != null && m.blueScore != null);
  const prev = scored(pre);
  const mine = scored(tonight);
  if (prev.length >= 3 && mine.length) {
    const margin = ({ m }) => Math.abs(m.redScore - m.blueScore);
    const goals = ({ m }) => m.redScore + m.blueScore;
    const bestMargin = Math.max(...prev.map(margin));
    const bestGoals = Math.max(...prev.map(goals));
    const big = mine.slice().sort((a, b) => margin(b) - margin(a))[0];
    const high = mine.slice().sort((a, b) => goals(b) - goals(a))[0];
    const sc = ({ m, o }) => Math.max(m.redScore, m.blueScore) + '–' + Math.min(m.redScore, m.blueScore) + ' to ' + (o === 'red' ? 'Red' : 'Blue');
    const which = (x) => (week.matches.length > 1 ? ' in match ' + x.n : '');
    // An all-time record is the bigger story; failing that, a best for this season.
    const seasonNow = seasonOf(seasons, week.date);
    const prevSeason = seasonNow ? prev.filter((x) => (seasonOf(seasons, x.date) || {}).id === seasonNow.id) : [];
    const seasonBest = (fn) => (prevSeason.length >= 3 ? Math.max(...prevSeason.map(fn)) : Infinity);
    if (margin(big) > bestMargin) facts.push({ cat: 'record', weight: 92, text: sc(big) + which(big) + ' is the biggest win on record.' });
    else if (margin(big) === bestMargin && margin(big) >= 3) facts.push({ cat: 'record', weight: 66, text: sc(big) + which(big) + ' equals the biggest win on record.' });
    else if (margin(big) > seasonBest(margin) && margin(big) >= 3) facts.push({ cat: 'record', weight: 74, text: sc(big) + which(big) + ' is the biggest win of ' + seasonNow.name + '.' });
    if (goals(high) > bestGoals) facts.push({ cat: 'record', weight: 86, text: plural(goals(high), 'goal') + which(high) + ' — the highest-scoring game yet.' });
    else if (goals(high) > seasonBest(goals)) facts.push({ cat: 'record', weight: 70, text: plural(goals(high), 'goal') + which(high) + ' — the highest-scoring game of ' + seasonNow.name + '.' });
    const nightGoals = mine.reduce((s, x) => s + goals(x), 0);
    const nights = before.map((w) => scored(chrono([w])).reduce((s, x) => s + goals(x), 0));
    const seasonNights = seasonNow ? before.filter((w) => (seasonOf(seasons, w.date) || {}).id === seasonNow.id).map((w) => scored(chrono([w])).reduce((s, x) => s + goals(x), 0)) : [];
    if (nights.length >= 3 && nightGoals > Math.max(...nights)) facts.push({ cat: 'record', weight: 70, text: plural(nightGoals, 'goal') + ' on the night — the most in a single session.' });
    else if (seasonNights.length >= 3 && nightGoals > Math.max(...seasonNights)) facts.push({ cat: 'record', weight: 60, text: plural(nightGoals, 'goal') + ' on the night — the most in a session this season.' });
  }

  // Table movement within the week's season.
  const season = seasonOf(seasons, week.date);
  const inSeason = (list) => (season ? weeksIn(list, String(season.id), seasons) : list);
  const rank = (list) => {
    // Only players who have reached the season's minimum hold a place.
    const min = season ? season.minGames || 0 : 0;
    const rows = standings(inSeason(list), players).filter((r) => r.pct != null && r.games >= min);
    return new Map(rows.map((r, i) => [r.id, i + 1]));
  };
  const was = rank(before);
  const now = rank(upto);
  if (was.size >= 3 && now.size >= 3) {
    const leaderNow = [...now.entries()].find(([, r]) => r === 1)[0];
    const leaderWas = [...was.entries()].find(([, r]) => r === 1)[0];
    if (leaderNow !== leaderWas) facts.push({ cat: 'table', weight: 84, text: name(leaderNow) + ' goes top of the table' + (season ? ' for ' + season.name : '') + '.' });
    let climb = null;
    let fall = null;
    squad.forEach(({ id }) => {
      if (!was.has(id) || !now.has(id)) return;
      const d = was.get(id) - now.get(id);
      if (d >= 2 && (!climb || d > climb.d)) climb = { id, d };
      if (d <= -2 && (!fall || d < fall.d)) fall = { id, d };
    });
    if (climb && climb.id !== leaderNow) facts.push({ cat: 'table', weight: 60 + climb.d, text: name(climb.id) + ' climbs ' + climb.d + ' places to ' + ordinal(now.get(climb.id)) + '.' });
    if (fall) facts.push({ cat: 'table', weight: 48 - fall.d, text: name(fall.id) + ' drops ' + -fall.d + ' places to ' + ordinal(now.get(fall.id)) + '.' });
    if (leaderNow === leaderWas) facts.push({ cat: 'table', weight: 38, text: name(leaderNow) + ' stays top of the table.' });
  }

  // Upset meter: the night's ratings, never shown.
  const rated = (p) => (week.ratings && week.ratings[p.id] && week.ratings[p.id].ovr != null ? week.ratings[p.id].ovr : (players.find((x) => x.id === p.id) ? overall(players.find((x) => x.id === p.id)) : null));
  const avg = (list) => {
    const v = (list || []).map(rated).filter((x) => x != null);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  let upset = null;
  let decided = 0;
  let close = false; // the lower-rated side won, but only just lower
  tonight.forEach((x) => {
    if (x.o !== 'red' && x.o !== 'blue') return;
    const r = avg(x.m.red);
    const b = avg(x.m.blue);
    if (r == null || b == null) return;
    decided += 1;
    const gap = x.o === 'red' ? b - r : r - b; // how much stronger the losers were
    if (gap >= 1.5 && (!upset || gap > upset.gap)) upset = { ...x, gap };
    else if (gap > 0) close = true;
  });
  if (upset) {
    const level = upset.gap >= 5 ? 3 : upset.gap >= 3 ? 2 : 1;
    const word = ['', 'a mild upset', 'an upset', 'a big upset'][level];
    const side = upset.o === 'red' ? 'Red' : 'Blue';
    facts.push({ cat: 'upset', weight: 60 + level * 8, meter: level, text: side + '’s win' + (week.matches.length > 1 ? ' in match ' + upset.n : '') + ' was ' + word + ' — they were the lower-rated side.' });
  } else if (decided && close) facts.push({ cat: 'upset', weight: 34, meter: 0, text: 'No real upsets: every result went roughly to form.' });
  else if (decided) facts.push({ cat: 'upset', weight: 34, meter: 0, text: 'The form book held: the higher-rated side won ' + (decided === 1 ? 'the match' : 'every match') + '.' });

  return pick(facts, max);
}

// --- the table -----------------------------------------------------------------------------

const ratio = (p) => p.toFixed(3).replace(/^0/, '');

// Talking points for the shared league table: the race at the top, who is in form, the
// POTM count, who has played most, and who still needs matches to qualify. `rows` is the
// table as shown — qualified first, each row saying how many matches it is short.
export function tableFacts(rows, { min = 0, max = 3, moves = null, since = null } = {}) {
  const facts = [];
  const name = (r) => (rows.some((o) => o.id !== r.id && firstName(o.name) === firstName(r.name)) ? shortName(r.name) : firstName(r.name));
  // The week's climbers: whoever gained the most places since the table before it.
  if (moves) {
    const up = rows.filter((r) => typeof moves.get(r.id) === 'number' && moves.get(r.id) > 0);
    const best = up.length ? Math.max(...up.map((r) => moves.get(r.id))) : 0;
    if (best > 0) {
      const top = up.filter((r) => moves.get(r.id) === best);
      facts.push({
        cat: 'move',
        weight: 72 + Math.min(best, 6),
        text:
          (top.length > 1 ? 'Climbers: ' + listNames(top.slice(0, 3).map(name)) + ', ' : 'Biggest climber: ' + name(top[0]) + ', ') +
          'up ' + plural(best, 'place') + (since ? ' since ' + since : ' this week') + '.',
      });
    }
    const fresh = rows.filter((r) => moves.get(r.id) === 'new');
    if (fresh.length) facts.push({ cat: 'qual', weight: 66, text: listNames(fresh.slice(0, 3).map(name)) + (fresh.length > 3 ? ' and others' : '') + (fresh.length === 1 ? ' has' : ' have') + ' just qualified for a place.' });
  }
  const placed = rows.filter((r) => !r.short && r.pct != null);
  if (placed.length >= 2) {
    const top = placed[0];
    const level = placed.filter((r) => r !== top && r.pct === top.pct);
    const next = placed.find((r) => r.pct < top.pct);
    if (level.length) facts.push({ cat: 'table', weight: 90, text: listNames([top, ...level].map(name)) + ' are level at the top on ' + ratio(top.pct) + '.' });
    else facts.push({ cat: 'table', weight: 88, text: name(top) + ' tops the table on ' + top.won + '–' + top.lost + (next ? ', ahead of ' + name(next) + ' (' + next.won + '–' + next.lost + ').' : '.') });
    const chasing = placed.filter((r) => r !== top && top.pct - r.pct <= 0.05 && !level.includes(r));
    if (chasing.length >= 2) facts.push({ cat: 'table', weight: 70, text: 'Tight at the top: ' + chasing.length + ' more within .050 of the lead.' });
  }
  const hot = placed.filter((r) => r.form && r.form.length >= 3).sort((a, b) => b.formWins - a.formWins || b.form.length - a.form.length || a.order - b.order)[0];
  if (hot && hot.formWins >= 3) facts.push({ cat: 'form', weight: 62 + hot.formWins, text: 'In form: ' + name(hot) + ' has won ' + hot.formWins + ' of their last ' + hot.form.length + '.' });
  const potm = rows.filter((r) => r.potm > 0).sort((a, b) => b.potm - a.potm || a.order - b.order);
  if (potm.length && potm[0].potm >= 2) {
    const tied = potm.filter((r) => r.potm === potm[0].potm);
    facts.push({ cat: 'honours', weight: 60 + potm[0].potm, text: (tied.length > 1 ? listNames(tied.map(name)) + ' share the POTM lead with ' : name(potm[0]) + ' leads the POTM count with ') + potm[0].potm + '.' });
  }
  const most = rows.slice().sort((a, b) => b.games - a.games || a.order - b.order)[0];
  if (most && most.games >= 5) facts.push({ cat: 'exp', weight: 48, text: 'Ever-present: ' + name(most) + ' has played the most, ' + plural(most.games, 'match', 'matches') + '.' });
  const short = rows.filter((r) => r.short > 0 && r.games > 0);
  if (min && short.length) {
    const close = short.filter((r) => r.short === 1);
    facts.push({
      cat: 'qual',
      weight: 54,
      text: close.length
        ? listNames(close.slice(0, 3).map(name)) + (close.length > 3 ? ' and others' : '') + ' ' + (close.length === 1 ? 'is' : 'are') + ' one match from qualifying.'
        : plural(short.length, 'player') + ' still ' + (short.length === 1 ? 'needs' : 'need') + ' more matches to reach ' + plural(min, 'match', 'matches') + '.',
    });
  }
  return pick(facts, max);
}
