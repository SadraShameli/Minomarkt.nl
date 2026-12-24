import { initLists } from '~/scripts/listing';
import { initDrawingHovers, initEntrances } from '~/scripts/motion';
import { initMovingRows, pageSpan } from '~/scripts/moving-row';
import { MOTION_QUERY } from '~/scripts/utils';

import { heldRowSpan } from './held-section';
import { initQuestions } from './questions';
import { initReviewSliders } from './review-slider';

interface PageScript {
    init: (root: HTMLElement) => Promise<void> | void;
}

const PAGE_SCRIPTS = import.meta.glob<PageScript>('./*/index.ts');

export async function initPage(root: HTMLElement): Promise<void> {
    const moves = window.matchMedia(MOTION_QUERY).matches;

    initEntrances(root);
    initDrawingHovers(root);
    initMovingRows(root, (track) =>
        moves ? (heldRowSpan(track) ?? (() => pageSpan(track))) : null,
    );
    initQuestions(root);
    initReviewSliders(root);
    initLists(root);

    const script =
        await PAGE_SCRIPTS[`./${root.dataset.minoPage ?? ''}/index.ts`]?.();
    await script?.init(root);
}
