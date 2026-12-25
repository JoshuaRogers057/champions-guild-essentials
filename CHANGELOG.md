# Changelog

## 1.3.5

- Requires **Champions Guild Automation 0.60.7** and **Session Stats 0.10.0**. Together they add **Prepare Session**: connect
  your world to the Champions Guild website once, pick your quest, and its accepted characters are imported with the
  consumables each player chose, made playable without clicking through Mass Apply. Players are asked which character is
  theirs when they join, and starting or ending the session from Foundry sets the Discord names and the voice room.
  Update both in Add-on Modules.

## 1.3.4

- Requires **Champions Guild Automation 0.59.0** (the bug sweep: click-to-teleport, Wall of Fire placement, Tactical
  Mind button, Soulknife Psionic Power, Moon Wild Shape and more). Update it in Add-on Modules, then Mass Apply each
  character in CAT.

## 1.3.3

- Raises the minimum versions to what the guild now runs: **Champions Guild Automation 0.58.9**, **Coven's Automation
  Toolkit 1.0.0**, **Midi QOL 14.7.4**, **DAE 14.6.13**, **Session Stats 0.9.5**, **Carousel Combat Tracker 5.1.0**,
  **Tidy 5e Sheets 15.2.0** and **dnd5e 6.1.2**. Use **Update All** in Add-on Modules if Foundry won't turn the pack on.

## 1.3.2

- Settings preset 5: midi-qol spends players' resources and uses on its own, but no longer picks the spell slot for
  them, so players can upcast. (Preset 3 had it spend spell slots too.) Worlds are offered the new preset once.

## 1.3.1

- Settings preset 4: Dice So Nice! is turned off during combat, so fights aren't slowed down by 3D dice. Worlds are
  offered the new preset once; it's skipped where Dice So Nice! isn't turned on.

## 1.3.0

- Now requires **Automated Conditions 5e** (14.612.5.2), **Automated Masteries 5e** (14.610.2) and **Hurry Up! Combat
  Timer** (4.0.0).
- Recommends **Break Time**, **Dice So Nice!**, **Nice more Dice**, **About Time**, **Health Estimate**, **Image Hover**
  and **Monk's TokenBar**. Foundry offers them as optional when you install the pack, and the mod check lists them
  underneath the required mods without ever warning about them.
- Settings preset 3, from A House Divided: midi-qol now spends players' resources, uses and spell slots without asking
  (and the GM's resources and uses), and warns when an incapacitated creature tries to act; DAE deletes expired
  effects; Hurry Up! gives 90 seconds a turn; Monk's TokenBar hides offline players, skips the XP dialog and level-up
  whispers, and doesn't offer to turn enemies into loot. Worlds are offered the new preset once.
- The capture tool pre-ticks the settings of every required and recommended mod, not just midi-qol, dnd5e and core.

## 1.2.3

- Requires **Champions Guild Automation 0.58.0** (nothing changes a character until Mass Apply, fewer chat messages,
  only Champions Guild automations, Grave Ground squares, 900 lb haversack, Healer).

## 1.2.2

- Requires **Champions Guild Automation 0.57.0** (Spirit Guardians and the other enemy zones, Grave Ground, Goggles of Night,
  magic bags, website shields and Ioun Stones).

## 1.2.1

- Requires **Champions Guild Automation 0.56.0** (conditions and Dodge affect rolls, Help for familiars).

## 1.2.0

- Needs **Foundry 14.370 or newer and dnd5e 6.1 or newer**. dnd5e 6.0 is no longer supported.
- Requires **Champions Guild Automation 0.55.0**.

## 1.1.2

- Requires **Champions Guild Automation 0.54.0**. Version 0.53.0 broke importing characters from the website; 0.54.0 fixes it
  and repairs characters imported in between.

## 1.1.1

- Requires **Champions Guild Automation 0.53.0**: 2024 content only, and repairs items that were linked to 2014 spells.

## 1.1.0

- **Works on two sets of versions** (see the README): Foundry 14.370 or 14.371 with dnd5e 6.1.2 and the newest mods, or
  Foundry 14.370 with dnd5e 6.0.6 and the mods made for it. The Forge currently stops at 14.370, which runs either one.
- The mod check knows which versions belong with the world's dnd5e. A mod that's too new for it is flagged, with a link to
  the version that fits.
- Requires **Champions Guild Automation 0.52.0** (was 0.48.1), the first version made for both.
- New installs get **Coven's Automation Toolkit 0.1.11**; 0.1.10 is still fine.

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
