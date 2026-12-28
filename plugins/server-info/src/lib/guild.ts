import { flux } from '@unbound-app/api';

import { describeGuild, type Detail, type GuildFacts, type GuildRecord } from '~/lib/info';

// UNKNOWN: Discord's member count and channel stores are not in Unbound's typings.
type CountStore = { getMemberCount?: (guildId: string) => number | null };
type ChannelStore = { getChannels?: (guildId: string) => unknown };

/**
 * @description Reads a server from Discord's stores.
 * @param guildId The server's id.
 * @returns The server, or `undefined` when Discord does not have it loaded.
 */
export function getGuild(guildId: string): GuildRecord | undefined {
	return flux.getStore('Guild').getGuild(guildId);
}

function countChannels(guildId: string): number | undefined {
	const channels = (flux.getStore('GuildChannel') as ChannelStore).getChannels?.(guildId);

	if (!channels || typeof channels !== 'object') return undefined;

	// Discord groups channels by kind, each group an array.
	return Object.values(channels).reduce<number>(
		(total, group) => total + (Array.isArray(group) ? group.length : 0),
		0,
	);
}

/**
 * @description Lists a server's details from Discord's stores.
 * @param guild The server's record.
 * @param boostTier Writes the boost line from the tier and the number of boosts.
 * @returns The details.
 */
export function getDetails(
	guild: GuildRecord,
	boostTier: (tier: number, count: number) => string,
): Detail[] {
	const owner = guild.ownerId ? flux.getStore('User').getUser?.(guild.ownerId) : undefined;
	const facts: GuildFacts = {
		ownerName: owner ? (owner.globalName ?? owner.username) : undefined,
		memberCount:
			(flux.getStore('GuildMemberCount') as CountStore).getMemberCount?.(guild.id) ??
			undefined,
		channelCount: countChannels(guild.id),
	};

	return describeGuild(guild, facts, boostTier);
}
