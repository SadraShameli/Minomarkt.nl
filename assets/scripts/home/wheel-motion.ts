import { clamp } from './clamp';

export function smooth(share: number): number {
    const t = clamp(share);

    return t * t * t * (t * (t * 6 - 15) + 10);
}

export function presence(offset: number): number {
    return clamp(1 - Math.abs(offset) * 2.6);
}

export function speedUp(share: number): number {
    return share * share;
}

export function slowDown(share: number): number {
    return 1 - (1 - share) ** 4;
}
