/**
 * How a chat reply failed.
 */
export enum ReplyFailureKind {
	/** The connection to the server was lost or timed out. */
	CONNECTION = 'connection',
	/** The prompt does not fit in the model's context. */
	CONTEXT_EXCEEDED = 'context_exceeded',
	/** The model answered with no content and no tool calls. */
	EMPTY_REPLY = 'empty_reply',
	/** The router could not load the model. */
	MODEL_LOAD = 'model_load',
	/** The server refused the request (a 4xx status other than a context overflow). */
	REQUEST_REJECTED = 'request_rejected',
	/** The server is busy or still loading (503). */
	SERVER_BUSY = 'server_busy',
	/** The server failed while it answered (5xx other than 503). */
	SERVER_ERROR = 'server_error'
}
