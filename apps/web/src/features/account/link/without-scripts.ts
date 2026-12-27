'use server';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { LinkKind } from '@minomarkt/shared/values/people';

import { goWithMessages } from '~/components/messages/pass-messages';
import {
    doneMessage,
    refusalMessages,
} from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import { submitLink } from './actions';
import { DEAD_LINKS, linkPageOf, momentOfKind } from './link-address';

export async function linkWithoutScripts(kind: LinkKind): Promise<void> {
    const answer = await submitLink(kind);
    if (isProblem(answer)) {
        const moment = momentOfKind(kind);
        await goWithMessages(
            linkPageOf(moment),
            DEAD_LINKS.includes(answer.code)
                ? []
                : refusalMessages(answer, moment),
        );
    } else {
        if ('address' in answer) {
            await goWithMessages(answer.address, []);
            return;
        }
        await goWithMessages(accountAddress(AccountSection.Overview), [
            doneMessage(answer.done),
        ]);
    }
}
