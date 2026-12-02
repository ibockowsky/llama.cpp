import { SETTINGS_KEYS } from './settings-keys.constants';
import { NotificationEvent, NotificationPermissionState } from '#lib/enums/index.ts';

/** The setting that turns each event on or off. */
export const NOTIFICATION_EVENT_SETTING_KEYS: Record<NotificationEvent, string> = {
	[NotificationEvent.CONTINUE_REQUEST]: SETTINGS_KEYS.NOTIFY_CONTINUE_REQUEST,
	[NotificationEvent.ERROR]: SETTINGS_KEYS.NOTIFY_ERROR,
	[NotificationEvent.PERMISSION_REQUEST]: SETTINGS_KEYS.NOTIFY_PERMISSION_REQUEST,
	[NotificationEvent.RESPONSE_COMPLETE]: SETTINGS_KEYS.NOTIFY_RESPONSE_COMPLETE
};

export const NOTIFICATION_TEXT = {
	/** The body of a notification: why the conversation asks for attention. */
	BODY: {
		[NotificationEvent.CONTINUE_REQUEST]: 'Turn limit reached. Waiting for you to continue.',
		[NotificationEvent.ERROR]: 'The reply stopped with an error.',
		[NotificationEvent.PERMISSION_REQUEST]: 'Waiting for permission to run a tool.',
		[NotificationEvent.RESPONSE_COMPLETE]: 'The reply is ready.'
	} satisfies Record<NotificationEvent, string>,
	/** Title of a notification about a conversation with no name. */
	UNTITLED: 'Llama Chat'
} as const;

/** Why notifications cannot be turned on, for the permission states that prevent it. */
export const NOTIFICATION_UNAVAILABLE_TEXT: Partial<Record<NotificationPermissionState, string>> = {
	[NotificationPermissionState.DENIED]:
		'Notifications are blocked for this site. Allow them in the site settings of your browser.',
	[NotificationPermissionState.UNSUPPORTED]:
		'System notifications need HTTPS or localhost, and a browser that supports them.'
};
