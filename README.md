# Conditions

An [axidps](https://dps.axi.link) plugin: a table of your squad by condition. It shows who is
putting out the chill, cripple and immobilize, and how much, or how much damage each condition
did.

## Windows

- **Conditions** (two of them): one row per squad mate and one column per condition, with a Total
  row. Click a column's icon to sort by it. Each window's **Show** setting picks what a cell counts:
  - **Seconds applied**: how many seconds of the condition the player and their pets put on
    enemies, as the game reported them when applied.
  - **Stacks applied**: how many times they applied it.
  - **Damage**: the damage the condition did. Exact for you and for squad mates sharing over
    axidps's relay; the game doesn't report anyone else's condition damage, so their row shows
    `–` and is dimmed.

  The first window starts on Seconds applied with Chilled, Crippled, Immobile, Slow, Weakness and
  Blinded (soft CC). The second starts on Damage with Bleeding, Burning, Torment, Poisoned and
  Confusion. Its title follows what it shows: "Conditions applied", "Condition stacks" or
  "Condition damage".
- **Conditions — Columns** (a hub page): pick each table's columns from the game's 14
  conditions. Changes show straight away.

Both tables start set to **Only in WvW**; switch that off on a window's page to use them in PvE.
Each table's page also has **Rows before scroll** and **Compact rows** (AxiDPS 1.7.19 or later).

## What counts

- Applications and damage by squad mates, their pets, minions and clones, on anyone outside the
  squad. In WvW only enemy players count, so conditions on guards, siege and gates are left out.
  Elsewhere bosses and adds count too.
- Numbers start over with each new fight on the meter, and after Clear fight. While the hub's
  fight picker shows an older fight, the tables say they only show live fights.
- Like the meter, the plugin sees what the game reports near you; squad mates far away are
  undercounted.

## Permissions

- **combat** (needs verification): the live combat events, for the condition applications and
  condition damage ticks.
- **fight-live** (needs verification): when fights start and end, as they happen, so the tables
  reset with the meter and match the combat events. Needs axidps 1.5.0 or later.
- **game**: whether you're in WvW, for which targets count.

No network access.
