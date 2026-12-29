import { isProblem } from '@minomarkt/shared/shapes/answers';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AccountPlace } from '@minomarkt/shared/values/people';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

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
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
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
    const [locale, menu, own] = await Promise.all([
        getLocale(),
        readMenu(),
        reading,
    ]);
    if (isProblem(menu) || isProblem(own)) {
        return <AccountOutOfReach address={ADDRESS} />;
    }

    const { customerId, points } = account;

    return (
        <HandOver
            answers={[
                { answer: account, queryKey: queryKeys.account(customerId) },
                {
                    answer: own,
                    queryKey: queryKeys.allergens(customerId, locale),
                },
            ]}
        >
            <PreferencesPage
                allergens={menu.terms.filter(
                    ({ kind }) => kind === TermKind.Allergen,
                )}
                isNewsletterOn={settings.newsletter.enabled}
                owner={customerId}
                showsPoints={points !== null}
                slotMinutes={settings.pickup.slotMinutes}
            />
        </HandOver>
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
