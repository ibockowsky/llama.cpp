<!--
	Notifications section of the settings: the registry's fields, disabled with the reason when the browser cannot
	show notifications for this page.
-->
<script lang="ts">
	import { SettingsChatFields } from '#lib/components/app/settings/index.ts';
	import { NOTIFICATION_UNAVAILABLE_TEXT } from '#lib/constants/index.ts';
	import { notificationsStore } from '#lib/stores/index.ts';

	interface Props {
		fields: SettingsFieldConfig[];
		localConfig: SettingsConfigType;
		onConfigChange: (key: string, value: string | boolean) => void;
	}

	let { fields, localConfig, onConfigChange }: Props = $props();

	let unavailable = $derived(NOTIFICATION_UNAVAILABLE_TEXT[notificationsStore.permission]);
</script>

<div class="space-y-6">
	{#if unavailable}
		<p class="text-body-sm text-muted-foreground" data-slot="notifications-unavailable">
			{unavailable}
		</p>
	{/if}

	<fieldset class={['space-y-6', unavailable && 'opacity-60']} disabled={Boolean(unavailable)}>
		<SettingsChatFields {fields} {localConfig} {onConfigChange} />
	</fieldset>
</div>
