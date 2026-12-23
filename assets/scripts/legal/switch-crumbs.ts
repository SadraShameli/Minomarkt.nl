import { play, whenEnded } from '~/scripts/motion';
import { MOTION_QUERY } from '~/scripts/utils';

const CHECKBOX = '.cmplz-consent-checkbox';
const CRUMB_CLASS = 'mino-legal__crumb';
const START = 12;
const ANGLES = [-150, -110, -75, -40, -10, 160] as const;

function at(x: number, y: number, scale: number): string {
    return `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})`;
}

function throwCrumb(box: Element, angle: number, order: number): void {
    const crumb = document.createElement('i');
    crumb.className = CRUMB_CLASS;
    crumb.setAttribute('aria-hidden', 'true');
    box.append(crumb);

    const radius = 26 + (order % 3) * 9;
    const x = Math.cos((angle * Math.PI) / 180) * radius;
    const y = Math.sin((angle * Math.PI) / 180) * radius;
    const flight = play(
        crumb,
        [
            { easing: 'ease-out', opacity: 1, transform: at(START, 0, 0.4) },
            {
                easing: 'ease-in',
                offset: 0.5,
                opacity: 1,
                transform: at(START + x, y, 1),
            },
            { opacity: 0, transform: at(START + x * 1.25, y + 34, 0.8) },
        ],
        { delay: order * 18, duration: 700, easing: 'linear' },
    );
    whenEnded(flight, () => crumb.remove());
}

export function initSwitchCrumbs(container: Element): void {
    container.addEventListener('change', ({ target }) => {
        if (
            target instanceof HTMLInputElement &&
            target.matches(CHECKBOX) &&
            target.checked &&
            target.parentElement &&
            window.matchMedia(MOTION_QUERY).matches
        ) {
            const box = target.parentElement;
            ANGLES.forEach((angle, order) => throwCrumb(box, angle, order));
        }
    });
}
