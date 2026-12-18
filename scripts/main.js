/**
 * Champions Guild Essentials
 *
 * 1. Mod check: compares every module in module.json `relationships.requires` (plus Foundry and dnd5e) with the
 *    versions the guild tested, and shows the GM what is missing, turned off or too old. The tested version is a
 *    minimum: a newer version is fine and raises no warning.
 * 2. Settings preset: presets/settings.json holds the guild's recommended settings. The first time a world loads a
 *    new preset version, the GM gets a dialog to apply them (nothing is locked; they can change anything after).
 *    Personal (client/user) settings in the preset are filled in once per player, only where the player has never
 *    set them.
 * 3. Capture tool: a GM menu that exports the current world's settings into a preset file for presets/settings.json.
 */

const ID = "champions-guild-essentials";
const TITLE = "Champions Guild Essentials";
const PRESET_PATH = `modules/${ID}/presets/settings.json`;

const { ApplicationV2 } = foundry.applications.api;
const { isNewerVersion, deepClone, objectsEqual, escapeHTML } = foundry.utils;

/** Namespaces the capture tool ticks by default: core, the system, and every mod the pack requires or recommends. */
function isSuggestedNamespace(namespace) {
  if ( namespace === "core" || namespace === game.system.id ) return true;
  const { requires = [], recommends = [] } = game.modules.get(ID).relationships;
  return [...requires, ...recommends].some(r => r.id === namespace);
}

/** Settings that are bookkeeping (migrations, welcome flags, world-specific ids) rather than preferences. */
const BOOKKEEPING = new RegExp([
  "migrat", "version$", "Version$", "firstRun", "welcome", "Shown", "shown", "notifications", "startup",
  "lastSeen", "lastMigrated", "rolesMigrated", "backup", "flag-cleanup", "instanceId", "Id$", "tourProgress",
  "^core\\.(time|moduleConfiguration|compendiumConfiguration|adventureImports|sheetClasses|fogReset|" +
    "collectionSortingModes|tours|performanceMode|combatTrackerConfig\\.lastViewed)$"
].join("|"));

/* -------------------------------------------- */
/*  Small helpers                               */
/* -------------------------------------------- */

const esc = v => escapeHTML(String(v ?? ""));
const isPlainObject = v => v !== null && typeof v === "object" && !Array.isArray(v);
const sameValue = (a, b) => (isPlainObject(a) && isPlainObject(b)) || (Array.isArray(a) && Array.isArray(b))
  ? objectsEqual(a, b) : a === b;

function parseJSON(text) {
  try { return JSON.parse(text); } catch { return text; }
}

/** A setting's default as plain JSON data. */
function plainDefault(cfg) {
  const d = cfg.default;
  if ( d?.toObject instanceof Function ) return d.toObject();
  return d === undefined ? null : deepClone(d);
}

/** The stored Setting document (world/user scope) or raw string (client scope), or undefined when never set. */
function storedRaw(cfg) {
  if ( cfg.scope === "client" ) return window.localStorage.getItem(cfg.id) ?? undefined;
  const user = cfg.scope === "user" ? game.userId : null;
  return game.settings.storage.get("world").getSetting(cfg.id, user)?._source.value ?? undefined;
}

/** A setting's current value as plain JSON data (what is stored, or the default). */
function currentValue(cfg) {
  const raw = storedRaw(cfg);
  return raw === undefined ? plainDefault(cfg) : parseJSON(raw);
}

/**
 * Deep-merge plain objects; arrays and other values replace. (Not foundry.utils.mergeObject: it expands dotted keys,
 * and settings such as dnd5e.packSourceConfiguration use pack ids like "module.pack" as keys.)
 */
function deepMerge(base, over) {
  const out = { ...base };
  for ( const [k, v] of Object.entries(over) ) {
    out[k] = isPlainObject(out[k]) && isPlainObject(v) ? deepMerge(out[k], v) : deepClone(v);
  }
  return out;
}

/** The value a preset entry produces: objects merge into the current value, everything else replaces it. */
function targetValue(current, presetValue) {
  if ( isPlainObject(current) && isPlainObject(presetValue) ) return deepMerge(deepClone(current), presetValue);
  return deepClone(presetValue);
}

function settingLabel(cfg) {
  const name = cfg.name ? game.i18n.localize(cfg.name) : "";
  if ( name && name !== cfg.name ) return name;
  // An untranslated localization key ("PERMISSIONS.Setting") reads worse than the setting id shown under it.
  return looksLikeKey(cfg.name) ? "" : (cfg.name || "");
}

function looksLikeKey(text) {
  return /^[\w-]+(\.[\w-]+)+$/.test(text ?? "");
}

function preview(value, max = 90) {
  if ( value === undefined ) return "(unset)";
  const s = typeof value === "string" ? `"${value}"` : (JSON.stringify(value) ?? String(value));
  return s.length > max ? `${s.slice(0, max)}… (${s.length} chars)` : s;
}

/** Describe the change for one preset entry: "a → b", or "N of M values" for objects. */
function describeChange(current, target) {
  if ( isPlainObject(current) && isPlainObject(target) ) {
    const flat0 = foundry.utils.flattenObject(current);
    const flat1 = foundry.utils.flattenObject(target);
    const keys = Object.keys(flat1).filter(k => !sameValue(flat0[k], flat1[k]));
    if ( !keys.length ) return "already matches";
    const shown = keys.slice(0, 4).map(k => `${k}: ${preview(flat0[k], 20)} → ${preview(flat1[k], 20)}`);
    return `${keys.length} value${keys.length === 1 ? "" : "s"} change: ${shown.join(", ")}${keys.length > 4 ? ", …" : ""}`;
  }
  return `${preview(current, 40)} → ${preview(target, 40)}`;
}

async function reloadPrompt(world) {
  const { SettingsConfig } = foundry.applications.settings;
  return SettingsConfig.reloadConfirm({ world });
}

/* -------------------------------------------- */
/*  Mod check                                   */
/* -------------------------------------------- */

const STATUS = {
  ok:       { level: "ok",    icon: "fa-circle-check",         text: "OK" },
  between:  { level: "ok",    icon: "fa-circle-check",         text: "OK (older than tested, still allowed)" },
  newer:    { level: "ok",    icon: "fa-circle-check",         text: "OK (newer than tested)" },
  inactive: { level: "warn",  icon: "fa-power-off",            text: "Installed but turned off in this world" },
  old:      { level: "error", icon: "fa-circle-xmark",         text: "Older than required" },
  toonew:   { level: "error", icon: "fa-circle-xmark",         text: "Too new for this world's dnd5e version" },
  missing:  { level: "error", icon: "fa-circle-xmark",         text: "Not installed" },
  // Recommended mods: shown for information, never counted as a problem.
  recMissing:  { level: "info", icon: "fa-circle-info",   text: "Recommended, not installed" },
  recInactive: { level: "info", icon: "fa-power-off",     text: "Recommended, turned off in this world" },
  recOld:      { level: "info", icon: "fa-circle-info",   text: "Recommended, older than tested" }
};

const isProblem = row => row.level === "warn" || row.level === "error";

function versionState(installed, { minimum, verified, maximum } = {}) {
  if ( !installed ) return "missing";
  if ( minimum && isNewerVersion(minimum, installed) ) return "old";
  if ( maximum && isNewerVersion(installed, maximum) ) return "toonew";
  if ( verified && isNewerVersion(installed, verified) ) return "newer";
  if ( verified && isNewerVersion(verified, installed) ) return "between";
  return "ok";
}

/**
 * Check Foundry, the system and every required module.
 * @returns {object[]} rows: {id, title, installed, tested, minimum, manifest, state, active}
 */
export function checkMods() {
  const self = game.modules.get(ID);
  const rows = [];

  // Foundry core: shown for reference; the manifest's own compatibility already blocks versions that are too old.
  const coreTested = self.compatibility?.verified;
  const coreVersion = game.release.version;
  rows.push({
    id: "core", title: "Foundry VTT", kind: "core", installed: coreVersion, tested: coreTested, active: true,
    state: coreTested && isNewerVersion(coreVersion, coreTested) ? "newer" : "ok"
  });

  for ( const rel of self.relationships.systems ?? [] ) {
    const installed = game.system.id === rel.id ? game.system.version : null;
    rows.push({
      id: rel.id, title: game.system.id === rel.id ? game.system.title : rel.id, kind: "system", installed,
      tested: rel.compatibility?.verified, minimum: rel.compatibility?.minimum, active: !!installed,
      state: installed ? versionState(installed, rel.compatibility) : "missing"
    });
  }

  for ( const rel of self.relationships.requires ?? [] ) {
    if ( (rel.type ?? "module") !== "module" ) continue;
    const mod = game.modules.get(rel.id);
    const compat = { ...(rel.compatibility ?? {}), manifest: rel.manifest };
    let state = versionState(mod?.version, compat);
    if ( mod && !mod.active && STATUS[state].level !== "error" ) state = "inactive";
    rows.push({
      id: rel.id, title: mod?.title ?? rel.id, kind: "module", installed: mod?.version ?? null, active: !!mod?.active,
      tested: compat.verified, minimum: compat.minimum, maximum: compat.maximum, manifest: compat.manifest,
      reason: rel.reason, state
    });
  }

  for ( const rel of self.relationships.recommends ?? [] ) {
    if ( (rel.type ?? "module") !== "module" ) continue;
    const mod = game.modules.get(rel.id);
    const compat = rel.compatibility ?? {};
    let state = versionState(mod?.version, compat);
    if ( state === "missing" ) state = "recMissing";
    else if ( state === "old" || state === "toonew" ) state = "recOld";
    else if ( !mod.active ) state = "recInactive";
    rows.push({
      id: rel.id, title: mod?.title ?? rel.id, kind: "module", recommended: true, installed: mod?.version ?? null,
      active: !!mod?.active, tested: compat.verified, minimum: compat.minimum, manifest: rel.manifest,
      reason: rel.reason, state
    });
  }
  return rows.map(r => ({ ...r, ...STATUS[r.state] }));
}

function problemSignature(rows) {
  return rows.filter(isProblem).map(r => `${r.id}:${r.state}:${r.installed}`).join("|");
}

class StatusApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${ID}-status`,
    classes: ["cge-app"],
    window: { title: `${TITLE}: Mod Check`, icon: "fa-solid fa-list-check", resizable: true },
    position: { width: 780, height: 640 },
    actions: {
      copy: StatusApp.onCopy,
      enable: StatusApp.onEnable,
      enableAll: StatusApp.onEnableAll,
      dismiss: StatusApp.onDismiss,
      recheck: StatusApp.onRecheck
    }
  };

  async _renderHTML() {
    const rows = checkMods();
    const problems = rows.filter(isProblem);
    const inactive = rows.filter(r => r.state === "inactive");
    const firstRecommended = rows.find(r => r.recommended);
    const body = rows.map(r => {
      let action = "";
      if ( r.state === "inactive" || r.state === "recInactive" ) {
        action = `<button type="button" data-action="enable" data-id="${esc(r.id)}"><i class="fa-solid fa-power-off"></i> Turn on</button>`;
      } else if ( r.manifest && r.level !== "ok" ) {
        action = `<button type="button" data-action="copy" data-url="${esc(r.manifest)}" data-tooltip="${esc(r.manifest)}">
          <i class="fa-solid fa-copy"></i> Copy install link</button>`;
      }
      const need = r.minimum && r.minimum !== r.tested && !r.recommended
        ? `<div class="cge-sub">needs ${esc(r.minimum)}+</div>` : "";
      const heading = r === firstRecommended
        ? `<tr class="cge-section"><th colspan="5">Recommended (optional: the guild uses these, but nothing needs them)</th></tr>`
        : "";
      return `${heading}<tr class="cge-${r.level}">
        <td><strong>${esc(r.title)}</strong>${r.reason ? `<div class="cge-sub">${esc(r.reason)}</div>` : ""}</td>
        <td>${esc(r.installed ?? "—")}</td>
        <td>${esc(r.tested ?? "—")}${need}</td>
        <td><i class="fa-solid ${r.icon}"></i> ${esc(r.text)}</td>
        <td class="cge-action">${action}</td>
      </tr>`;
    }).join("");

    const summary = problems.length
      ? `<p class="cge-summary cge-warn"><i class="fa-solid fa-triangle-exclamation"></i>
          ${problems.length} item${problems.length === 1 ? " needs" : "s need"} a look.</p>`
      : `<p class="cge-summary cge-ok"><i class="fa-solid fa-circle-check"></i>
          Every mod is at the version the guild tested, or newer.</p>`;

    return `
      ${summary}
      <div class="cge-scroll">
        <table class="cge-table">
          <thead><tr><th>Mod</th><th>Installed</th><th>Tested</th><th>Status</th><th></th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      <details class="cge-help">
        <summary>How do I get the tested version of a mod?</summary>
        <ol>
          <li>Click <em>Copy install link</em> next to the mod.</li>
          <li>Return to Setup, open <em>Add-on Modules</em>, and uninstall that mod.</li>
          <li>Click <em>Install Module</em>, paste the link into <em>Manifest URL</em> at the bottom, and click <em>Install</em>.</li>
        </ol>
        <p>The tested version is the lowest one the pack accepts. A newer version is fine: keep it unless something
          breaks, and let the guild know if it does.</p>
      </details>
      <footer class="cge-footer">
        ${inactive.length > 1 ? `<button type="button" data-action="enableAll"><i class="fa-solid fa-power-off"></i> Turn on all (${inactive.length})</button>` : ""}
        <button type="button" data-action="recheck"><i class="fa-solid fa-rotate"></i> Check again</button>
        ${problems.length ? `<button type="button" data-action="dismiss"><i class="fa-solid fa-bell-slash"></i> Don't show on load until something changes</button>` : ""}
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  static async onCopy(_event, target) {
    await game.clipboard.copyPlainText(target.dataset.url);
    ui.notifications.info("Install link copied. Paste it into Install Module → Manifest URL on the Setup screen.");
  }

  static async onEnable(_event, target) {
    await enableModules([target.dataset.id]);
  }

  static async onEnableAll() {
    await enableModules(checkMods().filter(r => r.state === "inactive").map(r => r.id));
  }

  static async onDismiss() {
    await game.settings.set(ID, "statusDismissed", problemSignature(checkMods()));
    ui.notifications.info("The mod check will stay quiet until something changes. Open it any time from the module settings.");
    this.close();
  }

  static onRecheck() {
    this.render();
  }
}

async function enableModules(ids) {
  if ( !ids.length ) return;
  const config = deepClone(game.settings.get("core", "moduleConfiguration"));
  for ( const id of ids ) config[id] = true;
  await game.settings.set("core", "moduleConfiguration", config);
  ui.notifications.info(`Turned on: ${ids.map(id => game.modules.get(id)?.title ?? id).join(", ")}. Reload to start them.`);
  await reloadPrompt(true);
}

/* -------------------------------------------- */
/*  Settings preset                             */
/* -------------------------------------------- */

async function loadPreset() {
  try {
    const response = await fetch(`${PRESET_PATH}?v=${game.modules.get(ID).version}`, { cache: "no-store" });
    if ( !response.ok ) return null;
    return await response.json();
  } catch(err) {
    console.warn(`${TITLE} | Could not read ${PRESET_PATH}`, err);
    return null;
  }
}

/** Compare a preset with this world. */
function presetRows(preset) {
  return (preset?.settings ?? []).map(entry => {
    const cfg = game.settings.settings.get(entry.key);
    const savedName = looksLikeKey(entry.name) ? "" : (entry.name ?? "");
    if ( !cfg ) {
      return { key: entry.key, label: savedName, available: false, scope: entry.scope ?? "world",
        change: "skipped: that mod isn't active in this world" };
    }
    const current = currentValue(cfg);
    const target = targetValue(current, entry.value);
    const differs = !sameValue(current, target);
    return {
      key: entry.key, cfg, label: settingLabel(cfg) || savedName, available: true, scope: cfg.scope,
      current, target, differs, change: differs ? describeChange(current, target) : "already matches"
    };
  });
}

async function applyRows(rows) {
  let applied = 0;
  let reload = false;
  const failed = [];
  for ( const row of rows ) {
    try {
      await game.settings.set(row.cfg.namespace, row.cfg.key, row.target);
      applied++;
      if ( row.cfg.requiresReload || row.cfg.namespace === "midi-qol" ) reload = true;
    } catch(err) {
      console.error(`${TITLE} | Could not set ${row.key}`, err);
      failed.push(row.key);
    }
  }
  return { applied, reload, failed };
}

class PresetApp extends ApplicationV2 {
  constructor({ preset = null, firstRun = false, ...options } = {}) {
    super(options);
    this.preset = preset;
    this.firstRun = firstRun;
    this.selected = null;
  }

  static DEFAULT_OPTIONS = {
    id: `${ID}-preset`,
    classes: ["cge-app"],
    window: { title: `${TITLE}: Recommended Settings`, icon: "fa-solid fa-sliders", resizable: true },
    position: { width: 860, height: 640 },
    actions: {
      apply: PresetApp.onApply,
      later: PresetApp.onLater,
      never: PresetApp.onNever,
      loadFile: PresetApp.onLoadFile,
      toggleAll: PresetApp.onToggleAll
    }
  };

  async _prepareContext() {
    this.preset ??= await loadPreset();
    return {};
  }

  async _renderHTML() {
    const preset = this.preset;
    const rows = presetRows(preset);
    this.rows = rows;
    this.selected ??= new Set(rows.filter(r => r.available && r.differs).map(r => r.key));

    const info = preset?.captured
      ? `<p class="cge-sub">Preset "${esc(preset.name ?? "Champions Guild")}" version ${esc(preset.version)}, captured from
          ${esc(preset.captured.world ?? "a world")} on ${esc(preset.captured.date ?? "?")}
          (Foundry ${esc(preset.captured.foundry ?? "?")}, dnd5e ${esc(preset.captured.dnd5e ?? "?")}).</p>`
      : "";

    if ( !rows.length ) {
      return `<p>This version of ${TITLE} doesn't include any recommended settings yet.</p>${info}
        <footer class="cge-footer">
          <button type="button" data-action="loadFile"><i class="fa-solid fa-file-import"></i> Load a preset file…</button>
        </footer>`;
    }

    const body = rows.map(r => {
      const checked = this.selected.has(r.key) ? "checked" : "";
      const disabled = r.available && r.differs ? "" : "disabled";
      const scope = r.scope === "world" ? "World" : r.scope === "user" ? "Yours (user)" : "Yours (this browser)";
      return `<tr class="${r.available ? (r.differs ? "" : "cge-muted") : "cge-muted"}">
        <td><input type="checkbox" name="${esc(r.key)}" ${checked} ${disabled}></td>
        <td><strong>${esc(r.label || r.key)}</strong><div class="cge-sub">${r.label ? esc(r.key) : ""}</div></td>
        <td>${scope}</td>
        <td class="cge-change">${esc(r.change)}</td>
      </tr>`;
    }).join("");

    const intro = this.firstRun
      ? `<p>The guild recommends these settings. Pick the ones to use in this world; nothing is locked, so you can
          change any of them afterwards in the normal settings windows.</p>`
      : `<p>Re-apply any of the guild's recommended settings. Rows that already match are greyed out.</p>`;

    return `${intro}${info}
      <p class="cge-sub">Settings marked "Yours" are personal: each player gets them automatically the first time they
        load a world with this preset, unless they already chose their own. Ticking them here only changes yours.</p>
      <div class="cge-scroll">
        <table class="cge-table">
          <thead><tr><th><a data-action="toggleAll" data-tooltip="Tick or untick everything"><i class="fa-solid fa-check-double"></i></a></th>
            <th>Setting</th><th>Applies to</th><th>Change</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      <footer class="cge-footer">
        <button type="button" data-action="apply" class="cge-primary"><i class="fa-solid fa-check"></i> Apply selected</button>
        ${this.firstRun ? `<button type="button" data-action="later"><i class="fa-solid fa-clock"></i> Ask me next time</button>
          <button type="button" data-action="never"><i class="fa-solid fa-xmark"></i> Don't use these</button>` : ""}
        <button type="button" data-action="loadFile"><i class="fa-solid fa-file-import"></i> Load a preset file…</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelectorAll("input[type=checkbox]").forEach(box => box.addEventListener("change", () => {
      if ( box.checked ) this.selected.add(box.name);
      else this.selected.delete(box.name);
    }));
  }

  async markHandled() {
    if ( this.preset?.version && this.preset.fromModule !== false ) {
      await game.settings.set(ID, "presetVersion", Number(this.preset.version) || 0);
    }
  }

  static async onApply() {
    const rows = this.rows.filter(r => r.available && r.differs && this.selected.has(r.key));
    if ( !rows.length ) {
      ui.notifications.warn("Nothing selected to apply.");
      return;
    }
    const { applied, reload, failed } = await applyRows(rows);
    await this.markHandled();
    if ( failed.length ) ui.notifications.error(`${TITLE}: could not apply ${failed.join(", ")} (see console).`);
    ui.notifications.info(`${TITLE}: applied ${applied} setting${applied === 1 ? "" : "s"}.`);
    this.close();
    if ( reload ) await reloadPrompt(true);
  }

  static onLater() {
    this.close();
  }

  static async onNever() {
    await this.markHandled();
    ui.notifications.info("OK. You can still apply them later from the module settings.");
    this.close();
  }

  static onToggleAll() {
    const selectable = this.rows.filter(r => r.available && r.differs).map(r => r.key);
    const all = selectable.every(k => this.selected.has(k));
    this.selected = new Set(all ? [] : selectable);
    this.render();
  }

  static onLoadFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if ( !file ) return;
      try {
        const data = JSON.parse(await foundry.utils.readTextFromFile(file));
        if ( !Array.isArray(data.settings) ) throw new Error("no settings list");
        // A file loaded by hand is a test: applying it doesn't mark the module's own preset as handled.
        this.preset = { ...data, fromModule: false };
        this.selected = null;
        this.render();
      } catch(err) {
        ui.notifications.error(`That file isn't a ${TITLE} preset (${err.message}).`);
      }
    });
    input.click();
  }
}

/** Fill in personal (client/user) preset settings the player has never set. Runs once per preset version. */
async function applyPersonalPresets(preset) {
  const version = Number(preset?.version) || 0;
  if ( !version || game.settings.get(ID, "personalPresetVersion") >= version ) return;
  const rows = presetRows(preset).filter(r => r.available && r.scope !== "world" && r.differs
    && storedRaw(r.cfg) === undefined);
  const { applied, reload } = await applyRows(rows);
  await game.settings.set(ID, "personalPresetVersion", version);
  if ( applied ) {
    ui.notifications.info(`${TITLE}: set ${applied} of your personal settings to the guild defaults.`);
    if ( reload ) await reloadPrompt(false);
  }
}

/* -------------------------------------------- */
/*  Capture tool                                */
/* -------------------------------------------- */

function captureCandidates() {
  const out = [];
  for ( const cfg of game.settings.settings.values() ) {
    if ( cfg.namespace === ID ) continue;
    const raw = storedRaw(cfg);
    if ( raw === undefined ) continue;
    const value = parseJSON(raw);
    const changed = !sameValue(value, plainDefault(cfg));
    out.push({
      key: cfg.id, cfg, namespace: cfg.namespace, scope: cfg.scope, label: settingLabel(cfg), value, changed,
      bookkeeping: BOOKKEEPING.test(cfg.id),
      suggested: changed && isSuggestedNamespace(cfg.namespace) && !BOOKKEEPING.test(cfg.id)
    });
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

class CaptureApp extends ApplicationV2 {
  constructor(options) {
    super(options);
    this.filter = "suggested";
    this.selected = null;
    this.version = null;
  }

  static DEFAULT_OPTIONS = {
    id: `${ID}-capture`,
    classes: ["cge-app"],
    window: { title: `${TITLE}: Capture Settings Preset`, icon: "fa-solid fa-camera", resizable: true },
    position: { width: 900, height: 700 },
    actions: {
      exportPreset: CaptureApp.onExport,
      selectShown: CaptureApp.onSelectShown,
      clearShown: CaptureApp.onClearShown
    }
  };

  async _prepareContext() {
    if ( this.version === null ) {
      const current = await loadPreset();
      this.version = (Number(current?.version) || 0) + 1;
    }
    return {};
  }

  visibleRows() {
    return this.rows.filter(r => {
      if ( this.filter === "suggested" ) return isSuggestedNamespace(r.namespace) && !r.bookkeeping;
      if ( this.filter === "changed" ) return r.changed && !r.bookkeeping;
      if ( this.filter === "selected" ) return this.selected.has(r.key);
      if ( this.filter === "all" ) return true;
      return r.namespace === this.filter;
    });
  }

  async _renderHTML() {
    this.rows = captureCandidates();
    this.selected ??= new Set(this.rows.filter(r => r.suggested).map(r => r.key));
    const namespaces = [...new Set(this.rows.map(r => r.namespace))].sort();
    const options = [
      ["suggested", "Core, dnd5e and the pack's mods"], ["changed", "Everything changed from default"],
      ["selected", `Only ticked (${this.selected.size})`], ["all", "Everything stored"],
      ...namespaces.map(n => [n, game.modules.get(n)?.title ?? (n === "core" ? "Core" : n === game.system.id ? game.system.title : n)])
    ].map(([v, l]) => `<option value="${esc(v)}" ${v === this.filter ? "selected" : ""}>${esc(l)}</option>`).join("");

    const body = this.visibleRows().map(r => `
      <tr class="${r.changed ? "" : "cge-muted"}">
        <td><input type="checkbox" name="${esc(r.key)}" ${this.selected.has(r.key) ? "checked" : ""}></td>
        <td><strong>${esc(r.label || r.key)}</strong><div class="cge-sub">${r.label ? esc(r.key) : ""}${r.bookkeeping ? " · bookkeeping" : ""}</div></td>
        <td>${esc(r.scope)}</td>
        <td class="cge-change">${esc(preview(r.value, 120))}${r.changed ? "" : " <em>(default)</em>"}</td>
      </tr>`).join("");

    return `
      <p>Tick the settings to ship as the guild's recommendations, then export. Put the exported file in the module as
        <code>presets/settings.json</code> and release. Worlds get the new preset offered once, because its version
        number goes up.</p>
      <p class="cge-sub">Only settings this world has actually stored are listed. Greyed rows still hold their default
        value. "Personal" scopes (client/user) are your own values and become each new player's starting values.</p>
      <div class="cge-toolbar">
        <label>Show <select name="filter">${options}</select></label>
        <button type="button" data-action="selectShown"><i class="fa-solid fa-square-check"></i> Tick shown</button>
        <button type="button" data-action="clearShown"><i class="fa-regular fa-square"></i> Untick shown</button>
      </div>
      <div class="cge-scroll">
        <table class="cge-table">
          <thead><tr><th></th><th>Setting</th><th>Scope</th><th>Current value</th></tr></thead>
          <tbody>${body || `<tr><td colspan="4"><em>Nothing to show for this filter.</em></td></tr>`}</tbody>
        </table>
      </div>
      <footer class="cge-footer">
        <label>Preset version <input type="number" name="version" min="1" step="1" value="${esc(this.version)}"></label>
        <button type="button" data-action="exportPreset" class="cge-primary"><i class="fa-solid fa-download"></i>
          Export ${this.selected.size} setting${this.selected.size === 1 ? "" : "s"}</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelector("select[name=filter]")?.addEventListener("change", ev => {
      this.filter = ev.currentTarget.value;
      this.render();
    });
    content.querySelector("input[name=version]")?.addEventListener("change", ev => {
      this.version = Math.max(1, Math.floor(Number(ev.currentTarget.value) || 1));
    });
    content.querySelectorAll("tbody input[type=checkbox]").forEach(box => box.addEventListener("change", () => {
      if ( box.checked ) this.selected.add(box.name);
      else this.selected.delete(box.name);
      const btn = content.querySelector("[data-action=exportPreset]");
      if ( btn ) btn.lastChild.textContent = ` Export ${this.selected.size} setting${this.selected.size === 1 ? "" : "s"}`;
    }));
  }

  static onSelectShown() {
    for ( const r of this.visibleRows() ) this.selected.add(r.key);
    this.render();
  }

  static onClearShown() {
    for ( const r of this.visibleRows() ) this.selected.delete(r.key);
    this.render();
  }

  static onExport() {
    const rows = this.rows.filter(r => this.selected.has(r.key));
    if ( !rows.length ) {
      ui.notifications.warn("Tick at least one setting first.");
      return;
    }
    const preset = {
      name: "Champions Guild recommended settings",
      version: this.version,
      captured: {
        world: game.world.title,
        date: new Date().toLocaleDateString("en-CA"),
        foundry: game.release.version,
        dnd5e: game.system.version,
        modules: Object.fromEntries(
          [...new Set(rows.map(r => r.namespace))].filter(n => game.modules.has(n)).map(n => [n, game.modules.get(n).version])
        )
      },
      settings: rows.map(r => ({ key: r.key, scope: r.scope, name: r.label || undefined, value: r.value }))
    };
    foundry.utils.saveDataToFile(JSON.stringify(preset, null, 2), "application/json", "settings.json");
    ui.notifications.info(`Exported ${rows.length} settings as settings.json (preset version ${this.version}).`);
  }
}

/* -------------------------------------------- */
/*  Registration                                */
/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(ID, "showStatusOnLoad", {
    name: "Show the mod check when something is wrong",
    hint: "When a GM loads the world and a required mod is missing, turned off or too old, open the mod check window. Newer versions are fine.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(ID, "statusDismissed", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(ID, "presetVersion", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.register(ID, "personalPresetVersion", { scope: "client", config: false, type: Number, default: 0 });

  game.settings.registerMenu(ID, "status", {
    name: "Mod check", label: "Check mods", icon: "fa-solid fa-list-check", restricted: true, type: StatusApp,
    hint: "Compare this world's mods with the versions the Champions Guild tested."
  });
  game.settings.registerMenu(ID, "preset", {
    name: "Recommended settings", label: "Apply settings", icon: "fa-solid fa-sliders", restricted: true, type: PresetApp,
    hint: "Apply the guild's recommended settings (core, dnd5e and the pack's mods) to this world."
  });
  game.settings.registerMenu(ID, "capture", {
    name: "Capture a preset", label: "Capture settings", icon: "fa-solid fa-camera", restricted: true, type: CaptureApp,
    hint: "For the pack maintainer: export this world's settings as a new presets/settings.json."
  });

  game.modules.get(ID).api = {
    checkMods,
    openModCheck: () => new StatusApp().render({ force: true }),
    openPreset: () => new PresetApp().render({ force: true }),
    openCapture: () => new CaptureApp().render({ force: true }),
    loadPreset
  };
});

Hooks.once("ready", async () => {
  const preset = await loadPreset();
  try {
    await applyPersonalPresets(preset);
  } catch(err) {
    console.error(`${TITLE} | Personal preset failed`, err);
  }

  // Only one GM (the active one) gets the pop-ups.
  if ( !game.user.isGM || (game.users.activeGM && !game.users.activeGM.isSelf) ) return;

  const rows = checkMods();
  const signature = problemSignature(rows);
  if ( !signature ) console.log(`${TITLE} | All mods are at the tested versions or newer.`);
  else {
    console.warn(`${TITLE} | Mod check:`, rows.filter(isProblem).map(r => `${r.title}: ${r.text}`));
    if ( game.settings.get(ID, "showStatusOnLoad") && (signature !== game.settings.get(ID, "statusDismissed")) ) {
      new StatusApp().render({ force: true });
    }
  }

  try {
    const version = Number(preset?.version) || 0;
    if ( version > game.settings.get(ID, "presetVersion") ) {
      const pending = presetRows(preset).filter(r => r.available && r.differs);
      if ( pending.length ) new PresetApp({ preset, firstRun: true }).render({ force: true });
      else await game.settings.set(ID, "presetVersion", version);
    }
  } catch(err) {
    console.error(`${TITLE} | Could not check the settings preset`, err);
  }
});
