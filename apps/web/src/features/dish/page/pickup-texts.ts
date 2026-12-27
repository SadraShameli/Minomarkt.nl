import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';

import type { Step } from '~/components/page/step-list';
import { pickupWindowText } from '~/features/pickup-status';

export type PickupSettings = Pick<SiteSettings, 'company' | 'pickup'>;

type StepTexts = Omit<Step, 'drawing'>;

export const COMPOSE_TEXT =
    'Kies per gerecht je opties. Daarna staat het hele pakket in je winkelmandje.';

export const HALAL: StepTexts = {
    text: 'Al ons vlees is halal en wordt elke dag vers bereid.',
    title: '100% halal',
};

export function pickupTexts({
    company,
    pickup,
}: PickupSettings): Readonly<Record<'collect' | 'moment', StepTexts>> {
    const { city, locality, postcode, street } = company.address;
    const place = [locality, street, [postcode, city].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(', ');

    return {
        collect: {
            text: `Je eten staat warm klaar in ${place || SHOP_NAME}. Parkeren is gratis.`,
            title: 'Haal je eten op',
        },
        moment: {
            text: pickupWindowText(pickup),
            title: 'Kies je afhaalmoment',
        },
    };
}
