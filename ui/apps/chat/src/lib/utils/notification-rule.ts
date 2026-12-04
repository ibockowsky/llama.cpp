import type { DoneReason } from '@ggml-org/llama-harness';
import { HarnessDoneReason, NotificationEvent } from '#lib/enums/index.ts';
import type { NotificationContext } from '#lib/types/index.ts';

/**
 * The event an ended agent run stands for, or undefined when that ending needs no attention.
 */
export function notificationEventForDoneReason(reason: DoneReason): NotificationEvent | undefined {
	// every other ending is the user's own doing: a stop, a new message, a declined continue prompt
	if (reason === HarnessDoneReason.COMPLETE) return NotificationEvent.RESPONSE_COMPLETE;

	return undefined;
}

/**
 * Whether an event becomes a system notification.
 */
export function shouldNotify(context: NotificationContext): boolean {
	if (!context.isEventEnabled) return false;

	if (!context.isActiveConversation) return true;

	// a visible tab in a window without focus is not being looked at
	const isOnScreen = context.isDocumentVisible && context.hasWindowFocus;

	return !isOnScreen || context.notifyWhenOnScreen;
}

/**
 * Whether an event becomes a notice inside the app. It shows in the tab the user looks at, about a conversation that tab does not show.
 */
export function shouldShowInAppNotice(context: NotificationContext): boolean {
	if (!context.isEventEnabled) return false;

	const isOnScreen = context.isDocumentVisible && context.hasWindowFocus;

	return isOnScreen && !context.isActiveConversation;
}
