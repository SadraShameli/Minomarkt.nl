const CRUMB_CLASS = 'mino-missing-dish__crumb';
const CRUMB_COUNT = 9;
const FALL_MS = 900;
const SPREAD = 0.22;
const FALL = 0.55;
const TURN = 260;

const between = (low: number, high: number): number =>
    low + Math.random() * (high - low);

const at = (left: number, top: number): string =>
    `${String(left)}px ${String(top)}px`;

export function dropCrumbs(
    host: HTMLElement,
    origin: { left: number; top: number },
): void {
    const size = host.offsetWidth;
    for (let index = 0; index < CRUMB_COUNT; index++) {
        const crumb = document.createElement('span');
        crumb.className = CRUMB_CLASS;
        host.append(crumb);

        const left = origin.left + between(-0.1, 0.1) * size;
        const top = origin.top + between(-0.1, 0.1) * size;
        const drift = between(-SPREAD, SPREAD) * size;
        const rise = between(0.02, 0.1) * size;
        const fall = between(FALL * 0.6, FALL) * size;
        void crumb
            .animate(
                [
                    {
                        easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)',
                        opacity: 1,
                        rotate: '0deg',
                        translate: at(left, top),
                    },
                    {
                        easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
                        offset: 0.3,
                        opacity: 1,
                        translate: at(left + drift * 0.45, top - rise),
                    },
                    {
                        opacity: 0,
                        rotate: `${String(between(-TURN, TURN))}deg`,
                        translate: at(left + drift, top + fall),
                    },
                ],
                { duration: between(FALL_MS * 0.75, FALL_MS) },
            )
            .finished.finally(() => {
                crumb.remove();
            });
    }
}
