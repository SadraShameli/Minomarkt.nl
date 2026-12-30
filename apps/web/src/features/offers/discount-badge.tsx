import { percentText } from '@minomarkt/shared/format';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '~/components/ui/badge';

import type { ShownOffer } from './shown-offer';

export function DiscountBadge({
    percentHundredths,
}: Pick<ShownOffer, 'percentHundredths'>) {
    const t = useTranslations('offers');
    const locale = useLocale();

    return (
        percentHundredths !== null && (
            <Badge
                className="h-auto bg-primary-950 px-3.5 py-1.5 font-bold text-white"
                size="lg"
            >
                {t('badge', {
                    percent: percentText(percentHundredths, locale),
                })}
            </Badge>
        )
    );
}
