// A reply that fails shows one error, wherever the failure is caught: the service reports it
// and throws it on, and a model that does not load is reported before any request starts.

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/services/database.service.ts', () => ({
	DatabaseService: {
		getConversation: vi.fn(),
		getConversationMessages: vi.fn(async () => []),
		updateConversation: vi.fn(),
		updateCurrentNode: vi.fn(),
		updateMessage: vi.fn()
	}
}));

import { MessageRole, MessageType } from '#lib/enums/index.ts';
import { ChatService } from '#lib/services/chat.service.ts';
import { chatStore } from '#lib/stores/chat/index.svelte.ts';
import { serverStore } from '#lib/stores/llama-server.svelte.ts';
import { modelsStore } from '#lib/stores/models/index.svelte.ts';
import type { DatabaseMessage } from '#lib/types/index.ts';
import { ChatRequestError } from '#lib/utils/index.ts';

const CONV_ID = 'conv-error';
const assistantMessage: DatabaseMessage = {
	children: [],
	content: '',
	convId: CONV_ID,
	id: 'assistant-1',
	parent: 'user-1',
	role: MessageRole.ASSISTANT,
	timestamp: 0,
	type: MessageType.TEXT
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe('one error per failed reply', () => {
	it('shows the error the service reported and threw once', async () => {
		const failure = new ChatRequestError('model crashed', 500);

		vi.spyOn(ChatService, 'sendMessage').mockImplementation(async (_messages, options) => {
			options?.onError?.(failure);

			throw failure;
		});

		const showErrorDialog = vi.spyOn(chatStore, 'showErrorDialog');

		await expect(chatStore.streamChatCompletion([], assistantMessage)).resolves.toBeUndefined();
		await vi.waitFor(() => expect(showErrorDialog).toHaveBeenCalledOnce());
		expect(showErrorDialog).toHaveBeenCalledWith(
			expect.objectContaining({ convId: CONV_ID, message: 'model crashed' })
		);
	});

	it('still throws an error that no handler reported', async () => {
		vi.spyOn(ChatService, 'sendMessage').mockRejectedValue(new Error('not reported'));

		await expect(chatStore.streamChatCompletion([], assistantMessage)).rejects.toThrow(
			'not reported'
		);
	});

	it('shows an error when the model of the reply does not load', async () => {
		vi.spyOn(serverStore, 'isRouterMode', 'get').mockReturnValue(true);
		vi.spyOn(modelsStore.status, 'ensureLoaded').mockRejectedValue(
			new Error('model name=broken failed to load')
		);

		const send = vi.spyOn(ChatService, 'sendMessage');
		const showErrorDialog = vi.spyOn(chatStore, 'showErrorDialog');

		await chatStore.streamChatCompletion([], assistantMessage, undefined, undefined, 'broken');

		expect(send).not.toHaveBeenCalled();
		expect(showErrorDialog).toHaveBeenCalledOnce();
		expect(showErrorDialog).toHaveBeenCalledWith(
			expect.objectContaining({ convId: CONV_ID, message: 'model name=broken failed to load' })
		);
		expect(chatStore.isChatLoading(CONV_ID)).toBe(false);
	});
});
