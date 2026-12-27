interface ClockTime {
    readonly delay: number;
    readonly duration: number;
}

export function runClock(
    element: Element,
    { delay, duration }: ClockTime,
    show: (share: number) => void,
): Animation {
    const clock = element.animate(null, {
        delay,
        duration,
        fill: 'backwards',
    });
    const tick = (): void => {
        if (clock.playState === 'idle') {
            return;
        }
        show(clock.effect?.getComputedTiming().progress ?? 1);
        if (clock.playState !== 'finished') {
            window.requestAnimationFrame(tick);
        }
    };
    tick();

    return clock;
}
