import { initLists } from '~/scripts/listing';
import { initEntrances } from '~/scripts/motion';

import { initAddressDelete } from './address-delete';
import { initMarkedList } from './marked-list';
import { initPasswordLogin } from './password-login';
import { initStreetNumbers } from './street-number';
import { initWishlist } from './wishlist';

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
    initWishlist(root, initLists(root));
}

initPasswordLogin(document);
initStreetNumbers(document);
