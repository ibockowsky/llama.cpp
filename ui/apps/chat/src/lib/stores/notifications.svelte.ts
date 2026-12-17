/**
 * notificationsStore - System notifications, in-app notices and sound for conversations that need the user
 *
 * Holds the browser's permission for the page and shows a notification of the operating system
 * when a conversation ends a reply, asks for input or stops with an error, plus a notice inside
 * the app and an optional synthesized sound. Events are passed to the other tabs of the app too,
 * so the tab the user looks at can show the notice. Which events are shown is decided by
 * `shouldNotify` and `shouldShowInAppNotice`; this store only gathers what the rules read.
 */

import NotificationToast from '#lib/components/app/misc/NotificationToast.svelte';
import {
	NOTIFICATION_BROADCAST_CHANNEL,
	NOTIFICATION_EVENT_SETTING_KEYS,
	NOTIFICATION_IN_APP_DURATION_MS,
	NOTIFICATION_REPEAT_WINDOW_MS,
	NOTIFICATION_TEXT,
	NOTIFICATION_TOAST_ID_PREFIX,
	NOTIFICATION_TOAST_POSITION,
	SETTINGS_KEYS
} from '#lib/constants/index.ts';
import {
	type NotificationChannel,
	type NotificationEvent,
	NotificationPermissionState,
	NotificationSound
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
import { playNotificationSound, readNotificationSound } from '#lib/utils/notification-sound.ts';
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

function readSound(): NotificationSound {
	return readNotificationSound(settingsStore.config[SETTINGS_KEYS.NOTIFICATION_SOUND]);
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

function createNotification(
	title: string,
	body: string,
	silent: boolean
): Notification | undefined {
	try {
		const options: NotificationOptions = silent ? { body, silent: true } : { body };

		return new Notification(title, options);
	} catch (error) {
		// some browsers only take notifications from a service worker
		console.warn('Failed to show a notification:', error);

		return undefined;
	}
}

class NotificationsStore {
	isSoundBlocked = $state(false);
	permission = $state(readPermission());

	private channel: BroadcastChannel | undefined;

	// when each conversation last notified each event: an error reaches the store from more than one handler
	private notifiedAt = new SvelteMap<string, number>();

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

	/**
	 * Shows a system notification, an in-app notice or both for an event of a conversation, plays the chosen sound once, and passes the event to the other tabs.
	 * The body says why the conversation asks for attention; a failed reply passes how it failed.
	 */
	notify(
		event: NotificationEvent,
		conversationId: string,
		body: string = NOTIFICATION_TEXT.BODY[event]
	): void {
		// all tabs share the settings, so with notifications off no tab shows anything
		if (!settingsStore.config[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]) return;

		if (this.isRepeat(event, conversationId)) return;

		const context = readContext(event, conversationId);
		const title = conversationTitle(conversationId);
		const sound = readSound();
		const silent = sound !== NotificationSound.NONE;
		const didShowSystem =
			channelShowsSystem(readChannel()) &&
			this.notifySystem(context, title, body, conversationId, silent);
		const didShowInApp = this.notifyInApp(
			{ ...context, isFromOtherTab: false },
			title,
			body,
			conversationId
		);
		const hasPlayedSound = (didShowSystem || didShowInApp) && sound !== NotificationSound.NONE;

		if (hasPlayedSound) {
			this.playSound(sound).catch((error: unknown) => {
				console.warn('Failed to play a notification sound:', error);
			});
		}

		const broadcast: NotificationBroadcast = {
			body,
			conversationId,
			event,
			hasPlayedSound,
			title
		};

		this.channel?.postMessage(broadcast);
	}

	/** Plays the given sound from a click gesture so the user can hear it and unlock audio on the page. */
	async previewSound(sound: NotificationSound): Promise<boolean> {
		return this.playSound(sound);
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
	async sendTest(sound = readSound()): Promise<NotificationPermissionState> {
		if (readPermission() === NotificationPermissionState.DEFAULT) {
			await this.requestPermission();
		} else {
			this.permission = readPermission();
		}

		if (this.permission === NotificationPermissionState.GRANTED) {
			const silent = sound !== NotificationSound.NONE;

			createNotification(NOTIFICATION_TEXT.UNTITLED, NOTIFICATION_TEXT.TEST_BODY, silent);

			if (silent) {
				await this.playSound(sound);
			}
		}

		return this.permission;
	}

	/** Whether the conversation notified the same event a moment ago, and marks it as notified now */
	private isRepeat(event: NotificationEvent, conversationId: string): boolean {
		const key = `${conversationId}:${event}`;
		const now = Date.now();
		const previous = this.notifiedAt.get(key);

		this.notifiedAt.set(key, now);

		return previous !== undefined && now - previous < NOTIFICATION_REPEAT_WINDOW_MS;
	}

	private notifyInApp(
		context: InAppNoticeContext,
		title: string,
		body: string,
		conversationId: string
	): boolean {
		if (!settingsStore.config[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]) return false;

		if (!channelShowsInApp(readChannel())) return false;

		if (!shouldShowInAppNotice(context)) return false;

		toast.custom(NotificationToast, {
			componentProps: {
				body,
				event: context.event,
				onOpen: () => openConversation(conversationId),
				title
			},
			duration: NOTIFICATION_IN_APP_DURATION_MS,
			id: `${NOTIFICATION_TOAST_ID_PREFIX}${conversationId}`,
			position: NOTIFICATION_TOAST_POSITION
		});

		return true;
	}

	private notifySystem(
		context: NotificationContext,
		title: string,
		body: string,
		conversationId: string,
		silent: boolean
	): boolean {
		// the user may have changed it in the browser since the page asked
		this.permission = readPermission();

		if (this.permission !== NotificationPermissionState.GRANTED) return false;

		if (!shouldNotify(context)) return false;

		const notification = createNotification(title, body, silent);

		if (!notification) return false;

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

		return true;
	}

	private async playSound(sound: NotificationSound): Promise<boolean> {
		if (sound === NotificationSound.NONE) {
			this.isSoundBlocked = false;

			return true;
		}

		const played = await playNotificationSound(sound);

		this.isSoundBlocked = !played;

		return played;
	}

	private receive(data: unknown): void {
		if (!isNotificationBroadcast(data)) return;

		const { body, conversationId, event, hasPlayedSound, title } = data;
		const didShowInApp = this.notifyInApp(
			{ ...readContext(event, conversationId), isFromOtherTab: true },
			title,
			body,
			conversationId
		);

		if (didShowInApp && !hasPlayedSound) {
			const sound = readSound();

			if (sound !== NotificationSound.NONE) {
				this.playSound(sound).catch((error: unknown) => {
					console.warn('Failed to play a notification sound:', error);
				});
			}
		}
	}
}

export const notificationsStore = new NotificationsStore();
