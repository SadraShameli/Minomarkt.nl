import type { Metadata } from 'next';

import { PasswordPage } from '~/features/account/password/password-page';
import { UNDO_PARAMETER, undoneText } from '~/features/account/password/undone';

export const metadata: Metadata = {
    referrer: 'strict-origin',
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

    return <PasswordPage undone={undoneText(asked[UNDO_PARAMETER])} />;
}
