// What a tab accepts as an event passed on by another tab of the app.

import { NotificationEvent } from '#lib/enums/index.ts';
import type { NotificationBroadcast } from '#lib/types/index.ts';
import { isNotificationBroadcast } from '#lib/utils/index.ts';
import { describe, expect, it } from 'vitest';

const BROADCAST: NotificationBroadcast = {
	body: 'The reply is ready.',
	conversationId: 'conv-1',
	event: NotificationEvent.RESPONSE_COMPLETE,
	hasPlayedSound: false,
	title: 'Trip plan'
};

describe('isNotificationBroadcast', () => {
	it('accepts an event passed on by another tab', () => {
		expect(isNotificationBroadcast(BROADCAST)).toBe(true);
	});

	it.each([
		['nothing', null],
		['a string', 'response_complete'],
		['an unknown event', { ...BROADCAST, event: 'model_loaded' }],
		['a conversation id that is not a string', { ...BROADCAST, conversationId: 1 }],
		['a non-boolean sound flag', { ...BROADCAST, hasPlayedSound: 'yes' }],
		['a missing title', { ...BROADCAST, title: undefined }],
		['a missing body', { ...BROADCAST, body: undefined }]
	])('rejects %s', (_, value) => {
		expect(isNotificationBroadcast(value)).toBe(false);
	});
});
