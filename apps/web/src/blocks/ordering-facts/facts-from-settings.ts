import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';

import type { PageLink } from '~/components/page/arrow-link';
import { phoneInGroups } from '~/components/page/contact-details';
import { weekdayName } from '~/components/page/opening-text';
import { payOptions } from '~/features/order/pay/ways-to-pay';
import { pickupWindowText } from '~/features/pickup-status/order-hint';
import type { Translator } from '~/lib/i18n/translator';
import { nameList } from '~/lib/name-list';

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

export interface InLanguage {
    readonly common: Translator<'common'>;
    readonly locale: Locale;
    readonly pay: Translator<'order.pay.sentence'>;
    readonly t: Translator<'pages.facts'>;
}

function startWithCapital(text: string, locale: Locale): string {
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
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

type HoursGroup = FactSettings['hours']['groups'][number];

function weekText(
    group: HoursGroup | undefined,
    { locale, t }: InLanguage,
): string {
    const open = Object.values(Weekday).flatMap((weekday) => {
        const hours = group?.days.find(({ day }) => day === weekday);
        return hours && !hours.closed && hours.opens && hours.closes
            ? [{ closes: hours.closes, opens: hours.opens, weekday }]
            : [];
    });
    const [first] = open;
    if (
        first !== undefined &&
        open.length === Object.values(Weekday).length &&
        open.every(
            ({ closes, opens }) =>
                closes === first.closes && opens === first.opens,
        )
    ) {
        return t('daily', { closes: first.closes, opens: first.opens });
    }
    return nameList(
        open.map(({ closes, opens, weekday }) =>
            t('day', { closes, day: weekdayName(weekday, locale), opens }),
        ),
        locale,
    );
}

function pickupHours(
    { hours: { groups } }: FactSettings,
    language: InLanguage,
): string {
    return weekText(
        groups.find(({ isPickup }) => isPickup) ?? groups[0],
        language,
    );
}

export function storeHours(
    { hours: { groups } }: FactSettings,
    language: InLanguage,
): string {
    return startWithCapital(
        weekText(
            groups.find(({ isPickup }) => !isPickup),
            language,
        ),
        language.locale,
    );
}

function howToPay(
    { ordering }: FactSettings,
    { locale, pay, t }: InLanguage,
): string {
    const ways = payOptions(ordering).map((option) => pay(option));
    const last = ways.pop() ?? '';
    return ways.length === 0
        ? last
        : t('waysToPay', { last, ways: nameList(ways, locale) });
}

function delivery(settings: FactSettings, { t }: InLanguage): string {
    const ownPickup = t('ownPickup', {
        place: whereToCollect(settings),
        shop: SHOP_NAME,
    });
    return settings.restaurant.deliveryUrl === ''
        ? ownPickup
        : `${ownPickup} ${t('elsewhere', { service: DELIVERY_SERVICE })}`;
}

export function orderingFacts(
    settings: FactSettings,
    language: InLanguage,
): OrderingFact[] {
    const { common, locale, t } = language;
    const { phone } = settings.company;
    const shownPhone = phoneInGroups(phone);
    const facts: OrderingFact[] = [
        {
            label: common('contact.address'),
            text: startWithCapital(whereToCollect(settings), locale),
        },
        {
            label: common('contact.phone'),
            link: { title: shownPhone, url: `tel:${phone}` },
            text: shownPhone,
        },
        {
            label: t('pickup'),
            text: startWithCapital(pickupHours(settings, language), locale),
        },
        { label: t('order'), text: pickupWindowText(settings.pickup, common) },
        {
            label: t('pay'),
            text: startWithCapital(howToPay(settings, language), locale),
        },
        {
            label: t('parking'),
            text: t('parkingFree', { place: shoppingCentre(settings) }),
        },
        { label: t('delivery'), text: delivery(settings, language) },
    ];
    return facts.filter(({ text }) => text !== '');
}
