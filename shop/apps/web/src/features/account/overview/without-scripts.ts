'use server';

import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import {
    doneMessage,
    refusalMessages,
} from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import { submitClaim } from './actions';
import { claimedText, LINK_SENT } from './claim-text';

function messagesOf(answer: ClaimedOrders | Refusal): PassedMessage[] {
    if (isProblem(answer)) {
        return refusalMessages(answer, AccountMoment.ClaimOrders);
    }
    return answer.linkSent
        ? [{ kind: 'info', text: wholeEmailWord(LINK_SENT) }]
        : [doneMessage(claimedText(answer))];
}

export async function claimWithoutScripts(): Promise<void> {
    await goWithMessages(
        accountAddress(AccountSection.Overview),
        messagesOf(await submitClaim({ key: crypto.randomUUID() })),
    );
}
