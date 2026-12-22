import { initDrawingHovers } from '~/scripts/motion';

import { initConsent } from './consent';
import { LegalContents } from './legal-contents';
import { initServices } from './services';

LegalContents.mount();

const page = document.querySelector<HTMLElement>('[data-mino-legal]');
if (page) {
    initDrawingHovers(page);
    initServices(page);
    initConsent(page);
}
