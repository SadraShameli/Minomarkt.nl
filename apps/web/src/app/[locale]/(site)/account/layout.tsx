import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { AccountQuestion } from '~/features/account/frame/account-question';
import { GoogleAnswer } from '~/features/account/google/google-answer';
import { AllergenQuestion } from '~/features/account/server/allergen-question';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame.titles');
    return { robots: { follow: false, index: false }, title: t('account') };
}

export default async function AccountLayout({
    children,
}: {
    children: ReactNode;
}) {
    const t = await getTranslations('account.details.google');

    return (
        <AccountQuestion question={<AllergenQuestion />}>
            <main data-clarity-mask="true">{children}</main>
            <GoogleAnswer connected={t('connected')} />
            <ArrivedMessages />
        </AccountQuestion>
    );
}
