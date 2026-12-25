import { ScrollRetreat } from '~/scripts/utils';

import { BarWay } from './bar-way';
import {
    blockRegion,
    type EdgeAbove,
    footerRegion,
    footerTop,
    fromBlockOn,
    type Region,
} from './regions';
import { takenRegions } from './taken';

export { BarWay } from './bar-way';
export { liftClearOfControls } from './covered';
export { footerRegion, footerTop, fromBlockOn, isInside } from './regions';

enum BarSelector {
    Bar = '[data-mino-order-bar]',
    Holding = '[data-mino-bar-holds]',
    Retreating = '[data-mino-bar-retreats]',
    Rival = '[data-mino-bar-rival], main form[data-mino-form-check]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-order-bar--hidden';
const RIVAL_LEAVES_AT = 0.35;

function regionsOf(rivals: readonly Element[], holds: boolean): Region[] {
    return rivals
        .map((rival) =>
            holds ? fromBlockOn(rival) : blockRegion(rival, RIVAL_LEAVES_AT),
        )
        .filter((region) => region !== null);
}

function leaveFocusOnSwipe(bar: HTMLElement): void {
    window.addEventListener(
        'touchmove',
        () => {
            const { activeElement } = document;
            if (
                activeElement instanceof HTMLElement &&
                bar.contains(activeElement)
            ) {
                activeElement.blur();
            }
        },
        { passive: true },
    );
}

export function initOrderBar(
    edgeAbove: EdgeAbove = footerTop,
    held: HTMLElement | null = null,
): void {
    const bar = document.querySelector<HTMLElement>(BarSelector.Bar);
    const footer = document.querySelector<HTMLElement>(BarSelector.Footer);
    if (!bar || !footer) {
        return;
    }
    const retreat = bar.matches(BarSelector.Retreating)
        ? new ScrollRetreat(held)
        : null;
    const holds = bar.matches(BarSelector.Holding);
    let rivals: readonly Element[] = [];
    leaveFocusOnSwipe(bar);
    new BarWay(bar, {
        isAway: (roomAbove) => retreat?.read(roomAbove) ?? false,
        measure: () => {
            rivals = [...document.querySelectorAll(BarSelector.Rival)];

            return holds || held ? [] : takenRegions(bar);
        },
        regions: () => [
            ...regionsOf(rivals, holds),
            footerRegion(edgeAbove(footer)),
            ...(held && retreat
                ? [{ from: retreat.end - window.scrollY, to: Infinity }]
                : []),
        ],
        show: (isShown) => bar.classList.toggle(HIDDEN_CLASS, !isShown),
    });
}
