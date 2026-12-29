import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { getTranslations } from 'next-intl/server';

import { PlaceBoundary } from '~/components/frame/place-boundary';
import { SessionWatch } from '~/features/account/frame/session-watch';
import { readSessionMark } from '~/server/session';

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
    const [watchedId, frame, mark, t] = await Promise.all([
        customerId === undefined ? readWatchedId() : customerId,
        getTranslations('frame'),
        readSessionMark(),
        getTranslations('signIn'),
    ]);

    return watchedId === null ? null : (
        <SessionWatch
            customerId={watchedId}
            mark={mark}
            signIn={{ address: signInAddress, text: frame('signIn') }}
            text={t('sessionEnded')}
            visit={crypto.randomUUID()}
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
