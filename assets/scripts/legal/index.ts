import { initDrawingHovers, initEntrances } from '~/scripts/motion';
import { initReadingBar, ReadingContents } from '~/scripts/reading';

import { initConsent } from './consent';
import { initServices } from './services';

const page = document.querySelector<HTMLElement>('[data-mino-legal]');
if (page) {
    initServices(page);
    initConsent(page);
    const entrances = initEntrances(page);
    initDrawingHovers(page);

    const text = page.querySelector<HTMLElement>('[data-mino-legal-text]');
    const bar = document.querySelector<HTMLElement>('[data-mino-reading-bar]');
    if (text) {
        ReadingContents.mount(text, entrances);
    }
    if (text && bar) {
        initReadingBar(bar, text);
    }
}
