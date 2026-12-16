<!--
	In-app notification toast styled as a matte floating panel, shown in the top-right corner
	when another conversation or tab finishes or asks for input.
-->
<script lang="ts">
	import { Button } from '@ggml-org/llama-ui/ui/button';
	import X from '@lucide/svelte/icons/x';
	import { NOTIFICATION_EVENT_LAMP_CLASS, NOTIFICATION_TEXT } from '#lib/constants/index.ts';
	import type { NotificationEvent } from '#lib/enums/index.ts';

	interface Props {
		closeToast?: () => void;
		event: NotificationEvent;
		onOpen: () => void;
		title: string;
	}

	let { closeToast, event, onOpen, title }: Props = $props();

	let lampClass = $derived(NOTIFICATION_EVENT_LAMP_CLASS[event]);
	let body = $derived(NOTIFICATION_TEXT.BODY[event]);

	function handleOpen() {
		closeToast?.();
		onOpen();
	}
</script>

<div
	class="w-89 max-w-[calc(100vw-2rem)] rounded-xl border p-3.5 matte-float [--float-background:var(--surface-raised)] backdrop-blur-none"
	data-slot="notification-toast"
>
	<div class="flex items-start gap-2.5">
		<span aria-hidden="true" class={['mt-1.5 size-2 shrink-0 rounded-full status-lamp', lampClass]}
		></span>

		<div class="min-w-0 flex-1">
			<div class="flex items-center justify-between gap-2">
				<p class="truncate text-label font-medium text-foreground">{title}</p>

				<Button
					aria-label={NOTIFICATION_TEXT.DISMISS}
					class="-mt-0.5 -mr-1 shrink-0 cursor-pointer text-muted-foreground"
					onclick={() => closeToast?.()}
					size="icon-sm"
					variant="ghost"
				>
					<X class="size-icon-xs" />
				</Button>
			</div>

			<div class="mt-1 flex items-end justify-between gap-3">
				<p class="text-caption text-pretty text-muted-foreground">{body}</p>

				<Button
					class="shrink-0 cursor-pointer px-2.5"
					onclick={handleOpen}
					size="xs"
					variant="default"
				>
					{NOTIFICATION_TEXT.OPEN}
				</Button>
			</div>
		</div>
	</div>
</div>
