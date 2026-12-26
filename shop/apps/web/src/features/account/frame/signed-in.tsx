import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import type { ReactNode } from 'react';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { buttonVariants } from '~/components/ui/button';
import { SignInPage } from '~/features/account/sign-in/sign-in-page';
import { readSession } from '~/server/session';
import { readSettings } from '~/server/shop';

import { readOwnAccount } from '../server/own-account';
import { ACCOUNT_TEXT } from './account-frame';

export interface KnownCustomer {
    readonly account: Account;
    readonly settings: SiteSettings;
}

interface SignedInProps {
    readonly address: string;
    readonly children: (known: KnownCustomer) => ReactNode;
    readonly returnTo?: AccountPlace;
}

function AccountOutOfReach({ address }: { readonly address: string }) {
    return (
        <main>
            <Panels>
                <Panel isTall tone={PanelTone.Sand}>
                    <PageTitle title="Mijn account" />
                    <p className={ACCOUNT_TEXT} role="alert">
                        {GENERAL_FAULT}
                    </p>
                    <a
                        className={buttonVariants({
                            className: 'mt-space-24',
                            variant: 'dark',
                        })}
                        href={address}
                    >
                        Probeer opnieuw
                    </a>
                </Panel>
            </Panels>
        </main>
    );
}

export async function SignedIn({
    address,
    children,
    returnTo = AccountPlace.Dashboard,
}: SignedInProps) {
    const [account, settings, session] = await Promise.all([
        readOwnAccount(),
        readSettings(),
        readSession(),
    ]);
    if (isProblem(account) && account.code === ProblemCode.NotAllowed) {
        return (
            <SignInPage
                address={address}
                hasEnded={session !== null}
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
