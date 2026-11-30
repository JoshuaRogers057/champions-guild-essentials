# Champions Guild Essentials

One install for the Champions Guild server mod list. It works on two sets of versions:

| | Newest | Older (dnd5e 6.0) |
| --- | --- | --- |
| Foundry | 14.370 or 14.371 | 14.370 |
| dnd5e | 6.1.2 | 6.0.6 |
| Midi QOL | 14.7.1 | 14.6.8 to 14.6.15 |
| DAE | 14.6.10 | 14.6.7 or newer |
| Coven's Automation Toolkit | 0.1.10 or 0.1.11 | 0.1.8 |
| Tidy 5e Sheets | 15.0.1 | 14.4.x |

A new install gets the newest set. The Forge currently stops at Foundry 14.370, which runs either one. Already on dnd5e
6.0? Keep your mods; the mod check knows which versions belong with it. Don't mix the two columns.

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
| Champions Guild Automation | 0.54.0 |
| Coven's Automation Toolkit | 0.1.11 |
| Midi QOL | 14.7.1 |
| Dynamic effects using Active Effects (DAE) | 14.6.10 |
| Session Stats - Champions Guild | 0.9.2 |
| Carousel Combat Tracker | 5.0.5 |
| Dice Tray | 4.0.7 |
| Tidy 5e Sheets | 15.0.1 |
| Token Action HUD Core | 2.1.2 |
| Token Action HUD D&D 5e | 2.2.0 |
| libWrapper | 1.13.5.1 |
| socketlib | v1.1.4 |

Each mod must be **this version or newer** (the table above lists what dnd5e 6.0 worlds need instead). If one you already had is older, Foundry won't
turn on Champions Guild Essentials until you update it: use **Update All** in Add-on Modules. libWrapper and socketlib
are listed because the other mods need them, and Foundry doesn't install a dependency's own dependencies.

## In the world

* **Mod check.** When a GM loads the world and something is off, a window lists each mod with its installed and tested
  version: missing, turned off in this world (one click turns it on) or too old. Newer than tested is fine and raises
  no warning. "Copy install link"
  copies a link that installs exactly the tested version. Open it any time from **Configure Settings → Champions Guild
  Essentials → Check mods**.
* **Recommended settings.** The first time a world loads a new settings preset, the GM gets a list of the guild's
  recommended settings (mostly midi-qol, dnd5e and core) with what each would change, and picks which to apply. Nothing
  is locked; change anything afterwards as usual. Personal settings in the preset (per-player or per-browser) are filled
  in once for each player, only where they never chose their own. Re-open it from **Apply settings**.

## For the maintainer

* **Capture a preset:** in a world set up the way the guild wants, open **Configure Settings → Champions Guild
  Essentials → Capture settings**. Tick the settings to ship (it pre-ticks changed midi-qol, dnd5e and core settings),
  and export. Save the file as `presets/settings.json`. Use **Apply settings → Load a preset file…** in a test world to
  try it before releasing. Each export bumps the preset version, so worlds are offered the new preset once.
* **Bump the required versions** after updating mods in your own Foundry and testing:
  `.\tools\update-requirements.ps1` (add `-DryRun` to preview, `-Add <module-id>` to require another installed mod).
  It sets each mod's minimum to your installed version and pins the auto-install link to that exact release.
* **Release:** add a `## x.y.z` section to `CHANGELOG.md`, then `.\tools\release.ps1 -Version x.y.z`.
