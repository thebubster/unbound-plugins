import type { FluxUser } from '@unbound-app/api/flux';
import { flux, metro } from '@unbound-app/api';

import type { GuildRecord } from '~/lib/info';

// UNKNOWN: Discord's relationship list and image helpers are not all in Unbound's typings.
type RelationshipList = { getRelationships?: () => Record<string, number> | Map<string, number> };
type Images = {
	getUserAvatarURL(user: FluxUser, canAnimate?: boolean, size?: number): string;
	getGuildIconURL(guild: { id: string; icon: string | null; size?: number }): string | undefined;
};

export type Person = { id: string; name: string; username: string; avatar?: string };

const AVATAR_SIZE = 64;
const ICON_SIZE = 128;

function images(): Images | undefined {
	return metro.findByProps('getUserAvatarURL', 'getGuildIconURL') as Images | undefined;
}

/**
 * @description Reads a user as the sheet draws them: their friend nickname or global name, then `@username`.
 * @param userId The user's id.
 * @returns The person, or `undefined` when Discord has not loaded the user.
 */
export function getPerson(userId: string): Person | undefined {
	const user = flux.getStore('User').getUser(userId);

	if (!user) return undefined;

	return {
		id: user.id,
		name: flux.getStore('Relationship').getNickname(user.id) || user.globalName || user.username,
		username: user.username,
		avatar: images()?.getUserAvatarURL(user, false, AVATAR_SIZE),
	};
}

/**
 * @description Finds a server's icon image.
 * @param guild The server.
 * @returns The icon's URL, or `undefined` when the server has none.
 */
export function getGuildIcon(guild: GuildRecord): string | undefined {
	return guild.icon ? images()?.getGuildIconURL({ ...guild, icon: guild.icon, size: ICON_SIZE }) : undefined;
}

/**
 * @description Lists the people of one relationship who are members of a server.
 * @param guildId The server's id.
 * @param kind Whether to list friends or blocked users.
 * @returns Their user ids.
 */
export function relationsIn(guildId: string, kind: 'friends' | 'blocked'): string[] {
	const relationships = flux.getStore('Relationship');
	const members = flux.getStore('GuildMember');
	let ids: string[];

	if (kind === 'friends') {
		ids = relationships.getFriendIDs();
	} else {
		const list = (relationships as unknown as RelationshipList).getRelationships?.();

		ids = list instanceof Map ? [...list.keys()] : Object.keys(list ?? {});
		ids = ids.filter((id) => relationships.isBlocked(id));
	}

	return ids.filter((id) => members.isMember(guildId, id));
}

/**
 * @description Opens a user's profile.
 * @param userId The user's id.
 * @param guildId The server to show the profile in.
 */
export function openProfile(userId: string, guildId: string): void {
	metro.findByProps('showUserProfile')?.showUserProfile({ userId, guildId });
}

/**
 * @description Asks Discord for a user it has not loaded, so the user store fills in.
 * @param userId The user's id.
 */
export async function loadUser(userId: string): Promise<void> {
	try {
		await metro.api.AsyncUsers.getUser(userId);
	} catch (error) {
		logger.warn(`Failed to load user ${userId}:`, error);
	}
}
