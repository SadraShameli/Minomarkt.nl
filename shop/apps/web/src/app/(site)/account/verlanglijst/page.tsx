import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';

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
import { whenSignedIn } from '~/features/account/server/when-signed-in';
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
    reading,
    settings,
}: KnownCustomer & {
    readonly question: SavedQuestion;
    readonly reading: ReturnType<typeof readSavedDishes>;
}) {
    const [menu, saved] = await Promise.all([readMenu(), reading]);
    const known = isProblem(menu) || isProblem(saved) ? null : { menu, saved };
    const dishIds = known?.saved.dishIds ?? [];

    return (
        <SavedPage
            depositMode={settings.ordering.depositMode}
            dishIds={dishIds}
            list={known && savedListOf(known.menu, dishIds, question)}
            question={question}
            showsPoints={account.points !== null}
        />
    );
}

export default async function SavedDishesPage({
    searchParams,
}: SavedDishesPageProps) {
    const question = askedSaved(await searchParams);
    const reading = whenSignedIn(readSavedDishes);

    return (
        <SignedIn address={savedListAddress(question)}>
            {(known) => (
                <SavedDishes
                    {...known}
                    question={question}
                    reading={reading}
                />
            )}
        </SignedIn>
    );
}
