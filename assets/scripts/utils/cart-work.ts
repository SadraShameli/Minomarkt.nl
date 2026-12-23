export class CartWork {
    private static readonly refused = new Set<string>();

    private static readonly hurried = new Set<() => void>();

    private static finish: (() => void) | null = null;

    private static finished: Promise<void> = Promise.resolve();

    private static running = 0;

    public static get isRunning(): boolean {
        return this.running > 0;
    }

    public static begin(name: string): (isRefused: boolean) => void {
        if (this.running === 0) {
            this.refused.clear();
            this.finished = new Promise((resolve) => {
                this.finish = resolve;
            });
        }
        this.running += 1;
        this.refused.delete(name);

        return (isRefused) => {
            if (isRefused) {
                this.refused.add(name);
            }
            this.running -= 1;
            if (this.running === 0) {
                this.finish?.();
            }
        };
    }

    public static onHurry(run: () => void): void {
        this.hurried.add(run);
    }

    public static hurry(): void {
        this.hurried.forEach((run) => run());
    }

    public static async settled(): Promise<boolean> {
        while (this.isRunning) {
            await this.finished;
            await new Promise((resolve) => window.setTimeout(resolve));
        }

        return this.refused.size === 0;
    }
}

window.addEventListener('pagehide', () => CartWork.hurry());
