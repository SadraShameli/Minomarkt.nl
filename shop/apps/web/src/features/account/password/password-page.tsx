import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';
import type { ComponentProps } from 'react';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { lookAtLink, readSettings } from '~/server/shop';

import { readLinkCode } from '~/features/account/link/link-cookie';
import { AuthFrame } from '~/features/account/sign-in/auth-frame';
import { PasswordColumn } from './password-column';

type PasswordStart = Omit<ComponentProps<typeof PasswordColumn>, 'undone'>;

const NO_LINK: PasswordStart = { email: null, reason: null };

const DEAD_LINK: PasswordStart = {
    email: null,
    reason: accountProblemText(
        { code: ProblemCode.LinkUnknown, values: {} },
        AccountMoment.SetPassword,
    ),
};

async function readStart(): Promise<PasswordStart> {
    const code = await readLinkCode();
    if (code === null) {
        return NO_LINK;
    }
    const link = await lookAtLink({ code });
    if (isProblem(link)) {
        return {
            email: null,
            reason:
                accountProblemText(link, AccountMoment.SetPassword) ??
                GENERAL_FAULT,
        };
    }
    return link.kind === LinkKind.SetPassword
        ? { email: link.email ?? '', reason: null }
        : NO_LINK;
}

interface PasswordPageProps {
    readonly hasOldLink: boolean;
    readonly undone: string | null;
}

export async function PasswordPage({ hasOldLink, undone }: PasswordPageProps) {
    const [start, settings] = await Promise.all([
        hasOldLink ? DEAD_LINK : readStart(),
        readSettings(),
    ]);

    return (
        <AuthFrame
            showsPoints={!isProblem(settings) && settings.points.enabled}
        >
            <PasswordColumn {...start} undone={undone} />
        </AuthFrame>
    );
}
