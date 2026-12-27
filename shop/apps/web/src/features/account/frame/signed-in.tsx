import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import type { ReactNode } from 'react';

import { SignInPage } from '~/features/account/sign-in/sign-in-page';
import { readSession } from '~/server/session';
import { readSettings } from '~/server/shop';

import { readOwnAccount } from '~/features/account/server/own-account';
import { AccountOutOfReach } from './out-of-reach';

const SESSION_ENDED =
    'Je was intussen uitgelogd. Log in, dan ga je verder waar je was.';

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
    const [account, settings] = await Promise.all([
        readOwnAccount(),
        readSettings(),
    ]);
    if (isProblem(account) && account.code === ProblemCode.NotAllowed) {
        return (
            <SignInPage
                address={address}
                heading={heading}
                intro={intro}
                notice={session === null ? undefined : SESSION_ENDED}
                returnTo={returnTo}
            />
        );
    }
    return isProblem(account) || isProblem(settings) ? (
        <AccountOutOfReach address={address} />
    ) : (
        children({ account, settings })
    );
}
