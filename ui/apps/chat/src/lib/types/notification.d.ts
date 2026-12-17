import type { NotificationEvent, NotificationToneWaveform } from '#lib/enums/index.ts';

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

/** What the in-app notice rule knows about an event: the notification context and where the event came from. */
export interface InAppNoticeContext extends NotificationContext {
	/** The event happened in another tab of the app, which passed it on. */
	isFromOtherTab: boolean;
}

/** An event one tab passes to the other tabs of the app, so the one the user looks at can show a notice. */
export interface NotificationBroadcast {
	/** The text of the notice, which may say more than the event, such as how a reply failed. */
	body: string;
	conversationId: string;
	event: NotificationEvent;
	/** The sending tab already played the notification sound for this event. */
	hasPlayedSound: boolean;
	/** The title of the conversation, which the other tab may not have loaded yet. */
	title: string;
}

/** One oscillator note inside a synthesized notification sound preset. */
export interface NotificationToneStep {
	/** Offset from the start of the sound, in seconds. */
	delaySeconds: number;
	/** Length of the note from onset to fade-out, in seconds. */
	durationSeconds: number;
	/** Target frequency for a smooth pitch glide, in Hz, when different from `frequencyHz`. */
	endFrequencyHz?: number;
	/** Starting frequency of the note, in Hz. */
	frequencyHz: number;
	/** Peak gain of the note (0 to 1). */
	gain: number;
	waveform: NotificationToneWaveform;
}
