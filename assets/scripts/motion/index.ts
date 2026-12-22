import { MOTION_QUERY } from '~/scripts/utils';

import { Entrances } from './entrances';

export { DrawingName } from './drawings';
export { EntranceEffect } from './effects';

export function initEntrances(root: HTMLElement): void {
    if (window.matchMedia(MOTION_QUERY).matches) {
        new Entrances(root).start();
    }
}
