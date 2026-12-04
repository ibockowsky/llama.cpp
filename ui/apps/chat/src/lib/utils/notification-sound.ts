import {
	NOTIFICATION_SOUND_ATTACK_SECONDS,
	NOTIFICATION_SOUND_DEFAULT,
	NOTIFICATION_SOUND_MIN_GAIN,
	NOTIFICATION_SOUND_PRESETS
} from '#lib/constants/index.ts';
import { NotificationSound } from '#lib/enums/index.ts';
import type { NotificationToneStep } from '#lib/types/index.ts';

let sharedAudioContext: AudioContext | undefined;

function getAudioContext(): AudioContext | undefined {
	if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
		return sharedAudioContext;
	}

	if (typeof AudioContext === 'undefined') return undefined;

	sharedAudioContext = new AudioContext();

	return sharedAudioContext;
}

function scheduleToneStep(
	context: AudioContext,
	startTime: number,
	step: NotificationToneStep
): void {
	const oscillator = context.createOscillator();
	const gainNode = context.createGain();
	const onset = startTime + step.delaySeconds;
	const end = onset + step.durationSeconds;

	oscillator.type = step.waveform;
	oscillator.frequency.setValueAtTime(step.frequencyHz, onset);

	if (step.endFrequencyHz !== undefined) {
		oscillator.frequency.exponentialRampToValueAtTime(step.endFrequencyHz, end);
	}

	gainNode.gain.setValueAtTime(NOTIFICATION_SOUND_MIN_GAIN, onset);
	gainNode.gain.linearRampToValueAtTime(step.gain, onset + NOTIFICATION_SOUND_ATTACK_SECONDS);
	gainNode.gain.exponentialRampToValueAtTime(NOTIFICATION_SOUND_MIN_GAIN, end);

	oscillator.connect(gainNode);
	gainNode.connect(context.destination);

	oscillator.start(onset);
	oscillator.stop(end);
}

/**
 * The notification sound a setting value stands for, or the default for a missing or unknown value.
 */
export function readNotificationSound(value: unknown): NotificationSound {
	return (
		Object.values(NotificationSound).find((sound) => sound === value) ?? NOTIFICATION_SOUND_DEFAULT
	);
}

/**
 * Plays a synthesized notification sound. Returns false when audio is unavailable or blocked by autoplay.
 */
export async function playNotificationSound(sound: NotificationSound): Promise<boolean> {
	if (sound === NotificationSound.NONE) return true;

	const context = getAudioContext();

	if (!context) return false;

	try {
		if (context.state === 'suspended') {
			await context.resume();
		}

		if (context.state !== 'running') return false;

		const now = context.currentTime;

		for (const step of NOTIFICATION_SOUND_PRESETS[sound]) {
			scheduleToneStep(context, now, step);
		}

		return true;
	} catch (error) {
		console.warn('Failed to play a notification sound:', error);

		return false;
	}
}

/**
 * Drops the cached audio context, for unit tests.
 */
export function resetNotificationAudioContext(): void {
	sharedAudioContext = undefined;
}
