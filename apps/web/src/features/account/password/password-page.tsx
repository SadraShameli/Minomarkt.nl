import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';
import { getTranslations } from 'next-intl/server';
import type { ComponentProps } from 'react';

import { PartMessages } from '~/components/part-messages';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { readLinkCode } from '~/features/account/link/link-cookie';
import { AuthFrame } from '~/features/account/sign-in/auth-frame';
import { lookAtLink, readSettings } from '~/server/shop';

import { PasswordColumn } from './password-column';

type PasswordStart = Omit<ComponentProps<typeof PasswordColumn>, 'undone'>;

const NO_LINK: PasswordStart = { email: null, reason: null };

async function readStart(): Promise<PasswordStart> {
    const code = await readLinkCode();
    if (code === null) {
        return NO_LINK;
    }
    const link = await lookAtLink({ code });
    if (isProblem(link)) {
        const [faults, problems] = await Promise.all([
            getTranslations('faults'),
            getTranslations('problems.account'),
        ]);
        return {
            email: null,
            reason:
                accountProblemText(problems, link, AccountMoment.SetPassword) ??
                faults('general'),
        };
    }
    return link.kind === LinkKind.SetPassword
        ? { email: link.email ?? '', reason: null }
        : NO_LINK;
}

interface PasswordPageProps {
    readonly undone: string | null;
}

export async function PasswordPage({ undone }: PasswordPageProps) {
    const [start, settings] = await Promise.all([readStart(), readSettings()]);

    return (
        <AuthFrame
            showsPoints={!isProblem(settings) && settings.points.enabled}
        >
            <PartMessages parts={['signIn']}>
                <PasswordColumn {...start} undone={undone} />
            </PartMessages>
        </AuthFrame>
    );
}
