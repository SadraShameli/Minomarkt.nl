import { JobState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Announcements } from '~/admin/routes/bonnen/announcements';

const start = vi.fn();
const stop = vi.fn();
const close = vi.fn(async () => undefined);
const state = { now: 'running' };
const tone = { value: 0 };

class PretendAudio {
    readonly close = close;
    readonly currentTime = 10;
    readonly destination = {};
    readonly resume = async () => undefined;

    get state(): string {
        return state.now;
    }

    createGain() {
        return {
            connect: (next: unknown) => next,
            disconnect: vi.fn(),
            gain: { value: 0 },
        };
    }

    createOscillator() {
        return {
            addEventListener: vi.fn(),
            connect: (next: unknown) => next,
            disconnect: vi.fn(),
            frequency: tone,
            start,
            stop,
            type: '',
        };
    }
}

const job = (id: string, jobState: JobState = JobState.Held) => ({
    id,
    state: jobState,
});

let announcements: Announcements;

beforeEach(() => {
    vi.clearAllMocks();
    state.now = 'running';
    vi.stubGlobal('AudioContext', PretendAudio);
    announcements = new Announcements();
});

describe('the sound of a new job', () => {
    it('is silent until it is switched on', async () => {
        await announcements.announce([job('one')]);
        expect(start).not.toHaveBeenCalled();
    });

    it('plays the tone once as a sample', async () => {
        await announcements.switchOn();
        expect(start).toHaveBeenCalledExactlyOnceWith(10);
        expect(stop).toHaveBeenCalledExactlyOnceWith(10.18);
        expect(tone.value).toBe(880);
    });

    it('plays once for a group, and never again for the same job', async () => {
        await announcements.announce([job('known')]);
        await announcements.switchOn();
        start.mockClear();
        await announcements.announce([job('known')]);
        expect(start).not.toHaveBeenCalled();
        await announcements.announce([job('known'), job('two'), job('three')]);
        await announcements.announce([job('known'), job('two'), job('three')]);
        expect(start).toHaveBeenCalledOnce();
    });

    it('does not play for a job that is done', async () => {
        await announcements.switchOn();
        start.mockClear();
        await announcements.announce([
            job('sent', JobState.Submitted),
            job('cancelled', JobState.Cancelled),
        ]);
        expect(start).not.toHaveBeenCalled();
    });

    it('says when the browser does not play', async () => {
        state.now = 'suspended';
        await expect(announcements.switchOn()).rejects.toThrow('sound');
    });

    it('says when the browser stops a later sound', async () => {
        await announcements.switchOn();
        state.now = 'suspended';
        await expect(announcements.announce([job('new')])).rejects.toThrow(
            'sound',
        );
    });

    it('closes the sound when the page is left', async () => {
        await announcements.switchOn();
        await announcements.switchOff();
        expect(close).toHaveBeenCalledOnce();
        start.mockClear();
        await announcements.announce([job('new')]);
        expect(start).not.toHaveBeenCalled();
    });
});
