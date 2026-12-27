import 'server-only';

import { readAddresses, readSavedDishes } from '~/server/shop';

import { whenSignedIn } from './when-signed-in';

export function startOwnLists() {
    return {
        addresses: whenSignedIn(readAddresses),
        saved: whenSignedIn(readSavedDishes),
    };
}

export type OwnLists = ReturnType<typeof startOwnLists>;
