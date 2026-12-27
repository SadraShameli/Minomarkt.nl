import type { Metadata } from 'next';

import { PasswordPage } from '~/features/account/password/password-page';
import { UNDO_PARAMETER, undoneText } from '~/features/account/password/undone';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    title: 'Wachtwoord vergeten',
};

export default async function ForgottenPasswordPage({
    searchParams,
}: PageProps<'/[locale]/account/wachtwoord-vergeten'>) {
    const asked = await searchParams;

    return <PasswordPage undone={undoneText(asked[UNDO_PARAMETER])} />;
}
