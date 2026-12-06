// Writes dev/preview-*.html: the real pages with a stand-in SDK and a sample WvW fight, for checking
// the look and taking store screenshots outside the game. Needs the axidps checkout beside this
// repo for the icons. `node dev/preview.js`, then open the files.
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const ICONS = "../../axidps/node_modules/gw2-class-icons";
const FILES = {722: "chilled", 721: "crippled", 727: "immobile", 26766: "slow", 742: "weakness", 720: "blind", 791: "fear",
  27705: "taunt", 738: "vulnerability", 736: "bleeding", 737: "burning", 19426: "torment", 723: "poison", 861: "confusion"};
const PROF_COLOURS = {1: "#72c1d9", 2: "#ff9c4d", 3: "#d09c59", 4: "#8cdc82", 5: "#c08f95", 6: "#f68a87", 7: "#b679d5", 8: "#52a76f", 9: "#d16e5a"};

const stub = (win, settings) => `<script>
const H = {};
window.axidps = {on(t, f) { (H[t] = H[t] || []).push(f); },
  ready(f) { setTimeout(() => { f({plugin: "darkharasho.conditions", window: ${JSON.stringify(win)}, api: 1}); feed(); }, 0); },
  events: ["fight", "combat", "game"], esc: s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]),
  fmt: n => n >= 1e6 ? (n / 1e6).toFixed(2) + "m" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(Math.round(n)),
  specIcon: s => "${ICONS}/wiki/svg/" + encodeURIComponent(s) + ".svg",
  buffIcon: id => { const f = ${JSON.stringify(FILES)}[id]; return f ? "${ICONS}/conditions/svg/" + f + ".svg" : ""; },
  profColor: p => (${JSON.stringify(PROF_COLOURS)})[p],
  fightStatus: () => ({text: "1:42", live: true}), emptyText: () => "No fight yet.",
  send() {}, settings: {get: () => SETTINGS, set(o) { SETTINGS = o; emit("settings", o); }},
  window: {setTitle(t) { document.title = t; document.getElementById("tb").textContent = t; }, setStatus() {}}};
let SETTINGS = ${JSON.stringify(settings)};
const emit = (t, v) => (H[t] || []).forEach(f => f(v));
function feed() {
  const sq = [["Rin Ashfall", 1, "Firebrand", true], ["Jo", 8, "Scourge"], ["Kael", 2, "Spellbreaker"], ["Mira", 6, "Tempest"],
    ["Tov", 8, "Harbinger"], ["Ash", 3, "Holosmith"], ["Bex", 4, "Druid"], ["Cal", 7, "Chronomancer"]];
  const ag = {};
  sq.forEach(([n, prof, spec, me], i) => ag[i + 1] = {kind: "squad", name: n, account: ":" + n + "." + (i + 1), prof, spec, me: !!me});
  ag[50] = {kind: "npc", name: "Juvenile Wolf", master: 7};
  for (let i = 0; i < 6; i++) ag[20 + i] = {kind: "player", team: 5, prof: 1 + i, spec: "Berserker"};
  const ev = []; let seq = 0;
  const add = (src, skill, n, dur, value) => { for (let k = 0; k < n; k++) {
    ev.push({seq: ++seq, t: seq, type: "buff", src, dst: 20 + (k % 6), skill, duration: dur});
    if (value) ev.push({seq: ++seq, t: seq, type: "condi", src, dst: 20 + (k % 6), skill, value, relayed: src !== 1});
  } };
  add(2, 722, 14, 2000); add(2, 742, 22, 3000, 0); add(2, 736, 30, 4000, 180); add(2, 19426, 18, 3000, 260);
  add(5, 722, 9, 2500); add(5, 727, 4, 1000); add(5, 736, 26, 4000, 160); add(5, 723, 12, 3000, 120);
  add(1, 727, 6, 1500); add(1, 737, 20, 3000, 410);
  add(3, 721, 10, 3000); add(3, 727, 5, 2000); add(3, 26766, 3, 2000);
  add(4, 722, 8, 2000); add(4, 737, 15, 3000);
  add(6, 720, 7, 2000); add(6, 737, 12, 3000);
  add(50, 721, 6, 2000); add(7, 742, 5, 3000); add(8, 26766, 11, 2500); add(8, 861, 9, 5000);
  emit("settings", SETTINGS);
  emit("look", {rows: 10});
  emit("game", {mode: "wvw", combat: true});
  emit("fight", {state: "fight", cleared: false, past: null});
  emit("combat", {events: ev, agents: ag, skills: {}, missed: 0});
}
</script>`;
const theme = `:root{--bg:#1b1f27;--bar:#232833;--raise:#2a303b;--line:#3a4150;--line-hi:#5a6476;--text:#d8dde6;--title:#fff;--dim:#8b93a3;--faint:#5d6574;--accent:#e0a040;--bad:#e05a5a;--good:#6cc070;--r:4px;--rs:3px;--bw:1px;--rh:24px;--text-scale:1}
  body{background:var(--bg);color:var(--text);font:13px sans-serif;margin:0;display:inline-block}
  #tb{background:var(--bar);color:var(--title);font-weight:600;padding:5px 8px}`;
function page(src, out, win, settings) {
  let html = fs.readFileSync(path.join(dir, src), "utf8");
  html = html.replace('<script src="/_sdk/axidps.js"></script>', stub(win, settings)).replace('src="counts.js"', 'src="../counts.js"');
  html = html.replace("<style>", `<style>${theme}`).replace('<div id="out">', '<div id="tb"></div><div id="out">');
  fs.writeFileSync(path.join(__dirname, out), html);
  console.log("wrote dev/" + out);
}
page("table.html", "preview-applied.html", "conditions-1", {show: "Seconds applied"});
page("table.html", "preview-damage.html", "conditions-2", {show: "Damage"});
page("columns.html", "preview-columns.html", "columns", {});
