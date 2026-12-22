import { initEntrances } from '~/scripts/motion';

import { initAddressDelete } from './address-delete';
import { initMarkedList } from './marked-list';

for (const list of document.querySelectorAll<HTMLElement>(
    '[data-mino-marked-list]',
)) {
    initMarkedList(list);
}

for (const card of document.querySelectorAll<HTMLElement>(
    '[data-mino-address]',
)) {
    initAddressDelete(card);
}

for (const root of document.querySelectorAll<HTMLElement>(
    '.mino-account, .mino-login',
)) {
    initEntrances(root);
}
