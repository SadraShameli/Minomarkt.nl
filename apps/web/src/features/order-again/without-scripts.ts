'use server';

import { goWithMessages } from '~/components/messages/pass-messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import type { OrderAccess } from '~/server/shop';

import { submitOrderAgain } from './actions';

export async function orderAgainWithoutScripts(asked: {
    readonly fromLink: boolean;
    readonly order: OrderAccess;
}): Promise<void> {
    const messages = await submitOrderAgain({
        ...asked,
        key: crypto.randomUUID(),
    });
    await goWithMessages(
        '/cart/',
        messages ?? [{ kind: 'error', text: GENERAL_FAULT }],
    );
}
