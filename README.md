# Champions Guild Essentials

One install for the Champions Guild server mod list, for **Foundry 14.370 or newer** (The Forge included) with **dnd5e 6.1.2
or newer**. dnd5e 6.0 is no longer supported.

## Installing

In Foundry's Setup screen: **Add-on Modules → Install Module**, paste this into **Manifest URL** and click **Install**:

```
https://github.com/JoshuaRogers057/champions-guild-essentials/releases/latest/download/module.json
```

Foundry then lists every required mod you don't have yet. Choose the automatic install and it fetches each one **at the
version the guild tested**. Then open your world, go to **Manage Modules**, and turn on Champions Guild Essentials.
Foundry offers to turn on all of its required mods at the same time.

### Required mods

| Mod | Tested version |
| --- | --- |
| Champions Guild Automation | 0.60.7 |
| Coven's Automation Toolkit | 1.0.0 |
| Midi QOL | 14.7.4 |
| Dynamic effects using Active Effects (DAE) | 14.6.13 |
| Session Stats - Champions Guild | 0.10.0 |
| Carousel Combat Tracker | 5.1.0 |
| Dice Tray | 4.0.7 |
| Tidy 5e Sheets | 15.2.0 |
| Token Action HUD Core | 2.1.2 |
| Token Action HUD D&D 5e | 2.2.0 |
| Automated Conditions 5e | 14.612.5.2 |
| Automated Masteries 5e | 14.610.2 |
| Hurry Up! Combat Timer | 4.0.0 |
| libWrapper | 1.13.5.1 |
| socketlib | v1.1.4 |

Each mod must be **this version or newer**. If one you already had is older, Foundry won't
turn on Champions Guild Essentials until you update it: use **Update All** in Add-on Modules. libWrapper and socketlib
are listed because the other mods need them, and Foundry doesn't install a dependency's own dependencies.

### Recommended mods

The guild uses these too, but nothing needs them and nothing breaks without them. Foundry offers them as optional
when you install the pack; install the ones you want.

| Mod | Tested version |
| --- | --- |
| Break Time | 14.01 |
| Dice So Nice! | 6.4.6 |
| Nice more Dice | 1.4.2 |
| About Time | 14.0.1 |
| Health Estimate | 36.2.3 |
| Image Hover | 3.2 |
| Monk's TokenBar | 14.01 |

## In the world

* **Mod check.** When a GM loads the world and something is off, a window lists each mod with its installed and tested
  version: missing, turned off in this world (one click turns it on) or too old. Newer than tested is fine and raises
  no warning. "Copy install link"
  copies a link that installs exactly the tested version. The recommended mods are listed underneath for reference and
  never trigger the window. Open it any time from **Configure Settings → Champions Guild Essentials → Check mods**.
* **Recommended settings.** The first time a world loads a new settings preset, the GM gets a list of the guild's
  recommended settings (core, dnd5e, midi-qol, DAE, Dice So Nice!, Hurry Up! and Monk's TokenBar) with what each would
  change, and picks which to apply. Settings for a mod the world doesn't have turned on are skipped. Nothing is locked;
  change anything afterwards as usual. Personal settings in the preset (per-player or per-browser) are filled
  in once for each player, only where they never chose their own. Re-open it from **Apply settings**.

## For the maintainer

* **Capture a preset:** in a world set up the way the guild wants, open **Configure Settings → Champions Guild
  Essentials → Capture settings**. Tick the settings to ship (it pre-ticks changed core and dnd5e settings, and those of
  every required or recommended mod; leave out one-time flags and saved state such as CAT's source lists, which
  Champions Guild Automation sets itself), and export. Save the file as `presets/settings.json`. Use **Apply settings → Load a preset file…** in a test world to
  try it before releasing. Each export bumps the preset version, so worlds are offered the new preset once.
* **Bump the required versions** after updating mods in your own Foundry and testing:
  `.\tools\update-requirements.ps1` (add `-DryRun` to preview, `-Add <module-id>` to require another installed mod,
  `-Recommend <module-id>` to recommend one).
  It sets each mod's minimum (required and recommended) to your installed version and pins the auto-install link to
  that exact release where the mod's downloads allow it.
* **Release:** add a `## x.y.z` section to `CHANGELOG.md`, then `.\tools\release.ps1 -Version x.y.z`.
