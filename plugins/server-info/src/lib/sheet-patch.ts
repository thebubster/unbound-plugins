import { patcher } from '@unbound-app/api';

import { findRenderTarget, getElementName, isElementNode } from '~/lib/elements';

// UNKNOWN: a component may render any node.
type RenderFunction = ((...args: never[]) => unknown) & { displayName?: string };
// UNKNOWN: an action sheet may render any node.
type SheetVisitor = (result: unknown) => void;
type SheetModule = Record<string, unknown>;

export type SheetHost = {
	// UNKNOWN: Discord passes the key untyped; the patch checks it is a string.
	openLazy: (sheet?: Promise<SheetModule | undefined>, key?: unknown, props?: unknown) => void;
	hideActionSheet: (key: string) => void;
};

const MAX_DEPTH = 15;

// The server sheet draws its row group inside this section, which renders after the sheet itself.
const SHEET_SECTIONS = new Set(['GuildActionSheetSecondaryActions']);

/**
 * @description Calls `visit` on the render of each action sheet Discord opens through `openLazy` that `wants` the key, and on the wrapper components rendering after it, since the row group can sit several components deep.
 * @param host Discord's action sheet module.
 * @param wants Decides from the sheet's key and props whether to visit it.
 * @param visit Changes one rendered level in place.
 */
export function patchOpenedSheets(
	host: SheetHost,
	wants: (key: string, props: unknown) => boolean,
	visit: SheetVisitor,
): void {
	const patchedOwners = new WeakSet<object>();
	const wrappers = new WeakMap<RenderFunction, RenderFunction>();
	const wrapped = new WeakSet<RenderFunction>();

	function wrap(type: RenderFunction, depth: number): RenderFunction {
		let wrapper = wrappers.get(type);

		if (!wrapper) {
			wrapper = (...args) => render(type(...args), depth + 1);
			wrapper.displayName = type.displayName ?? type.name;
			wrappers.set(type, wrapper);
			wrapped.add(wrapper);
		}

		return wrapper;
	}

	// UNKNOWN: an action sheet may render any node.
	function follow(element: unknown, depth: number) {
		if (!isElementNode(element) || Array.isArray(element)) return;

		if (typeof element.type === 'function') {
			if (!wrapped.has(element.type as RenderFunction)) {
				element.type = wrap(element.type as RenderFunction, depth);
			}

			return;
		}

		const target = findRenderTarget(element as Record<string, unknown>, 'type');

		if (!target || patchedOwners.has(target.holder)) return;

		patchedOwners.add(target.holder);
		patcher.after(target.holder, target.key, ({ result }) => render(result, depth + 1));
	}

	// UNKNOWN: an action sheet may render any node.
	function followSections(node: unknown, depth: number) {
		if (depth >= MAX_DEPTH || !isElementNode(node)) return;

		if (Array.isArray(node)) {
			for (const child of node) followSections(child, depth + 1);

			return;
		}

		if (SHEET_SECTIONS.has(getElementName(node) ?? '')) follow(node, depth);

		followSections(node.props?.children, depth + 1);
	}

	// UNKNOWN: an action sheet may render any node.
	function render(result: unknown, depth: number = 0): unknown {
		visit(result);

		if (depth >= MAX_DEPTH || !isElementNode(result) || Array.isArray(result)) return result;

		follow(result, depth);
		followSections(result.props?.children, depth + 1);

		return result;
	}

	const patchedModules = new WeakSet<SheetModule>();

	patcher.before(host as never, 'openLazy' as never, ((context: {
		args: [Promise<SheetModule | undefined> | undefined, unknown, unknown];
	}) => {
		const [sheet, key, props] = context.args;

		if (typeof key !== 'string' || !sheet?.then || !props || !wants(key, props)) return;

		// Discord surfaces a sheet that fails to load; the plugin only skips patching it.
		sheet
			.then((module) => {
				if (!module || patchedModules.has(module)) return;

				patchedModules.add(module);

				const target = findRenderTarget(module);

				if (!target) return;

				patcher.after(target.holder, target.key, ({ result }) => render(result));
			})
			.catch(() => undefined);
	}) as never);
}
