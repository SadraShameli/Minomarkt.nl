import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { useTranslations } from 'next-intl';

import { ShopMap } from '~/components/map/shop-map';
import { Card } from '~/components/ui/card';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { CORNERS } from './card-corners';

const MAP =
    'h-size-258-300 rounded-none desktop:h-size-258-300 narrow:h-size-258-300 large-text:h-size-258-300';

export function PlaceCard({
    address: { city, locality, postcode, street },
}: Pick<CompanyForSite, 'address'>) {
    const t = useTranslations('order.cards');

    return (
        <Card
            className={cn(
                CORNERS,
                'gap-0 overflow-hidden p-0 desktop:data-[size=default]:p-0',
            )}
        >
            <ShopMap className={MAP} />
            <div className="px-4 pt-4 pb-4.5 desktop:px-9 desktop:pt-5.5 desktop:pb-6.5">
                <p>
                    <strong className="text-18-20 font-bold" dir="ltr">
                        {unbroken(`${street}, ${postcode} ${city}`)}
                    </strong>
                </p>
                {locality !== '' && (
                    <p>{unbroken(t('parking', { place: locality }))}</p>
                )}
            </div>
        </Card>
    );
}
