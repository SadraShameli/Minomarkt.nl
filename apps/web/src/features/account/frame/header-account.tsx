'use client';

import { useTranslations } from 'next-intl';

import { useVisitor } from '~/features/menu';

export function HeaderAccount() {
    const t = useTranslations('frame');

    return t(useVisitor().isSignedIn ? 'account' : 'signIn');
}
