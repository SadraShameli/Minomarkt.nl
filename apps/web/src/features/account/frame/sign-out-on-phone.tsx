import { useTranslations } from 'next-intl';

import { SignOut } from './sign-out';

export function SignOutOnPhone() {
    const t = useTranslations('account.frame');

    return (
        <div className="mt-space-16-20 desktop:hidden">
            <SignOut>{t('signOut')}</SignOut>
        </div>
    );
}
