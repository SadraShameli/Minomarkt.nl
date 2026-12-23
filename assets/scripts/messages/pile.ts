import { MOTION_QUERY } from '~/scripts/utils';

const FRONT_CLASS = 'mino-toast--front';
const BURIED_CLASS = 'mino-toast--buried';
const GONE_CLASS = 'mino-toast--gone';
const DEEPEST = 2;
const FAN_GAP = 10;
const ENTRANCE = { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

export const LEAVE_MS = 420;

export interface PiledCard {
    element: HTMLElement;
    height: number;
}

export function arrangePile(
    pile: HTMLElement,
    cards: readonly PiledCard[],
): void {
    let lift = 0;
    cards.forEach(({ element, height }, position) => {
        element.style.setProperty(
            '--toast-position',
            String(Math.min(DEEPEST, position)),
        );
        element.style.setProperty('--toast-lift', `${lift}px`);
        element.style.setProperty('--toast-height', `${height}px`);
        element.dataset.minoToastPosition = String(position);
        element.classList.toggle(FRONT_CLASS, position === 0);
        element.classList.toggle(BURIED_CLASS, position > DEEPEST);
        lift += height + FAN_GAP;
    });
    pile.style.setProperty('--toasts-front', `${cards[0]?.height ?? 0}px`);
    pile.style.setProperty('--toasts-fan', `${lift - FAN_GAP}px`);
    pile.style.setProperty(
        '--toasts-edges',
        String(Math.min(DEEPEST, cards.length - 1)),
    );
}

export function enterPile(element: HTMLElement): void {
    if (window.matchMedia(MOTION_QUERY).matches) {
        element.animate(
            [
                { opacity: 0, transform: 'translateY(36px)' },
                { opacity: 1, transform: getComputedStyle(element).transform },
            ],
            { ...ENTRANCE, fill: 'backwards' },
        );
    }
}

export function leavePile(element: HTMLElement): void {
    element.classList.add(GONE_CLASS);
}
