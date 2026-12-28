import 'server-only';

import { forNobody } from '@minomarkt/observability/caller';

import { makeAddressBook } from './make-address-book';

const renewal = { isAsked: false, isRunning: false };

export async function renewAddressBook(): Promise<void> {
    renewal.isAsked = true;
    if (renewal.isRunning) {
        return;
    }
    renewal.isRunning = true;
    try {
        while (renewal.isAsked) {
            renewal.isAsked = false;
            await forNobody(makeAddressBook);
        }
    } finally {
        renewal.isRunning = false;
    }
}
