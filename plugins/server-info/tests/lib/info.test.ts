import { describe, expect, test } from 'bun:test';

import { createdAt, describeGuild, roleNames } from '~/lib/info';

const boost = (tier: number, count: number) => `Level ${tier} (${count})`;

describe('createdAt', () => {
	test('reads the timestamp inside a snowflake', () => {
		expect(createdAt('175928847299117063')?.toISOString()).toBe('2016-04-30T11:18:25.796Z');
	});

	test('rejects an id that is not a number', () => {
		expect(createdAt('abc')).toBeUndefined();
	});
});

describe('describeGuild', () => {
	test('lists what Discord reports, in order, and leaves out the rest', () => {
		const details = describeGuild(
			{
				id: '175928847299117063',
				name: 'Test',
				ownerId: '2',
				description: 'A place',
				vanityURLCode: 'test',
				verificationLevel: 2,
				premiumTier: 1,
				premiumSubscriberCount: 3,
				roles: { a: {}, b: {} },
				features: new Set(['VANITY_URL', 'COMMUNITY']),
			},
			{ memberCount: 1500 },
			boost,
		);

		expect(details.map((detail) => detail.key)).toEqual([
			'id',
			'created',
			'members',
			'roles',
			'description',
			'vanity',
			'boosts',
			'verification',
			'features',
		]);
		expect(details).toContainEqual({ key: 'roles', value: '2' });
		expect(details).toContainEqual({ key: 'vanity', value: 'discord.gg/test' });
		expect(details).toContainEqual({ key: 'boosts', value: 'Level 1 (3)' });
		expect(details).toContainEqual({ key: 'verification', message: 'VERIFICATION_2' });
		expect(details).toContainEqual({ key: 'features', value: 'COMMUNITY, VANITY_URL' });
	});
});

describe('roleNames', () => {
	test('lists a member\'s roles highest first, without the everyone role', () => {
		const roles = { g: { name: '@everyone', position: 0 }, a: { name: 'Low', position: 1 }, b: { name: 'High', position: 5 } };

		expect(roleNames(['g', 'a', 'b', 'gone'], roles, 'g')).toEqual(['High', 'Low']);
	});

	test('is empty when the member or roles are not loaded', () => {
		expect(roleNames(undefined, {}, 'g')).toEqual([]);
		expect(roleNames(['a'], undefined, 'g')).toEqual([]);
	});
});
