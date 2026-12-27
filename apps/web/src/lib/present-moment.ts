export function presentMoment(): number {
    return performance.timeOrigin + performance.now();
}
