// The two decisions of the notification rule: which ending of an agent run is an event, and
// which event becomes a notification.

import { HarnessDoneReason, NotificationEvent } from '#lib/enums/index.ts';
import type { NotificationContext } from '#lib/types/index.ts';
import { notificationEventForDoneReason, shouldNotify } from '#lib/utils/index.ts';
import { describe, expect, it } from 'vitest';

// the open conversation, looked at, with the event on and no wish to hear about it on screen
const ON_SCREEN: NotificationContext = {
	event: NotificationEvent.RESPONSE_COMPLETE,
	hasWindowFocus: true,
	isActiveConversation: true,
	isDocumentVisible: true,
	isEventEnabled: true,
	notifyWhenOnScreen: false
};

describe('notificationEventForDoneReason', () => {
	it('maps a completed run to a finished reply', () => {
		expect(notificationEventForDoneReason(HarnessDoneReason.COMPLETE)).toBe(
			NotificationEvent.RESPONSE_COMPLETE
		);
	});

	it.each([HarnessDoneReason.ABORTED, HarnessDoneReason.INTERRUPTED, HarnessDoneReason.TURN_LIMIT])(
		'maps the %s ending, which the user caused, to no event',
		(reason) => {
			expect(notificationEventForDoneReason(reason)).toBeUndefined();
		}
	);
});

describe('shouldNotify', () => {
	it('says no for an event that is turned off', () => {
		expect(shouldNotify({ ...ON_SCREEN, isActiveConversation: false, isEventEnabled: false })).toBe(
			false
		);
	});

	it('says yes for a conversation that is not the open one', () => {
		expect(shouldNotify({ ...ON_SCREEN, isActiveConversation: false })).toBe(true);
	});

	it('says yes for the open conversation in a hidden tab', () => {
		expect(shouldNotify({ ...ON_SCREEN, hasWindowFocus: false, isDocumentVisible: false })).toBe(
			true
		);
	});

	it('says yes for the open conversation in a visible tab of a window without focus', () => {
		expect(shouldNotify({ ...ON_SCREEN, hasWindowFocus: false })).toBe(true);
	});

	it('says no for the open conversation in a visible tab', () => {
		expect(shouldNotify(ON_SCREEN)).toBe(false);
	});

	it('says yes for the open conversation in a visible tab when the user asked for it', () => {
		expect(shouldNotify({ ...ON_SCREEN, notifyWhenOnScreen: true })).toBe(true);
	});
});
