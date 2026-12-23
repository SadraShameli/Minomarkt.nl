import { now, type Pace } from './timing';

const GLANCE_MS = 8;

export class Track {
    private delayedUntil = 0;

    private from: number;

    private pace: null | Pace = null;

    private speed = 0;

    private target: number;

    public constructor(value: number) {
        this.from = value;
        this.target = value;
    }

    public get end(): number {
        return this.pace ? this.delayedUntil + this.pace.duration : 0;
    }

    public get goal(): number {
        return this.target;
    }

    public at(time: number): number {
        if (!this.pace || time >= this.end) {
            return this.target;
        }
        const seconds = (time - this.delayedUntil) / 1000;
        if (seconds <= 0) {
            return this.from;
        }
        const distance = this.from - this.target;
        if ('shape' in this.pace) {
            return (
                this.from -
                distance *
                    this.pace.shape((seconds * 1000) / this.pace.duration)
            );
        }
        const { damping, strength } = this.pace;
        const swing = strength * Math.sqrt(1 - damping * damping);
        const push = (this.speed + damping * strength * distance) / swing;

        return (
            this.target +
            Math.exp(-damping * strength * seconds) *
                (distance * Math.cos(swing * seconds) +
                    push * Math.sin(swing * seconds))
        );
    }

    public go(goal: number, pace: null | Pace, delay = 0): boolean {
        if (goal === this.target) {
            return false;
        }
        if (pace) {
            const time = now();
            const from = this.at(time);
            this.speed =
                ((from - this.at(time - GLANCE_MS)) / GLANCE_MS) * 1000;
            this.from = from;
            this.delayedUntil = time + delay;
        } else {
            this.from = goal;
        }
        this.pace = pace;
        this.target = goal;

        return true;
    }

    public jump(value: number): void {
        this.from = value;
        this.pace = null;
        this.target = value;
    }
}
