import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { Weekday } from '@minomarkt/shared/values/order';

import type { PageLink } from '~/components/page/arrow-link';
import { phoneInGroups } from '~/components/page/contact-details';
import { DAY_NAMES } from '~/components/page/opening-text';
import {
    payOptions,
    wayInSentence,
    wayOf,
} from '~/features/order/pay/ways-to-pay';

export const DELIVERY_SERVICE = 'Thuisbezorgd';

export interface OrderingFact {
    readonly label: string;
    readonly link?: PageLink;
    readonly text: string;
}

export type FactSettings = Pick<
    SiteSettings,
    'company' | 'hours' | 'ordering' | 'pickup' | 'restaurant'
>;

function startWithCapital(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function shoppingCentre({ company }: FactSettings): string {
    const { city, locality } = company.address;
    return locality.trim() === '' ? city : locality;
}

function whereToCollect(settings: FactSettings): string {
    const { city, postcode, street } = settings.company.address;
    return [
        shoppingCentre(settings),
        street,
        [postcode, city].filter(Boolean).join(' '),
    ]
        .filter(Boolean)
        .join(', ');
}

function pickupHours({ hours: { groups } }: FactSettings): string {
    const group = groups.find(({ isPickup }) => isPickup) ?? groups[0];
    const open = Object.values(Weekday).flatMap((weekday) => {
        const hours = group?.days.find(({ day }) => day === weekday);
        return hours && !hours.closed && hours.opens && hours.closes
            ? [{ range: `van ${hours.opens} tot ${hours.closes}`, weekday }]
            : [];
    });
    const [first] = open;
    if (
        first !== undefined &&
        open.length === Object.values(Weekday).length &&
        open.every(({ range }) => range === first.range)
    ) {
        return `dagelijks ${first.range}`;
    }
    return open
        .map(({ range, weekday }) => `${DAY_NAMES[weekday]} ${range}`)
        .join(', ');
}

function whenToOrder({ pickup }: FactSettings): string {
    const { daysAhead, leadMinutes, slotMinutes } = pickup;
    return `Je kiest bij het afrekenen een afhaalmoment in blokken van ${slotMinutes} minuten, op zijn vroegst ${leadMinutes} minuten na je bestelling en tot ${daysAhead} dagen vooruit.`;
}

function howToPay({ ordering }: FactSettings): string {
    const ways = payOptions(ordering).map((option) =>
        wayInSentence(wayOf(option)),
    );
    const last = ways.pop() ?? '';
    return ways.length === 0 ? last : `${ways.join(', ')}, of ${last}`;
}

function delivery(settings: FactSettings): string {
    const ownPickup = `${SHOP_NAME} bezorgt niet zelf. Je bestelt online en haalt je eten op in ${whereToCollect(settings)}.`;
    return settings.restaurant.deliveryUrl === ''
        ? ownPickup
        : `${ownPickup} Liever laten bezorgen? Kijk dan op ${DELIVERY_SERVICE} of jouw adres in het bezorggebied ligt.`;
}

export function orderingFacts(settings: FactSettings): OrderingFact[] {
    const { phone } = settings.company;
    const shownPhone = phoneInGroups(phone);
    const facts: OrderingFact[] = [
        { label: 'Adres', text: startWithCapital(whereToCollect(settings)) },
        {
            label: 'Telefoon',
            link: { title: shownPhone, url: `tel:${phone}` },
            text: shownPhone,
        },
        {
            label: 'Eten afhalen',
            text: startWithCapital(pickupHours(settings)),
        },
        { label: 'Bestellen', text: whenToOrder(settings) },
        { label: 'Betalen', text: startWithCapital(howToPay(settings)) },
        {
            label: 'Parkeren',
            text: `Parkeren is gratis bij ${shoppingCentre(settings)}.`,
        },
        { label: 'Bezorgen', text: delivery(settings) },
    ];
    return facts.filter(({ text }) => text !== '');
}
