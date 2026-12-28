import { isProblem } from '@minomarkt/shared/shapes/answers';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AccountPlace } from '@minomarkt/shared/values/people';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AccountOutOfReach } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { PreferencesPage } from '~/features/account/preferences/preferences-page';
import { whenSignedIn } from '~/features/account/server/own';
import { readMenu, readOwnAllergens } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('tabs.preferences') };
}

const ADDRESS = accountAddress(AccountSection.Preferences);

async function OwnPreferences({
    account,
    reading,
    settings,
}: KnownCustomer & {
    readonly reading: ReturnType<typeof readOwnAllergens>;
}) {
    const [menu, own] = await Promise.all([readMenu(), reading]);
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
    const reading = whenSignedIn(readOwnAllergens);

    return (
        <SignedIn address={ADDRESS} returnTo={AccountPlace.Preferences}>
            {(known) => <OwnPreferences {...known} reading={reading} />}
        </SignedIn>
    );
}
