import { NotificationEvent } from '#lib/enums/index.ts';
import type { NotificationBroadcast } from '#lib/types/index.ts';

/**
 * Whether a message from another tab is an event it passed on. Another version of the app may send other shapes.
 */
export function isNotificationBroadcast(value: unknown): value is NotificationBroadcast {
	if (typeof value !== 'object' || value === null) return false;

	if (!('event' in value) || !('conversationId' in value)) return false;

	if (!('hasPlayedSound' in value) || !('title' in value) || !('body' in value)) return false;

	const { body, conversationId, event, hasPlayedSound, title } = value;

	return (
		typeof body === 'string' &&
		Object.values(NotificationEvent).some((known) => known === event) &&
		typeof conversationId === 'string' &&
		typeof hasPlayedSound === 'boolean' &&
		typeof title === 'string'
	);
}
