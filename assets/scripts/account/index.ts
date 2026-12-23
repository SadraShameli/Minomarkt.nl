import { initLists } from '~/scripts/listing';
import { initEntrances } from '~/scripts/motion';
import { on } from '~/scripts/utils';

import { initAddressDelete } from './address-delete';
import { initMarkedList } from './marked-list';
import { initPasswordLogin } from './password-login';
import { initStreetNumbers } from './street-number';
import { initWishlist } from './wishlist';

function bind(root: ParentNode): void {
    for (const list of root.querySelectorAll<HTMLElement>(
        '[data-mino-marked-list]',
    )) {
        initMarkedList(list);
    }
    for (const card of root.querySelectorAll<HTMLElement>(
        '[data-mino-address]',
    )) {
        initAddressDelete(card);
    }
    initPasswordLogin(root);
    initStreetNumbers(root);
}

bind(document);
on('mino:form:placed', ({ place }) => bind(place));

for (const root of document.querySelectorAll<HTMLElement>(
    '.mino-account, .mino-login',
)) {
    initEntrances(root);
    initWishlist(root, initLists(root));
}
