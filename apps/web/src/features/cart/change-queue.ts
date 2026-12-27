export const JOIN_MS = 180;

export interface QueuedChange<Answer> {
    readonly name: string;
    readonly send: () => Promise<Answer>;
}

interface QueueSteps<Answer> {
    readonly answered: (answer: Answer, isReplaced: boolean) => void;
    readonly isRefused: (answer: Answer) => boolean;
}

interface Entry<Answer> {
    readonly callers: ((answer: Answer) => void)[];
    change: QueuedChange<Answer>;
    readonly joins: boolean;
    startsAt: number;
}

export class ChangeQueue<Answer> {
    private readonly refused = new Set<string>();

    private endPause: (() => void) | null = null;

    private entries: Entry<Answer>[] = [];

    private isWorking = false;

    private waiters: ((isAccepted: boolean) => void)[] = [];

    public constructor(private readonly steps: QueueSteps<Answer>) {}

    public get isRunning(): boolean {
        return this.isWorking;
    }

    public run(change: QueuedChange<Answer>): Promise<Answer> {
        const replaced = this.entries.filter((entry) =>
            this.isWish(entry, change.name),
        );
        this.entries = this.entries.filter(
            (entry) => !replaced.includes(entry),
        );
        const answer = this.put({
            callers: replaced.flatMap(({ callers }) => callers),
            change,
            joins: false,
            startsAt: 0,
        });
        this.hurry();
        return answer;
    }

    public want(change: QueuedChange<Answer>): Promise<Answer> {
        const waiting = this.wishFor(change.name);
        if (waiting === undefined) {
            return this.put({
                callers: [],
                change,
                joins: true,
                startsAt: performance.now() + JOIN_MS,
            });
        }
        waiting.change = change;
        return this.answerOf(waiting);
    }

    public hurry(): void {
        for (const entry of this.entries) {
            entry.startsAt = 0;
        }
        this.endPause?.();
    }

    public settled(): Promise<boolean> {
        return this.isWorking
            ? new Promise((resolve) => {
                  this.waiters.push(resolve);
              })
            : Promise.resolve(this.refused.size === 0);
    }

    private isWish({ change, joins }: Entry<Answer>, name: string): boolean {
        return joins && change.name === name;
    }

    private wishFor(name: string): Entry<Answer> | undefined {
        return this.entries.find((entry) => this.isWish(entry, name));
    }

    private answerOf({ callers }: Entry<Answer>): Promise<Answer> {
        return new Promise((resolve) => {
            callers.push(resolve);
        });
    }

    private put(entry: Entry<Answer>): Promise<Answer> {
        const answer = this.answerOf(entry);
        this.entries.push(entry);
        if (!this.isWorking) {
            this.refused.clear();
            void this.work();
        }
        return answer;
    }

    private pause(milliseconds: number): Promise<void> {
        return new Promise((resolve) => {
            const timer = setTimeout(() => this.endPause?.(), milliseconds);
            this.endPause = () => {
                clearTimeout(timer);
                this.endPause = null;
                resolve();
            };
        });
    }

    private async work(): Promise<void> {
        this.isWorking = true;
        for (
            let entry = this.entries[0];
            entry !== undefined;
            entry = this.entries[0]
        ) {
            const left = entry.startsAt - performance.now();
            if (left > 0) {
                await this.pause(left);
            } else {
                this.entries.shift();
                this.finish(entry, await entry.change.send());
            }
        }
        this.isWorking = false;
        const waiters = this.waiters;
        this.waiters = [];
        waiters.forEach((tell) => {
            tell(this.refused.size === 0);
        });
    }

    private finish(entry: Entry<Answer>, answer: Answer): void {
        const { name } = entry.change;
        const isRefused = this.steps.isRefused(answer);
        const newer = isRefused ? this.wishFor(name) : undefined;
        if (isRefused && newer === undefined) {
            this.refused.add(name);
        } else {
            this.refused.delete(name);
        }
        this.steps.answered(answer, newer !== undefined);
        if (newer === undefined) {
            entry.callers.forEach((tell) => {
                tell(answer);
            });
        } else {
            newer.callers.push(...entry.callers);
        }
    }
}
