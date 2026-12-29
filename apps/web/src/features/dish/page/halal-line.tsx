import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export const HALAL_LINE =
    'grid grid-cols-[var(--spacing-size-28-32)_minmax(0,1fr)] gap-x-space-12-14 text-16-17 leading-[1.35]';

export function HalalLine({ children }: { readonly children?: ReactNode }) {
    const t = useTranslations('dish.pickup.halal');

    return (
        <>
            <Check className="size-size-26-28 text-primary-700 in-data-[tone=dark]:text-primary-300" />
            <span>
                <strong className="mb-0.5 block text-18-20 font-bold">
                    {t('title')}
                </strong>
                {children}
            </span>
        </>
    );
}
