const test = require("node:test");
const assert = require("node:assert");
const C = require("./counts.js");

const AG = {
  1: {kind: "squad", name: "Rin", account: ":Rin.1", prof: 1, spec: "Firebrand", me: true},
  2: {kind: "squad", name: "Jo", account: ":Jo.2", prof: 4, spec: "Soulbeast"},
  3: {kind: "squad", name: "Kael", account: ":Kael.3", prof: 7, spec: "Mirage"},
  30: {kind: "npc", species: 1, name: "Juvenile Bear", master: 2},
  31: {kind: "npc", species: 2, name: "Clone", master: 3},
  20: {kind: "player", team: 5, prof: 2, spec: "Berserker"},
  21: {kind: "player", team: 5, prof: 8, spec: "Scourge"},
  40: {kind: "npc", species: 9, name: "Keep Guard"},
  41: {kind: "gadget", name: "Gate"},
  42: {kind: "npc", species: 7, name: "Siege Golem", master: 21},
};
let seq = 0;
const buff = (src, dst, skill, duration) => ({seq: ++seq, t: seq, type: "buff", src, dst, skill, duration});
const condi = (src, dst, skill, value, relayed) => ({seq: ++seq, t: seq, type: "condi", src, dst, skill, value, barrier: 0, ...(relayed ? {relayed: true} : {})});
const batch = (events, missed = 0) => ({events, agents: AG, skills: {}, missed});
const CHILL = 722, CRIP = 721, BLEED = 736, BURN = 737, MIGHT = 740;

test("applied_seconds_and_stacks_per_squad_mate", () => {
  const s = C.ingest(C.empty(), batch([buff(1, 20, CHILL, 2000), buff(1, 21, CHILL, 1500), buff(2, 20, CRIP, 3000)]));
  const sec = C.rows(s, {show: "Seconds applied", cols: [CHILL, CRIP]});
  assert.deepStrictEqual(sec.rows.map(r => [r.name, r.cells]), [["Rin", [3.5, 0]], ["Jo", [0, 3]]]);
  assert.deepStrictEqual(sec.total, [3.5, 3]);
  const st = C.rows(s, {show: "Stacks applied", cols: [CHILL, CRIP]});
  assert.deepStrictEqual(st.rows.map(r => r.cells), [[2, 0], [0, 1]]);
});

test("pets_and_clones_count_for_their_master", () => {
  const s = C.ingest(C.empty(), batch([buff(30, 20, CRIP, 1000), buff(31, 20, CRIP, 500)]));
  const r = C.rows(s, {show: "Stacks applied", cols: [CRIP]});
  assert.deepStrictEqual(r.rows.map(x => [x.account, x.cells[0]]), [[":Jo.2", 1], [":Kael.3", 1]]);
});

test("squad_targets_and_non_conditions_are_ignored", () => {
  const s = C.ingest(C.empty(), batch([buff(1, 2, CHILL, 1000), buff(1, 30, CHILL, 1000), buff(1, 20, MIGHT, 1000),
    buff(20, 1, CHILL, 1000)]));
  assert.deepStrictEqual(Object.keys(s.players), []);
});

test("wvw_counts_enemy_players_only", () => {
  const ev = [buff(1, 20, CHILL, 1000), buff(1, 40, CHILL, 1000), buff(1, 41, CHILL, 1000), buff(1, 42, CHILL, 1000)];
  const wvw = C.ingest(C.empty(), batch(ev), {wvw: true});
  assert.strictEqual(C.rows(wvw, {show: "Stacks applied", cols: [CHILL]}).rows[0].cells[0], 1);
  const pve = C.ingest(C.empty(), batch(ev), {wvw: false});
  assert.strictEqual(C.rows(pve, {show: "Stacks applied", cols: [CHILL]}).rows[0].cells[0], 4);
});

test("damage_is_exact_for_me_and_sharers_else_unknown", () => {
  const s = C.ingest(C.empty(), batch([condi(1, 20, BLEED, 100), condi(1, 20, BURN, 400), condi(2, 20, BLEED, 50, true),
    buff(3, 20, BLEED, 3000)]));
  const r = C.rows(s, {show: "Damage", cols: [BLEED, BURN]});
  assert.deepStrictEqual(r.rows.map(x => [x.name, x.exact, x.cells]),
    [["Rin", true, [100, 400]], ["Jo", true, [50, 0]], ["Kael", false, [null, null]]]);
  assert.deepStrictEqual(r.total, [150, 400]);
});

test("sort_by_chosen_column", () => {
  const s = C.ingest(C.empty(), batch([buff(1, 20, CHILL, 5000), buff(2, 20, CRIP, 9000), buff(2, 20, CHILL, 1000)]));
  assert.deepStrictEqual(C.rows(s, {cols: [CHILL, CRIP]}).rows.map(r => r.name), ["Rin", "Jo"]);
  assert.deepStrictEqual(C.rows(s, {cols: [CHILL, CRIP], sort: CRIP}).rows.map(r => r.name), ["Jo", "Rin"]);
});

test("rows_only_for_the_windows_columns", () => {
  const s = C.ingest(C.empty(), batch([buff(1, 20, CHILL, 1000), buff(2, 20, BLEED, 1000)]));
  assert.deepStrictEqual(C.rows(s, {cols: [CHILL]}).rows.map(r => r.name), ["Rin"]);
});

test("endless_duration_counts_a_stack_not_time", () => {
  const s = C.ingest(C.empty(), batch([buff(1, 20, CHILL, null)]));
  assert.deepStrictEqual(C.rows(s, {cols: [CHILL]}).rows[0].cells, [0]);
  assert.deepStrictEqual(C.rows(s, {show: "Stacks applied", cols: [CHILL]}).rows[0].cells, [1]);
});

test("missed_adds_up", () => {
  const s = C.ingest(C.empty(), batch([], 3));
  C.ingest(s, batch([], 2));
  assert.strictEqual(s.missed, 5);
});

test("fight_steps", () => {
  assert.deepStrictEqual(C.fightStep("idle", {state: "fight"}), {step: "clear", state: "fight"});
  assert.deepStrictEqual(C.fightStep("fight", {state: "fight"}), {step: "count", state: "fight"});
  assert.deepStrictEqual(C.fightStep("fight", {state: "last"}), {step: "hold", state: "last"});
  assert.deepStrictEqual(C.fightStep("last", {state: "fight"}), {step: "clear", state: "fight"});
  assert.deepStrictEqual(C.fightStep("last", {state: "idle", cleared: true}), {step: "clear", state: "idle"});
  assert.deepStrictEqual(C.fightStep("fight", {state: "last", past: 12}), {step: "hold", state: "fight"});
  assert.deepStrictEqual(C.fightStep("fight", null), {step: "hold", state: "fight"});
});

test("clean_cols", () => {
  assert.deepStrictEqual(C.cleanCols([722, "721", 722, 740, "x"]), [722, 721]);
  assert.strictEqual(C.cleanCols("722"), null);
});

test("titles", () => {
  assert.strictEqual(C.title("Damage"), "Condition damage");
  assert.strictEqual(C.title("Stacks applied"), "Condition stacks");
  assert.strictEqual(C.title(undefined), "Conditions applied");
});
