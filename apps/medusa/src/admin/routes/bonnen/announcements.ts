import { isActive } from '~/modules/printing/job-machine';
import type { PrintJobView } from '~/workflows/printing/read/board-shape';

const FREQUENCY_HZ = 880;
const VOLUME = 0.15;
const DURATION_SECONDS = 0.18;

type Seen = Pick<PrintJobView, 'id' | 'state'>;

function playTone(context: AudioContext): void {
    if (context.state !== 'running') {
        throw new Error('The browser does not play sound.');
    }
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'sine';
    tone.frequency.value = FREQUENCY_HZ;
    volume.gain.value = VOLUME;
    tone.connect(volume).connect(context.destination);
    tone.addEventListener('ended', () => {
        tone.disconnect();
        volume.disconnect();
    });
    tone.start(context.currentTime);
    tone.stop(context.currentTime + DURATION_SECONDS);
}

export class Announcements {
    #context: AudioContext | null = null;
    #isOn = false;
    readonly #seen = new Set<string>();

    async switchOn(): Promise<void> {
        this.#context ??= new AudioContext();
        const context = this.#context;
        await context.resume();
        if (this.#context === context) {
            playTone(context);
            this.#isOn = true;
        }
    }

    async announce(jobs: readonly Seen[]): Promise<void> {
        const active = jobs.filter(isActive).map(({ id }) => id);
        const hasNew = active.some((id) => !this.#seen.has(id));
        this.#seen.clear();
        for (const id of active) {
            this.#seen.add(id);
        }
        if (hasNew && this.#isOn && this.#context) {
            playTone(this.#context);
        }
    }

    async switchOff(): Promise<void> {
        const context = this.#context;
        this.#context = null;
        this.#isOn = false;
        await context?.close();
    }
}
