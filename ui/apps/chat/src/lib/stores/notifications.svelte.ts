/**
 * notificationsStore - System notifications and in-app notices for conversations that need the user
 *
 * Holds the browser's permission for the page and shows a notification of the operating system
 * when a conversation ends a reply, asks for input or stops with an error, plus a notice inside
 * the app. Events are passed to the other tabs of the app too, so the tab the user looks at can
 * show the notice. Which events are shown is decided by `shouldNotify` and `shouldShowInAppNotice`;
 * this store only gathers what the rules read.
 */

import {
	NOTIFICATION_BROADCAST_CHANNEL,
	NOTIFICATION_EVENT_SETTING_KEYS,
	NOTIFICATION_IN_APP_DURATION_MS,
	NOTIFICATION_TEXT,
	SETTINGS_KEYS
} from '#lib/constants/index.ts';
import {
	type NotificationChannel,
	type NotificationEvent,
	NotificationPermissionState
} from '#lib/enums/index.ts';
import { RouterService } from '#lib/services/router.service.ts';
// direct imports between stores, not via the barrel, to avoid circular deps
import { conversationsStore } from '#lib/stores/conversations/index.svelte.ts';
import { settingsStore } from '#lib/stores/settings/index.svelte.ts';
import type {
	InAppNoticeContext,
	NotificationBroadcast,
	NotificationContext
} from '#lib/types/index.ts';
import { isNotificationBroadcast } from '#lib/utils/notification-broadcast.ts';
import {
	channelShowsInApp,
	channelShowsSystem,
	readNotificationChannel
} from '#lib/utils/notification-channel.ts';
import { shouldNotify, shouldShowInAppNotice } from '#lib/utils/notification-rule.ts';
import { goto } from '$app/navigation';
import { SvelteMap } from 'svelte/reactivity';
import { toast } from 'svelte-sonner';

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

function readChannel(): NotificationChannel {
	return readNotificationChannel(settingsStore.config[SETTINGS_KEYS.NOTIFICATION_CHANNEL]);
}

function readContext(event: NotificationEvent, conversationId: string): NotificationContext {
	const config = settingsStore.config;

	return {
		event,
		hasWindowFocus: document.hasFocus(),
		isActiveConversation: conversationsStore.activeConversation?.id === conversationId,
		isDocumentVisible: !document.hidden,
		isEventEnabled: Boolean(config[NOTIFICATION_EVENT_SETTING_KEYS[event]]),
		notifyWhenOnScreen: Boolean(config[SETTINGS_KEYS.NOTIFY_WHEN_ON_SCREEN])
	};
}

function conversationTitle(conversationId: string): string {
	const conversation = conversationsStore.conversations.find(({ id }) => id === conversationId);

	return conversation?.name || NOTIFICATION_TEXT.UNTITLED;
}

function openConversation(conversationId: string): void {
	goto(RouterService.chat(conversationId)).catch((error: unknown) => {
		console.error('Failed to open the conversation of a notification:', error);
	});
}

function createNotification(title: string, body: string): Notification | undefined {
	try {
		return new Notification(title, { body });
	} catch (error) {
		// some browsers only take notifications from a service worker
		console.warn('Failed to show a notification:', error);

		return undefined;
	}
}

class NotificationsStore {
	permission = $state(readPermission());

	private channel: BroadcastChannel | undefined;

	// the notification shown last for each conversation, closed when the next one replaces it
	private shown = new SvelteMap<string, Notification>();

	/** The browser can show notifications for this page, once the user allows them */
	get isAvailable(): boolean {
		return this.permission !== NotificationPermissionState.UNSUPPORTED;
	}

	/** Takes the events of the other tabs of the app, and passes this tab's to them, until the returned function is called */
	listen(): () => void {
		if (!('BroadcastChannel' in globalThis)) return () => {};

		const channel = new BroadcastChannel(NOTIFICATION_BROADCAST_CHANNEL);

		channel.addEventListener('message', ({ data }) => this.receive(data));
		this.channel = channel;

		return () => {
			channel.close();

			if (this.channel === channel) this.channel = undefined;
		};
	}

	/** Shows a system notification, an in-app notice or both for an event of a conversation, as the settings and the rules allow, and passes the event to the other tabs */
	notify(event: NotificationEvent, conversationId: string): void {
		// all tabs share the settings, so with notifications off no tab shows anything
		if (!settingsStore.config[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]) return;

		const context = readContext(event, conversationId);
		const title = conversationTitle(conversationId);
		const broadcast: NotificationBroadcast = { conversationId, event, title };

		if (channelShowsSystem(readChannel())) this.notifySystem(context, title, conversationId);

		this.channel?.postMessage(broadcast);
		this.notifyInApp({ ...context, isFromOtherTab: false }, title, conversationId);
	}

	/** Asks the browser for the permission. Call it from a click: browsers ignore it otherwise. */
	async requestPermission(): Promise<NotificationPermissionState> {
		if (this.isAvailable) {
			await Notification.requestPermission();
			this.permission = readPermission();
		}

		return this.permission;
	}

	/** Shows a notification outside the rules, so the user sees whether the system lets it through. Call it from a click. */
	async sendTest(): Promise<NotificationPermissionState> {
		if (readPermission() === NotificationPermissionState.DEFAULT) {
			await this.requestPermission();
		} else {
			this.permission = readPermission();
		}

		if (this.permission === NotificationPermissionState.GRANTED) {
			createNotification(NOTIFICATION_TEXT.UNTITLED, NOTIFICATION_TEXT.TEST_BODY);
		}

		return this.permission;
	}

	private notifyInApp(context: InAppNoticeContext, title: string, conversationId: string): void {
		if (!settingsStore.config[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]) return;

		if (!channelShowsInApp(readChannel())) return;

		if (!shouldShowInAppNotice(context)) return;

		toast.info(title, {
			action: { label: NOTIFICATION_TEXT.OPEN, onClick: () => openConversation(conversationId) },
			description: NOTIFICATION_TEXT.BODY[context.event],
			duration: NOTIFICATION_IN_APP_DURATION_MS
		});
	}

	private notifySystem(context: NotificationContext, title: string, conversationId: string): void {
		// the user may have changed it in the browser since the page asked
		this.permission = readPermission();

		if (this.permission !== NotificationPermissionState.GRANTED) return;

		if (!shouldNotify(context)) return;

		const notification = createNotification(title, NOTIFICATION_TEXT.BODY[context.event]);

		if (!notification) return;

		this.shown.get(conversationId)?.close();
		this.shown.set(conversationId, notification);

		notification.addEventListener('click', () => {
			window.focus();
			notification.close();
			openConversation(conversationId);
		});
		notification.addEventListener('close', () => {
			if (this.shown.get(conversationId) === notification) this.shown.delete(conversationId);
		});
	}

	private receive(data: unknown): void {
		if (!isNotificationBroadcast(data)) return;

		const { conversationId, event, title } = data;

		this.notifyInApp(
			{ ...readContext(event, conversationId), isFromOtherTab: true },
			title,
			conversationId
		);
	}
}

export const notificationsStore = new NotificationsStore();
