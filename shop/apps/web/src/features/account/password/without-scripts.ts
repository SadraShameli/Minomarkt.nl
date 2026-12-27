'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';

import { readText } from '~/features/account/form-text';
import {
    doneMessage,
    faultMessage,
    refusalMessages,
} from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
    PASSWORD_ADDRESS,
} from '~/features/account/frame/sections';
import { DEAD_LINKS } from '~/features/account/link/link-address';
import { submitNewPassword, submitPasswordLink } from './actions';
import { LINK_SENT, LINK_SENT_BEFORE, PASSWORD_CHANGED } from './link-texts';
import { askFault, AskPasswordEntry, NewPasswordEntry } from './schema';

export interface AskState {
    readonly email: string;
    readonly fault: string | null;
    readonly isSent: boolean;
}

export async function askPasswordWithoutScripts(
    _earlier: AskState,
    data: FormData,
): Promise<AskState> {
    const email = readText(data, 'email');
    const entry = AskPasswordEntry.safeParse({ email });
    if (!entry.success) {
        const [issue] = entry.error.issues;
        return { email, fault: issue?.message ?? null, isSent: false };
    }
    const answer = await submitPasswordLink(entry.data);
    return {
        email,
        fault: isProblem(answer) ? askFault(answer) : null,
        isSent: !isProblem(answer),
    };
}

export async function newPasswordWithoutScripts(data: FormData): Promise<void> {
    const entry = NewPasswordEntry.safeParse({
        password: readText(data, 'password'),
        repeated: readText(data, 'repeated'),
    });
    if (!entry.success) {
        await goWithMessages(PASSWORD_ADDRESS, [
            faultMessage(entry.error.issues[0]?.message),
        ]);
        return;
    }
    const answer = await submitNewPassword(entry.data.password);
    if (!isProblem(answer)) {
        await goWithMessages(accountAddress(AccountSection.Overview), [
            doneMessage(PASSWORD_CHANGED),
        ]);
        return;
    }
    await goWithMessages(
        PASSWORD_ADDRESS,
        DEAD_LINKS.includes(answer.code)
            ? []
            : refusalMessages(answer, AccountMoment.SetPassword),
    );
}

function answerToLink(answer: object | Refusal): PassedMessage[] {
    if (!isProblem(answer)) {
        return [doneMessage(wholeEmailWord(LINK_SENT))];
    }
    return answer.code === ProblemCode.TooManyAttempts
        ? [{ kind: 'info', text: LINK_SENT_BEFORE }]
        : refusalMessages(answer, AccountMoment.SetPassword);
}

export async function passwordLinkWithoutScripts(email: string): Promise<void> {
    await goWithMessages(
        accountAddress(AccountSection.Details),
        answerToLink(await submitPasswordLink({ email })),
    );
}
