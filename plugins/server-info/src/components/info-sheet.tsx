import { BottomSheets, GorhomSheet } from '@unbound-app/api/metro/components';
import { assets, metro, toasts } from '@unbound-app/api';
import { format, messages } from '@unbound-app/i18n';

import useStyles from '~/components/info-sheet.style';
import { getDetails, getGuild } from '~/lib/guild';
import type { DetailKey } from '~/lib/info';

type InfoSheetProps = { guildId: string; onClose: () => void };

const LABELS: Record<DetailKey, () => string> = {
	id: () => messages.ID,
	owner: () => messages.OWNER,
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
 * @description Lists what Discord reports about a server; pressing a row copies its value.
 * @param props The server's id.
 * @returns The sheet.
 */
export default function InfoSheet({ guildId }: InfoSheetProps) {
	const styles = useStyles();
	const { ActionSheet, ActionSheetRow, BottomSheetTitleHeader } = BottomSheets;
	const { BottomSheetScrollView: ScrollView } = GorhomSheet;
	const guild = getGuild(guildId);
	const copy = assets.getIdByName('CopyIcon');

	return (
		<ActionSheet scrollable>
			<BottomSheetTitleHeader title={guild?.name ?? messages.SERVER_INFO} />
			<ScrollView contentContainerStyle={styles.body}>
				<ActionSheetRow.Group>
					{guild ? (
						getDetails(guild, (tier, count) =>
							format('BOOST_TIER', { tier, count }),
						).map((detail) => {
							const value =
								'message' in detail
									? (levels()[detail.message] ?? messages.UNKNOWN)
									: detail.value;

							return (
								<ActionSheetRow
									key={detail.key}
									label={LABELS[detail.key]()}
									subLabel={value}
									icon={
										copy ? <ActionSheetRow.Icon source={copy} /> : undefined
									}
									onPress={() => {
										metro.common.Clipboard.setString(value);
										toasts.success('COPIED');
									}}
								/>
							);
						})
					) : (
						<ActionSheetRow label={messages.NOT_FOUND} />
					)}
				</ActionSheetRow.Group>
			</ScrollView>
		</ActionSheet>
	);
}
