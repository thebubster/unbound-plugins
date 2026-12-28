import type { FluxUser } from '@unbound-app/api/flux';
import { flux, metro } from '@unbound-app/api';

import { roleNames, type GuildRecord } from '~/lib/info';

// UNKNOWN: Discord's relationship list and image helpers are not all in Unbound's typings.
type RelationshipMap = Record<string, number> | Map<string, number>;
type RelationshipList = {
	getBlockedIDs?: () => string[];
	getRelationships?: () => RelationshipMap;
	getMutableRelationships?: () => RelationshipMap;
};
type Images = {
	getUserAvatarURL(user: FluxUser, canAnimate?: boolean, size?: number): string;
	getGuildIconURL(guild: { id: string; icon: string | null; size?: number }): string | undefined;
};

export type Person = {
	id: string;
	name: string;
	username: string;
	avatar?: string;
	roles: string[];
};

const AVATAR_SIZE = 64;
const ICON_SIZE = 128;
const REQUEST_SIZE = 100;

function images(): Images | undefined {
	return metro.findByProps('getUserAvatarURL', 'getGuildIconURL') as Images | undefined;
}

/**
 * @description Reads a user as the sheet draws them: their friend nickname or global name, then `@username`.
 * @param userId The user's id.
 * @param guild The server to read their roles in.
 * @returns The person, or `undefined` when Discord has not loaded the user.
 */
export function getPerson(userId: string, guild?: GuildRecord): Person | undefined {
	const user = flux.getStore('User').getUser(userId);

	if (!user) return undefined;

	return {
		id: user.id,
		name: flux.getStore('Relationship').getNickname(user.id) || user.globalName || user.username,
		username: user.username,
		avatar: images()?.getUserAvatarURL(user, false, AVATAR_SIZE),
		roles: guild
			? roleNames(flux.getStore('GuildMember').getMember(guild.id, userId)?.roles, guild.roles, guild.id)
			: [],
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

function relationIds(kind: 'friends' | 'blocked'): string[] {
	const relationships = flux.getStore('Relationship');

	if (kind === 'friends') return relationships.getFriendIDs();

	const store = relationships as unknown as RelationshipList;
	const blocked = store.getBlockedIDs?.();

	if (Array.isArray(blocked)) return blocked;

	// Builds without a blocked list: pick the blocked ones out of every relationship.
	const list = store.getRelationships?.() ?? store.getMutableRelationships?.();
	const ids = list instanceof Map ? [...list.keys()] : Object.keys(list ?? {});

	return ids.filter((id) => relationships.isBlocked(id));
}

/**
 * @description Lists the people of one relationship who are members of a server.
 * @param guildId The server's id.
 * @param kind Whether to list friends or blocked users.
 * @returns Their user ids.
 */
export function relationsIn(guildId: string, kind: 'friends' | 'blocked'): string[] {
	const members = flux.getStore('GuildMember');

	return relationIds(kind).filter((id) => members.isMember(guildId, id));
}

/**
 * @description Asks Discord for these users' membership of a server, so large servers, which load only some members, still have them and their roles.
 * @param guildId The server's id.
 * @param userIds The users to ask about.
 */
export function requestMembersFor(guildId: string, userIds: string[]): void {
	try {
		const request = metro.findByProps('requestMembersById')?.requestMembersById;

		if (typeof request !== 'function') {
			logger.warn('Loading members skipped: Discord moved requestMembersById.');

			return;
		}

		const ids = [...new Set(userIds)];

		// The gateway takes at most 100 ids per request.
		for (let start = 0; start < ids.length; start += REQUEST_SIZE) {
			request(guildId, ids.slice(start, start + REQUEST_SIZE), false);
		}
	} catch (error) {
		logger.error(`Failed to request members of ${guildId}:`, error);
	}
}

/**
 * @description Asks Discord whether each of your friends and blocked users, and the owner, is in a server.
 * @param guildId The server's id.
 * @param ownerId The server's owner.
 */
export function requestRelations(guildId: string, ownerId?: string): void {
	requestMembersFor(guildId, [
		...(ownerId ? [ownerId] : []),
		...relationIds('friends'),
		...relationIds('blocked'),
	]);
}

type ProfileSheet = { default?: unknown };
type DefaultChannel = { getDefaultChannel?: (guildId: string) => { id: string } | undefined };

// A server profile, with the user's roles, needs a channel of that server; Discord reads the server from it.
function channelOf(guildId: string): string | undefined {
	const selected = flux.getStore('SelectedChannel').getLastSelectedChannelId(guildId);

	if (selected) return selected;

	return (flux.getStore('GuildChannel') as DefaultChannel).getDefaultChannel?.(guildId)?.id;
}

/**
 * @description Opens a user's profile as Discord shows it inside a server, with their roles and when they joined it.
 * @param userId The user's id.
 * @param guildId The server to show the profile in.
 */
export function openProfile(userId: string, guildId: string): void {
	// The profile lists roles only once Discord has the user's membership of this server.
	requestMembersFor(guildId, [userId]);

	const sheet = metro.findByFilePath('modules/user_profile/native/UserProfileActionSheet.tsx') as
		| ProfileSheet
		| undefined;

	if (!sheet?.default) {
		metro.findByProps('showUserProfile')?.showUserProfile({ userId, guildId });

		return;
	}

	metro.api.ActionSheets.openLazy(
		Promise.resolve({ default: sheet.default }),
		`UserProfile${userId}`,
		{
			userId,
			guildId,
			channelId: channelOf(guildId),
			sourceAnalyticsLocations: ['avatar'],
			openedAt: Date.now(),
		},
	);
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
