import { BottomSheets, Discord, GorhomSheet } from '@unbound-app/api/metro/components';
import { assets, flux, metro, toasts } from '@unbound-app/api';
import { Dimensions, Image, View } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import { format, messages } from '@unbound-app/i18n';

import useStyles from '~/components/info-sheet.style';
import PersonRow from '~/components/person-row';
import { getDetails, getGuild } from '~/lib/guild';
import type { DetailKey } from '~/lib/info';
import { getGuildIcon, getPerson, loadUser, openProfile, relationsIn, requestRelations } from '~/lib/people';

type Tab = 'info' | 'friends' | 'blocked';

type InfoSheetProps = { guildId: string; onClose: () => void };

const LABELS: Record<DetailKey, () => string> = {
	id: () => messages.ID,
	created: () => messages.CREATED,
	joined: () => messages.JOINED,
	members: () => messages.MEMBERS,
	roles: () => messages.ROLES,
	channels: () => messages.CHANNELS,
	boosts: () => messages.BOOSTS,
	description: () => messages.DESCRIPTION,
	vanity: () => messages.VANITY,
	locale: () => messages.LOCALE,
	verification: () => messages.VERIFICATION,
	explicitContent: () => messages.EXPLICIT_CONTENT,
	twoFactor: () => messages.TWO_FACTOR,
	features: () => messages.FEATURES,
};

const levels = (): Record<string, string> => ({
	VERIFICATION_0: messages.VERIFICATION_0,
	VERIFICATION_1: messages.VERIFICATION_1,
	VERIFICATION_2: messages.VERIFICATION_2,
	VERIFICATION_3: messages.VERIFICATION_3,
	VERIFICATION_4: messages.VERIFICATION_4,
	NSFW_0: messages.NSFW_0,
	NSFW_1: messages.NSFW_1,
	NSFW_2: messages.NSFW_2,
	NSFW_3: messages.NSFW_3,
	MFA_0: messages.MFA_0,
	MFA_1: messages.MFA_1,
});

/**
 * @description Shows a server's details, and which of your friends and blocked users are in it; pressing a person opens their profile.
 * @param props The server's id and what closes the sheet.
 * @returns The sheet.
 */
export default function InfoSheet({ guildId, onClose }: InfoSheetProps) {
	const styles = useStyles();
	const { ActionSheet, BottomSheetTitleHeader } = BottomSheets;
	const { BottomSheetScrollView: ScrollView } = GorhomSheet;
	const guild = getGuild(guildId);
	const copy = assets.getIdByName('CopyIcon');
	const [tab, setTab] = useState<Tab>('info');
	const friends = flux.useStore(
		[flux.getStore('Relationship'), flux.getStore('GuildMember')],
		() => relationsIn(guildId, 'friends'),
	);
	const blocked = flux.useStore(
		[flux.getStore('Relationship'), flux.getStore('GuildMember')],
		() => relationsIn(guildId, 'blocked'),
	);
	// The owner is often not loaded; fetch them and redraw once the user store has them.
	const owner = flux.useStore([flux.getStore('User')], () =>
		guild?.ownerId ? flux.getStore('User').getUser(guild.ownerId) : undefined,
	);

	useEffect(() => {
		if (guild?.ownerId && !owner) loadUser(guild.ownerId);
	}, [guild?.ownerId, owner]);

	useEffect(() => requestRelations(guildId, guild?.ownerId), [guildId, guild?.ownerId]);

	const tabs: Tab[] = ['info', 'friends', 'blocked'];
	const items = useMemo(
		() => [
			{ id: 'info', label: messages.TAB_INFO },
			{ id: 'friends', label: `${messages.TAB_FRIENDS} (${friends.length})` },
			{ id: 'blocked', label: `${messages.TAB_BLOCKED} (${blocked.length})` },
		],
		[friends.length, blocked.length],
	);
	const state = Discord.useSegmentedControlState({
		items,
		pageWidth: Dimensions.get('window').width,
		defaultIndex: 0,
		onSetActiveIndex(index: number) {
			setTab(tabs[index] ?? 'info');
		},
	});

	function open(userId: string) {
		onClose();
		openProfile(userId, guildId);
	}

	function people(ids: string[], empty: string) {
		return ids.length ? (
			<Discord.TableRowGroup>
				{ids.map((id) => (
					<PersonRow key={id} id={id} person={getPerson(id, guild)} onPress={() => open(id)} />
				))}
			</Discord.TableRowGroup>
		) : (
			<Discord.Text variant='text-sm/medium' color='text-muted' style={styles.note}>
				{empty}
			</Discord.Text>
		);
	}

	function info(current: NonNullable<typeof guild>) {
		const icon = getGuildIcon(current);

		return (
			<>
				<View style={styles.hero}>
					{icon ? <Image source={{ uri: icon }} style={styles.icon} /> : null}
					<Discord.Text variant='heading-lg/bold'>{current.name}</Discord.Text>
				</View>
				{current.ownerId ? (
					<Discord.TableRowGroup title={messages.OWNER}>
						<PersonRow
							id={current.ownerId}
							person={getPerson(current.ownerId, current)}
							onPress={() => open(current.ownerId as string)}
						/>
					</Discord.TableRowGroup>
				) : null}
				<Discord.TableRowGroup>
					{getDetails(current, (tier, count) => format('BOOST_TIER', { tier, count })).map(
						(detail) => {
							const value =
								'message' in detail
									? (levels()[detail.message] ?? messages.UNKNOWN)
									: detail.value;

							return (
								<Discord.TableRow
									key={detail.key}
									label={LABELS[detail.key]()}
									subLabel={value}
									icon={copy ? <Discord.TableRow.Icon source={copy} /> : undefined}
									onPress={() => {
										metro.common.Clipboard.setString(value);
										toasts.success('COPIED');
									}}
								/>
							);
						},
					)}
				</Discord.TableRowGroup>
			</>
		);
	}

	return (
		<ActionSheet scrollable>
			<BottomSheetTitleHeader title={messages.SERVER_INFO} />
			<ScrollView contentContainerStyle={styles.body}>
				{guild ? <Discord.SegmentedControl state={state} /> : null}
				{!guild ? (
					<Discord.Text variant='text-sm/medium' color='text-muted' style={styles.note}>
						{messages.NOT_FOUND}
					</Discord.Text>
				) : tab === 'info' ? (
					info(guild)
				) : tab === 'friends' ? (
					people(friends, messages.NO_FRIENDS)
				) : (
					people(blocked, messages.NO_BLOCKED)
				)}
			</ScrollView>
		</ActionSheet>
	);
}
