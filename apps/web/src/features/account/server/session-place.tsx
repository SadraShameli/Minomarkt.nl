import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';

import { PlaceBoundary } from '~/components/frame/place-boundary';
import { SessionWatch } from '~/features/account/frame/session-watch';

import { readOwnCustomer } from './own';

interface SessionPlaceProps {
    readonly signInAddress?: string;
}

async function WatchedSession({ signInAddress }: SessionPlaceProps) {
    const [own, frame, t] = await Promise.all([
        readOwnCustomer(),
        getTranslations('frame'),
        getTranslations('signIn'),
    ]);

    return isProblem(own) ? null : (
        <SessionWatch
            customerId={own.customer.id}
            signIn={
                signInAddress === undefined
                    ? undefined
                    : { address: signInAddress, text: frame('signIn') }
            }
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
