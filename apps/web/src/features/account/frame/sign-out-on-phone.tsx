import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';

import { SignOut } from './sign-out';

export function SignOutOnPhone() {
    const t = useTranslations('account.frame');

    return (
        <Enter
            className="mt-space-16-20 desktop:hidden"
            effect={EntranceEffect.Rise}
        >
            <SignOut>{t('signOut')}</SignOut>
        </Enter>
    );
}
