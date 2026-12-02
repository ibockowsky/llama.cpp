// The two decisions of the notification rule: which ending of an agent run is an event, and
// which event becomes a notification.

import { describe, it } from 'vitest';

describe('notificationEventForDoneReason', () => {
	it.todo('maps a completed run to a finished reply');
	it.todo('maps the endings the user caused to no event');
});

describe('shouldNotify', () => {
	it.todo('says no for an event that is turned off');
	it.todo('says yes for a conversation that is not the open one');
	it.todo('says yes for the open conversation in a hidden tab');
	it.todo('says no for the open conversation in a visible tab');
	it.todo('says yes for the open conversation in a visible tab when the user asked for it');
});
