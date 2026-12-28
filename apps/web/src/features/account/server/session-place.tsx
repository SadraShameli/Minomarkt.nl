import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { getTranslations } from 'next-intl/server';

import { PlaceBoundary } from '~/components/frame/place-boundary';
import { SessionWatch } from '~/features/account/frame/session-watch';

import { readOwnCustomer } from './own';

interface SessionPlaceProps {
    readonly customerId?: Id | null;
    readonly signInAddress: string;
}

async function readWatchedId(): Promise<Id | null> {
    const own = await readOwnCustomer();
    return isProblem(own) ? null : own.customer.id;
}

async function WatchedSession({
    customerId,
    signInAddress,
}: SessionPlaceProps) {
    const [watchedId, frame, t] = await Promise.all([
        customerId === undefined ? readWatchedId() : customerId,
        getTranslations('frame'),
        getTranslations('signIn'),
    ]);

    return watchedId === null ? null : (
        <SessionWatch
            customerId={watchedId}
            signIn={{ address: signInAddress, text: frame('signIn') }}
            text={t('sessionEnded')}
        />
    );
}

export function SessionPlace(props: SessionPlaceProps) {
    return (
        <PlaceBoundary>
            <WatchedSession {...props} />
        </PlaceBoundary>
    );
}
