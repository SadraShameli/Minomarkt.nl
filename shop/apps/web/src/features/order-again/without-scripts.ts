'use server';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { OrderAccess } from '~/server/shop';

import { submitOrderAgain } from './actions';

export async function orderAgainWithoutScripts(asked: {
    readonly fromLink: boolean;
    readonly order: OrderAccess;
}): Promise<void> {
    await goWithMessages(
        '/cart/',
        await submitOrderAgain({ ...asked, key: crypto.randomUUID() }),
    );
}
