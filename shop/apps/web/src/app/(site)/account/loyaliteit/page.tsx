import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { PointsQuestion } from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Metadata } from 'next';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignedIn } from '~/features/account/frame/signed-in';
import { askedPoints } from '~/features/account/points/points-list';
import { PointsOff, PointsPage } from '~/features/account/points/points-page';
import { readShownPoints } from '~/features/account/server/own-points';
import { whenSignedIn } from '~/features/account/server/when-signed-in';

export const metadata: Metadata = { title: 'Mino Punten' };

const ADDRESS = accountAddress(AccountSection.Points);

interface OwnPointsPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

async function OwnPoints({
    balance,
    question,
    reading,
    settings,
}: {
    readonly balance: number;
    readonly question: PointsQuestion;
    readonly reading: ReturnType<typeof readShownPoints>;
    readonly settings: PointsForSite;
}) {
    const shown = await reading;

    return (
        <PointsPage
            {...(isProblem(shown) ? { own: null, question } : shown)}
            balance={balance}
            settings={settings}
        />
    );
}

export default async function OwnPointsPage({
    searchParams,
}: OwnPointsPageProps) {
    const question = askedPoints(await searchParams);
    const reading = whenSignedIn(() => readShownPoints(question));

    return (
        <SignedIn address={ADDRESS}>
            {({ account, settings }) =>
                account.points === null ? (
                    <PointsOff />
                ) : (
                    <OwnPoints
                        balance={account.points.balance}
                        question={question}
                        reading={reading}
                        settings={settings.points}
                    />
                )
            }
        </SignedIn>
    );
}
