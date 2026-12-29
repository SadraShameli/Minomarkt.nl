import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { askedQuestion } from '~/features/account/list/asked-question';
import { HandOverList } from '~/features/account/list/hand-over-list';
import { POINTS } from '~/features/account/points/points-address';
import { askedPoints } from '~/features/account/points/points-list';
import { PointsOff, PointsPage } from '~/features/account/points/points-page';
import {
    readShownPoints,
    showOpening,
} from '~/features/account/points/read-points';
import { conditionsText } from '~/features/account/points/rules';
import { whenSignedIn } from '~/features/account/server/own';
import { queryKeys } from '~/lib/query/query-keys';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.points') };
}

async function OwnPoints({
    account: { customerId, points },
    asked,
    reading,
    settings: { points: settings },
}: KnownCustomer & {
    readonly asked: SearchParams;
    readonly reading: ReturnType<typeof readShownPoints>;
}) {
    if (points === null) {
        return <PointsOff />;
    }
    const [answer, locale, t] = await Promise.all([
        reading,
        getLocale(),
        getTranslations('account'),
    ]);

    return (
        <HandOverList
            answer={answer}
            queryKey={queryKeys.points(
                customerId,
                locale,
                askedQuestion(asked),
            )}
        >
            <PointsPage
                known={{
                    conditions: conditionsText(t, settings, null, locale),
                    opening: showOpening(t, points.balance, settings, locale),
                }}
                owner={customerId}
                settings={settings}
                shown={isProblem(answer) ? null : answer}
            />
        </HandOverList>
    );
}

export default async function OwnPointsPage({
    searchParams,
}: PageProps<'/[locale]/account/loyaliteit'>) {
    const asked = await searchParams;
    const question = askedPoints(asked);
    const reading = whenSignedIn(() => readShownPoints(question));

    return (
        <SignedIn address={POINTS}>
            {(known) => (
                <OwnPoints {...known} asked={asked} reading={reading} />
            )}
        </SignedIn>
    );
}
