import { MS_PER_SECOND } from './formatters.constants';
import { SETTINGS_KEYS } from './settings-keys.constants';
import {
	NotificationChannel,
	NotificationEvent,
	NotificationPermissionState
} from '#lib/enums/index.ts';

/** The setting that turns each event on or off. */
export const NOTIFICATION_EVENT_SETTING_KEYS: Record<NotificationEvent, string> = {
	[NotificationEvent.CONTINUE_REQUEST]: SETTINGS_KEYS.NOTIFY_CONTINUE_REQUEST,
	[NotificationEvent.ERROR]: SETTINGS_KEYS.NOTIFY_ERROR,
	[NotificationEvent.PERMISSION_REQUEST]: SETTINGS_KEYS.NOTIFY_PERMISSION_REQUEST,
	[NotificationEvent.RESPONSE_COMPLETE]: SETTINGS_KEYS.NOTIFY_RESPONSE_COMPLETE
};

/** The settings that only system notifications read: they are off while the browser cannot show any. */
export const NOTIFICATION_SYSTEM_SETTING_KEYS: readonly string[] = [
	SETTINGS_KEYS.NOTIFY_WHEN_ON_SCREEN
];

/** The settings that pick whether and where the app notifies. */
export const NOTIFICATION_MAIN_SETTING_KEYS: readonly string[] = [
	SETTINGS_KEYS.NOTIFICATIONS_ENABLED,
	SETTINGS_KEYS.NOTIFICATION_CHANNEL
];

/** The channel used when the stored one is missing or unknown. */
export const NOTIFICATION_CHANNEL_DEFAULT = NotificationChannel.BOTH;

/** The channels that show system notifications. */
export const NOTIFICATION_SYSTEM_CHANNELS: readonly NotificationChannel[] = [
	NotificationChannel.BOTH,
	NotificationChannel.SYSTEM
];

/** The channels that show in-app notices. */
export const NOTIFICATION_IN_APP_CHANNELS: readonly NotificationChannel[] = [
	NotificationChannel.BOTH,
	NotificationChannel.IN_APP
];

/** The channel on which the tabs of the app pass events to each other. */
export const NOTIFICATION_BROADCAST_CHANNEL = 'llama-chat-notifications';

/** How long an in-app notice stays on screen. */
export const NOTIFICATION_IN_APP_DURATION_MS = 8 * MS_PER_SECOND;

export const NOTIFICATION_TEXT = {
	/** The body of a notification: why the conversation asks for attention. */
	BODY: {
		[NotificationEvent.CONTINUE_REQUEST]: 'Turn limit reached. Waiting for you to continue.',
		[NotificationEvent.ERROR]: 'The reply stopped with an error.',
		[NotificationEvent.PERMISSION_REQUEST]: 'Waiting for permission to run a tool.',
		[NotificationEvent.RESPONSE_COMPLETE]: 'The reply is ready.'
	} satisfies Record<NotificationEvent, string>,
	/** Title of the settings that turn single events on or off, for both kinds of notice. */
	EVENTS: 'Events',
	/** Label of the action of an in-app notice that opens its conversation. */
	OPEN: 'Open',
	/** The body of the notification the settings send to try the system out. */
	TEST_BODY: 'Notifications work.',
	TEST_BUTTON: 'Send a test notification',
	/** Shown under the test button: the browser cannot tell when the system hides a notification. */
	TEST_HINT:
		'Nothing appeared? Allow notifications for your browser in the system settings and turn off Do\u00A0Not\u00A0Disturb.',
	/** Title of a notification about a conversation with no name. */
	UNTITLED: 'Llama Chat'
} as const;

/** Why notifications cannot be turned on, for the permission states that prevent it. */
export const NOTIFICATION_UNAVAILABLE_TEXT: Partial<Record<NotificationPermissionState, string>> = {
	[NotificationPermissionState.DENIED]:
		'System notifications are blocked for this site. Allow them in the site settings of your browser.',
	[NotificationPermissionState.UNSUPPORTED]:
		'System notifications need HTTPS or localhost, and a browser that supports them.'
};
