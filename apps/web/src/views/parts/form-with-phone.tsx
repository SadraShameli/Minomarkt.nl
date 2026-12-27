import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { cn } from '~/lib/utils';

const PHONE =
    'absolute bottom-3.5 left-1/2 -translate-x-1/2 text-primary-950 [--focus-ring:var(--color-primary-700)] desktop:bottom-8 desktop:left-9 desktop:translate-x-0 desktop:in-[:not(:has(form))]:left-1/2 desktop:in-[:not(:has(form))]:-translate-x-1/2';

export function FormWithPhone({
    children,
    className,
    phone,
}: {
    readonly children: ReactNode;
    readonly className?: string;
    readonly phone: string;
}) {
    return (
        <Enter
            className={cn(
                'relative',
                phone !== '' &&
                    '[&_[data-slot=card]]:pb-[70px] desktop:[&_[data-slot=card]]:pb-[92px]',
                className,
            )}
            effect={EntranceEffect.Form}
        >
            {children}
            {phone !== '' && (
                <ArrowLink
                    className={PHONE}
                    link={{ title: 'Bel ons', url: `tel:${phone}` }}
                />
            )}
        </Enter>
    );
}
