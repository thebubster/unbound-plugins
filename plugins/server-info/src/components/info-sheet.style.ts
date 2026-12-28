import { Discord } from '@unbound-app/api/metro/components';

export default Discord.createStyles({
	body: {
		gap: 16,
		paddingHorizontal: 16,
		paddingBottom: 16,
	},
	hero: {
		alignItems: 'center',
		gap: 8,
	},
	icon: {
		width: 72,
		height: 72,
		borderRadius: 24,
	},
	note: {
		textAlign: 'center',
	},
});
