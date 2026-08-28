window.__ModuleLoader__.load({
	id: "dsh-open-in-app",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		let primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		//#region css
		// Pill capsule matching the Session-log header button (see
		// dsh-session-log-export/HeaderAction.module.css): 32px tall, 1px
		// border, 18px radius, transparent fill, hover fill. The split control
		// is one capsule carrying both segments with a hairline divider.
		const css = ".oiaX9_root{box-sizing:border-box;position:relative;height:32px;border:1px solid var(--dsw-alias-border-l2);background:0 0;border-radius:18px;align-items:center;gap:1px;padding:0 6px;display:inline-flex}.oiaX9_button{min-height:26px;color:var(--dsw-alias-label-primary);cursor:pointer;background:0 0;border:0;border-radius:999px;align-items:center;gap:3px;padding:3px 4px;display:inline-flex}.oiaX9_button:hover:not(:disabled),.oiaX9_button:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}.oiaX9_chevron{padding:3px 2px}.oiaX9_divider{width:1px;height:16px;background:var(--dsw-alias-border-l2);flex:none;margin:0 3px}.oiaX9_appIcon{width:14px;height:14px;object-fit:contain;display:block;border-radius:3px}";
		const tagId = "dsh-open-in-app/OpenInAppAction.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-open-in-app";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		const styles = { root: "oiaX9_root", button: "oiaX9_button", chevron: "oiaX9_chevron", divider: "oiaX9_divider", appIcon: "oiaX9_appIcon" };
		//#endregion
		//#region schemas
		/**
		* Minimal strict codecs for the Typert Remote contribution. The client
		* gateway only requires `mode: "strict"`, a type symbol, and a `parse`
		* function — no generated zod bundle needed.
		*/
		const stringSchema = {
			parse(value) {
				if (typeof value !== "string") throw new Error("expected a string");
				return value;
			}
		};
		const openResultSchema = {
			parse(value) {
				if (typeof value !== "object" || value === null || typeof value.ok !== "boolean") throw new Error("invalid open result");
				const result = { ok: value.ok };
				if (value.message !== void 0) {
					if (typeof value.message !== "string") throw new Error("invalid open result message");
					result.message = value.message;
				}
				if (value.app !== void 0) {
					if (typeof value.app !== "string") throw new Error("invalid open result app");
					result.app = value.app;
				}
				return result;
			}
		};
		const appSchema = {
			parse(value) {
				if (typeof value !== "object" || value === null || typeof value.id !== "string" || typeof value.name !== "string") throw new Error("invalid app entry");
				const category = typeof value.category === "string" && (value.category === "terminal" || value.category === "ide") ? value.category : "ide";
				const result = { id: value.id, name: value.name, category };
				if (typeof value.icon === "string" && value.icon.startsWith("data:image/")) result.icon = value.icon;
				return result;
			}
		};
		const appListResultSchema = {
			parse(value) {
				if (typeof value !== "object" || value === null || !Array.isArray(value.apps)) throw new Error("invalid app list result");
				const result = { apps: value.apps.map((entry) => appSchema.parse(entry)) };
				if (typeof value.defaultIcon === "string" && value.defaultIcon.startsWith("data:image/")) result.defaultIcon = value.defaultIcon;
				return result;
			}
		};
		//#endregion
		//#region remote
		/** Typert Remote contribution mounting the host `openInApp` service. */
		const TYPERT_REMOTE = {
			package: "dsh-open-in-app",
			descriptors: [
				{
					id: "dsh-open-in-app#openInApp/listApps",
					service: "openInApp",
					namespace: "openInApp",
					method: "listApps",
					implementation: "listApps",
					invocation: { kind: "direct" },
					parameters: [],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-open-in-app#AppListResult",
						schema: appListResultSchema
					}
				},
				{
					id: "dsh-open-in-app#openInApp/openWith",
					service: "openInApp",
					namespace: "openInApp",
					method: "openWith",
					implementation: "openWith",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "path",
							wire: "path",
							source: "json",
							codec: { mode: "strict", typeSymbol: "dsh-open-in-app#Path", schema: stringSchema }
						},
						{
							name: "appId",
							wire: "appId",
							source: "json",
							codec: { mode: "strict", typeSymbol: "dsh-open-in-app#AppId", schema: stringSchema }
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-open-in-app#OpenResult",
						schema: openResultSchema
					}
				},
				{
					id: "dsh-open-in-app#openInApp/openDefault",
					service: "openInApp",
					namespace: "openInApp",
					method: "openDefault",
					implementation: "openDefault",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "path",
							wire: "path",
							source: "json",
							codec: { mode: "strict", typeSymbol: "dsh-open-in-app#Path", schema: stringSchema }
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-open-in-app#OpenResult",
						schema: openResultSchema
					}
				},
				{
					id: "dsh-open-in-app#openInApp/openDefaultEditor",
					service: "openInApp",
					namespace: "openInApp",
					method: "openDefaultEditor",
					implementation: "openDefaultEditor",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "path",
							wire: "path",
							source: "json",
							codec: { mode: "strict", typeSymbol: "dsh-open-in-app#Path", schema: stringSchema }
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-open-in-app#OpenResult",
						schema: openResultSchema
					}
				}
			]
		};
		//#endregion
		//#region locales
		/** `openInApp` namespace dictionaries (zh is the key-set source of truth). */
		const zh = {
			"trigger.label": "用已安装的应用打开工作区",
			"open.editor": "用默认编辑器打开工作区",
			"open.last": "用 {app} 打开工作区",
			"open.more": "更多打开方式",
			"menu.default": "系统默认应用",
			"menu.last": "最近使用",
			"menu.terminals": "终端应用",
			"menu.ides": "编辑器与 IDE",
			"menu.loading": "正在扫描已安装的应用…",
			"menu.empty": "未找到白名单中的应用",
			"menu.timeout": "等待主机响应超时，请重试",
			"menu.failed": "打开失败：{message}"
		};
		const en = {
			"trigger.label": "Open workspace in an installed app",
			"open.editor": "Open workspace in default editor",
			"open.last": "Open workspace in {app}",
			"open.more": "More open options",
			"menu.default": "System default app",
			"menu.last": "Last used",
			"menu.terminals": "Terminals",
			"menu.ides": "Editors & IDEs",
			"menu.loading": "Scanning installed apps…",
			"menu.empty": "No whitelisted apps found",
			"menu.timeout": "Timed out waiting for the host, please retry",
			"menu.failed": "Failed to open: {message}"
		};
		//#endregion
		//#region OpenInAppAction
		/** How long a host app-list request may take before the menu reports a timeout. */
		const LIST_TIMEOUT_MS = 10000;
		/** localStorage key holding `{ [cwd]: appId }` — the app chosen last for each workspace. */
		const LAST_APP_STORAGE_KEY = "dsh-open-in-app:lastApp";
		/** Read the remembered app for one workspace; null when none or storage is unavailable. */
		const readLastApp = (cwd) => {
			try {
				const raw = window.localStorage.getItem(LAST_APP_STORAGE_KEY);
				if (raw === null) return null;
				const map = JSON.parse(raw);
				return typeof map === "object" && map !== null && typeof map[cwd] === "string" ? map[cwd] : null;
			} catch {
				return null;
			}
		};
		/** Remember the chosen app for one workspace (best-effort). */
		const writeLastApp = (cwd, appId) => {
			try {
				const raw = window.localStorage.getItem(LAST_APP_STORAGE_KEY);
				const map = raw === null ? {} : JSON.parse(raw);
				map[cwd] = appId;
				window.localStorage.setItem(LAST_APP_STORAGE_KEY, JSON.stringify(map));
			} catch {
				/* storage unavailable: the choice is remembered for this render only */
			}
		};
		/**
		* Session-header utility (top-right of the conversation): a Codex-style
		* split control. The primary button opens the current workspace folder in
		* the last app chosen for this workspace (remembered in localStorage,
		* per cwd), falling back to the default editor; the chevron opens the
		* menu with a "Last used" entry, the system default app, terminals, and
		* editors. The app list is fetched lazily from the host on first menu
		* open and cached for the component's lifetime. Every failure path
		* (rejection, timeout, error result) resets the loading state so the
		* menu always shows either the apps, an empty note, or the concrete
		* error — never a wedged spinner.
		* @param props - standard session kit plus the injected remote face.
		* @returns the split control, or null without a workspace.
		*/
		function OpenInAppAction({ sessionId, useSessions, listApps, openWith, openDefault, openDefaultEditor, t }) {
			const cwd = useSessions((state) => state.byId[sessionId]?.cwd);
			const [open, setOpen] = react.useState(false);
			const [list, setList] = react.useState(null);
			const [loading, setLoading] = react.useState(false);
			const [message, setMessage] = react.useState(null);
			const [lastAppId, setLastAppId] = react.useState(null);
			const listRef = react.useRef(null);
			react.useEffect(() => {
				setLastAppId(readLastApp(cwd));
			}, [cwd]);

			/** Render one data-URL icon into the 14px menu-icon slot. */
			const appIcon = (icon) => icon !== void 0
				? react_jsx_runtime.jsx("img", { className: styles.appIcon, src: icon, alt: "", draggable: false })
				: void 0;
			/** The remembered app of this workspace, when still installed. */
			const lastApp = list !== null && lastAppId !== null
				? list.apps.find((app) => app.id === lastAppId) ?? void 0
				: void 0;

			const items = react.useMemo(() => {
				const rows = [];
				// The last app chosen for this workspace, pinned to the top.
				if (lastApp !== void 0) {
					rows.push({ type: "label", id: "last-label", text: t("menu.last") });
					rows.push({ id: `app:${lastApp.id}`, label: lastApp.name, icon: appIcon(lastApp.icon) });
					rows.push({ type: "separator", id: "last-sep" });
				}
				rows.push(
					// The system default app row: its real icon when the host
					// resolved one, the generic folder glyph as fallback.
					{ id: "default", label: t("menu.default"), icon: appIcon(list?.defaultIcon) ?? react_jsx_runtime.jsx(primitives.IconFolderOpenOutline16, { size: 14 }) },
					{ type: "separator", id: "apps-sep" }
				);
				if (loading) rows.push({ type: "label", id: "loading", text: t("menu.loading") });
				else if (list !== null && list.apps.length === 0) rows.push({ type: "label", id: "empty", text: t("menu.empty") });
				else if (list !== null) {
					const terminals = list.apps.filter((app) => app.category === "terminal");
					const ides = list.apps.filter((app) => app.category !== "terminal");
					if (terminals.length > 0) {
						rows.push({ type: "label", id: "terminals", text: t("menu.terminals") });
						for (const app of terminals) rows.push({ id: `app:${app.id}`, label: app.name, icon: appIcon(app.icon) });
					}
					if (ides.length > 0) {
						rows.push({ type: "label", id: "ides", text: t("menu.ides") });
						for (const app of ides) rows.push({ id: `app:${app.id}`, label: app.name, icon: appIcon(app.icon) });
					}
				}
				if (message !== null) rows.push({ type: "label", id: "message", text: message });
				return rows;
			}, [list, lastApp, loading, message, t]);

			/** Surface one app-list outcome exactly once, always clearing loading. */
			const settleApps = (result) => {
				setLoading(false);
				if (result.ok) {
					listRef.current = result.value;
					setList(result.value);
				} else {
					const text = result.error?.message ?? (result.error !== void 0 ? String(result.error) : "unknown error");
					console.error("open-in-app: listing apps failed:", result.error);
					setMessage(text);
				}
			};
			const fetchApps = () => {
				if (listRef.current !== null || loading) return;
				setLoading(true);
				setMessage(null);
				let settled = false;
				const finish = (result) => {
					if (settled) return;
					settled = true;
					settleApps(result);
				};
				listApps().then(finish, (error) => {
					console.error("open-in-app: listApps rejected:", error);
					finish({ ok: false, error: error instanceof Error ? { message: error.message } : { message: String(error) } });
				});
				setTimeout(() => {
					finish({ ok: false, error: { message: t("menu.timeout") } });
				}, LIST_TIMEOUT_MS);
			};
			// Eagerly fetch the installed-app list as soon as the workspace is
			// known, so the app chosen last for this session resolves without
			// opening the menu: the primary button opens with — and shows the
			// icon of — the remembered app right away, instead of every time
			// falling back to the default editor until the chevron is clicked.
			react.useEffect(() => {
				if (cwd === void 0 || cwd === "") return;
				fetchApps();
			}, [cwd]);

			// The no-workspace return sits AFTER every hook so the hook order can
			// never flip between renders (a session whose cwd is not yet known).
			if (cwd === void 0 || cwd === "") return null;

			const openMenu = () => {
				fetchApps();
				setOpen(true);
			};

			/** Surface one open outcome: failures reopen the menu with the error row. */
			const handleResult = (result) => {
				if (result !== null && typeof result === "object" && result.ok === true) return;
				const error = result !== null && typeof result === "object" && result.error !== void 0 ? result.error : result;
				console.error("open-in-app: open failed:", error);
				setMessage(error !== null && typeof error === "object" && error.message !== void 0 ? error.message : String(error));
				setOpen(true);
			};

			/** Primary action: the remembered app when set, else the default editor. */
			const openPrimary = () => {
				if (lastApp !== void 0) {
					openWith(cwd, lastApp.id).then(handleResult, handleResult);
				} else {
					openDefaultEditor(cwd).then(handleResult, handleResult);
				}
			};

			const onSelect = (id) => {
				if (id === "default") {
					setOpen(false);
					openDefault(cwd).then(handleResult, handleResult);
					return;
				}
				if (id.startsWith("app:")) {
					const appId = id.slice(4);
					// Remember the choice per workspace so it is one click away
					// next time (and shown at the top of the menu).
					writeLastApp(cwd, appId);
					setLastAppId(appId);
					setOpen(false);
					openWith(cwd, appId).then(handleResult, handleResult);
				}
			};

			const primaryLabel = lastApp !== void 0 ? t("open.last", { app: lastApp.name }) : t("open.editor");

			return react_jsx_runtime.jsxs("div", {
				className: styles.root,
				children: [
					react_jsx_runtime.jsx(primitives.Tooltip, {
						label: primaryLabel,
						side: "bottom",
						delayMs: 500,
						children: react_jsx_runtime.jsx("button", {
							type: "button",
							className: styles.button,
							"aria-label": primaryLabel,
							onClick: openPrimary,
							children: lastApp !== void 0
								? (appIcon(lastApp.icon) ?? react_jsx_runtime.jsx(primitives.IconFolderOpenOutline16, {}))
								: react_jsx_runtime.jsx(primitives.IconFolderOpenOutline16, {})
						})
					}),
					react_jsx_runtime.jsx("div", {
						className: styles.divider,
						"aria-hidden": true
					}),
					react_jsx_runtime.jsx(primitives.Menu, {
						open,
						onClose: () => {
							setOpen(false);
						},
						items,
						onSelect,
						align: "end",
						dense: true,
						portal: true,
						anchor: react_jsx_runtime.jsx(primitives.Tooltip, {
							label: t("open.more"),
							side: "bottom",
							delayMs: 500,
							children: react_jsx_runtime.jsx("button", {
								type: "button",
								className: `${styles.button} ${styles.chevron}`,
								"aria-label": t("open.more"),
								onClick: openMenu,
								children: react_jsx_runtime.jsx(primitives.IconChevronDownOutline14, {})
							})
						})
					})
				]
			});
		}
		//#endregion
		//#region plugin
		/** Dictionary namespace owned by this plugin. */
		const NS = "openInApp";
		/** Required services: slot registry, locale, and the Typert Remote mount. */
		const inject = ["slots", "locale", "remote"];
		/**
		* Call one method on the mounted `remote.openInApp` namespace. The
		* namespace is a cordis service on the api-gateway's sibling branch, so the
		* proxy cannot resolve it from this fiber without declaring the dotted key
		* — which the loader cannot wait for here, because this very plugin mounts
		* it (a declared inject would deadlock the boot). The documented non-strict
		* store read (`reflect.get(name, false)`) bypasses the inject requirement.
		* @param method - namespace method name.
		* @param args - business arguments.
		* @returns the Remote result, or a contained failure when not mounted.
		*/
		const callNamespace = (ctx, method, args) => {
			const service = ctx.reflect.get("remote.openInApp", false);
			if (service === void 0 || typeof service[method] !== "function") {
				return Promise.resolve({
					ok: false,
					error: { code: "internal", message: `open-in-app: remote method ${method} is unavailable` }
				});
			}
			return service[method](...args);
		};
		/**
		* Client plugin body: mount the host Remote endpoints, register the
		* dictionaries, and add the header-utility entry.
		* @param ctx - client root context.
		*/
		async function apply(ctx) {
			// Mount the contribution in a nested fiber that declares only "remote":
			// declaring "remote.openInApp" on THIS fiber would make the loader wait
			// for a service that only this apply can provide (boot deadlock).
			await ctx.plugin({
				inject: ["remote"],
				apply: (mountCtx) => mountCtx.remote.$mount(TYPERT_REMOTE)
			});
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "open-in-app: dictionaries");
			const injected = () => ({
				listApps: () => callNamespace(ctx, "listApps", []),
				openWith: (path, appId) => callNamespace(ctx, "openWith", [path, appId]),
				openDefault: (path) => callNamespace(ctx, "openDefault", [path]),
				openDefaultEditor: (path) => callNamespace(ctx, "openDefaultEditor", [path])
			});
			ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
				name: "conversation.session.header.utilities",
				id: "open-in-app",
				order: 100,
				locale: NS,
				inject: injected
			}, OpenInAppAction));
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
