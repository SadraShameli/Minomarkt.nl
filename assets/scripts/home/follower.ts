const FIRST_FRAME = 0.016;
const LONGEST_FRAME = 0.05;

interface Pace {
    speed: number;
    resting: number;
}

export class Follower {
    private current = 0;

    private target = 0;

    private frame = 0;

    private previousFrame = 0;

    public constructor(
        private readonly pace: Pace,
        private readonly draw: (position: number) => void,
    ) {}

    public get position(): number {
        return this.current;
    }

    public jump(target: number): void {
        window.cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.target = target;
        this.current = target;
        this.draw(target);
    }

    public follow(target: number): void {
        this.target = target;
        if (this.target !== this.current && this.frame === 0) {
            this.previousFrame = 0;
            this.frame = window.requestAnimationFrame((now) => this.tick(now));
        }
    }

    private tick(now: number): void {
        const elapsed =
            this.previousFrame === 0
                ? FIRST_FRAME
                : Math.min(LONGEST_FRAME, (now - this.previousFrame) / 1000);
        this.previousFrame = now;
        this.current +=
            (this.target - this.current) *
            (1 - Math.exp(-elapsed * this.pace.speed));
        const isResting =
            Math.abs(this.target - this.current) < this.pace.resting;
        if (isResting) {
            this.current = this.target;
        }
        this.frame = isResting
            ? 0
            : window.requestAnimationFrame((next) => this.tick(next));
        this.draw(this.current);
    }
}
