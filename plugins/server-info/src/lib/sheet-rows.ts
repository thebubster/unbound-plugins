import { BottomSheets } from '@unbound-app/api/metro/components';
import { assets } from '@unbound-app/api';
import { createElement, Fragment, type ComponentType, type ReactNode } from 'react';

import {
	findElement,
	getElementName,
	isElementNode,
	type ElementNode,
} from '~/lib/elements';

type GroupComponent = ComponentType<{ hasIcons?: boolean; children?: ReactNode }>;

export type SheetRowSpec = {
	key: string;
	label: string;
	icon: string;
	onPress: () => void;
};

const SECTION_KEY = 'server-info-sheet-rows';
const MAX_DEPTH = 15;

function isRow(value: unknown): value is ElementNode {
	return (
		isElementNode(value) &&
		isElementNode(value.props) &&
		typeof value.props.label === 'string' &&
		typeof value.props.onPress === 'function'
	);
}

// Newer Discord builds render the group without a name, so it is known by its labelled rows.
function isRowGroup(value: unknown): value is ElementNode {
	if (!isElementNode(value) || Array.isArray(value)) return false;

	if (getElementName(value) === 'ActionSheetRowGroup') return true;

	const children = value.props?.children;

	return (
		typeof value.props?.hasIcons === 'boolean' &&
		Array.isArray(children) &&
		children.length > 0 &&
		children.every(isRow)
	);
}

// UNKNOWN: an action sheet may render any node.
function placeAfter(node: unknown, target: object, section: object, depth: number = 0): boolean {
	if (depth > MAX_DEPTH || !isElementNode(node)) return false;

	if (Array.isArray(node)) {
		const index = node.indexOf(target);

		if (index !== -1) {
			node.splice(index + 1, 0, section);

			return true;
		}

		return node.some((child) => placeAfter(child, target, section, depth + 1));
	}

	const { props } = node;

	if (!props) return false;

	if (props.children === target) {
		props.children = [target, section];

		return true;
	}

	return placeAfter(props.children, target, section, depth + 1);
}

// A component rendering the group as its root leaves no list to place a section in, so the group's element becomes a fragment of itself and the section.
function wrapWithSection(group: ElementNode, section: object): boolean {
	try {
		const original = { ...group };

		group.type = Fragment as unknown as ElementNode['type'];
		group.props = { children: [original, section] };

		return true;
	} catch {
		// A frozen development-build element: the caller falls back to the group's own rows.
		return false;
	}
}

// UNKNOWN: an action sheet may render any node.
function sectionRows(result: unknown, Group: GroupComponent): unknown[] | undefined {
	const existing = findElement(result, (element) => element.key === SECTION_KEY);

	if (existing) return existing.props?.children as unknown[] | undefined;

	const group = findElement(result, isRowGroup);

	if (!group) return undefined;

	const children: ReactNode[] = [];
	const section = createElement(Group, { key: SECTION_KEY, hasIcons: true, children });

	if (placeAfter(result, group, section) || wrapWithSection(group, section)) return children;

	return Array.isArray(group.props?.children) ? group.props.children : undefined;
}

/**
 * @description Adds rows to a section of their own after the first row group of an action sheet level, once each.
 * @param result One rendered level of the sheet.
 * @param specs The rows to add, keyed so a re-render does not add them twice.
 */
// UNKNOWN: an action sheet may render any node.
export function insertSheetRows(result: unknown, specs: readonly SheetRowSpec[]): void {
	const { ActionSheetRow } = BottomSheets;
	const rows = sectionRows(result, ActionSheetRow.Group);

	if (!rows) return;

	for (const spec of specs) {
		if (rows.some((row) => isElementNode(row) && row.key === spec.key)) continue;

		const icon = assets.getIdByName(spec.icon);

		rows.push(
			createElement(ActionSheetRow, {
				key: spec.key,
				label: spec.label,
				icon: icon ? createElement(ActionSheetRow.Icon, { source: icon }) : undefined,
				onPress: spec.onPress,
			}),
		);
	}
}
