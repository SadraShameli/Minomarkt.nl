import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { AccountQuestion } from '~/features/account/frame/account-question';
import { KnownVisitorPlace } from '~/features/account/frame/known-visitor';
import { GoogleAnswer } from '~/features/account/google/google-answer';
import { AllergenQuestion } from '~/features/account/server/allergen-question';
import { readSession } from '~/server/session';
import { readSettings } from '~/server/shop';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Mijn account',
};

export default async function AccountLayout({
    children,
}: {
    children: ReactNode;
}) {
    const [session, settings] = await Promise.all([
        readSession(),
        readSettings(),
    ]);

    return (
        <AccountQuestion question={<AllergenQuestion />}>
            <KnownVisitorPlace
                visitor={{
                    isSignedIn: session !== null,
                    showsPoints:
                        !isProblem(settings) && settings.points.enabled,
                }}
            >
                <main>{children}</main>
            </KnownVisitorPlace>
            <GoogleAnswer />
            <ArrivedMessages />
        </AccountQuestion>
    );
}
