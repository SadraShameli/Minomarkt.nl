import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { PointsQuestion } from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Metadata } from 'next';

import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { askedPoints } from '~/features/account/points/points-list';
import { PointsOff, PointsPage } from '~/features/account/points/points-page';
import { readShownPoints } from '~/features/account/server/own-points';

export const metadata: Metadata = { title: 'Mino Punten' };

const ADDRESS = accountAddress(AccountSection.Points);

interface OwnPointsPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

async function OwnPoints({
    question,
    settings,
}: {
    readonly question: PointsQuestion;
    readonly settings: PointsForSite;
}) {
    const shown = await readShownPoints(question);

    return isProblem(shown) ? (
        <AccountOutOfReach address={ADDRESS} />
    ) : (
        <PointsPage {...shown} settings={settings} />
    );
}

export default async function OwnPointsPage({
    searchParams,
}: OwnPointsPageProps) {
    const question = askedPoints(await searchParams);

    return (
        <SignedIn address={ADDRESS}>
            {({ account, settings }) =>
                account.points === null ? (
                    <PointsOff />
                ) : (
                    <OwnPoints question={question} settings={settings.points} />
                )
            }
        </SignedIn>
    );
}
