import { CHAT_ERROR_NAME } from '#lib/constants/index.ts';
import { ErrorDialogType } from '#lib/enums/index.ts';
import type {
	ChatErrorContextInfo,
	ChatRequestErrorDetails,
	ErrorDialogState
} from '#lib/types/index.ts';

/** A chat completion request the server answered with an error status. */
export class ChatRequestError extends Error {
	readonly contextInfo?: ChatErrorContextInfo;
	readonly serverType?: string;
	readonly status: number;

	constructor(message: string, status: number, details: ChatRequestErrorDetails = {}) {
		super(message);
		this.name = CHAT_ERROR_NAME.REQUEST;
		this.status = status;
		this.contextInfo = details.contextInfo;
		this.serverType = details.serverType;
	}
}

/** The error dialog for a failed chat request of a conversation. */
export function chatErrorDialogState(error: Error, convId?: string): ErrorDialogState {
	return {
		contextInfo: error instanceof ChatRequestError ? error.contextInfo : undefined,
		convId,
		message: error.message,
		type: error.name === CHAT_ERROR_NAME.TIMEOUT ? ErrorDialogType.TIMEOUT : ErrorDialogType.SERVER
	};
}
