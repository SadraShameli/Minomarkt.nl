import { initDrawingHovers, initEntrances } from '~/scripts/motion';
import { initReadingBar } from '~/scripts/reading';

import { initConsent } from './consent';
import { LegalContents } from './legal-contents';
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
        LegalContents.mount(text, entrances);
    }
    if (text && bar) {
        initReadingBar(bar, text);
    }
}
