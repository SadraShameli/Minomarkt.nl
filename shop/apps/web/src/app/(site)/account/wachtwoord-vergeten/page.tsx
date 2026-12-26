import type { Metadata } from 'next';

import { PasswordPage } from '~/features/account/password/password-page';
import {
    newPasswordReason,
    REASON_PARAMETER,
} from '~/features/account/password/new-password-reason';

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
    const asked = await searchParams;

    return (
        <PasswordPage
            hasOldLink={asked[OLD_KEY] !== undefined}
            introduction={newPasswordReason(asked[REASON_PARAMETER])}
        />
    );
}
