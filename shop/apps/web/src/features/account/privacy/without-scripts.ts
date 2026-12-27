'use server';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { PrivacyKind } from '@minomarkt/shared/values/people';

import { goWithMessages } from '~/components/messages/pass-messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import { refusalMessages } from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import { submitPrivacy } from './actions';
import { askedText } from './asked-text';

export async function privacyWithoutScripts(kind: PrivacyKind): Promise<void> {
    const answer = await submitPrivacy({ kind });
    await goWithMessages(
        accountAddress(AccountSection.Details),
        isProblem(answer)
            ? refusalMessages(answer, AccountMoment.Privacy)
            : [{ kind: 'info', text: wholeEmailWord(askedText(answer)) }],
    );
}
