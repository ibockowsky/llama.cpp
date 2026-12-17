import { ReplyFailureKind } from '#lib/enums/index.ts';

/** How the app tells the user that a reply failed, by the kind of failure. */
export const REPLY_FAILURE_TEXT = {
	/** The description under the title of the error dialog. */
	DESCRIPTION: {
		[ReplyFailureKind.CONNECTION]:
			'The connection to the server ended before the reply was complete.',
		[ReplyFailureKind.CONTEXT_EXCEEDED]:
			'The conversation does not fit in the context of the model.',
		[ReplyFailureKind.EMPTY_REPLY]: 'The model finished without writing a reply.',
		[ReplyFailureKind.MODEL_LOAD]: 'The server could not load the model for this reply.',
		[ReplyFailureKind.REQUEST_REJECTED]:
			'The server rejected the request. Review the details below.',
		[ReplyFailureKind.SERVER_BUSY]: 'The server is busy or still loading. Try again in a moment.',
		[ReplyFailureKind.SERVER_ERROR]:
			'The server responded with an error message. Review the details below.'
	} satisfies Record<ReplyFailureKind, string>,
	/** The text of the error dialog of a reply that came back empty. */
	EMPTY_REPLY_MESSAGE: 'The model sent no text and no tool calls.',
	/** The body of the ERROR notification. */
	NOTICE: {
		[ReplyFailureKind.CONNECTION]: 'The connection to the server was lost.',
		[ReplyFailureKind.CONTEXT_EXCEEDED]: 'The conversation is too long for the model.',
		[ReplyFailureKind.EMPTY_REPLY]: 'The model sent an empty reply.',
		[ReplyFailureKind.MODEL_LOAD]: 'The model did not load.',
		[ReplyFailureKind.REQUEST_REJECTED]: 'The server rejected the request.',
		[ReplyFailureKind.SERVER_BUSY]: 'The server is busy. Try again soon.',
		[ReplyFailureKind.SERVER_ERROR]: 'The server failed while it replied.'
	} satisfies Record<ReplyFailureKind, string>,
	/** The title of the error dialog. */
	TITLE: {
		[ReplyFailureKind.CONNECTION]: 'Connection lost',
		[ReplyFailureKind.CONTEXT_EXCEEDED]: 'Conversation too long',
		[ReplyFailureKind.EMPTY_REPLY]: 'Empty reply',
		[ReplyFailureKind.MODEL_LOAD]: 'Model did not load',
		[ReplyFailureKind.REQUEST_REJECTED]: 'Request rejected',
		[ReplyFailureKind.SERVER_BUSY]: 'Server busy',
		[ReplyFailureKind.SERVER_ERROR]: 'Server error'
	} satisfies Record<ReplyFailureKind, string>
} as const;

/** The fixed text of the chat error dialog. */
export const ERROR_DIALOG_TEXT = {
	CLOSE: 'Close',
	CONTEXT_SIZE: 'Context size:',
	PROMPT_TOKENS: 'Prompt tokens:',
	SERVER_DESCRIPTION: 'The server responded with an error message. Review the details below.',
	SERVER_TITLE: 'Server Error',
	TIMEOUT_DESCRIPTION: 'The request did not receive a response from the server before timing out.',
	TIMEOUT_TITLE: 'TCP Timeout'
} as const;
