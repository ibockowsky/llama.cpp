import { CHAT_ERROR_NAME, CHAT_HTTP_STATUS, ERROR_MESSAGES } from '#lib/constants/index.ts';
import { ErrorDialogType } from '#lib/enums/index.ts';
import type {
	ApiServerError,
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

/**
 * The error of a server `error` object, from a response body or a stream event.
 * A stream event carries no HTTP status of its own, so its `code` is used.
 */
export function chatRequestErrorFromServer(
	serverError: ApiServerError | undefined,
	status: number = serverError?.code ?? CHAT_HTTP_STATUS.SERVER_ERROR_MIN
): ChatRequestError {
	const contextInfo =
		serverError && 'n_prompt_tokens' in serverError
			? { n_ctx: serverError.n_ctx, n_prompt_tokens: serverError.n_prompt_tokens }
			: undefined;

	return new ChatRequestError(
		serverError?.message || ERROR_MESSAGES.HTTP.UNKNOWN_SERVER_ERROR,
		status,
		{
			contextInfo,
			serverType: serverError?.type
		}
	);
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
