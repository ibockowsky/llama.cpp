import type { DoneReason } from '@ggml-org/llama-harness';
import type { NotificationEvent } from '#lib/enums/index.ts';
import type { NotificationContext } from '#lib/types/index.ts';

/**
 * The event an ended agent run stands for, or undefined when that ending needs no attention.
 */
export function notificationEventForDoneReason(reason: DoneReason): NotificationEvent | undefined {
	// TODO(ibockowsky): map the reasons that leave the agent waiting for the user
	void reason;

	return undefined;
}

/**
 * Whether an event becomes a system notification.
 */
export function shouldNotify(context: NotificationContext): boolean {
	// TODO(ibockowsky): the rule
	void context;

	return false;
}
