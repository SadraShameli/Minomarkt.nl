import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

export const HALAL_LINE =
    'grid grid-cols-[var(--spacing-size-28-32)_minmax(0,1fr)] gap-x-space-12-14 text-16-17 leading-[1.35]';

export function HalalLine() {
    const t = useTranslations('dish.pickup.halal');

    return (
        <>
            <Check className="size-size-26-28 text-primary-700" />
            <span>
                <strong className="mb-0.5 block text-18-20 font-bold">
                    {t('title')}
                </strong>
                {t('text')}
            </span>
        </>
    );
}
