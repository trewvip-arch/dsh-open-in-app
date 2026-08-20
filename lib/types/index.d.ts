/**
* dsh-open-in-app host-half types. The plugin registers one Typert Remote
* service (`openInApp`) exposed to the web client; the client half is
* `./client` (see package.json exports and the `dsh.client` declaration).
*/
export interface OpenInAppApp {
	/** Stable id accepted by `openWith` (app name on macOS, exe path on Windows, desktop-file id on Linux). */
	id: string;
	/** Display name. */
	name: string;
	/** Whitelist category: terminal emulator or IDE/editor. */
	category: "terminal" | "ide";
	/** Entry kind: `app` bundle/exe or `desktop` entry. */
	kind: "app" | "desktop";
	/** Optional display icon as a `data:image/*` URL (best-effort per platform). */
	icon?: string;
}

export interface OpenInAppResult {
	/** Whether the folder was handed to the chosen application. */
	ok: boolean;
	/** Failure detail when `ok` is false. */
	message?: string;
	/** Name of the app that opened the folder (the default-editor action reports it). */
	app?: string;
}

/** Result of `listApps`: the whitelisted apps plus the default app's icon. */
export interface OpenInAppAppList {
	apps: OpenInAppApp[];
	/** Icon of the system default folder handler (Finder / Explorer / file manager). */
	defaultIcon?: string;
}

/** The Remote service face the web client calls (registered as `openInApp`). */
export interface OpenInAppService {
	listApps(signal?: AbortSignal): Promise<OpenInAppAppList>;
	openWith(path: string, appId: string, signal?: AbortSignal): Promise<OpenInAppResult>;
	openDefault(path: string, signal?: AbortSignal): Promise<OpenInAppResult>;
	openDefaultEditor(path: string, signal?: AbortSignal): Promise<OpenInAppResult>;
}
