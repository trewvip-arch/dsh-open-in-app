// dsh-open-in-app platform half: installed-application discovery and native
// "open folder with app" launching. Node builtins only (no dsh imports), so
// this module is testable standalone.
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

/** Directorys scanned on macOS for `.app` bundles. */
const MAC_APP_ROOTS = [
	"/Applications",
	"/System/Applications",
	"/System/Applications/Utilities",
];

/** Directorys scanned on Linux for `.desktop` entries. */
export const LINUX_DESKTOP_ROOTS = [
	"/usr/share/applications",
	"/usr/local/share/applications",
];

/**
* Curated whitelist: terminal emulators and popular IDEs/editors the menu
* offers. Every entry carries the canonical display name (also the id passed
* to the opener — the `.app`/`.desktop`/`.exe` name must match it for the
* native open command to find the app), a `category`, and match aliases tested
* (lowercased) against enumerated app names (bundle basename on macOS, exe
* basename on Windows, desktop `Name` on Linux). `exact` aliases only match
* the whole name — reserved for short names that would false-positive as
* substrings (e.g. `code` inside `CodeRunner`).
*/
const WHITELIST = [
	// ── terminal emulators ────────────────────────────────────────────────────
	{ id: "Terminal", category: "terminal", match: ["terminal"] },
	{ id: "iTerm2", category: "terminal", match: ["iterm", "iterm2"] },
	{ id: "Ghostty", category: "terminal", match: ["ghostty"] },
	{ id: "Warp", category: "terminal", match: ["warp"] },
	{ id: "Alacritty", category: "terminal", match: ["alacritty"] },
	{ id: "kitty", category: "terminal", match: ["kitty"] },
	{ id: "WezTerm", category: "terminal", match: ["wezterm", "wez"] },
	{ id: "Hyper", category: "terminal", match: ["hyper"] },
	{ id: "Tabby", category: "terminal", match: ["tabby"] },
	{ id: "Rio", category: "terminal", match: ["rio"] },
	{ id: "Contour", category: "terminal", match: ["contour"] },
	{ id: "Foot", category: "terminal", match: ["foot"] },
	{ id: "Tilix", category: "terminal", match: ["tilix"] },
	{ id: "Terminator", category: "terminal", match: ["terminator"] },
	{ id: "Konsole", category: "terminal", match: ["konsole"] },
	{ id: "GNOME Terminal", category: "terminal", match: ["gnome terminal"] },
	{ id: "xterm", category: "terminal", match: ["xterm"] },
	{ id: "mintty", category: "terminal", match: ["mintty"] },
	{ id: "Windows Terminal", category: "terminal", match: ["windows terminal", "windowsterminal"] },
	{ id: "PowerShell", category: "terminal", match: ["powershell"] },
	{ id: "Cmder", category: "terminal", match: ["cmder"] },
	{ id: "ConEmu", category: "terminal", match: ["conemu"] },
	// ── IDEs & editors ────────────────────────────────────────────────────────
	{ id: "Visual Studio Code", category: "ide", match: ["visual studio code", "vs code", "vscode"], exact: ["code"] },
	{ id: "Cursor", category: "ide", match: ["cursor"] },
	{ id: "Windsurf", category: "ide", match: ["windsurf", "codeium"] },
	{ id: "Zed", category: "ide", match: ["zed"] },
	{ id: "Xcode", category: "ide", match: ["xcode"] },
	{ id: "Android Studio", category: "ide", match: ["android studio", "studio64"] },
	{ id: "IntelliJ IDEA", category: "ide", match: ["intellij", "idea64"] },
	{ id: "PyCharm", category: "ide", match: ["pycharm"] },
	{ id: "WebStorm", category: "ide", match: ["webstorm"] },
	{ id: "GoLand", category: "ide", match: ["goland"] },
	{ id: "CLion", category: "ide", match: ["clion"] },
	{ id: "PhpStorm", category: "ide", match: ["phpstorm"] },
	{ id: "RubyMine", category: "ide", match: ["rubymine"] },
	{ id: "Rider", category: "ide", match: ["rider"] },
	{ id: "DataGrip", category: "ide", match: ["datagrip"] },
	{ id: "DataSpell", category: "ide", match: ["dataspell"] },
	{ id: "RustRover", category: "ide", match: ["rustrover"] },
	{ id: "Fleet", category: "ide", match: ["fleet"] },
	{ id: "Aqua", category: "ide", match: ["aqua"] },
	{ id: "Visual Studio", category: "ide", match: ["visual studio"] },
	{ id: "Eclipse", category: "ide", match: ["eclipse"] },
	{ id: "NetBeans", category: "ide", match: ["netbeans"] },
	{ id: "Sublime Text", category: "ide", match: ["sublime text", "sublime"] },
	{ id: "Nova", category: "ide", match: ["nova"] },
	{ id: "BBEdit", category: "ide", match: ["bbedit"] },
	{ id: "TextMate", category: "ide", match: ["textmate"] },
	{ id: "CodeRunner", category: "ide", match: ["coderunner"] },
	{ id: "MacVim", category: "ide", match: ["macvim", "vim"] },
	{ id: "Neovide", category: "ide", match: ["neovide", "neovim"] },
	{ id: "Emacs", category: "ide", match: ["emacs"] },
	{ id: "Lite XL", category: "ide", match: ["lite xl", "lite-xl"] },
	{ id: "HBuilderX", category: "ide", match: ["hbuilder"] }
];

/**
* Resolve one enumerated app against the whitelist. The enumerated name is
* matched case-insensitively; substring aliases must be distinctive enough to
* avoid false positives, and `exact` aliases compare the whole name.
* @param name - enumerated app name (basename without extension).
* @returns the matching whitelist entry, or `undefined` when not whitelisted.
*/
function whitelistEntryOf(name) {
	const normalized = name.toLowerCase();
	for (const entry of WHITELIST) {
		if (entry.exact !== void 0 && entry.exact.includes(normalized)) return entry;
		if (entry.match.some((alias) => normalized.includes(alias))) return entry;
	}
	return void 0;
}

/**
* Filter an enumerated app list down to the whitelist, mapping each hit to its
* canonical entry while keeping the enumerated id (what the opener accepts:
* bundle name on macOS, exe path on Windows, desktop id on Linux).
*
* The enumerated `source` (bundle/exe/desktop path) is attached as a
* NON-ENUMERABLE property: the icon resolver reads it, but JSON-based
* transports (the Remote src-json codec) never see it.
* @param apps - raw enumerated apps.
* @returns whitelisted entries, terminals first, then IDEs, alphabetical inside each category.
*/
function applyWhitelist(apps) {
	const seen = /* @__PURE__ */ new Set();
	const result = [];
	for (const app of apps) {
		const entry = whitelistEntryOf(app.name);
		if (entry === void 0 || seen.has(entry.id)) continue;
		seen.add(entry.id);
		const mapped = { id: app.id, name: entry.id, category: entry.category, kind: app.kind };
		Object.defineProperty(mapped, "source", { value: app.source, enumerable: false });
		result.push(mapped);
	}
	result.sort((left, right) => {
		if (left.category !== right.category) return left.category === "terminal" ? -1 : 1;
		return left.name.localeCompare(right.name);
	});
	return result;
}


/**
* Run one native command and settle with the host-facing outcome. The child is
* detached so a GUI app outlives this host process; only spawn failures and
* non-zero exits are reported (the `open`/`gtk-launch` families return
* immediately after handing the path to the desktop).
* @param command - executable path or name.
* @param args - command arguments.
* @param signal - optional abort; kills the child when aborted.
* @param env - optional extra environment variables merged over `process.env`.
* @param capture - when true, stdout is piped and returned as `stdout` on success.
* @returns `{ ok, message?, stdout? }` — never throws.
*/
export function runNative(command, args, signal, env, capture) {
	return new Promise((resolve) => {
		let child;
		try {
			child = spawn(command, args, {
				stdio: capture === true ? ["ignore", "pipe", "ignore"] : "ignore",
				detached: process.platform !== "win32",
				shell: process.platform === "win32",
				...(env !== void 0 ? { env: { ...process.env, ...env } } : {})
			});
		} catch (error) {
			resolve({ ok: false, message: error instanceof Error ? error.message : String(error) });
			return;
		}
		if (signal !== void 0 && signal !== null) {
			const onAbort = () => {
				try {
					child.kill();
				} catch {
					/* already gone */
				}
			};
			if (signal.aborted) onAbort();
			else signal.addEventListener("abort", onAbort, { once: true });
			child.on("exit", () => signal.removeEventListener("abort", onAbort));
		}
		let stdout = "";
		if (capture === true) {
			child.stdout.on("data", (chunk) => {
				stdout += chunk;
			});
		}
		let settled = false;
		const settle = (value) => {
			if (settled) return;
			settled = true;
			resolve(value);
		};
		child.on("error", (error) => {
			settle({ ok: false, message: error.message });
		});
		child.on("exit", (code) => {
			if (code === null) {
				settle({ ok: false, message: `"${command}" exited without a status` });
			} else if (code !== 0) {
				settle({ ok: false, message: `"${command}" exited with code ${code}` });
			} else {
				settle(capture === true ? { ok: true, stdout } : { ok: true });
			}
		});
	});
}

/** Sort app entries by display name, stable and case-insensitive. */
function byName(left, right) {
	return left.name.localeCompare(right.name);
}

/** macOS: scan the standard application roots for `.app` bundles. */
async function listMacApps() {
	const roots = [...MAC_APP_ROOTS, join(homedir(), "Applications")];
	const seen = /* @__PURE__ */ new Set();
	const apps = [];
	for (const root of roots) {
		let entries;
		try {
			entries = await readdir(root, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			if (!entry.isDirectory() || !entry.name.endsWith(".app")) continue;
			const appName = entry.name.slice(0, -4);
			if (seen.has(appName)) continue;
			seen.add(appName);
			apps.push({ id: appName, name: appName, kind: "app", source: join(root, entry.name) });
		}
	}
	apps.sort(byName);
	return apps;
}

/** Windows: scan the standard install roots for top-level executables. */
async function listWindowsApps() {
	const roots = [];
	const env = process.env;
	const programFiles = env.ProgramFiles;
	const programFilesX86 = env["ProgramFiles(x86)"];
	const localAppData = env.LOCALAPPDATA;
	if (programFiles !== void 0 && programFiles !== "") roots.push(programFiles);
	if (programFilesX86 !== void 0 && programFilesX86 !== "") roots.push(programFilesX86);
	if (localAppData !== void 0 && localAppData !== "") roots.push(join(localAppData, "Programs"));
	const seen = /* @__PURE__ */ new Set();
	const apps = [];
	for (const root of roots) {
		let entries;
		try {
			entries = await readdir(root, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".exe")) continue;
			const exePath = join(root, entry.name);
			if (seen.has(exePath.toLowerCase())) continue;
			seen.add(exePath.toLowerCase());
			apps.push({ id: exePath, name: entry.name.slice(0, -4), kind: "app", source: exePath });
		}
	}
	apps.sort(byName);
	return apps;
}

/** Read the plain `Name=` value of one freedesktop `.desktop` entry. */
async function readDesktopName(path) {
	try {
		const text = await readFile(path, "utf8");
		for (const line of text.split(/\r?\n/)) {
			if (line.startsWith("Name=")) return line.slice(5).trim();
		}
	} catch {
		/* unreadable entry: skip */
	}
	return null;
}

/** Linux: scan the freedesktop application directories for `.desktop` entries. */
async function listLinuxApps() {
	const roots = [...LINUX_DESKTOP_ROOTS, join(homedir(), ".local/share/applications")];
	const seen = /* @__PURE__ */ new Set();
	const apps = [];
	for (const root of roots) {
		let entries;
		try {
			entries = await readdir(root);
		} catch {
			continue;
		}
		for (const file of entries) {
			if (!file.endsWith(".desktop") || seen.has(file)) continue;
			seen.add(file);
			const desktopPath = join(root, file);
			const appName = await readDesktopName(desktopPath);
			if (appName !== null) apps.push({ id: file, name: appName, kind: "desktop", source: desktopPath });
		}
	}
	apps.sort(byName);
	return apps;
}

/**
* Enumerate applications that can open a folder, then filter down to the
* terminal/IDE whitelist, best-effort per platform.
* @returns `[{ id, name, category, kind }]` — id is what `openWith` accepts.
*/
export async function listInstalledApps() {
	const platform = process.platform;
	let apps;
	if (platform === "darwin") apps = await listMacApps();
	else if (platform === "win32") apps = await listWindowsApps();
	else if (platform === "linux") apps = await listLinuxApps();
	else return [];
	return applyWhitelist(apps);
}

/** macOS: `open -a <app> <path>`; app id is the LaunchServices app name. */
function openWithMac(path, appId, signal) {
	return runNative("open", ["-a", appId, path], signal);
}

/** Windows: `cmd /c start "" <exe> <path>` — the shell `start` helper detaches. */
function openWithWindows(path, appId, signal) {
	return runNative("cmd", ["/c", "start", "", appId, path], signal);
}

/** Linux: `gtk-launch <desktop-id> <path>`, falling back to `xdg-open`. */
async function openWithLinux(path, appId, signal) {
	const launched = await runNative("gtk-launch", [appId, path], signal);
	if (launched.ok) return launched;
	const fallback = await runNative("xdg-open", [path], signal);
	if (fallback.ok) return fallback;
	return { ok: false, message: `gtk-launch: ${launched.message ?? "failed"} (xdg-open: ${fallback.message ?? "failed"})` };
}

/**
* Open one folder path with a specific installed application.
* @param path - absolute folder path.
* @param appId - an id returned by {@link listInstalledApps}.
* @param signal - optional abort signal.
* @returns `{ ok, message? }` — never throws.
*/
export function openPathWithApp(path, appId, signal) {
	const platform = process.platform;
	if (platform === "darwin") return openWithMac(path, appId, signal);
	if (platform === "win32") return openWithWindows(path, appId, signal);
	if (platform === "linux") return openWithLinux(path, appId, signal);
	return Promise.resolve({ ok: false, message: `opening with a chosen app is unsupported on ${platform}` });
}

/**
* Open one folder path with the operating system's default application.
* @param path - absolute folder path.
* @param signal - optional abort signal.
* @returns `{ ok, message? }` — never throws.
*/
export function openPathDefault(path, signal) {
	const platform = process.platform;
	if (platform === "darwin") return runNative("open", [path], signal);
	if (platform === "win32") return runNative("explorer", [path], signal);
	if (platform === "linux") return runNative("xdg-open", [path], signal);
	return Promise.resolve({ ok: false, message: `opening a path is unsupported on ${platform}` });
}

/**
* Preferred editors for the one-click "open in editor" action, most preferred
* first. The first one that is actually installed wins (Codex-style: one click
* lands in your default editor instead of asking).
*/
export const EDITOR_PRIORITY = [
	"Visual Studio Code",
	"Cursor",
	"Windsurf",
	"Zed",
	"IntelliJ IDEA",
	"PyCharm",
	"WebStorm",
	"GoLand",
	"CLion",
	"PhpStorm",
	"RubyMine",
	"Rider",
	"DataGrip",
	"DataSpell",
	"RustRover",
	"Fleet",
	"Aqua",
	"Sublime Text",
	"Nova",
	"Xcode",
	"BBEdit",
	"TextMate",
	"CodeRunner",
	"MacVim",
	"Neovide",
	"Emacs",
	"Lite XL",
	"HBuilderX",
	"Visual Studio",
	"Eclipse",
	"NetBeans"
];

/**
* Resolve the default editor among installed (whitelisted) apps.
* @param apps - whitelisted app entries from {@link listInstalledApps}.
* @returns the matching entry, or `undefined` when no preferred editor is installed.
*/
export function resolveDefaultEditor(apps) {
	for (const preferred of EDITOR_PRIORITY) {
		const app = apps.find((candidate) => candidate.name === preferred);
		if (app !== void 0) return app;
	}
	return void 0;
}

/**
* Open one folder path with the default editor — the most preferred editor
* that is installed, falling back to the system default application when none
* of the preferred editors exist.
* @param path - absolute folder path.
* @param signal - optional abort signal.
* @returns `{ ok, message?, app? }` — `app` names the editor that opened, when known.
*/
export async function openPathWithDefaultEditor(path, signal) {
	const apps = await listInstalledApps();
	const editor = resolveDefaultEditor(apps);
	if (editor !== void 0) {
		const result = await openPathWithApp(path, editor.id, signal);
		return result.ok ? { ok: true, app: editor.name } : result;
	}
	const fallback = await openPathDefault(path, signal);
	return fallback.ok ? { ok: true } : fallback;
}
