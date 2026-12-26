import type { Metadata } from 'next';

import { PasswordPage } from '~/features/account/password/password-page';

const OLD_KEY = 'key';

export const metadata: Metadata = {
    referrer: 'no-referrer',
    title: 'Wachtwoord vergeten',
};

interface ForgottenPasswordPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function ForgottenPasswordPage({
    searchParams,
}: ForgottenPasswordPageProps) {
    const hasOldLink = (await searchParams)[OLD_KEY] !== undefined;

    return <PasswordPage hasOldLink={hasOldLink} />;
}
