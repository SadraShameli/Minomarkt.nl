import { isLoop } from './timing';

export class Stage {
    private readonly animations: Animation[] = [];

    private readonly cleanups: (() => void)[] = [];

    private isCleared = false;

    public add(...animations: readonly Animation[]): void {
        this.animations.push(...animations);
    }

    public onClear(cleanup: () => void): void {
        this.cleanups.push(cleanup);
    }

    public async settled(): Promise<void> {
        await Promise.allSettled(
            this.animations
                .filter((animation) => !isLoop(animation))
                .map((animation) => animation.finished),
        );
        this.clear();
    }

    public setLooping(isLooping: boolean): void {
        for (const loop of this.animations.filter(isLoop)) {
            if (isLooping) {
                loop.play();
            } else {
                loop.pause();
            }
        }
    }

    public end(): void {
        for (const animation of this.animations) {
            animation.cancel();
        }
        this.clear();
    }

    private clear(): void {
        if (this.isCleared) {
            return;
        }
        this.isCleared = true;
        for (const cleanup of this.cleanups) {
            cleanup();
        }
    }
}
