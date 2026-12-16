// How the stored notification channel is read, and which kinds of notice each channel shows.

import { NOTIFICATION_CHANNEL_DEFAULT } from '#lib/constants/index.ts';
import { NotificationChannel, SettingsFieldType } from '#lib/enums/index.ts';
import {
	channelShowsInApp,
	channelShowsSystem,
	disableSystemChannels,
	readNotificationChannel
} from '#lib/utils/index.ts';
import { describe, expect, it } from 'vitest';

describe('readNotificationChannel', () => {
	it.each(Object.values(NotificationChannel))('reads %s', (channel) => {
		expect(readNotificationChannel(channel)).toBe(channel);
	});

	it.each([undefined, true, 'everywhere'])('falls back to the default for %s', (value) => {
		expect(readNotificationChannel(value)).toBe(NOTIFICATION_CHANNEL_DEFAULT);
	});
});

describe('notification channels', () => {
	it.each([
		[NotificationChannel.BOTH, true, true],
		[NotificationChannel.SYSTEM, true, false],
		[NotificationChannel.IN_APP, false, true]
	])('%s shows system notifications: %s, in-app notices: %s', (channel, system, inApp) => {
		expect(channelShowsSystem(channel)).toBe(system);
		expect(channelShowsInApp(channel)).toBe(inApp);
	});
});

describe('disableSystemChannels', () => {
	const FIELD: SettingsFieldConfig = {
		key: 'notificationChannel',
		label: 'Show as',
		options: Object.values(NotificationChannel).map((value) => ({ label: value, value })),
		type: SettingsFieldType.SELECT
	};
	const REASON = 'Blocked for this site.';

	it('disables the options with system notifications, with the reason', () => {
		const options = disableSystemChannels(FIELD, REASON).options ?? [];

		expect(options.map(({ disabledReason, value }) => [value, disabledReason])).toEqual([
			[NotificationChannel.BOTH, REASON],
			[NotificationChannel.IN_APP, undefined],
			[NotificationChannel.SYSTEM, REASON]
		]);
	});

	it('leaves the field as it is without a reason', () => {
		expect(disableSystemChannels(FIELD, undefined)).toBe(FIELD);
	});
});
