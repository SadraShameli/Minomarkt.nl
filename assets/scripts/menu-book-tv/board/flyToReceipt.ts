import { MOTION_QUERY } from '~/scripts/utils';

const TARGET_SELECTOR = '[data-mino-receipt-target]';
const LANDING_WIDTH = 110;
const DURATION = 480;

export function flyToReceipt(card: Element | null): void {
    const preview = card?.querySelector<HTMLElement>('[data-mino-tv-current]');
    const target = Array.from(
        document.querySelectorAll<HTMLElement>(TARGET_SELECTOR),
    ).find((candidate) => candidate.offsetWidth > 0);
    if (!preview || !target || !window.matchMedia(MOTION_QUERY).matches) {
        return;
    }

    const from = preview.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const flyer = document.createElement('div');
    flyer.className = 'mino-receipt-flyer';
    flyer.inert = true;
    flyer.append(preview.cloneNode(true));
    Object.assign(flyer.style, {
        height: `${from.height}px`,
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
    });
    document.body.append(flyer);

    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top - from.top - from.height / 2;
    const scale = Math.min(0.35, LANDING_WIDTH / from.width);
    flyer
        .animate(
            [
                { opacity: 1, transform: 'none' },
                {
                    opacity: 0.25,
                    transform: `translate(${x}px, ${y}px) scale(${scale})`,
                },
            ],
            { duration: DURATION, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
        )
        .finished.finally(() => flyer.remove());
}
