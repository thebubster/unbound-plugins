import { Avatars, Discord } from '@unbound-app/api/metro/components';
import { assets } from '@unbound-app/api';

import type { Person } from '~/lib/people';

type PersonRowProps = { person: Person | undefined; id: string; onPress: () => void };

/**
 * @description One user as Discord draws them in a list: avatar, name and `@username`; pressing it opens their profile.
 * @param props The user, their id as a fallback label, and what pressing the row does.
 * @returns The row.
 */
export default function PersonRow({ person, id, onPress }: PersonRowProps) {
	const { Avatar, AvatarSizes } = Avatars;

	return (
		<Discord.TableRow
			label={person?.name ?? id}
			subLabel={person ? [`@${person.username}`, person.roles.join(', ')].filter(Boolean).join('\n') : undefined}
			labelLineClamp={1}
			subLabelLineClamp={3}
			icon={
				person?.avatar ? (
					<Avatar source={{ uri: person.avatar }} size={AvatarSizes.SMALL} />
				) : (
					<Discord.TableRow.Icon source={assets.getIdByName('UserIcon')} />
				)
			}
			arrow
			onPress={onPress}
		/>
	);
}
