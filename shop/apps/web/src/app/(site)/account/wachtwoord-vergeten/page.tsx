import type { Metadata } from 'next';

import { PasswordPage } from '~/features/account/password/password-page';
import {
    UNDO_PARAMETER,
    undoneText,
} from '~/features/account/password/undone';

const OLD_KEY = 'key';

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

    return (
        <PasswordPage
            hasOldLink={asked[OLD_KEY] !== undefined}
            undone={undoneText(asked[UNDO_PARAMETER])}
        />
    );
}
