/**
 * notificationsStore - System notifications for conversations that need the user
 *
 * Holds the browser's permission for the page and shows a notification of the operating system
 * when a conversation ends a reply, asks for input or stops with an error. Which events are
 * shown is decided by `shouldNotify`; this store only gathers what the rule reads.
 */

import {
	NOTIFICATION_EVENT_SETTING_KEYS,
	NOTIFICATION_TEXT,
	SETTINGS_KEYS
} from '#lib/constants/index.ts';
import { type NotificationEvent, NotificationPermissionState } from '#lib/enums/index.ts';
import { RouterService } from '#lib/services/router.service.ts';
// direct imports between stores, not via the barrel, to avoid circular deps
import { conversationsStore } from '#lib/stores/conversations/index.svelte.ts';
import { settingsStore } from '#lib/stores/settings/index.svelte.ts';
import type { NotificationContext } from '#lib/types/index.ts';
import { shouldNotify } from '#lib/utils/notification-rule.ts';
import { goto } from '$app/navigation';
import { SvelteMap } from 'svelte/reactivity';

function readPermission(): NotificationPermissionState {
	// a page outside a secure context has the API, but can never be granted
	if (!globalThis.isSecureContext || !('Notification' in globalThis)) {
		return NotificationPermissionState.UNSUPPORTED;
	}

	return (
		Object.values(NotificationPermissionState).find((state) => state === Notification.permission) ??
		NotificationPermissionState.UNSUPPORTED
	);
}

class NotificationsStore {
	permission = $state(readPermission());

	// the notification shown last for each conversation, closed when the next one replaces it
	private shown = new SvelteMap<string, Notification>();

	/** The browser can show notifications for this page, once the user allows them */
	get isAvailable(): boolean {
		return this.permission !== NotificationPermissionState.UNSUPPORTED;
	}

	/** Shows a notification for an event of a conversation, when the settings and the rule allow it */
	notify(event: NotificationEvent, conversationId: string): void {
		const config = settingsStore.config;

		if (!config[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]) return;

		// the user may have changed it in the browser since the page asked
		this.permission = readPermission();

		if (this.permission !== NotificationPermissionState.GRANTED) return;

		const context: NotificationContext = {
			event,
			hasWindowFocus: document.hasFocus(),
			isActiveConversation: conversationsStore.activeConversation?.id === conversationId,
			isDocumentVisible: !document.hidden,
			isEventEnabled: Boolean(config[NOTIFICATION_EVENT_SETTING_KEYS[event]]),
			notifyWhenOnScreen: Boolean(config[SETTINGS_KEYS.NOTIFY_WHEN_ON_SCREEN])
		};

		if (!shouldNotify(context)) return;

		this.show(event, conversationId);
	}

	/** Asks the browser for the permission. Call it from a click: browsers ignore it otherwise. */
	async requestPermission(): Promise<NotificationPermissionState> {
		if (this.isAvailable) {
			await Notification.requestPermission();
			this.permission = readPermission();
		}

		return this.permission;
	}

	private show(event: NotificationEvent, conversationId: string): void {
		const conversation = conversationsStore.conversations.find(({ id }) => id === conversationId);

		let notification: Notification;

		try {
			notification = new Notification(conversation?.name || NOTIFICATION_TEXT.UNTITLED, {
				body: NOTIFICATION_TEXT.BODY[event]
			});
		} catch (error) {
			// some browsers only take notifications from a service worker
			console.warn('Failed to show a notification:', error);

			return;
		}

		this.shown.get(conversationId)?.close();
		this.shown.set(conversationId, notification);

		notification.addEventListener('click', () => {
			window.focus();
			notification.close();
			goto(RouterService.chat(conversationId)).catch((error: unknown) => {
				console.error('Failed to open the conversation of a notification:', error);
			});
		});
		notification.addEventListener('close', () => {
			if (this.shown.get(conversationId) === notification) this.shown.delete(conversationId);
		});
	}
}

export const notificationsStore = new NotificationsStore();
