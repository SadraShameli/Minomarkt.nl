import { initLists } from '~/scripts/listing';
import { initDrawingHovers, initEntrances } from '~/scripts/motion';
import { initMovingRows } from '~/scripts/moving-row';
import { fitWholeWords } from '~/scripts/utils';

import { initQuestions } from './questions';
import { initReviewSliders } from './review-slider';

interface PageScript {
    init: (root: HTMLElement) => Promise<void> | void;
}

const PAGE_SCRIPTS = import.meta.glob<PageScript>('./*/index.ts');

export async function initPage(root: HTMLElement): Promise<void> {
    initEntrances(root);
    initDrawingHovers(root);
    initMovingRows(root);
    void fitWholeWords(root);
    initQuestions(root);
    initReviewSliders(root);
    initLists(root);

    const script =
        await PAGE_SCRIPTS[`./${root.dataset.minoPage ?? ''}/index.ts`]?.();
    await script?.init(root);
}
