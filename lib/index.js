// dsh-open-in-app host half: a Typert Remote service (`openInApp`) that the
// web client calls to enumerate installed applications and open the current
// workspace folder with one of them.
//
// Deliberately dependency-free: the service is a plain object provided through
// the Cordis context (`ctx.reflect.provide`), the Remote endpoints are
// registered as strict Typert invocations with pass-through `src-json` codecs
// (`ctx.typert.register`), and the `typertRemote` binding the Gateway checks is
// a plain property. No `@deepseek-ai/*` imports means the package resolves
// anywhere the loader can reach it, including a pnpm `link:` install outside
// the profile workspace.
import { openPathDefault, openPathWithApp, openPathWithDefaultEditor } from "./apps.js";
import { listAppsWithIcons, resolveDefaultAppIcon } from "./icons.js";

const name = "open-in-app";
const inject = ["typert"];

/** One Typert invocation descriptor for a direct service method. */
function invocation(id, method, parameters) {
	return {
		id,
		service: "openInApp",
		namespace: "openInApp",
		method,
		implementation: method,
		invocation: { kind: "direct" },
		parameters: parameters.map((parameter) => ({
			name: parameter,
			wire: parameter,
			source: "json",
			codec: { mode: "src-json" }
		})),
		cancellation: { parameter: "signal" },
		result: { mode: "src-json" }
	};
}

/**
* Build the Remote service object. The Gateway's source-mode discovery is not
* used; the endpoints come from the strict invocations registered in
* {@link apply}, so the only contract here is the `typertRemote` binding shape.
* @returns the service object with the Gateway-visible binding.
*/
function createOpenInAppService() {
	const service = {
		/** List installed applications (with display icons) plus the system default app's icon. */
		async listApps(signal) {
			const [apps, defaultIcon] = await Promise.all([
				listAppsWithIcons(signal),
				resolveDefaultAppIcon(signal)
			]);
			return { apps, ...(defaultIcon !== null ? { defaultIcon } : {}) };
		},
		/** Open one folder path with a specific installed application. */
		async openWith(path, appId, signal) {
			if (typeof path !== "string" || typeof appId !== "string") return { ok: false, message: "path and appId must be strings" };
			return openPathWithApp(path, appId, signal);
		},
		/** Open one folder path with the operating system's default application. */
		async openDefault(path, signal) {
			if (typeof path !== "string") return { ok: false, message: "path must be a string" };
			return openPathDefault(path, signal);
		},
		/** Open one folder path with the default editor (most preferred installed editor, else system default). */
		async openDefaultEditor(path, signal) {
			if (typeof path !== "string") return { ok: false, message: "path must be a string" };
			return openPathWithDefaultEditor(path, signal);
		}
	};
	Object.defineProperty(service, "typertRemote", {
		value: Object.freeze({
			service,
			serviceKey: "openInApp",
			namespace: "openInApp"
		}),
		enumerable: false
	});
	return service;
}

/**
* Plugin body: register the Remote service and its strict endpoint
* definitions on this fiber. The loader entry is `open-in-app` (see
* cordis.patch.yml); the client half ships via `exports["./client"]` and the
* `dsh.client` declaration.
* @param ctx - Host plugin context.
*/
function apply(ctx) {
	const service = createOpenInAppService();
	ctx.reflect.provide("openInApp", service);
	ctx.typert.register({
		package: "dsh-open-in-app",
		face: "host",
		model: { services: [], events: [], objects: [] },
		schemas: [],
		invocations: [
			invocation("dsh-open-in-app#openInApp/listApps", "listApps", []),
			invocation("dsh-open-in-app#openInApp/openWith", "openWith", ["path", "appId"]),
			invocation("dsh-open-in-app#openInApp/openDefault", "openDefault", ["path"]),
			invocation("dsh-open-in-app#openInApp/openDefaultEditor", "openDefaultEditor", ["path"])
		]
	});
}

export { apply, inject, name };
