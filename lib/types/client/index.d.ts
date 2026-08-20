/**
* dsh-open-in-app client-half types. The browser plugin registers one entry in
* `conversation.session.header.utilities` (the top-right of the chat window)
* and calls the host `openInApp` Remote endpoints.
*/
export interface OpenInAppApp {
	id: string;
	name: string;
	category: "terminal" | "ide";
	kind: "app" | "desktop";
	/** Optional display icon as a `data:image/*` URL (best-effort per platform). */
	icon?: string;
}

export interface OpenInAppResult {
	ok: boolean;
	message?: string;
	app?: string;
}

/** Result of `listApps`: the whitelisted apps plus the default app's icon. */
export interface OpenInAppAppList {
	apps: OpenInAppApp[];
	/** Icon of the system default folder handler (Finder / Explorer / file manager). */
	defaultIcon?: string;
}

/** The injected face the slot owner passes to OpenInAppAction. */
export interface OpenInAppActions {
	listApps(signal?: AbortSignal): Promise<{ ok: true; value: OpenInAppAppList } | { ok: false; error: { code: string; message: string; details: unknown } }>;
	openWith(path: string, appId: string, signal?: AbortSignal): Promise<{ ok: true; value: OpenInAppResult } | { ok: false; error: { code: string; message: string; details: unknown } }>;
	openDefault(path: string, signal?: AbortSignal): Promise<{ ok: true; value: OpenInAppResult } | { ok: false; error: { code: string; message: string; details: unknown } }>;
	openDefaultEditor(path: string, signal?: AbortSignal): Promise<{ ok: true; value: OpenInAppResult } | { ok: false; error: { code: string; message: string; details: unknown } }>;
}
