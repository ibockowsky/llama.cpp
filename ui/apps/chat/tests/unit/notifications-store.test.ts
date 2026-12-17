// The notifications store against a fake Notification: what the permission reads as, what
// keeps a notification from showing, what a shown one does when it is clicked or replaced,
// when an in-app notice goes with it, how events pass between tabs, and the test notification
// of the settings.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shouldNotify = vi.fn(() => true);
const shouldShowInAppNotice = vi.fn(() => true);
const goto = vi.fn(async () => {});
const toastCustom = vi.fn();
const FakeNotificationToast = vi.fn();
const playNotificationSound = vi.fn(async () => true);

vi.mock('#lib/components/app/misc/NotificationToast.svelte', () => ({
	default: FakeNotificationToast
}));
vi.mock('#lib/services/database.service.ts', () => ({ DatabaseService: {} }));
vi.mock('#lib/utils/notification-rule.ts', () => ({ shouldNotify, shouldShowInAppNotice }));
vi.mock('#lib/utils/notification-sound.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/utils/notification-sound.ts')>();

	return { ...actual, playNotificationSound };
});
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('svelte-sonner', () => ({
	toast: Object.assign(vi.fn(), {
		custom: toastCustom,
		error: vi.fn(),
		info: vi.fn(),
		success: vi.fn(),
		warning: vi.fn()
	})
}));

import {
	NOTIFICATION_BROADCAST_CHANNEL,
	NOTIFICATION_IN_APP_DURATION_MS,
	NOTIFICATION_REPEAT_WINDOW_MS,
	NOTIFICATION_TEXT,
	NOTIFICATION_TOAST_ID_PREFIX,
	NOTIFICATION_TOAST_POSITION,
	SETTINGS_KEYS
} from '#lib/constants/index.ts';
import {
	NotificationChannel,
	NotificationEvent,
	NotificationPermissionState,
	NotificationSound
} from '#lib/enums/index.ts';
import { RouterService } from '#lib/services/router.service.ts';
import type { DatabaseConversation } from '#lib/types/database.js';

const CONV_ID = 'conv-1';
const CONV_NAME = 'Trip plan';

class FakeNotification extends EventTarget {
	close = vi.fn(() => this.dispatchEvent(new Event('close')));
	static instances: FakeNotification[] = [];
	static permission: NotificationPermission = 'granted';

	static requestPermission = vi.fn(async () => FakeNotification.permission);

	constructor(
		public title: string,
		public options?: NotificationOptions
	) {
		super();
		FakeNotification.instances.push(this);
	}
}

class FakeBroadcastChannel extends EventTarget {
	close = vi.fn();
	static instances: FakeBroadcastChannel[] = [];
	postMessage = vi.fn();

	constructor(public name: string) {
		super();
		FakeBroadcastChannel.instances.push(this);
	}

	receive(data: unknown) {
		this.dispatchEvent(new MessageEvent('message', { data }));
	}
}

const focus = vi.fn();

// the store reads the permission when its module loads, so each test loads it after its stubs
async function loadStores(
	enabled = true,
	channel = NotificationChannel.SYSTEM,
	sound = NotificationSound.CHIME
) {
	vi.resetModules();

	const { conversationsStore } = await import('#lib/stores/conversations/index.svelte.ts');
	const { notificationsStore } = await import('#lib/stores/notifications.svelte.ts');
	const { settingsStore } = await import('#lib/stores/settings/index.svelte.ts');

	// set after the imports: modules that find a document at load time expect a whole browser
	vi.stubGlobal('document', { hasFocus: () => false, hidden: true });
	vi.stubGlobal('window', { focus });

	conversationsStore.conversations = [{ id: CONV_ID, name: CONV_NAME } as DatabaseConversation];
	settingsStore.config = {
		...settingsStore.config,
		[SETTINGS_KEYS.NOTIFICATION_CHANNEL]: channel,
		[SETTINGS_KEYS.NOTIFICATION_SOUND]: sound,
		[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]: enabled,
		[SETTINGS_KEYS.NOTIFY_ERROR]: false
	};

	return { conversationsStore, notificationsStore, settingsStore };
}

beforeEach(() => {
	FakeNotification.instances = [];
	FakeNotification.permission = 'granted';
	FakeBroadcastChannel.instances = [];
	shouldNotify.mockClear().mockReturnValue(true);
	shouldShowInAppNotice.mockClear().mockReturnValue(true);
	playNotificationSound.mockClear().mockResolvedValue(true);
	goto.mockClear();
	toastCustom.mockClear();
	FakeNotification.requestPermission.mockClear();
	focus.mockClear();
	vi.stubGlobal('Notification', FakeNotification);
	vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
	vi.stubGlobal('isSecureContext', true);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('notificationsStore permission', () => {
	it('is unsupported outside a secure context, and does not ask', async () => {
		vi.stubGlobal('isSecureContext', false);

		const { notificationsStore } = await loadStores();

		expect(notificationsStore.isAvailable).toBe(false);
		expect(await notificationsStore.requestPermission()).toBe(
			NotificationPermissionState.UNSUPPORTED
		);
		expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
	});

	it('is unsupported in a browser without the API', async () => {
		vi.stubGlobal('Notification', undefined);
		// stubGlobal leaves the key in place, which `in` would still find
		Reflect.deleteProperty(globalThis, 'Notification');

		const { notificationsStore } = await loadStores();

		expect(notificationsStore.permission).toBe(NotificationPermissionState.UNSUPPORTED);
	});

	it('reads what the user answered', async () => {
		FakeNotification.permission = 'default';

		const { notificationsStore } = await loadStores();

		expect(notificationsStore.permission).toBe(NotificationPermissionState.DEFAULT);

		FakeNotification.permission = 'denied';

		expect(await notificationsStore.requestPermission()).toBe(NotificationPermissionState.DENIED);
		expect(notificationsStore.permission).toBe(NotificationPermissionState.DENIED);
	});
});

describe('notificationsStore.notify', () => {
	it('shows the body it is given, such as how a reply failed, everywhere it notifies', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);
		const body = 'The model did not load.';

		notificationsStore.listen();
		notificationsStore.notify(NotificationEvent.ERROR, CONV_ID, body);

		expect(FakeNotification.instances[0].options?.body).toBe(body);
		expect(FakeBroadcastChannel.instances[0].postMessage).toHaveBeenCalledWith(
			expect.objectContaining({ body })
		);
	});

	it('shows the conversation title with the reason, and hands the rule what it reads', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances).toHaveLength(1);
		expect(FakeNotification.instances[0].title).toBe(CONV_NAME);
		expect(FakeNotification.instances[0].options?.body).toBe(
			NOTIFICATION_TEXT.BODY[NotificationEvent.RESPONSE_COMPLETE]
		);
		expect(shouldNotify).toHaveBeenCalledWith({
			event: NotificationEvent.RESPONSE_COMPLETE,
			hasWindowFocus: false,
			isActiveConversation: false,
			isDocumentVisible: false,
			isEventEnabled: true,
			notifyWhenOnScreen: false
		});
	});

	it('tells the rule when the event is turned off and the conversation is the open one', async () => {
		const { conversationsStore, notificationsStore } = await loadStores();

		conversationsStore.activeConversation = conversationsStore.conversations[0];
		notificationsStore.notify(NotificationEvent.ERROR, CONV_ID);

		expect(shouldNotify).toHaveBeenCalledWith(
			expect.objectContaining({ isActiveConversation: true, isEventEnabled: false })
		);
	});

	it('names a conversation it does not know by the app', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, 'unknown');

		expect(FakeNotification.instances[0].title).toBe(NOTIFICATION_TEXT.UNTITLED);
	});

	it('shows nothing when the setting is off', async () => {
		const { notificationsStore } = await loadStores(false);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(shouldNotify).not.toHaveBeenCalled();
		expect(FakeNotification.instances).toEqual([]);
	});

	it('shows nothing once the user took the permission back in the browser', async () => {
		const { notificationsStore } = await loadStores();

		FakeNotification.permission = 'denied';
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances).toEqual([]);
		expect(notificationsStore.permission).toBe(NotificationPermissionState.DENIED);
	});

	it('shows nothing when the rule says no', async () => {
		shouldNotify.mockReturnValue(false);

		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances).toEqual([]);
	});

	it('survives a browser that refuses notifications from a page', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		vi.stubGlobal(
			'Notification',
			class extends FakeNotification {
				constructor() {
					super('');

					throw new TypeError('Illegal constructor');
				}
			}
		);

		const { notificationsStore } = await loadStores();

		expect(() =>
			notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID)
		).not.toThrow();
	});

	it('replaces the notification a conversation already shows', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.PERMISSION_REQUEST, CONV_ID);
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, 'other');

		const [first, second, other] = FakeNotification.instances;

		expect(first.close).toHaveBeenCalledOnce();
		expect(second.close).not.toHaveBeenCalled();
		expect(other.close).not.toHaveBeenCalled();
	});

	it('notifies once when several handlers report the same failure', async () => {
		vi.useFakeTimers();

		try {
			const { notificationsStore } = await loadStores();
			const stop = notificationsStore.listen();
			const [channel] = FakeBroadcastChannel.instances;

			notificationsStore.notify(NotificationEvent.ERROR, CONV_ID);
			vi.advanceTimersByTime(NOTIFICATION_REPEAT_WINDOW_MS - 1);
			notificationsStore.notify(NotificationEvent.ERROR, CONV_ID);

			expect(FakeNotification.instances).toHaveLength(1);
			expect(playNotificationSound).toHaveBeenCalledOnce();
			expect(channel.postMessage).toHaveBeenCalledOnce();

			// another event of the same conversation is no repeat
			notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

			expect(FakeNotification.instances).toHaveLength(2);
			stop();
		} finally {
			vi.useRealTimers();
		}
	});

	it('notifies the same event again once the moment has passed', async () => {
		vi.useFakeTimers();

		try {
			const { notificationsStore } = await loadStores();

			notificationsStore.notify(NotificationEvent.ERROR, CONV_ID);
			vi.advanceTimersByTime(NOTIFICATION_REPEAT_WINDOW_MS);
			notificationsStore.notify(NotificationEvent.ERROR, CONV_ID);

			expect(FakeNotification.instances).toHaveLength(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('opens the conversation when the notification is clicked', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);
		FakeNotification.instances[0].dispatchEvent(new Event('click'));

		expect(focus).toHaveBeenCalledOnce();
		expect(FakeNotification.instances[0].close).toHaveBeenCalledOnce();
		expect(goto).toHaveBeenCalledWith(RouterService.chat(CONV_ID));
	});
});

describe('notificationsStore in-app notice', () => {
	it('reads nothing of the page when notifications are off', async () => {
		const { notificationsStore } = await loadStores(false);

		vi.stubGlobal('document', undefined);

		expect(() =>
			notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID)
		).not.toThrow();
		expect(shouldShowInAppNotice).not.toHaveBeenCalled();
	});

	it('shows no notice and asks no rule for system notifications only', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.SYSTEM);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(shouldShowInAppNotice).not.toHaveBeenCalled();
		expect(toastCustom).not.toHaveBeenCalled();
	});

	it('shows the custom top-right toast with the event and title, and opens the conversation on click', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.notify(NotificationEvent.PERMISSION_REQUEST, CONV_ID);

		expect(toastCustom).toHaveBeenCalledWith(FakeNotificationToast, {
			componentProps: {
				body: NOTIFICATION_TEXT.BODY[NotificationEvent.PERMISSION_REQUEST],
				event: NotificationEvent.PERMISSION_REQUEST,
				onOpen: expect.any(Function),
				title: CONV_NAME
			},
			duration: NOTIFICATION_IN_APP_DURATION_MS,
			id: `${NOTIFICATION_TOAST_ID_PREFIX}${CONV_ID}`,
			position: NOTIFICATION_TOAST_POSITION
		});

		toastCustom.mock.calls[0][1].componentProps.onOpen();

		expect(goto).toHaveBeenCalledWith(RouterService.chat(CONV_ID));
	});

	it('shows only the notice for in-app notices only', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.IN_APP);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(shouldNotify).not.toHaveBeenCalled();
		expect(FakeNotification.instances).toEqual([]);
		expect(toastCustom).toHaveBeenCalledOnce();
	});

	it('still shows the notice when the permission is refused', async () => {
		FakeNotification.permission = 'denied';

		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances).toEqual([]);
		expect(toastCustom).toHaveBeenCalledOnce();
	});

	it('shows nothing when the rule says no', async () => {
		shouldShowInAppNotice.mockReturnValue(false);

		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(toastCustom).not.toHaveBeenCalled();
	});
});

describe('notificationsStore.sendTest', () => {
	it('shows a notification without the settings or the rule', async () => {
		const { notificationsStore } = await loadStores(false);

		expect(await notificationsStore.sendTest()).toBe(NotificationPermissionState.GRANTED);
		expect(shouldNotify).not.toHaveBeenCalled();
		expect(FakeNotification.instances).toHaveLength(1);
		expect(FakeNotification.instances[0].title).toBe(NOTIFICATION_TEXT.UNTITLED);
		expect(FakeNotification.instances[0].options?.body).toBe(NOTIFICATION_TEXT.TEST_BODY);
	});

	it('asks for the permission first when the user has not answered yet', async () => {
		FakeNotification.permission = 'default';

		const { notificationsStore } = await loadStores();

		FakeNotification.requestPermission.mockImplementationOnce(async () => {
			FakeNotification.permission = 'granted';

			return FakeNotification.permission;
		});

		expect(await notificationsStore.sendTest()).toBe(NotificationPermissionState.GRANTED);
		expect(FakeNotification.requestPermission).toHaveBeenCalledOnce();
		expect(FakeNotification.instances).toHaveLength(1);
	});

	it('shows nothing when the permission is refused', async () => {
		FakeNotification.permission = 'denied';

		const { notificationsStore } = await loadStores();

		expect(await notificationsStore.sendTest()).toBe(NotificationPermissionState.DENIED);
		expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
		expect(FakeNotification.instances).toEqual([]);
	});
});

describe('notificationsStore between tabs', () => {
	const BROADCAST = {
		body: NOTIFICATION_TEXT.BODY[NotificationEvent.RESPONSE_COMPLETE],
		conversationId: CONV_ID,
		event: NotificationEvent.RESPONSE_COMPLETE,
		hasPlayedSound: false,
		title: 'Named in the other tab'
	};

	it('passes each event on, with the title of the conversation', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.listen();
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		const [channel] = FakeBroadcastChannel.instances;

		expect(channel.name).toBe(NOTIFICATION_BROADCAST_CHANNEL);
		expect(channel.postMessage).toHaveBeenCalledWith({
			...BROADCAST,
			hasPlayedSound: true,
			title: CONV_NAME
		});
	});

	it('shows a notice for an event of another tab, under the title that tab sent, and plays sound when the sender did not', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.listen();
		FakeBroadcastChannel.instances[0].receive(BROADCAST);

		expect(shouldShowInAppNotice).toHaveBeenCalledWith(
			expect.objectContaining({ isFromOtherTab: true })
		);
		expect(shouldNotify).not.toHaveBeenCalled();
		expect(FakeNotification.instances).toEqual([]);
		expect(toastCustom).toHaveBeenCalledWith(
			FakeNotificationToast,
			expect.objectContaining({
				componentProps: expect.objectContaining({ title: BROADCAST.title }),
				position: NOTIFICATION_TOAST_POSITION
			})
		);
		expect(playNotificationSound).toHaveBeenCalledWith(NotificationSound.CHIME);
	});

	it('does not play a second sound when the sending tab already played it', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.listen();
		FakeBroadcastChannel.instances[0].receive({ ...BROADCAST, hasPlayedSound: true });

		expect(toastCustom).toHaveBeenCalledOnce();
		expect(playNotificationSound).not.toHaveBeenCalled();
	});

	it('ignores a message it does not know', async () => {
		const { notificationsStore } = await loadStores(true, NotificationChannel.BOTH);

		notificationsStore.listen();
		FakeBroadcastChannel.instances[0].receive({ ...BROADCAST, event: 'model_loaded' });

		expect(shouldShowInAppNotice).not.toHaveBeenCalled();
	});

	it('closes the channel and stops passing events on when it is stopped', async () => {
		const { notificationsStore } = await loadStores();
		const stop = notificationsStore.listen();
		const [channel] = FakeBroadcastChannel.instances;

		stop();
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(channel.close).toHaveBeenCalledOnce();
		expect(channel.postMessage).not.toHaveBeenCalled();
	});

	it('still notifies in a browser without the channel', async () => {
		vi.stubGlobal('BroadcastChannel', undefined);
		Reflect.deleteProperty(globalThis, 'BroadcastChannel');

		const { notificationsStore } = await loadStores();

		notificationsStore.listen()();
		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances).toHaveLength(1);
	});
});

describe('notificationsStore sound', () => {
	it('plays the chosen sound once when both system and in-app notices show, and silences the OS banner', async () => {
		const { notificationsStore } = await loadStores(
			true,
			NotificationChannel.BOTH,
			NotificationSound.GLASS
		);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances[0].options?.silent).toBe(true);
		expect(toastCustom).toHaveBeenCalledOnce();
		expect(playNotificationSound).toHaveBeenCalledTimes(1);
		expect(playNotificationSound).toHaveBeenCalledWith(NotificationSound.GLASS);
	});

	it('plays the sound for in-app notices only', async () => {
		const { notificationsStore } = await loadStores(
			true,
			NotificationChannel.IN_APP,
			NotificationSound.DROP
		);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(toastCustom).toHaveBeenCalledOnce();
		expect(playNotificationSound).toHaveBeenCalledWith(NotificationSound.DROP);
	});

	it('does not play when silent is selected, and leaves OS notification silent unset', async () => {
		const { notificationsStore } = await loadStores(
			true,
			NotificationChannel.SYSTEM,
			NotificationSound.NONE
		);

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);

		expect(FakeNotification.instances[0].options?.silent).toBeUndefined();
		expect(playNotificationSound).not.toHaveBeenCalled();
	});

	it('tracks autoplay refusal and clears it when preview succeeds', async () => {
		const { notificationsStore } = await loadStores(
			true,
			NotificationChannel.IN_APP,
			NotificationSound.BELL
		);

		playNotificationSound.mockResolvedValueOnce(false);
		expect(await notificationsStore.previewSound(NotificationSound.BELL)).toBe(false);
		expect(notificationsStore.isSoundBlocked).toBe(true);

		playNotificationSound.mockResolvedValueOnce(true);
		expect(await notificationsStore.previewSound(NotificationSound.BELL)).toBe(true);
		expect(notificationsStore.isSoundBlocked).toBe(false);
	});
});
