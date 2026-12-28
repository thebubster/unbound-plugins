import { findStore } from '@unbound/metro';
import { registerCommands, unregisterCommands, ApplicationCommandOptionType } from '@unbound/commands';
import { showAlert } from '@unbound/dialogs';
import { Clipboard } from '@unbound/metro/common';
import { Text, View } from 'react-native';

const DISCORD_EPOCH = 1420070400000;

const VERIFICATION = ['None', 'Low', 'Medium', 'High', 'Highest'];
const NSFW = ['Default', 'Explicit', 'Safe', 'Age Restricted'];
const MFA = ['Not required', 'Required for moderators'];
const BOOST_TIERS = ['None', 'Tier 1', 'Tier 2', 'Tier 3'];

const getStores = () => ({
	Guilds: findStore('GuildStore'),
	Members: findStore('GuildMemberCountStore'),
	Users: findStore('UserStore'),
	Channels: findStore('GuildChannelStore'),
	Selected: findStore('SelectedGuildStore')
});

const createdAt = (id: string) => new Date(Math.floor(Number(id) / 4194304) + DISCORD_EPOCH);

const formatDate = (date: Date) => date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

function getInfo(guildId: string) {
	const { Guilds, Members, Users, Channels } = getStores();
	const guild = Guilds?.getGuild?.(guildId);
	if (!guild) return null;

	const owner = Users?.getUser?.(guild.ownerId);
	const roles = guild.roles ?? Guilds?.getRoles?.(guildId) ?? {};
	const channels = Channels?.getChannels?.(guildId);
	const channelCount = channels ? Object.values<any>(channels).reduce((n: number, list: any) => n + (Array.isArray(list) ? list.length : 0), 0) : null;
	const features = [...(guild.features ?? [])] as string[];

	const rows: [string, string][] = [
		['Name', guild.name],
		['ID', guild.id],
		['Created', formatDate(createdAt(guild.id))],
		['Owner', owner ? `${owner.globalName ?? owner.username} (${guild.ownerId})` : guild.ownerId ?? 'Unknown'],
		['Members', String(Members?.getMemberCount?.(guildId) ?? 'Unknown')],
		['Roles', String(Object.keys(roles).length)]
	];

	if (channelCount !== null) rows.push(['Channels', String(channelCount)]);
	if (guild.description) rows.push(['Description', guild.description]);
	if (guild.vanityURLCode) rows.push(['Vanity URL', `discord.gg/${guild.vanityURLCode}`]);
	if (guild.preferredLocale) rows.push(['Locale', guild.preferredLocale]);

	rows.push(
		['Verification', VERIFICATION[guild.verificationLevel] ?? String(guild.verificationLevel)],
		['Explicit Content', NSFW[guild.nsfwLevel] ?? String(guild.nsfwLevel)],
		['2FA For Moderation', MFA[guild.mfaLevel] ?? String(guild.mfaLevel)],
		['Boosts', `${guild.premiumSubscriberCount ?? 0} (${BOOST_TIERS[guild.premiumTier] ?? guild.premiumTier})`]
	);

	if (features.length) rows.push(['Features', features.sort().join(', ')]);

	return { guild, rows };
}

function showServerInfo(guildId?: string | null) {
	const id = guildId ?? getStores().Selected?.getGuildId?.();
	const info = id ? getInfo(id) : null;

	if (!info) {
		showAlert({
			title: 'Server Info',
			content: <Text>Open a server (or pass a server ID) to view its info.</Text>
		});
		return;
	}

	showAlert({
		title: info.guild.name,
		content: <View style={{ gap: 6 }}>
			{info.rows.map(([label, value]) => <Text key={label} selectable>
				<Text style={{ fontWeight: 'bold' }}>{label}: </Text>
				{value}
			</Text>)}
		</View>,
		buttons: [{
			text: 'Copy ID',
			onPress: () => Clipboard.setString(info.guild.id)
		}]
	});
}

class Plugin {
	start() {
		registerCommands('thebubster.serverinfo', [{
			name: 'serverinfo',
			displayName: 'serverinfo',
			description: 'Show information about the current server.',
			displayDescription: 'Show information about the current server.',
			options: [{
				name: 'id',
				displayName: 'id',
				description: 'ID of a server you are in (defaults to the current one).',
				displayDescription: 'ID of a server you are in (defaults to the current one).',
				type: ApplicationCommandOptionType.STRING,
				required: false
			}],
			execute: (args, ctx) => {
				const id = args?.find?.((arg: any) => arg.name === 'id')?.value;
				showServerInfo(id ?? ctx?.guild?.id);
			}
		}]);
	}

	stop() {
		unregisterCommands('thebubster.serverinfo');
	}
}

export default Plugin;
