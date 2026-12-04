/**
 * Where the app tells the user about an event: a system notification, a notice in the app, or both.
 */
export enum NotificationChannel {
	BOTH = 'both',
	IN_APP = 'in_app',
	SYSTEM = 'system'
}

/**
 * What makes a conversation ask for the user's attention.
 */
export enum NotificationEvent {
	CONTINUE_REQUEST = 'continue_request',
	ERROR = 'error',
	PERMISSION_REQUEST = 'permission_request',
	RESPONSE_COMPLETE = 'response_complete'
}

/**
 * Whether the browser lets the page show system notifications.
 * The first three values mirror `Notification.permission`.
 */
export enum NotificationPermissionState {
	DEFAULT = 'default',
	DENIED = 'denied',
	GRANTED = 'granted',
	UNSUPPORTED = 'unsupported'
}
