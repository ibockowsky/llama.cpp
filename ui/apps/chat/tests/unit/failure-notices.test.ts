// A failed reply tells the user how it failed, in the error dialog and in the ERROR notification;
// an empty reply is a failure too and no longer notifies that the reply is ready.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/services/database.service.ts', () => ({
	DatabaseService: {
		getConversation: vi.fn(),
		getConversationMessages: vi.fn(async () => []),
		updateConversation: vi.fn(),
		updateCurrentNode: vi.fn(),
		updateMessage: vi.fn()
	}
}));

import { REPLY_FAILURE_TEXT } from '#lib/constants/index.ts';
import {
	ErrorDialogType,
	MessageRole,
	MessageType,
	NotificationEvent,
	ReplyFailureKind
} from '#lib/enums/index.ts';
import { ChatService } from '#lib/services/chat.service.ts';
import { chatStore } from '#lib/stores/chat/index.svelte.ts';
import { serverStore } from '#lib/stores/llama-server.svelte.ts';
import { modelsStore } from '#lib/stores/models/index.svelte.ts';
import { notificationsStore } from '#lib/stores/notifications.svelte.ts';
import type { DatabaseMessage } from '#lib/types/index.ts';
import { chatErrorDialogState, ChatRequestError } from '#lib/utils/index.ts';

const CONV_ID = 'conv-failure';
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

function replyWith(content: string, toolCalls?: string) {
	vi.spyOn(ChatService, 'sendMessage').mockImplementation(async (_messages, options) => {
		await options?.onComplete?.(content, undefined, undefined, toolCalls);
	});
}

function spyOnNotify() {
	return vi.spyOn(notificationsStore, 'notify').mockImplementation(() => {});
}

let notify: ReturnType<typeof spyOnNotify>;

beforeEach(() => {
	notify = spyOnNotify();
});

afterEach(() => {
	vi.restoreAllMocks();
	chatStore.showErrorDialog(null);
});

describe('failure notices', () => {
	it('says that the model did not load', async () => {
		vi.spyOn(serverStore, 'isRouterMode', 'get').mockReturnValue(true);
		vi.spyOn(modelsStore.status, 'ensureLoaded').mockRejectedValue(
			new Error('model name=a failed to load')
		);

		await chatStore.streamChatCompletion([], assistantMessage, undefined, undefined, 'a');

		expect(chatStore.errorDialogState).toMatchObject({ failure: ReplyFailureKind.MODEL_LOAD });
		expect(notify).toHaveBeenCalledWith(
			NotificationEvent.ERROR,
			CONV_ID,
			REPLY_FAILURE_TEXT.NOTICE[ReplyFailureKind.MODEL_LOAD]
		);
	});

	it('says that the server is busy', async () => {
		const failure = new ChatRequestError('Loading model', 503);

		vi.spyOn(ChatService, 'sendMessage').mockImplementation(async (_messages, options) => {
			options?.onError?.(failure);

			throw failure;
		});

		await chatStore.streamChatCompletion([], assistantMessage);

		await vi.waitFor(() =>
			expect(notify).toHaveBeenCalledWith(
				NotificationEvent.ERROR,
				CONV_ID,
				REPLY_FAILURE_TEXT.NOTICE[ReplyFailureKind.SERVER_BUSY]
			)
		);
	});

	it('reports an empty reply as a failure, not as a ready reply', async () => {
		replyWith('');

		await chatStore.streamChatCompletion([], assistantMessage);

		expect(chatStore.errorDialogState).toEqual({
			contextInfo: undefined,
			convId: CONV_ID,
			failure: ReplyFailureKind.EMPTY_REPLY,
			message: REPLY_FAILURE_TEXT.EMPTY_REPLY_MESSAGE,
			type: ErrorDialogType.SERVER
		});
		expect(notify).toHaveBeenCalledOnce();
		expect(notify).toHaveBeenCalledWith(
			NotificationEvent.ERROR,
			CONV_ID,
			REPLY_FAILURE_TEXT.NOTICE[ReplyFailureKind.EMPTY_REPLY]
		);
	});

	it('notifies a ready reply that has text or only tool calls', async () => {
		replyWith('Hi');
		await chatStore.streamChatCompletion([], assistantMessage);

		replyWith('', '[{"id":"call-1"}]');
		await chatStore.streamChatCompletion([], assistantMessage);

		expect(chatStore.errorDialogState).toBeNull();
		expect(notify).toHaveBeenCalledTimes(2);
		expect(notify).toHaveBeenCalledWith(NotificationEvent.RESPONSE_COMPLETE, CONV_ID);
	});
});

describe('chatErrorDialogState', () => {
	it('takes the failure from the error unless the caller knows it', () => {
		const error = new ChatRequestError('busy', 503);

		expect(chatErrorDialogState(error).failure).toBe(ReplyFailureKind.SERVER_BUSY);
		expect(chatErrorDialogState(error, CONV_ID, ReplyFailureKind.MODEL_LOAD).failure).toBe(
			ReplyFailureKind.MODEL_LOAD
		);
	});
});
