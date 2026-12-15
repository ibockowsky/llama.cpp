import { MS_PER_SECOND } from './formatters.constants';
import { SETTINGS_KEYS } from './settings-keys.constants';
import {
	NotificationChannel,
	NotificationEvent,
	NotificationPermissionState,
	NotificationSound,
	NotificationToneWaveform
} from '#lib/enums/index.ts';
import type { NotificationToneStep } from '#lib/types/index.ts';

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

/** The settings that pick the notification sound. */
export const NOTIFICATION_SOUND_SETTING_KEYS: readonly string[] = [
	SETTINGS_KEYS.NOTIFICATION_SOUND
];

/** The sound used when the stored one is missing or unknown. */
export const NOTIFICATION_SOUND_DEFAULT = NotificationSound.CHIME;

/** Ramp-in duration for each synthesized note to avoid clicks, in seconds. */
export const NOTIFICATION_SOUND_ATTACK_SECONDS = 0.008;

/** Non-zero floor gain used as the target of Web Audio exponential ramps. */
export const NOTIFICATION_SOUND_MIN_GAIN = 0.0001;

/** Synthesized tone sequences for every audible notification sound preset. */
export const NOTIFICATION_SOUND_PRESETS: Record<
	Exclude<NotificationSound, NotificationSound.NONE>,
	readonly NotificationToneStep[]
> = {
	[NotificationSound.BELL]: [
		{
			delaySeconds: 0,
			durationSeconds: 0.24,
			frequencyHz: 1318.5,
			gain: 0.14,
			waveform: NotificationToneWaveform.TRIANGLE
		},
		{
			delaySeconds: 0.11,
			durationSeconds: 0.34,
			frequencyHz: 987.8,
			gain: 0.12,
			waveform: NotificationToneWaveform.TRIANGLE
		}
	],
	[NotificationSound.CHIME]: [
		{
			delaySeconds: 0,
			durationSeconds: 0.26,
			frequencyHz: 1046.5,
			gain: 0.16,
			waveform: NotificationToneWaveform.SINE
		},
		{
			delaySeconds: 0,
			durationSeconds: 0.2,
			frequencyHz: 2093,
			gain: 0.04,
			waveform: NotificationToneWaveform.SINE
		},
		{
			delaySeconds: 0.11,
			durationSeconds: 0.34,
			frequencyHz: 1568,
			gain: 0.16,
			waveform: NotificationToneWaveform.SINE
		}
	],
	[NotificationSound.DROP]: [
		{
			delaySeconds: 0,
			durationSeconds: 0.22,
			endFrequencyHz: 780,
			frequencyHz: 520,
			gain: 0.18,
			waveform: NotificationToneWaveform.SINE
		},
		{
			delaySeconds: 0,
			durationSeconds: 0.14,
			endFrequencyHz: 1560,
			frequencyHz: 1040,
			gain: 0.05,
			waveform: NotificationToneWaveform.TRIANGLE
		}
	],
	[NotificationSound.GLASS]: [
		{
			delaySeconds: 0,
			durationSeconds: 0.46,
			frequencyHz: 880,
			gain: 0.13,
			waveform: NotificationToneWaveform.SINE
		},
		{
			delaySeconds: 0.014,
			durationSeconds: 0.48,
			frequencyHz: 1318.5,
			gain: 0.11,
			waveform: NotificationToneWaveform.SINE
		},
		{
			delaySeconds: 0.028,
			durationSeconds: 0.36,
			frequencyHz: 2217.5,
			gain: 0.04,
			waveform: NotificationToneWaveform.SINE
		}
	]
};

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

/** The status-lamp orb class for each notification event. */
export const NOTIFICATION_EVENT_LAMP_CLASS: Record<NotificationEvent, string> = {
	[NotificationEvent.CONTINUE_REQUEST]: 'orb-warning',
	[NotificationEvent.ERROR]: 'orb-danger',
	[NotificationEvent.PERMISSION_REQUEST]: 'orb-warning',
	[NotificationEvent.RESPONSE_COMPLETE]: 'orb-success'
};

/** How long an in-app notice stays on screen. */
export const NOTIFICATION_IN_APP_DURATION_MS = 8 * MS_PER_SECOND;

/** An event a conversation repeats within this time is one failure or reply seen by several handlers, and notifies once. */
export const NOTIFICATION_REPEAT_WINDOW_MS = 2 * MS_PER_SECOND;

/** Prefix for in-app toast ids so a newer event for the same conversation replaces the previous one. */
export const NOTIFICATION_TOAST_ID_PREFIX = 'notification:';

/** Corner where in-app notification toasts appear. */
export const NOTIFICATION_TOAST_POSITION = 'top-right' as const;

export const NOTIFICATION_TEXT = {
	/** The body of a notification: why the conversation asks for attention. */
	BODY: {
		[NotificationEvent.CONTINUE_REQUEST]: 'Turn limit reached. Waiting for you to continue.',
		[NotificationEvent.ERROR]: 'The reply stopped with an error.',
		[NotificationEvent.PERMISSION_REQUEST]: 'Waiting for permission to run a tool.',
		[NotificationEvent.RESPONSE_COMPLETE]: 'The reply is ready.'
	} satisfies Record<NotificationEvent, string>,
	/** Accessible label of the close button of an in-app notice. */
	DISMISS: 'Dismiss notification',
	/** Title of the settings that turn single events on or off, for both kinds of notice. */
	EVENTS: 'Events',
	/** Label of the action of an in-app notice that opens its conversation. */
	OPEN: 'Open',
	/** Button in the settings that previews the chosen notification sound and unlocks audio. */
	PREVIEW_SOUND: 'Play sound',
	/** Shown under the sound setting when browser autoplay refused the last sound. */
	SOUND_BLOCKED:
		'The browser blocked the sound. Click Play\u00A0sound once to allow audio on this\u00A0page.',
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
