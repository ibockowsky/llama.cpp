import { ChatRequestError } from './chat-request-error';
import { CHAT_HTTP_STATUS, SERVER_ERROR_TYPE } from '#lib/constants/index.ts';
import { ReplyFailureKind } from '#lib/enums/index.ts';

/** How a chat request failed, from the status and the `error.type` the server sent. */
export function classifyReplyFailure(error: Error): ReplyFailureKind {
	if (!(error instanceof ChatRequestError)) return ReplyFailureKind.CONNECTION;

	if (error.status === CHAT_HTTP_STATUS.SERVICE_UNAVAILABLE) return ReplyFailureKind.SERVER_BUSY;

	if (error.status >= CHAT_HTTP_STATUS.SERVER_ERROR_MIN) return ReplyFailureKind.SERVER_ERROR;

	if (error.serverType === SERVER_ERROR_TYPE.EXCEED_CONTEXT_SIZE)
		return ReplyFailureKind.CONTEXT_EXCEEDED;

	return ReplyFailureKind.REQUEST_REJECTED;
}

/** A finished reply that gives the user nothing: no content and no tool calls. Reasoning alone does not count. */
export function isEmptyReply(content: string, toolCalls?: string): boolean {
	return !content.trim() && !toolCalls;
}
