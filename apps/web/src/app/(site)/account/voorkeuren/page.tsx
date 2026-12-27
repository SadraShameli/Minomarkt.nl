import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Metadata } from 'next';

import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { PreferencesPage } from '~/features/account/preferences/preferences-page';
import { readAllergensOnce } from '~/features/account/server/own-allergens';
import { readMenu } from '~/server/shop';

export const metadata: Metadata = { title: 'Voorkeuren' };

const ADDRESS = accountAddress(AccountSection.Preferences);

async function OwnPreferences({ account, settings }: KnownCustomer) {
    const [menu, own] = await Promise.all([readMenu(), readAllergensOnce()]);
    if (isProblem(menu) || isProblem(own)) {
        return <AccountOutOfReach address={ADDRESS} />;
    }

    return (
        <PreferencesPage
            account={account}
            allergens={menu.terms.filter(
                ({ kind }) => kind === TermKind.Allergen,
            )}
            isNewsletterOn={settings.newsletter.enabled}
            own={own}
            slotMinutes={settings.pickup.slotMinutes}
        />
    );
}

export default function PreferencesRoute() {
    return (
        <SignedIn address={ADDRESS} returnTo={AccountPlace.Preferences}>
            {(known) => <OwnPreferences {...known} />}
        </SignedIn>
    );
}
