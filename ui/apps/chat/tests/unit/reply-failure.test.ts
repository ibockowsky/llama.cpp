// A failed reply gets a kind from what the server said, and the pieces around the fallback
// read their inputs safely: the server error object, the setting and the notice.

import { ReplyFailureKind } from '#lib/enums/index.ts';
import {
	ChatRequestError,
	chatRequestErrorFromServer,
	classifyReplyFailure,
	isEmptyReply
} from '#lib/utils/index.ts';
import { describe, expect, it } from 'vitest';

describe('classifyReplyFailure', () => {
	it.each([
		[new ChatRequestError('busy', 503), ReplyFailureKind.SERVER_BUSY],
		[new ChatRequestError('crashed', 500), ReplyFailureKind.SERVER_ERROR],
		[new ChatRequestError('bad gateway', 502), ReplyFailureKind.SERVER_ERROR],
		[
			new ChatRequestError('too long', 400, { serverType: 'exceed_context_size_error' }),
			ReplyFailureKind.CONTEXT_EXCEEDED
		],
		[new ChatRequestError("model 'x' not found", 400), ReplyFailureKind.REQUEST_REJECTED],
		[new Error('Failed to fetch'), ReplyFailureKind.CONNECTION]
	])('classifies %s', (error, kind) => {
		expect(classifyReplyFailure(error)).toBe(kind);
	});
});

describe('isEmptyReply', () => {
	it('counts a reply with no content and no tool calls as empty, reasoning or not', () => {
		expect(isEmptyReply('')).toBe(true);
		expect(isEmptyReply('  \n')).toBe(true);
	});

	it('keeps a reply with content or with tool calls', () => {
		expect(isEmptyReply('Hi')).toBe(false);
		expect(isEmptyReply('', '[{"id":"call-1"}]')).toBe(false);
	});
});

describe('chatRequestErrorFromServer', () => {
	it('takes the status of a stream error from its code', () => {
		const error = chatRequestErrorFromServer({
			code: 500,
			message: 'decode failed',
			type: 'server_error'
		});

		expect(error).toMatchObject({
			message: 'decode failed',
			serverType: 'server_error',
			status: 500
		});
	});

	it('keeps the context sizes of a context overflow', () => {
		const error = chatRequestErrorFromServer(
			{
				code: 400,
				message: 'too long',
				n_ctx: 4096,
				n_prompt_tokens: 5000,
				type: 'exceed_context_size_error'
			},
			400
		);

		expect(error.contextInfo).toEqual({ n_ctx: 4096, n_prompt_tokens: 5000 });
	});
});
