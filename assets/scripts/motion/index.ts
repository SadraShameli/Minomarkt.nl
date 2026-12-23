import { MOTION_QUERY } from '~/scripts/utils';

import { DrawingHover } from './drawing-hover';
import { Entrances } from './entrances';
import { AREA_SELECTOR } from './play-drawings';
import { onMouseArrival } from './pointer';

export { DrawingName } from './drawings';
export { elementsAfter, GLIDE_TIMING, glideEdge } from './edge-glide';
export { EntranceEffect } from './effects';
export { enterFoldContent } from './fold-content';
export { playDrawings } from './play-drawings';
export { Easing, play, type Timing, whenEnded } from './timing';
export { entranceOf, type Entrances } from './entrances';

export function initEntrances(root: HTMLElement): Entrances | null {
    if (!window.matchMedia(MOTION_QUERY).matches) {
        return null;
    }

    const entrances = new Entrances(root);
    entrances.start();

    return entrances;
}

export function initDrawingHovers(root: HTMLElement): void {
    const hovers = new WeakMap<HTMLElement, DrawingHover>();
    onMouseArrival(root, AREA_SELECTOR, (area) => {
        const hover = hovers.get(area) ?? new DrawingHover(area);
        hovers.set(area, hover);
        hover.start();
    });
}
