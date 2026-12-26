import { isProblem } from '@minomarkt/shared/shapes/answers';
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
import {
    askedSaved,
    savedListAddress,
    savedListOf,
    type SavedQuestion,
} from '~/features/account/saved/saved-list';
import { SavedPage } from '~/features/account/saved/saved-page';
import { readMenu, readSavedDishes } from '~/server/shop';

export const metadata: Metadata = { title: 'Verlanglijst' };

interface SavedDishesPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

async function SavedDishes({
    account,
    question,
    settings,
}: KnownCustomer & { readonly question: SavedQuestion }) {
    const [menu, saved] = await Promise.all([readMenu(), readSavedDishes()]);
    if (isProblem(menu) || isProblem(saved)) {
        return (
            <AccountOutOfReach address={accountAddress(AccountSection.Saved)} />
        );
    }

    return (
        <SavedPage
            depositMode={settings.ordering.depositMode}
            dishIds={saved.dishIds}
            list={savedListOf(menu, saved.dishIds, question)}
            showsPoints={account.points !== null}
        />
    );
}

export default async function SavedDishesPage({
    searchParams,
}: SavedDishesPageProps) {
    const question = askedSaved(await searchParams);

    return (
        <SignedIn address={savedListAddress(question)}>
            {(known) => <SavedDishes {...known} question={question} />}
        </SignedIn>
    );
}
