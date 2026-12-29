import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { AccountPlace } from '@minomarkt/shared/values/people';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { readOwnAccount } from '~/features/account/server/own';
import { SignInPage } from '~/features/account/sign-in/sign-in-page';
import { readSession, readSessionMark } from '~/server/session';
import { readSettings } from '~/server/shop';

import { AccountOutOfReach } from './faults';
import { PageOf } from './page-owner';
import { SessionWatch } from './session-watch';

export interface KnownCustomer {
    readonly account: Account;
    readonly settings: SiteSettings;
}

interface SignedInProps {
    readonly address: string;
    readonly children: (known: KnownCustomer) => ReactNode;
    readonly heading?: string;
    readonly intro?: string;
    readonly returnTo?: AccountPlace;
}

export async function SignedIn({
    address,
    children,
    heading,
    intro,
    returnTo = AccountPlace.Dashboard,
}: SignedInProps) {
    const session = await readSession();
    const [account, mark, problems, settings, t] = await Promise.all([
        readOwnAccount(),
        readSessionMark(),
        getTranslations('problems.account'),
        readSettings(),
        getTranslations('signIn'),
    ]);
    if (isProblem(account) && account.code === ProblemCode.NotAllowed) {
        return (
            <SignInPage
                address={address}
                heading={heading}
                intro={intro}
                notice={session === null ? undefined : t('sessionEnded')}
                returnTo={returnTo}
            />
        );
    }
    return isProblem(account) || isProblem(settings) ? (
        <AccountOutOfReach address={address} />
    ) : (
        <PageOf customerId={account.customerId}>
            <SessionWatch
                customerId={account.customerId}
                mark={mark}
                otherText={problems('otherCustomer')}
                text={t('sessionEnded')}
                visit={crypto.randomUUID()}
            />
            {children({ account, settings })}
        </PageOf>
    );
}
