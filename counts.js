// Conditions: the counting, kept apart from the page so node can test it.
// One tally per fight: for each squad mate (pets credited to their master), each condition's
// applied milliseconds and stacks, and its damage. Every window reads the same tally, so switching
// a window's Show is instant.
(function (root) {
  "use strict";

  // The game's 14 conditions, in the order the picker shows them (soft CC first, then damage).
  const CONDITIONS = [
    [722, "Chilled"], [721, "Crippled"], [727, "Immobile"], [26766, "Slow"], [742, "Weakness"],
    [720, "Blinded"], [791, "Fear"], [27705, "Taunt"], [738, "Vulnerability"],
    [736, "Bleeding"], [737, "Burning"], [19426, "Torment"], [723, "Poisoned"], [861, "Confusion"],
  ].map(([id, name]) => ({id, name}));
  const IDS = new Set(CONDITIONS.map(c => c.id));
  const NAME = Object.fromEntries(CONDITIONS.map(c => [c.id, c.name]));

  const SHOW = ["Seconds applied", "Stacks applied", "Damage"];
  const DEFAULTS = {
    "conditions-1": {show: "Seconds applied", cols: [722, 721, 727, 26766, 742, 720]},
    "conditions-2": {show: "Damage", cols: [736, 737, 19426, 723, 861]},
  };
  const MAX_COLS = 14;
  const CHANNEL = "darkharasho.conditions.columns";

  const empty = () => ({players: {}, missed: 0});

  // Column lists from settings or the channel: known condition ids, no repeats; null if not a list.
  function cleanCols(v) {
    if (!Array.isArray(v)) return null;
    const out = [];
    for (const x of v) {
      const id = Number(x);
      if (IDS.has(id) && !out.includes(id)) out.push(id);
    }
    return out.slice(0, MAX_COLS);
  }

  // Who an agent counts as: a squad agent, or the squad agent that owns this pet, minion or clone.
  function squadOwner(agents, id) {
    let a = agents[id];
    if (a && a.kind !== "squad" && a.master != null) a = agents[a.master];
    return a && a.kind === "squad" && a.account ? a : null;
  }

  // Whether `dst` is a target that counts. In WvW only enemy players (their pets, guards, siege
  // and gates don't); elsewhere anything outside the squad, so bosses and adds count.
  function isTarget(agents, id, wvw) {
    const a = agents[id];
    if (!a || squadOwner(agents, id)) return false;
    return wvw ? a.kind === "player" : true;
  }

  function player(state, a) {
    let p = state.players[a.account];
    if (!p) p = state.players[a.account] = {account: a.account, name: a.name, spec: a.spec, prof: a.prof,
      me: !!a.me, exact: !!a.me, applied: {}, damage: {}};
    if (a.name) p.name = a.name;
    if (a.spec) p.spec = a.spec;
    if (a.prof) p.prof = a.prof;
    if (a.me) p.me = p.exact = true;
    return p;
  }

  // Fold one combat batch into the tally. `opt.wvw` picks the WvW target rule.
  function ingest(state, batch, opt = {}) {
    if (!batch || !Array.isArray(batch.events)) return state;
    const agents = batch.agents || {};
    if (batch.missed > 0) state.missed += batch.missed;
    for (const e of batch.events) {
      if ((e.type !== "buff" && e.type !== "condi") || !IDS.has(e.skill)) continue;
      const a = squadOwner(agents, e.src);
      if (!a || !isTarget(agents, e.dst, !!opt.wvw)) continue;
      const p = player(state, a);
      if (e.type === "buff") {
        const c = p.applied[e.skill] || (p.applied[e.skill] = {ms: 0, stacks: 0});
        c.stacks += 1;
        if (typeof e.duration === "number" && e.duration > 0) c.ms += e.duration;
      } else {
        p.damage[e.skill] = (p.damage[e.skill] || 0) + (Number(e.value) || 0);
        if (e.relayed || a.me) p.exact = true;
      }
    }
    return state;
  }

  // One cell's number, or null when it isn't known (damage of someone not sharing).
  function cell(p, id, show) {
    if (show === "Damage") return p.exact ? (p.damage[id] || 0) : null;
    const c = p.applied[id];
    if (show === "Stacks applied") return c ? c.stacks : 0;
    return c ? c.ms / 1000 : 0;
  }

  // The rows for one window: squad mates with anything in its columns, sorted by `sort` (a column
  // id; the first column if missing), largest first, unknowns last. Plus a Total row.
  function rows(state, {show = SHOW[0], cols = [], sort} = {}) {
    const by = cols.includes(sort) ? sort : cols[0];
    const out = [];
    for (const p of Object.values(state.players)) {
      const has = cols.some(id => p.applied[id] || (p.damage[id] && p.exact));
      if (!has) continue;
      out.push({account: p.account, name: p.name || p.account, spec: p.spec, prof: p.prof, me: p.me,
        exact: show !== "Damage" || p.exact, cells: cols.map(id => cell(p, id, show))});
    }
    const i = cols.indexOf(by);
    out.sort((a, b) => {
      const x = a.cells[i], y = b.cells[i];
      if (x === null || y === null) return (x === null) - (y === null) || a.name.localeCompare(b.name);
      return y - x || a.name.localeCompare(b.name);
    });
    const total = cols.map((_, k) => out.reduce((s, r) => s + (r.cells[k] || 0), 0));
    return {rows: out, total, sort: by};
  }

  // What a fight feed change means for the tally: "clear" (start over), "count" or "hold".
  function fightStep(prevState, feed) {
    if (!feed) return {step: "hold", state: prevState};
    if (feed.cleared) return {step: "clear", state: "idle"};
    if (feed.past != null) return {step: "hold", state: prevState};
    const s = feed.state;
    if (s === "fight") return {step: prevState === "fight" ? "count" : "clear", state: s};
    return {step: "hold", state: s || prevState};
  }

  // The title for a window's Show.
  const title = show => show === "Damage" ? "Condition damage" : show === "Stacks applied" ? "Condition stacks" : "Conditions applied";

  const api = {CONDITIONS, NAME, SHOW, DEFAULTS, MAX_COLS, CHANNEL, empty, cleanCols, ingest, rows, cell, fightStep, title};
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.conditions = api;
})(typeof window !== "undefined" ? window : globalThis);
