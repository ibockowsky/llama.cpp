// The decisions of the notification rule: which ending of an agent run is an event, which
// event becomes a notification, and which becomes an in-app notice.

import { HarnessDoneReason, NotificationEvent } from '#lib/enums/index.ts';
import type { InAppNoticeContext, NotificationContext } from '#lib/types/index.ts';
import {
	notificationEventForDoneReason,
	shouldNotify,
	shouldShowInAppNotice
} from '#lib/utils/index.ts';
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

describe('shouldShowInAppNotice', () => {
	// another conversation finished while the user looks at this tab
	const OTHER_ON_SCREEN: InAppNoticeContext = {
		...ON_SCREEN,
		isActiveConversation: false,
		isFromOtherTab: false
	};

	it('says yes for another conversation while the user looks at the tab', () => {
		expect(shouldShowInAppNotice(OTHER_ON_SCREEN)).toBe(true);
	});

	it('says no for an event that is turned off', () => {
		expect(shouldShowInAppNotice({ ...OTHER_ON_SCREEN, isEventEnabled: false })).toBe(false);
	});

	it('says no for the conversation on screen', () => {
		expect(shouldShowInAppNotice({ ...OTHER_ON_SCREEN, isActiveConversation: true })).toBe(false);
	});

	it('says yes for the conversation on screen when another tab runs it', () => {
		expect(
			shouldShowInAppNotice({
				...OTHER_ON_SCREEN,
				isActiveConversation: true,
				isFromOtherTab: true
			})
		).toBe(true);
	});

	it.each([
		['a hidden tab', { isDocumentVisible: false }],
		['a window without focus', { hasWindowFocus: false }]
	])('says no in %s, where nobody sees it', (_, change) => {
		expect(shouldShowInAppNotice({ ...OTHER_ON_SCREEN, ...change })).toBe(false);
	});
});
