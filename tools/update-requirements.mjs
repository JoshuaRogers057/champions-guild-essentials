// Sets every required mod in module.json to the version installed in a Foundry Data folder, so the pack requires
// "this version or newer" and the auto-install links fetch exactly this version.
//
// Run through tools\update-requirements.ps1 (it uses Foundry's own Electron as Node). Arguments:
//   <module.json path> <Foundry Data folder> <Foundry app folder (resources/app)> [--add <module-id> ...]
//   [--recommend <module-id> ...] [--dry-run]
//
// For each `relationships.requires` and `relationships.recommends` entry (and the dnd5e system) it:
//   - reads Data/modules/<id>/module.json
//   - sets compatibility.minimum and .verified to the installed version (socketlib keeps no minimum: its versions
//     start with "v", which Foundry's version compare can't order against a future "1.x")
//   - pins `manifest` to the module.json that sits next to the installed version's download zip on GitHub, and checks
//     that link really serves that version
// It also sets compatibility.verified for Foundry itself from the installed app.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2).filter(a => !/electron|Foundry Virtual Tabletop\.exe$/i.test(a));
const dryRun = args.includes("--dry-run");
const adds = [];
const recommendAdds = [];
for ( let i = 0; i < args.length; i++ ) {
  if ( args[i] === "--add" ) adds.push(args[i + 1]);
  if ( args[i] === "--recommend" ) recommendAdds.push(args[i + 1]);
}
const positional = args.filter((a, i) => !a.startsWith("--") && !["--add", "--recommend"].includes(args[i - 1]));
const [manifestPath, dataPath, appPath] = positional.slice(-3);
if ( !manifestPath || !dataPath || !appPath ) {
  console.error("usage: update-requirements.mjs <module.json> <Data folder> <resources/app folder> [--add id] [--recommend id] [--dry-run]");
  process.exit(1);
}

const readJSON = p => JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, ""));
const manifest = readJSON(manifestPath);
const NO_MINIMUM = new Set(["socketlib"]);

async function pinnedManifest(pkg) {
  if ( !pkg.download ) return null;
  const url = pkg.download.replace(/\/[^/]+$/, "/module.json");
  try {
    const res = await fetch(url, { redirect: "follow" });
    if ( !res.ok ) return { url, error: `HTTP ${res.status}` };
    const remote = await res.json();
    if ( remote.version !== pkg.version ) return { url, error: `serves version ${remote.version}` };
    return { url };
  } catch(err) {
    return { url, error: err.message };
  }
}

const requires = manifest.relationships.requires ??= [];
for ( const id of adds ) {
  if ( !requires.some(r => r.id === id) ) requires.push({ id, type: "module", compatibility: {} });
}
// Recommended mods: Foundry offers them (unticked) when the pack is installed, and the mod check lists them without
// warning about them.
const recommends = manifest.relationships.recommends ??= [];
for ( const id of recommendAdds ) {
  if ( !recommends.some(r => r.id === id) && !requires.some(r => r.id === id) ) {
    recommends.push({ id, type: "module", compatibility: {} });
  }
}

let problems = 0;
for ( const rel of [...requires, ...recommends] ) {
  const file = path.join(dataPath, "modules", rel.id, "module.json");
  if ( !fs.existsSync(file) ) {
    console.log(`!! ${rel.id}: not installed in ${dataPath} - left as is`);
    problems++;
    continue;
  }
  const pkg = readJSON(file);
  const before = rel.compatibility?.verified;
  rel.compatibility = NO_MINIMUM.has(rel.id)
    ? { verified: pkg.version }
    : { minimum: pkg.version, verified: pkg.version };
  const pin = await pinnedManifest(pkg);
  if ( pin?.error ) {
    console.log(`!! ${rel.id} ${pkg.version}: pinned link ${pin.url} failed (${pin.error}); using the mod's own manifest`);
    rel.manifest = pkg.manifest;
    problems++;
  } else if ( pin ) rel.manifest = pin.url;
  rel.reason ??= pkg.title;
  console.log(`${before === pkg.version ? "  " : "->"} ${rel.id.padEnd(28)} ${String(before ?? "-").padEnd(10)} -> ${pkg.version}`);
}

// Order: a mod's own requirements before the mod. Foundry's dependency installer walks this list (and each listed
// mod's requirements) and keeps the FIRST entry it meets for an id. If CGA came first, its link-less "midi-qol >=
// 14.7.0" would send Foundry to the package listing (which offers 14.0.20), fail, and hide our pinned midi-qol link.
const installedDeps = id => {
  const file = path.join(dataPath, "modules", id, "module.json");
  return fs.existsSync(file) ? (readJSON(file).relationships?.requires ?? []).map(r => r.id) : [];
};
const ids = new Set(requires.map(r => r.id));
const ordered = [];
const visit = (rel, seen = new Set()) => {
  if ( ordered.includes(rel) || seen.has(rel.id) ) return;
  seen.add(rel.id);
  for ( const dep of installedDeps(rel.id) ) {
    if ( ids.has(dep) ) visit(requires.find(r => r.id === dep), seen);
  }
  ordered.push(rel);
};
for ( const rel of requires ) visit(rel);
requires.splice(0, requires.length, ...ordered);
console.log(`\nInstall order: ${requires.map(r => r.id).join(", ")}`);
if ( recommends.length ) console.log(`Recommended: ${recommends.map(r => r.id).join(", ")}`);
else delete manifest.relationships.recommends;
console.log("");

for ( const rel of manifest.relationships.systems ?? [] ) {
  const file = path.join(dataPath, "systems", rel.id, "system.json");
  if ( !fs.existsSync(file) ) continue;
  const pkg = readJSON(file);
  console.log(`   system ${rel.id.padEnd(21)} ${String(rel.compatibility?.verified ?? "-").padEnd(10)} -> ${pkg.version}`);
  rel.compatibility = { minimum: pkg.version, verified: pkg.version };
}

const app = readJSON(path.join(appPath, "package.json"));
const core = `${app.release.generation}.${app.release.build}`;
console.log(`   Foundry ${String(manifest.compatibility.verified).padEnd(30)} -> ${core}`);
manifest.compatibility.verified = core;

if ( dryRun ) console.log("\nDry run: module.json not written.");
else {
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`\nWrote ${manifestPath}${problems ? ` (${problems} problem${problems === 1 ? "" : "s"} above)` : ""}.`);
}
