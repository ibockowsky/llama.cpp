// How the notification sound setting is parsed and how Web Audio synthesis handles presets, silence and autoplay blocks.

import { NOTIFICATION_SOUND_DEFAULT, NOTIFICATION_SOUND_PRESETS } from '#lib/constants/index.ts';
import { NotificationSound } from '#lib/enums/index.ts';
import {
	playNotificationSound,
	readNotificationSound,
	resetNotificationAudioContext
} from '#lib/utils/index.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeOscillator {
	connect = vi.fn();
	frequency = { exponentialRampToValueAtTime: vi.fn(), setValueAtTime: vi.fn() };
	start = vi.fn();
	stop = vi.fn();
	type: OscillatorType = 'sine';
}

class FakeGainNode {
	connect = vi.fn();
	gain = {
		exponentialRampToValueAtTime: vi.fn(),
		linearRampToValueAtTime: vi.fn(),
		setValueAtTime: vi.fn()
	};
}

class FakeAudioContext {
	currentTime = 1.5;
	destination = {};
	static instances: FakeAudioContext[] = [];
	oscillators: FakeOscillator[] = [];
	state: AudioContextState = 'running';
	resume = vi.fn(async () => {
		this.state = 'running';
	});

	constructor() {
		FakeAudioContext.instances.push(this);
	}

	createGain() {
		return new FakeGainNode();
	}

	createOscillator() {
		const osc = new FakeOscillator();

		this.oscillators.push(osc);

		return osc;
	}
}

beforeEach(() => {
	FakeAudioContext.instances = [];
	resetNotificationAudioContext();
	vi.stubGlobal('AudioContext', FakeAudioContext);
});

afterEach(() => {
	resetNotificationAudioContext();
	vi.unstubAllGlobals();
});

describe('readNotificationSound', () => {
	it.each(Object.values(NotificationSound))('reads %s', (sound) => {
		expect(readNotificationSound(sound)).toBe(sound);
	});

	it.each([undefined, false, 'foghorn'])('falls back to the default for %s', (value) => {
		expect(readNotificationSound(value)).toBe(NOTIFICATION_SOUND_DEFAULT);
	});
});

describe('playNotificationSound', () => {
	it('does nothing and succeeds when silent', async () => {
		expect(await playNotificationSound(NotificationSound.NONE)).toBe(true);
		expect(FakeAudioContext.instances).toEqual([]);
	});

	it('schedules every tone step of a preset and reuses the audio context', async () => {
		expect(await playNotificationSound(NotificationSound.CHIME)).toBe(true);
		expect(await playNotificationSound(NotificationSound.DROP)).toBe(true);
		expect(FakeAudioContext.instances).toHaveLength(1);

		const [ctx] = FakeAudioContext.instances;
		const expectedCount =
			NOTIFICATION_SOUND_PRESETS[NotificationSound.CHIME].length +
			NOTIFICATION_SOUND_PRESETS[NotificationSound.DROP].length;

		expect(ctx.oscillators).toHaveLength(expectedCount);
		expect(ctx.oscillators[0].start).toHaveBeenCalledOnce();
		expect(ctx.oscillators[0].stop).toHaveBeenCalledOnce();
	});

	it('resumes a suspended audio context before playing', async () => {
		class SuspendedAudioContext extends FakeAudioContext {
			state: AudioContextState = 'suspended';
		}

		vi.stubGlobal('AudioContext', SuspendedAudioContext);

		expect(await playNotificationSound(NotificationSound.GLASS)).toBe(true);
		expect(FakeAudioContext.instances[0].resume).toHaveBeenCalledOnce();
	});

	it('returns false when autoplay keeps the context suspended', async () => {
		class BlockedAudioContext extends FakeAudioContext {
			resume = vi.fn(async () => {});
			state: AudioContextState = 'suspended';
		}

		vi.stubGlobal('AudioContext', BlockedAudioContext);

		expect(await playNotificationSound(NotificationSound.BELL)).toBe(false);
		expect(FakeAudioContext.instances[0].oscillators).toEqual([]);
	});

	it('returns false when AudioContext is missing', async () => {
		vi.stubGlobal('AudioContext', undefined);
		Reflect.deleteProperty(globalThis, 'AudioContext');

		expect(await playNotificationSound(NotificationSound.CHIME)).toBe(false);
	});
});
