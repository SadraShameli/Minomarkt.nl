import { MOTION_QUERY } from '~/scripts/utils';

import { DrawingHover } from './drawing-hover';
import { Entrances } from './entrances';
import { AREA_SELECTOR } from './play-drawings';
import { onMouseArrival } from './pointer';

export { DrawingName } from './drawings';
export { EntranceEffect } from './effects';

export function initEntrances(root: HTMLElement): void {
    if (window.matchMedia(MOTION_QUERY).matches) {
        new Entrances(root).start();
    }
}

export function initDrawingHovers(root: HTMLElement): void {
    const hovers = new WeakMap<HTMLElement, DrawingHover>();
    onMouseArrival(root, AREA_SELECTOR, (area) => {
        const hover = hovers.get(area) ?? new DrawingHover(area);
        hovers.set(area, hover);
        hover.start();
    });
}
