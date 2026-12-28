import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PasswordPage } from '~/features/account/password/password-page';
import { UNDO_PARAMETER, undoneText } from '~/features/account/password/undone';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('signIn.newPassword.ask');
    return { referrer: 'strict-origin', title: t('title') };
}

export default async function ForgottenPasswordPage({
    searchParams,
}: PageProps<'/[locale]/account/wachtwoord-vergeten'>) {
    const [asked, t] = await Promise.all([
        searchParams,
        getTranslations('signIn'),
    ]);

    return <PasswordPage undone={undoneText(t, asked[UNDO_PARAMETER])} />;
}
