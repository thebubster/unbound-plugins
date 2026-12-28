import { metro, patcher } from '@unbound-app/api';
import { messages } from '@unbound-app/i18n';

import InfoSheet from '~/components/info-sheet';
import { getGuild } from '~/lib/guild';
import { insertSheetRows } from '~/lib/sheet-rows';
import { patchOpenedSheets, type SheetHost } from '~/lib/sheet-patch';

const SHEET_KEY = 'server-info';

type GuildSheetProps = { guild?: { id?: unknown } | null; guildId?: unknown };

type MenuItem = { label?: string; IconComponent?: unknown; action?: () => void };
type ContextMenuHost = {
	showContextMenu: (menu?: { key?: unknown; items?: MenuItem[] }) => void;
	hideContextMenu: () => void;
};

function asId(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

function guildSheetId(key: string, props: GuildSheetProps): string | undefined {
	if (!/^GuildActionSheet:/i.test(key)) return undefined;

	return asId(props.guild?.id) ?? asId(props.guildId) ?? asId(key.slice(key.indexOf(':') + 1));
}

function openInfo(host: SheetHost, guildId: string): void {
	host.openLazy(Promise.resolve({ default: InfoSheet }), SHEET_KEY, {
		guildId,
		onClose: () => host.hideActionSheet(SHEET_KEY),
	});
}

/**
 * @description Adds a Server Info row to each server's long-press action sheet.
 */
export function patchGuildSheet(): void {
	const host: SheetHost | undefined = metro.api.ActionSheets;

	if (!host) {
		logger.warn('Server Info row skipped: Discord moved its action sheets.');

		return;
	}

	let open: { key: string; guildId: string } | undefined;

	patchOpenedSheets(
		host,
		(key, props) => {
			const guildId = guildSheetId(key, props as GuildSheetProps);

			open = guildId ? { key, guildId } : undefined;

			return Boolean(guildId);
		},
		(result) => {
			const current = open;

			if (!current) return;

			insertSheetRows(result, [
				{
					key: 'server-info',
					label: messages.SERVER_INFO,
					icon: 'CircleInformationIcon',
					onPress: () => {
						host.hideActionSheet(current.key);
						openInfo(host, current.guildId);
					},
				},
			]);
		},
	);
}

/**
 * @description Adds a Server Info item to each server's context menu, which Android opens on long-press.
 */
export function patchGuildMenu(): void {
	const host: SheetHost | undefined = metro.api.ActionSheets;
	const ContextMenus: ContextMenuHost | undefined = metro.findByProps(
		'showContextMenu',
		'hideContextMenu',
	);
	const Icons = metro.findByProps('CircleInformationIcon');

	if (!host || !ContextMenus || !Icons) {
		logger.warn('Server Info item skipped: Discord moved showContextMenu or its icons.');

		return;
	}

	patcher.before(ContextMenus, 'showContextMenu', ({ args: [menu] }) => {
		const guildId = asId(menu?.key);

		if (!menu || !Array.isArray(menu.items) || !guildId || !getGuild(guildId)) return;
		if (menu.items.some((item) => item.label === messages.SERVER_INFO)) return;

		menu.items.push({
			label: messages.SERVER_INFO,
			IconComponent: Icons.CircleInformationIcon,
			action: () => {
				ContextMenus.hideContextMenu();
				openInfo(host, guildId);
			},
		});
	});
}
