import {
	NOTIFICATION_CHANNEL_DEFAULT,
	NOTIFICATION_IN_APP_CHANNELS,
	NOTIFICATION_SYSTEM_CHANNELS
} from '#lib/constants/index.ts';
import { NotificationChannel } from '#lib/enums/index.ts';
import type { SettingsFieldConfig } from '#lib/types/index.ts';

/**
 * The notification channel a setting value stands for, or the default for a missing or unknown value.
 */
export function readNotificationChannel(value: unknown): NotificationChannel {
	return (
		Object.values(NotificationChannel).find((channel) => channel === value) ??
		NOTIFICATION_CHANNEL_DEFAULT
	);
}

/** Whether the channel shows system notifications. */
export function channelShowsSystem(channel: NotificationChannel): boolean {
	return NOTIFICATION_SYSTEM_CHANNELS.includes(channel);
}

/** Whether the channel shows in-app notices. */
export function channelShowsInApp(channel: NotificationChannel): boolean {
	return NOTIFICATION_IN_APP_CHANNELS.includes(channel);
}

/**
 * The channel field with its system notification options disabled for the given reason, or the field as it is without a reason.
 */
export function disableSystemChannels(
	field: SettingsFieldConfig,
	reason: string | undefined
): SettingsFieldConfig {
	if (!reason) return field;

	return {
		...field,
		options: field.options?.map((option) =>
			channelShowsSystem(readNotificationChannel(option.value))
				? { ...option, disabledReason: reason }
				: option
		)
	};
}
