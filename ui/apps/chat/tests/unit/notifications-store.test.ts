// The notifications store against a fake Notification: what the permission reads as, what
// keeps a notification from showing, and what a shown one does when it is clicked or replaced.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shouldNotify = vi.fn(() => true);
const goto = vi.fn(async () => {});

vi.mock('#lib/services/database.service.ts', () => ({ DatabaseService: {} }));
vi.mock('#lib/utils/notification-rule.ts', () => ({ shouldNotify }));
vi.mock('$app/navigation', () => ({ goto }));

import { NOTIFICATION_TEXT, SETTINGS_KEYS } from '#lib/constants/index.ts';
import { NotificationEvent, NotificationPermissionState } from '#lib/enums/index.ts';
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

const focus = vi.fn();

// the store reads the permission when its module loads, so each test loads it after its stubs
async function loadStores(enabled = true) {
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
		[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]: enabled,
		[SETTINGS_KEYS.NOTIFY_ERROR]: false
	};

	return { conversationsStore, notificationsStore, settingsStore };
}

beforeEach(() => {
	FakeNotification.instances = [];
	FakeNotification.permission = 'granted';
	shouldNotify.mockClear().mockReturnValue(true);
	goto.mockClear();
	focus.mockClear();
	vi.stubGlobal('Notification', FakeNotification);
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

	it('opens the conversation when the notification is clicked', async () => {
		const { notificationsStore } = await loadStores();

		notificationsStore.notify(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);
		FakeNotification.instances[0].dispatchEvent(new Event('click'));

		expect(focus).toHaveBeenCalledOnce();
		expect(FakeNotification.instances[0].close).toHaveBeenCalledOnce();
		expect(goto).toHaveBeenCalledWith(RouterService.chat(CONV_ID));
	});
});
