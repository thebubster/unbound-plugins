export type DetailKey =
	| 'id'
	| 'created'
	| 'joined'
	| 'members'
	| 'roles'
	| 'channels'
	| 'boosts'
	| 'description'
	| 'vanity'
	| 'locale'
	| 'verification'
	| 'explicitContent'
	| 'twoFactor'
	| 'features';

type LevelPrefix = 'VERIFICATION' | 'NSFW' | 'MFA';

export type LevelMessage = `${LevelPrefix}_${number}`;

export type Detail = { key: DetailKey; value: string } | { key: DetailKey; message: LevelMessage };

export type RoleRecord = { name?: string; position?: number };

/** The fields of Discord's guild record this plugin reads; Unbound types only `id`, `name`, `icon` and `ownerId`. */
export type GuildRecord = {
	id: string;
	name: string;
	icon?: string | null;
	ownerId?: string;
	description?: string | null;
	vanityURLCode?: string | null;
	preferredLocale?: string | null;
	verificationLevel?: number;
	nsfwLevel?: number;
	mfaLevel?: number;
	premiumTier?: number;
	premiumSubscriberCount?: number;
	features?: Iterable<string>;
	roles?: Record<string, RoleRecord>;
	joinedAt?: Date | string | null;
};

export type GuildFacts = {
	memberCount?: number;
	channelCount?: number;
};

const DISCORD_EPOCH = 1420070400000;
const SNOWFLAKE_SHIFT = 2 ** 22;

/**
 * @description Reads when a Discord id was created from the timestamp it carries.
 * @param id The snowflake id.
 * @returns The creation date, or `undefined` when the id is not a number.
 */
export function createdAt(id: string): Date | undefined {
	const snowflake = Number(id);

	if (!Number.isFinite(snowflake) || snowflake <= 0) return undefined;

	return new Date(Math.floor(snowflake / SNOWFLAKE_SHIFT) + DISCORD_EPOCH);
}

/**
 * @description Writes a date as its calendar day, in the user's locale where the runtime has one.
 * @param date The date.
 * @returns The written day, as `YYYY-MM-DD` when the runtime cannot format it.
 */
export function formatDay(date: Date): string {
	try {
		return date.toLocaleDateString(undefined, {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
		});
	} catch {
		// A runtime without locale support: the ISO day is unambiguous.
		return date.toISOString().slice(0, 10);
	}
}

function levelMessage(prefix: LevelPrefix, level: number | undefined): LevelMessage | undefined {
	return level === undefined ? undefined : `${prefix}_${level}`;
}

function toDate(value: Date | string | null | undefined): Date | undefined {
	if (!value) return undefined;

	const date = value instanceof Date ? value : new Date(value);

	return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * @description Lists what Discord knows about a server, in the order the sheet shows it. A field Discord has no value for is left out.
 * @param guild The server's record.
 * @param facts What other stores report about it.
 * @param boostTier Writes the boost line from the tier and the number of boosts.
 * @returns The details.
 */
export function describeGuild(
	guild: GuildRecord,
	facts: GuildFacts,
	boostTier: (tier: number, count: number) => string,
): Detail[] {
	const details: Detail[] = [{ key: 'id', value: guild.id }];
	const add = (key: DetailKey, value: string | undefined) => {
		if (value) details.push({ key, value });
	};
	const created = createdAt(guild.id);
	const joined = toDate(guild.joinedAt);
	const features = guild.features ? [...guild.features].sort() : [];

	add('created', created && formatDay(created));
	add('joined', joined && formatDay(joined));
	add('members', facts.memberCount?.toLocaleString());
	add('roles', guild.roles ? String(Object.keys(guild.roles).length) : undefined);
	add('channels', facts.channelCount?.toLocaleString());
	add('description', guild.description ?? undefined);
	add('vanity', guild.vanityURLCode ? `discord.gg/${guild.vanityURLCode}` : undefined);
	add('locale', guild.preferredLocale ?? undefined);
	add(
		'boosts',
		guild.premiumTier === undefined && guild.premiumSubscriberCount === undefined
			? undefined
			: boostTier(guild.premiumTier ?? 0, guild.premiumSubscriberCount ?? 0),
	);

	for (const [key, prefix, level] of [
		['verification', 'VERIFICATION', guild.verificationLevel],
		['explicitContent', 'NSFW', guild.nsfwLevel],
		['twoFactor', 'MFA', guild.mfaLevel],
	] as const) {
		const message = levelMessage(prefix, level);

		if (message) details.push({ key, message });
	}

	add('features', features.join(', '));

	return details;
}

/**
 * @description Names the roles a member holds, highest first, leaving out the everyone role.
 * @param roleIds The member's role ids.
 * @param roles The server's roles by id.
 * @param guildId The server's id, which is also its everyone role's id.
 * @returns The role names.
 */
export function roleNames(
	roleIds: readonly string[] | undefined,
	roles: Record<string, RoleRecord> | undefined,
	guildId: string,
): string[] {
	if (!roleIds || !roles) return [];

	return roleIds
		.filter((id) => id !== guildId)
		.map((id) => roles[id])
		.filter((role): role is RoleRecord & { name: string } => Boolean(role?.name))
		.sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
		.map((role) => role.name);
}
