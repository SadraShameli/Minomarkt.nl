const FIRST_FRAME = 0.016;
const LONGEST_FRAME = 0.05;

interface Pace {
    speed: number;
    resting: number;
}

export class Follower {
    private current = 0;

    private goal = 0;

    private velocity = 0;

    private frame = 0;

    private previousFrame = 0;

    public constructor(
        private readonly pace: Pace,
        private readonly draw: (position: number) => void,
    ) {}

    public get position(): number {
        return this.current;
    }

    public get target(): number {
        return this.goal;
    }

    public jump(target: number): void {
        window.cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.velocity = 0;
        this.goal = target;
        this.current = target;
        this.draw(target);
    }

    public follow(target: number): void {
        this.goal = target;
        if (this.goal !== this.current && this.frame === 0) {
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

        const { resting, speed } = this.pace;
        const distance = this.current - this.goal;
        const push = (this.velocity + speed * distance) * elapsed;
        const fading = Math.exp(-speed * elapsed);
        this.current = this.goal + (distance + push) * fading;
        this.velocity = (this.velocity - speed * push) * fading;

        const isResting =
            Math.abs(this.goal - this.current) < resting &&
            Math.abs(this.velocity) < resting * speed;
        if (isResting) {
            this.current = this.goal;
            this.velocity = 0;
        }
        this.frame = isResting
            ? 0
            : window.requestAnimationFrame((next) => this.tick(next));
        this.draw(this.current);
    }
}
