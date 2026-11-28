# Changelog

## 1.0.2

- Requires **Champions Guild Automation 0.48.1** or newer (was 0.47.0). That version keeps saving throws condensed
  onto the spell's card.
- A mod that is **newer than the tested version** is now simply OK: no warning, and the mod check no longer opens for
  it. The tested version is a minimum. Only missing, turned-off and too-old mods are flagged.
- Recommended settings preset **version 2**, so GMs are offered it once more. Changes from version 1:
  - midi-qol *Chat card summaries* is now **Always** (was Never), so saves are listed on the card that forced them.
  - midi-qol *Preferred GM* is no longer in the preset. Version 1 carried the reference world's own GM id, which
    means nothing in another world (midi-qol ignores an id it doesn't know, so nothing broke).

## 1.0.1

- Fixed: installing the pack didn't offer to install Midi QOL and DAE automatically. Foundry keeps the first entry it
  meets for each required mod, and Champions Guild Automation (listed first) requires them without an install link, so
  Foundry looked them up in its package listing, got old versions (14.0.x) and gave up. Required mods are now listed
  base-first (socketlib, libWrapper, DAE, Midi QOL, CAT, then the rest), so the pinned tested versions are used.
- `tools/update-requirements.ps1` now keeps that order automatically.

## 1.0.0

- First release. Requires the Champions Guild mod list at the tested versions (or newer): Champions Guild Automation
  0.47.0, Coven's Automation Toolkit 0.1.10, Midi QOL 14.7.1, DAE 14.6.10, Session Stats - Champions Guild 0.9.2,
  Carousel Combat Tracker 5.0.5, Dice Tray 4.0.7, Tidy 5e Sheets 15.0.1, Token Action HUD Core 2.1.2 and D&D 5e 2.2.0,
  libWrapper 1.13.5.1 and socketlib v1.1.4, on Foundry 14 with dnd5e 6.1.2. Installing the pack offers to install any
  that are missing, at exactly those versions.
- Mod check window for GMs (missing, turned off, too old, newer than tested; copy a pinned install link; turn mods on).
- Recommended settings preset (version 1): 53 midi-qol, dnd5e and core world settings from the guild's reference world,
  offered to the GM the first time a world loads it, with a capture tool to build future presets.
