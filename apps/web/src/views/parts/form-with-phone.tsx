import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { cn } from '~/lib/utils';

const PHONE =
    'absolute bottom-3.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 text-primary-950 [--focus-ring:var(--color-primary-700)] desktop:bottom-8 desktop:start-9 desktop:translate-x-0! in-[:not(:has(form))]:hidden';

export function FormWithPhone({
    children,
    className,
    phone,
}: {
    readonly children: ReactNode;
    readonly className?: string;
    readonly phone: string;
}) {
    const t = useTranslations('pages');

    return (
        <Enter
            className={cn(
                'relative',
                phone !== '' &&
                    'has-[form]:[&_[data-slot=card]]:pb-[70px] desktop:has-[form]:[&_[data-slot=card]]:pb-[92px]',
                className,
            )}
            effect={EntranceEffect.Form}
        >
            {children}
            {phone !== '' && (
                <ArrowLink
                    className={PHONE}
                    link={{ title: t('callUs'), url: `tel:${phone}` }}
                />
            )}
        </Enter>
    );
}
