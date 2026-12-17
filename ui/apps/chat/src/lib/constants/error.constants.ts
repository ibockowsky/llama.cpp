export const ERROR_MESSAGES = {
	HTTP: {
		ACCESS_DENIED: 'Access denied',
		GENERIC: 'Request failed',
		INTERNAL_ERROR: 'Server error - check server logs',
		NOT_FOUND: 'Not found',
		TEMPORARILY_UNAVAILABLE: 'Server temporarily unavailable',
		UNKNOWN_SERVER_ERROR: 'Unknown server error'
	},
	NETWORK: {
		GENERIC: 'Failed to connect to server',
		NXDOMAIN: 'Server not found - check server address',
		REFUSED: 'Connection refused - server may be offline',
		TIMEOUT: 'Request timed out',
		UNREACHABLE: 'Server is not running or unreachable'
	}
};

export const HTTP_CODE_TO_STRING: Record<string, string> = {
	401: ERROR_MESSAGES.HTTP.ACCESS_DENIED,
	403: ERROR_MESSAGES.HTTP.ACCESS_DENIED,
	500: ERROR_MESSAGES.HTTP.INTERNAL_ERROR,
	503: ERROR_MESSAGES.HTTP.TEMPORARILY_UNAVAILABLE
};

/** Names of the errors a chat request fails with; the error dialog tells a timeout apart by its name. */
export const CHAT_ERROR_NAME = {
	NETWORK: 'NetworkError',
	REQUEST: 'ChatRequestError',
	TIMEOUT: 'TimeoutError'
} as const;

/** HTTP statuses a failed chat reply is classified by. */
export const CHAT_HTTP_STATUS = {
	SERVER_ERROR_MIN: 500,
	SERVICE_UNAVAILABLE: 503
} as const;

/** Values of the server's `error.type` the app reacts to. */
export const SERVER_ERROR_TYPE = {
	EXCEED_CONTEXT_SIZE: 'exceed_context_size_error'
} as const;
