import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { askedQuestion } from '~/features/account/list/asked-question';
import { HandOverList } from '~/features/account/list/hand-over-list';
import { readShownSaved } from '~/features/account/saved/read-saved-list';
import {
    askedSaved,
    savedListAddress,
} from '~/features/account/saved/saved-list';
import { SavedPage } from '~/features/account/saved/saved-page';
import { whenSignedIn } from '~/features/account/server/own';
import { queryKeys } from '~/lib/query/query-keys';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.saved') };
}

async function SavedDishes({
    account: { customerId, points },
    asked,
    reading,
    settings,
}: KnownCustomer & {
    readonly asked: SearchParams;
    readonly reading: ReturnType<typeof readShownSaved>;
}) {
    return (
        <HandOverList
            answer={await reading}
            queryKey={queryKeys.savedList(
                customerId,
                await getLocale(),
                askedQuestion(asked),
            )}
        >
            <SavedPage
                depositMode={settings.ordering.depositMode}
                owner={customerId}
                showsPoints={points !== null}
            />
        </HandOverList>
    );
}

export default async function SavedDishesPage({
    searchParams,
}: PageProps<'/[locale]/account/verlanglijst'>) {
    const asked = await searchParams;
    const question = askedSaved(asked);
    const reading = whenSignedIn(() => readShownSaved(question));

    return (
        <SignedIn address={savedListAddress(question)}>
            {(known) => (
                <SavedDishes {...known} asked={asked} reading={reading} />
            )}
        </SignedIn>
    );
}
