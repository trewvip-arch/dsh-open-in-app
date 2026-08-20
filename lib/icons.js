// dsh-open-in-app icon half: resolve a display icon for each whitelisted app
// AND for the system default folder handler, handing the web client data
// URLs. Best-effort per platform — a missing or unreadable icon yields no
// icon (the client falls back to a generic glyph), never a failure. Node
// builtins only (no dsh imports), like apps.js.
//
//   macOS   read the bundle's `.icns` and downscale it to 32px with `sips`;
//           bundles without an icns (icons compiled into Assets.car, e.g.
//           Xcode) fall back to a `qlmanage` thumbnail of the bundle itself.
//           The icns named after the app wins over file-type icns (a bundle
//           like Zed.app ships both Zed.icns and Document.icns).
//   Windows `[System.Drawing.Icon]::ExtractAssociatedIcon` via PowerShell
//           (the small embedded exe icon, typically 32px already).
//   Linux   resolve the freedesktop `Icon=` value of the `.desktop` entry:
//           absolute path, hicolor theme sizes (128→16), scalable svg, pixmaps.
//
// The "default app" is the folder handler `openDefault` uses: Finder on
// macOS, File Explorer on Windows, the `xdg-mime` default for `inode/directory`
// on Linux.
//
// Results are cached per source path + mtime so the menu opens are cheap after
// the first scan, and a failed resolution is cached as null (no repeated
// spawns for icon-less apps until the app changes).
import { stat, readdir, readFile, mkdtemp, mkdir, unlink } from "node:fs/promises";
import { tmpdir, homedir } from "node:os";
import { join, extname } from "node:path";
import { listInstalledApps, runNative, LINUX_DESKTOP_ROOTS } from "./apps.js";

/** Largest accepted icon payload; anything bigger is dropped (defensive). */
const MAX_ICON_BYTES = 256 * 1024;

/** Rendered raster size: 2× the 14px menu slot, so the icon stays crisp on retina. */
const ICON_PX = 32;

/** Preferred `.icns` names inside a macOS bundle, most likely first. */
const MAC_ICON_NAMES = ["AppIcon.icns", "Icon.icns", "icon.icns"];

/** hicolor theme sizes tried for a themed Linux icon name, largest first. */
const LINUX_ICON_SIZES = [128, 64, 48, 32, 24, 16];

/** The macOS app `open` uses for folders (LaunchServices has no alternative). */
const MAC_FINDER_APP = "/System/Library/CoreServices/Finder.app";

/** Extension → media type for icon files browsers can render. */
const MIME_BY_EXT = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".svg": "image/svg+xml",
	".ico": "image/x-icon"
};

/** Per-source icon cache: `${source}@${mtimeMs}` → data URL or null. */
const iconCache = /* @__PURE__ */ new Map();

/** xdg-mime desktop id → resolved `.desktop` path (or null), cached. */
const linuxDefaultCache = /* @__PURE__ */ new Map();

/** Lazily-created process-wide temp dir for converted/thumbnail icons. */
let tempDirPromise = null;
function tempDir() {
	if (tempDirPromise === null) {
		tempDirPromise = mkdtemp(join(tmpdir(), "dsh-open-in-app-")).catch((error) => {
			tempDirPromise = null;
			throw error;
		});
	}
	return tempDirPromise;
}

/** One random scratch file name inside the temp dir (collision-safe enough). */
function scratch(prefix) {
	return join(tmpdir(), `dsh-open-in-app-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}.png`);
}

/** Wrap a buffer as a `data:` URL for an extension-derived media type. */
function dataUrlOf(buffer, path) {
	const mime = MIME_BY_EXT[extname(path).toLowerCase()];
	if (mime === void 0 || buffer.length === 0 || buffer.length > MAX_ICON_BYTES) return null;
	return `data:${mime};base64,${buffer.toString("base64")}`;
}

/** Read one icon file best-effort; returns a data URL or null. */
async function readIconFile(path) {
	const buffer = await readFile(path).catch(() => null);
	if (buffer === null) return null;
	return dataUrlOf(buffer, path);
}

/**
* Resolve the `.icns` inside a macOS bundle, or null when there is none.
* Preference order: the icns named after the app itself (a bundle like
* Zed.app ships both `Zed.icns` and `Document.icns` — the document icon sorts
* first but is NOT the app icon), conventional names (`AppIcon.icns` …), any
* icns that is not a document/file-type icon, then the first remaining.
* @param source - the `.app` bundle path.
* @param appName - bundle basename (e.g. "Zed"); matched case-insensitively.
* @returns the icns path, or null.
*/
async function pickMacIcns(source, appName) {
	const resources = join(source, "Contents", "Resources");
	const entries = await readdir(resources).catch(() => null);
	if (entries === null) return null;
	const icns = entries.filter((entry) => entry.toLowerCase().endsWith(".icns")).sort();
	if (icns.length === 0) return null;
	if (appName !== void 0 && appName !== "") {
		const named = icns.find((entry) => entry.slice(0, -5).toLowerCase() === appName.toLowerCase());
		if (named !== void 0) return join(resources, named);
	}
	for (const preferred of MAC_ICON_NAMES) {
		if (icns.includes(preferred)) return join(resources, preferred);
	}
	const branded = icns.find((entry) => !/^(document|file|doc|generic)/i.test(entry));
	if (branded !== void 0) return join(resources, branded);
	return join(resources, icns[0]);
}

/** macOS: downscale a bundle icon to a small PNG (`sips`), qlmanage fallback. */
async function macIconFromSource(source, signal, appName) {
	const icns = await pickMacIcns(source, appName);
	if (icns !== null) {
		const out = scratch("sips");
		const result = await runNative("sips", ["-s", "format", "png", "-z", String(ICON_PX), String(ICON_PX), icns, "--out", out], signal);
		if (result.ok) {
			const icon = await readIconFile(out).catch(() => null);
			await unlink(out).catch(() => { /* not written */ });
			if (icon !== null) return icon;
		} else {
			await unlink(out).catch(() => { /* not written */ });
		}
	}
	// No icns: thumbnail the bundle itself with QuickLook (covers Assets.car
	// icons). The output file name is `<bundle>.png`, so scan the scratch dir.
	const dir = await tempDir().catch(() => null);
	if (dir === null) return null;
	const shotDir = join(dir, `ql-${Date.now().toString(36)}`);
	await mkdir(shotDir).catch(() => null);
	const result = await runNative("qlmanage", ["-t", "-s", String(ICON_PX * 2), "-o", shotDir, source], signal);
	if (!result.ok) return null;
	const shots = await readdir(shotDir).catch(() => []);
	const shot = shots.find((file) => file.toLowerCase().endsWith(".png"));
	if (shot === void 0) return null;
	return readIconFile(join(shotDir, shot));
}

/** macOS: resolve one whitelisted app entry's icon. */
function macIcon(app, signal) {
	return macIconFromSource(app.source, signal, app.id);
}

/** Windows: extract the icon embedded in one exe via PowerShell/System.Drawing. */
async function windowsIconFromSource(source, signal) {
	const out = scratch("ps");
	// -EncodedCommand keeps the script free of cmd/shell quoting hazards.
	const script = [
		"Add-Type -AssemblyName System.Drawing",
		"$Icon = [System.Drawing.Icon]::ExtractAssociatedIcon($env:OIA_ICON_SOURCE)",
		"if ($null -ne $Icon) {",
		"  $Bmp = $Icon.ToBitmap()",
		"  $Bmp.Save($env:OIA_ICON_OUT, [System.Drawing.Imaging.ImageFormat]::Png)",
		"  $Bmp.Dispose()",
		"  $Icon.Dispose()",
		"}"
	].join("; ");
	const encoded = Buffer.from(script, "utf16le").toString("base64");
	const result = await runNative("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded], signal, {
		OIA_ICON_SOURCE: source,
		OIA_ICON_OUT: out
	});
	if (!result.ok) return null;
	const icon = await readIconFile(out).catch(() => null);
	await unlink(out).catch(() => { /* not written */ });
	return icon;
}

/** Windows: resolve one whitelisted app entry's icon. */
function windowsIcon(app, signal) {
	return windowsIconFromSource(app.source, signal);
}

/** Linux: resolve the freedesktop `Icon=` value of one `.desktop` entry. */
async function linuxIconFromDesktop(path) {
	const text = await readFile(path, "utf8").catch(() => null);
	if (text === null) return null;
	const line = text.split(/\r?\n/).find((row) => row.startsWith("Icon="));
	if (line === void 0) return null;
	let name = line.slice(5).trim();
	if (name === "") return null;
	if (name.startsWith("/")) return readIconFile(name);
	// Themed name: strip a `-symbolic` suffix (monochrome variant) and any
	// explicit extension, then walk hicolor sizes, scalable svg, and pixmaps.
	name = name.replace(/-symbolic$/, "").replace(/\.[a-z0-9]+$/i, "");
	const candidates = [];
	for (const root of [join(homedir(), ".local/share/icons"), "/usr/share/icons", "/usr/local/share/icons"]) {
		for (const size of LINUX_ICON_SIZES) {
			candidates.push(join(root, "hicolor", `${size}x${size}`, "apps", `${name}.png`));
		}
		candidates.push(join(root, "hicolor", "scalable", "apps", `${name}.svg`));
	}
	candidates.push(join(homedir(), ".local/share/pixmaps", `${name}.png`));
	candidates.push(join("/usr/share/pixmaps", `${name}.png`));
	for (const candidate of candidates) {
		const icon = await readIconFile(candidate);
		if (icon !== null) return icon;
	}
	return null;
}

/** Linux: resolve one whitelisted app entry's icon. */
function linuxIcon(app) {
	return linuxIconFromDesktop(app.source);
}

/** Linux: locate the `.desktop` entry owning `inode/directory` (file manager). */
async function defaultLinuxDesktop() {
	const result = await runNative("xdg-mime", ["query", "default", "inode/directory"], void 0, void 0, true);
	if (!result.ok) return null;
	const id = (result.stdout ?? "").trim().split(/\s+/)[0];
	if (id === "") return null;
	if (linuxDefaultCache.has(id)) return linuxDefaultCache.get(id);
	const roots = [join(homedir(), ".local/share/applications"), ...LINUX_DESKTOP_ROOTS];
	for (const root of roots) {
		const path = join(root, id);
		const found = await stat(path).then(() => true).catch(() => false);
		if (found) {
			linuxDefaultCache.set(id, path);
			return path;
		}
	}
	linuxDefaultCache.set(id, null);
	return null;
}

/**
* Resolve the icon of the system default folder handler — the app
* `openDefault` hands the folder to: Finder on macOS, File Explorer on
* Windows, the xdg-mime default file manager on Linux. Cached like app icons.
* @param signal - optional abort signal passed to native conversions.
* @returns the `data:image/*` URL, or null when unresolvable.
*/
export async function resolveDefaultAppIcon(signal) {
	const platform = process.platform;
	if (platform === "darwin") {
		return cachedIcon({ source: MAC_FINDER_APP }, () => macIconFromSource(MAC_FINDER_APP, signal, "Finder"));
	}
	if (platform === "win32") {
		const explorer = join(process.env.SystemRoot ?? "C:\\Windows", "explorer.exe");
		return cachedIcon({ source: explorer }, () => windowsIconFromSource(explorer, signal));
	}
	if (platform === "linux") {
		const desktop = await defaultLinuxDesktop();
		if (desktop === null) return null;
		return cachedIcon({ source: desktop }, () => linuxIconFromDesktop(desktop));
	}
	return null;
}

/** Resolve the icon for one whitelisted app entry; null when unresolvable. */
async function iconFor(app, signal) {
	const platform = process.platform;
	if (platform === "darwin" && app.kind === "app") return cachedIcon(app, () => macIcon(app, signal));
	if (platform === "win32" && app.kind === "app") return cachedIcon(app, () => windowsIcon(app, signal));
	if (platform === "linux" && app.kind === "desktop") return cachedIcon(app, () => linuxIcon(app));
	return null;
}

/**
* Resolve one app's icon through the mtime-keyed cache; load failures are
* cached as null so icon-less apps are not re-probed on every menu open.
* @param app - whitelisted app entry (with non-enumerable `source`).
* @param load - platform resolver; must settle, never throw.
* @returns the data URL, or null when unresolvable.
*/
async function cachedIcon(app, load) {
	const info = await stat(app.source).catch(() => null);
	if (info === null) return null;
	const key = `${app.source}@${info.mtimeMs}`;
	const hit = iconCache.get(key);
	if (hit !== void 0) return hit;
	const icon = await load().catch(() => null);
	iconCache.set(key, icon);
	return icon;
}

/**
* Enumerate the whitelisted installed apps and attach a display icon to each
* entry where one can be resolved. The client's app schema treats `icon` as
* optional, so entries without an icon simply render their name only.
* @param signal - optional abort signal passed to native conversions.
* @returns `[{ id, name, category, kind, icon? }]` — icons are `data:image/*` URLs.
*/
export async function listAppsWithIcons(signal) {
	const apps = await listInstalledApps();
	return Promise.all(apps.map(async (app) => {
		const icon = await iconFor(app, signal);
		return icon === null ? app : { ...app, icon };
	}));
}
