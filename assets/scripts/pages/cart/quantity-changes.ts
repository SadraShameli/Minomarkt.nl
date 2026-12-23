import { CartWork, type Skeleton } from '~/scripts/utils';

const PAUSE = 180;

interface Change {
    wanted: number;
    isRefused: boolean;
    isStopped: boolean;
    skeleton: Skeleton;
    finish: (isRefused: boolean) => void;
    correction: number;
}

interface QuantitySteps {
    cover: (key: string) => Skeleton;
    send: (key: string, quantity: number) => Promise<void>;
    settle: (key: string, isRefused: boolean) => void;
    refuse: (error: unknown) => void;
}

export class QuantityChanges {
    private readonly changes = new Map<string, Change>();

    private readonly pauses = new Set<() => void>();

    public constructor(private readonly steps: QuantitySteps) {
        CartWork.onHurry(() => this.pauses.forEach((end) => end()));
    }

    public wanted(key: string): number | null {
        return this.changes.get(key)?.wanted ?? null;
    }

    public want(key: string, quantity: number): void {
        const change = this.changes.get(key);
        if (change) {
            change.wanted = quantity;

            return;
        }

        const started: Change = {
            correction: 0,
            finish: CartWork.begin(`quantity:${key}`),
            isRefused: false,
            isStopped: false,
            skeleton: this.steps.cover(key),
            wanted: quantity,
        };
        this.changes.set(key, started);
        void this.run(key, started);
    }

    public stop(key: string): void {
        const change = this.changes.get(key);
        if (change) {
            change.isStopped = true;
            this.changes.delete(key);
        }
    }

    public correct(key: string, difference: number): void {
        const change = this.changes.get(key);
        if (change) {
            change.wanted += difference;
            change.correction += difference;
        }
    }

    private pause(): Promise<void> {
        return new Promise((resolve) => {
            const end = (): void => {
                window.clearTimeout(timer);
                this.pauses.delete(end);
                resolve();
            };
            const timer = window.setTimeout(end, PAUSE);
            this.pauses.add(end);
        });
    }

    private async run(key: string, change: Change): Promise<void> {
        let sent: number | null = null;
        while (!change.isStopped && sent !== change.wanted) {
            sent = await this.sendLatest(key, change);
        }
        if (!change.isStopped) {
            this.changes.delete(key);
            this.steps.settle(key, change.isRefused);
        }
        change.finish(change.isRefused && !change.isStopped);
        await change.skeleton.end();
    }

    private async sendLatest(
        key: string,
        change: Change,
    ): Promise<number | null> {
        await this.pause();
        if (change.isStopped) {
            return null;
        }

        const quantity = change.wanted;
        change.correction = 0;
        try {
            change.isRefused = false;
            await this.steps.send(key, quantity);
        } catch (error) {
            if (change.wanted === quantity + change.correction) {
                change.isRefused = true;
                this.steps.refuse(error);
            }
        }

        return quantity + change.correction;
    }
}
