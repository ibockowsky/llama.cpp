<!--
	Notifications section of the settings: whether and where the app notifies, the notification sound with a
	preview button, the system notification fields with a test button, and the events. While the browser cannot
	show notifications for this page, the system options of the channel are disabled with the reason in a tooltip.
-->
<script lang="ts">
	import { Button } from '@ggml-org/llama-ui/ui/button';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import { SettingsChatFields, SettingsGroup } from '#lib/components/app/settings/index.ts';
	import {
		NOTIFICATION_EVENT_SETTING_KEYS,
		NOTIFICATION_MAIN_SETTING_KEYS,
		NOTIFICATION_SOUND_SETTING_KEYS,
		NOTIFICATION_SYSTEM_SETTING_KEYS,
		NOTIFICATION_TEXT,
		NOTIFICATION_UNAVAILABLE_TEXT,
		SETTINGS_KEYS
	} from '#lib/constants/index.ts';
	import { NotificationSound } from '#lib/enums/index.ts';
	import { notificationsStore } from '#lib/stores/index.ts';
	import {
		channelShowsSystem,
		disableSystemChannels,
		readNotificationChannel,
		readNotificationSound
	} from '#lib/utils/index.ts';

	interface Props {
		fields: SettingsFieldConfig[];
		localConfig: SettingsConfigType;
		onConfigChange: (key: string, value: string | boolean) => void;
	}

	let { fields, localConfig, onConfigChange }: Props = $props();

	const eventKeys: string[] = Object.values(NOTIFICATION_EVENT_SETTING_KEYS);

	let isEnabled = $derived(Boolean(localConfig[SETTINGS_KEYS.NOTIFICATIONS_ENABLED]));
	let selectedSound = $derived(
		readNotificationSound(localConfig[SETTINGS_KEYS.NOTIFICATION_SOUND])
	);
	let showsSystem = $derived(
		isEnabled &&
			channelShowsSystem(readNotificationChannel(localConfig[SETTINGS_KEYS.NOTIFICATION_CHANNEL]))
	);
	let unavailable = $derived(NOTIFICATION_UNAVAILABLE_TEXT[notificationsStore.permission]);
	let mainFields = $derived(
		fields
			.filter(({ key }) => NOTIFICATION_MAIN_SETTING_KEYS.includes(key))
			.map((field) =>
				field.key === SETTINGS_KEYS.NOTIFICATION_CHANNEL
					? disableSystemChannels(field, unavailable)
					: field
			)
	);
	let soundFields = $derived(
		fields.filter(({ key }) => NOTIFICATION_SOUND_SETTING_KEYS.includes(key))
	);
	let systemFields = $derived(
		fields.filter(({ key }) => NOTIFICATION_SYSTEM_SETTING_KEYS.includes(key))
	);
	let eventFields = $derived(fields.filter(({ key }) => eventKeys.includes(key)));

	function handlePreviewSound() {
		notificationsStore.previewSound(selectedSound).catch((error: unknown) => {
			console.error('Failed to preview the notification sound:', error);
		});
	}

	function handleTest() {
		notificationsStore.sendTest(selectedSound).catch((error: unknown) => {
			console.error('Failed to send a test notification:', error);
		});
	}
</script>

<div class="space-y-6">
	<SettingsChatFields fields={mainFields} {localConfig} {onConfigChange} />

	{#if isEnabled}
		<div class="space-y-3">
			<SettingsChatFields fields={soundFields} {localConfig} {onConfigChange} />

			<div class="space-y-2 pl-6">
				<Button
					class="cursor-pointer"
					data-slot="notifications-preview-sound"
					disabled={selectedSound === NotificationSound.NONE}
					onclick={handlePreviewSound}
					size="sm"
					variant="outline"
				>
					<Volume2 class="size-icon-sm" />
					{NOTIFICATION_TEXT.PREVIEW_SOUND}
				</Button>

				{#if notificationsStore.isSoundBlocked}
					<p
						class="text-body-sm text-pretty text-muted-foreground"
						data-slot="notifications-sound-blocked"
					>
						{NOTIFICATION_TEXT.SOUND_BLOCKED}
					</p>
				{/if}
			</div>
		</div>
	{/if}

	{#if showsSystem}
		{#if unavailable}
			<p
				class="text-body-sm text-pretty text-muted-foreground"
				data-slot="notifications-unavailable"
			>
				{unavailable}
			</p>
		{/if}

		<fieldset class={['space-y-6', unavailable && 'opacity-60']} disabled={Boolean(unavailable)}>
			<SettingsChatFields fields={systemFields} {localConfig} {onConfigChange} />

			<div class="space-y-2">
				<Button
					class="cursor-pointer"
					data-slot="notifications-test"
					onclick={handleTest}
					size="sm"
					variant="outline"
				>
					{NOTIFICATION_TEXT.TEST_BUTTON}
				</Button>

				<p class="text-body-sm text-pretty text-muted-foreground">{NOTIFICATION_TEXT.TEST_HINT}</p>
			</div>
		</fieldset>
	{/if}

	{#if isEnabled}
		<SettingsGroup title={NOTIFICATION_TEXT.EVENTS}>
			<div class="space-y-6">
				<SettingsChatFields fields={eventFields} {localConfig} {onConfigChange} />
			</div>
		</SettingsGroup>
	{/if}
</div>
