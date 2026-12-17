// A failed chat request is reported once, with what the server said: the status, the error
// type and the context sizes of a prompt too long for the context.

import { CHAT_ERROR_NAME } from '#lib/constants/index.ts';
import { ErrorDialogType, MessageRole, ReplyFailureKind } from '#lib/enums/index.ts';
import { ChatService } from '#lib/services/chat.service.ts';
import { chatErrorDialogState, ChatRequestError } from '#lib/utils/index.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';

const MESSAGES = [{ content: 'Hi', role: MessageRole.USER }];

function errorResponse(status: number, error: object): Response {
	return new Response(JSON.stringify({ error }), {
		headers: { 'content-type': 'application/json' },
		status
	});
}

// a whole reply of one text delta
function textStream(): Response {
	const delta = { choices: [{ delta: { content: 'part' } }] };

	return new Response(`data: ${JSON.stringify(delta)}\n\ndata: [DONE]\n\n`, {
		headers: { 'content-type': 'text/event-stream' }
	});
}

async function send(response: Response, onComplete?: () => void) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => response)
	);

	const onError = vi.fn();
	const result = ChatService.sendMessage(MESSAGES, { onComplete, onError, stream: true });

	return { onError, result };
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('ChatService.sendMessage failure', () => {
	it('ends the reply with the error the server sent inside the stream', async () => {
		const delta = { choices: [{ delta: { content: 'part' } }] };
		const failure = { error: { code: 500, message: 'decode failed', type: 'server_error' } };
		const { onError, result } = await send(
			new Response(`data: ${JSON.stringify(delta)}\n\ndata: ${JSON.stringify(failure)}\n\n`, {
				headers: { 'content-type': 'text/event-stream' }
			})
		);

		await expect(result).rejects.toBeInstanceOf(ChatRequestError);
		expect(onError).toHaveBeenCalledOnce();
		expect(onError.mock.calls[0][0]).toMatchObject({
			message: 'decode failed',
			serverType: 'server_error',
			status: 500
		});
	});

	it('reports an error status once, with the status and the server error type', async () => {
		const { onError, result } = await send(
			errorResponse(500, { code: 500, message: 'model crashed', type: 'server_error' })
		);

		await expect(result).rejects.toBeInstanceOf(ChatRequestError);
		expect(onError).toHaveBeenCalledOnce();

		const [error] = onError.mock.calls[0];

		expect(error).toMatchObject({
			message: 'model crashed',
			serverType: 'server_error',
			status: 500
		});
	});

	it('keeps the context sizes of a prompt too long for the context', async () => {
		const { onError, result } = await send(
			errorResponse(400, {
				code: 400,
				message: 'too long',
				n_ctx: 4096,
				n_prompt_tokens: 5000,
				type: 'exceed_context_size_error'
			})
		);

		await expect(result).rejects.toThrow('too long');
		expect(chatErrorDialogState(onError.mock.calls[0][0], 'conv-1')).toEqual({
			contextInfo: { n_ctx: 4096, n_prompt_tokens: 5000 },
			convId: 'conv-1',
			failure: ReplyFailureKind.CONTEXT_EXCEEDED,
			message: 'too long',
			type: ErrorDialogType.SERVER
		});
	});

	it('reports a body that is not JSON by its status', async () => {
		const { onError, result } = await send(
			new Response('<html>Bad Gateway</html>', { status: 502, statusText: 'Bad Gateway' })
		);

		await expect(result).rejects.toThrow('Server error (502): Bad Gateway');
		expect(onError.mock.calls[0][0]).toMatchObject({ status: 502 });
	});

	it('reports a failure while handling the stream once', async () => {
		const { onError, result } = await send(textStream(), () => {
			throw new Error('saving failed');
		});

		await expect(result).rejects.toThrow('saving failed');
		expect(onError).toHaveBeenCalledOnce();
	});
});

describe('chatErrorDialogState', () => {
	it('shows a timeout as a timeout', () => {
		const error = new Error('Request timed out');

		error.name = CHAT_ERROR_NAME.TIMEOUT;

		expect(chatErrorDialogState(error).type).toBe(ErrorDialogType.TIMEOUT);
	});
});
