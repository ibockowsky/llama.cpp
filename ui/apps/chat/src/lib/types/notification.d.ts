import type { NotificationEvent } from '#lib/enums/index.ts';

/** What the notification rule knows about an event when it decides whether to notify. */
export interface NotificationContext {
	event: NotificationEvent;
	/** The window of the app has the keyboard focus. */
	hasWindowFocus: boolean;
	/** The event belongs to the conversation the chat is on. */
	isActiveConversation: boolean;
	/** The tab is the visible one of its window. */
	isDocumentVisible: boolean;
	/** The user turned this event on in the settings. */
	isEventEnabled: boolean;
	/** The user asked for notifications about the conversation on screen too. */
	notifyWhenOnScreen: boolean;
}
