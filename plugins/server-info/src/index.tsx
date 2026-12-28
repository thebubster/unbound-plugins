import { patcher } from '@unbound-app/api';

import { patchGuildMenu, patchGuildSheet } from '~/patches';

export function start() {
	patchGuildSheet();
	patchGuildMenu();
}

export function stop() {
	patcher.unpatchAll();
}
