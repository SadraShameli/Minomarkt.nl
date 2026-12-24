export interface Spring {
    damping: number;
    duration: number;
    strength: number;
}

export interface Glide {
    duration: number;
    shape: (part: number) => number;
}

export type Pace = Glide | Spring;

const REST = 700;

export function spring(strength: number, damping: number): Spring {
    return {
        damping,
        duration: (Math.log(REST) / (strength * damping)) * 1000,
        strength,
    };
}

export function glide(
    duration: number,
    shape: (part: number) => number,
): Glide {
    return { duration, shape };
}

export function slowDown(part: number): number {
    return 1 - (1 - part) ** 3;
}

export function easeBoth(part: number): number {
    return (1 - Math.cos(Math.PI * part)) / 2;
}

export function now(): number {
    return Number(document.timeline.currentTime ?? performance.now());
}
