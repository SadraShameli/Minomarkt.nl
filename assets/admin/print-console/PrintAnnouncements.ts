import type { PrintJob } from '~/printing/contracts';

import { PrintJobPolicy } from '~/admin/print-console/PrintJobPolicy';
import { PrintSoundError } from '~/admin/print-console/PrintSoundError';

export class PrintAnnouncements {
    private static readonly FREQUENCY_HZ = 880;
    private static readonly VOLUME = 0.15;
    private static readonly DURATION_SECONDS = 0.18;
    private readonly seen = new Set<string>();
    private context: AudioContext | null = null;
    private enabled = false;
    private revision = 0;

    async enable(enabled: boolean): Promise<boolean> {
        const revision = ++this.revision;
        this.enabled = false;
        if (!enabled) return false;
        try {
            this.context ??= new AudioContext();
            await this.context.resume();
            if (revision !== this.revision) return this.enabled;
            this.enabled = true;
            this.play();
            return true;
        } catch {
            if (revision === this.revision) this.enabled = false;
            throw new PrintSoundError();
        }
    }

    announce(jobs: readonly PrintJob[]): void {
        const active = jobs.filter(
            (job) => !PrintJobPolicy.terminal(job.status),
        );
        const activeIds = new Set(active.map((job) => job.id));
        for (const id of this.seen) {
            if (!activeIds.has(id)) this.seen.delete(id);
        }
        let unseen = false;
        for (const job of active) {
            if (this.seen.has(job.id)) continue;
            this.seen.add(job.id);
            unseen = true;
        }
        if (unseen && this.enabled) {
            try {
                this.play();
            } catch {
                this.enabled = false;
                throw new PrintSoundError();
            }
        }
    }

    async close(): Promise<void> {
        this.enabled = false;
        this.revision++;
        const context = this.context;
        this.context = null;
        await context?.close();
    }

    private play(): void {
        if (!this.context || this.context.state !== 'running')
            throw new PrintSoundError();
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = PrintAnnouncements.FREQUENCY_HZ;
        gain.gain.value = PrintAnnouncements.VOLUME;
        oscillator.connect(gain).connect(this.context.destination);
        oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
        };
        oscillator.start(this.context.currentTime);
        oscillator.stop(
            this.context.currentTime + PrintAnnouncements.DURATION_SECONDS,
        );
    }
}
