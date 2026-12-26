import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import type { DayHours } from '@minomarkt/shared/shapes/pickup';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';

import { hoursRows } from '~/components/page/opening-text';
import {
    payOptions,
    wayInSentence,
    wayOf,
} from '~/features/order/pay/ways-to-pay';
import { addressOf } from '~/server/content-address';

const MOST_ARTICLES = 50;
const DAYS_IN_WEEK = 7;

interface NamedAddress {
    readonly address: string;
    readonly name: string;
}

interface ListedArticle {
    readonly address: string;
    readonly summary: string;
    readonly title: string;
}

export interface AiTextFacts {
    readonly articles: readonly ListedArticle[];
    readonly articlesPage: NamedAddress | null;
    readonly menu: Pick<Menu, 'categories' | 'dishes'>;
    readonly menuAddress: string;
    readonly pickupHours: readonly DayHours[];
    readonly settings: Pick<
        SiteSettings,
        'company' | 'ordering' | 'pickup' | 'restaurant'
    >;
    readonly siteAddress: string;
}

function oneLine(text: string): string {
    return text.replaceAll(/\s+/gu, ' ').trim();
}

function withCapital(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function hoursText(days: readonly DayHours[]): string {
    const open = days.filter(
        ({ closed, closes, opens }) => !closed && opens && closes,
    );
    const rows = hoursRows(days, days).filter(({ weekdays }) =>
        open.some(({ weekday }) => weekdays.includes(weekday)),
    );
    const [first] = open;
    if (
        first &&
        rows.length === 1 &&
        rows[0]?.weekdays.length === DAYS_IN_WEEK
    ) {
        return `Dagelijks van ${first.opens} tot ${first.closes}`;
    }
    return rows.map(({ label, pickup }) => `${label} ${pickup}`).join(', ');
}

function paymentText(ordering: SiteSettings['ordering']): string {
    const ways = payOptions(ordering).map((option) =>
        wayInSentence(wayOf(option)),
    );
    const last = ways.pop() ?? '';
    return withCapital(
        ways.length === 0 ? last : `${ways.join(', ')}, of ${last}`,
    );
}

function practicalFacts({
    pickupHours,
    settings: { company, ordering, pickup, restaurant },
}: AiTextFacts): readonly (readonly [string, string])[] {
    const { city, locality, postcode, street } = company.address;
    const place = locality === '' ? city : locality;
    const location = `${place}, ${street}, ${postcode} ${city}`;
    const delivery =
        restaurant.deliveryUrl === ''
            ? ''
            : ' Liever laten bezorgen? Kijk dan op Thuisbezorgd of jouw adres in het bezorggebied ligt.';
    return [
        ['Adres', withCapital(location)],
        ['Telefoon', company.phone],
        ['Eten afhalen', hoursText(pickupHours)],
        [
            'Bestellen',
            `Je kiest bij het afrekenen een afhaalmoment in blokken van ${pickup.slotMinutes} minuten, op zijn vroegst ${pickup.leadMinutes} minuten na je bestelling en tot ${pickup.daysAhead} dagen vooruit.`,
        ],
        ['Betalen', paymentText(ordering)],
        ['Parkeren', `Parkeren is gratis bij ${place}.`],
        [
            'Bezorgen',
            `${SHOP_NAME} bezorgt niet zelf. Je bestelt online en haalt je eten op in ${location}.${delivery}`,
        ],
    ];
}

export function aiText(facts: AiTextFacts): string {
    const { articles, articlesPage, menu, menuAddress, settings } = facts;
    const { city, locality } = settings.company.address;
    const link = (title: string, address: string, note = ''): string => {
        const line = `- [${oneLine(title)}](${new URL(address, facts.siteAddress).href})`;
        return note.trim() === '' ? line : `${line}: ${oneLine(note)}`;
    };
    const filled = menu.categories.filter(({ id }) =>
        menu.dishes.some(({ categoryIds }) => categoryIds.includes(id)),
    );
    const articleLines =
        articlesPage === null || articles.length === 0
            ? []
            : [
                  '',
                  `## ${articlesPage.name}`,
                  '',
                  ...articles
                      .slice(0, MOST_ARTICLES)
                      .map(({ address, summary, title }) =>
                          link(title, address, summary),
                      ),
              ];
    return `${[
        `# ${SHOP_NAME}`,
        '',
        `> Halal grill en winkel voor Turkse en Perzische boodschappen in ${locality === '' ? city : locality}, ${city}. Pizza’s, döner, kapsalons, schotels en salades om online te bestellen en af te halen.`,
        '',
        '## Praktisch',
        '',
        ...practicalFacts(facts)
            .filter(([, value]) => value !== '')
            .map(([label, value]) => `- ${label}: ${value}`),
        '',
        '## Menu',
        '',
        link('Volledig menu met prijzen', menuAddress),
        ...filled.map(({ address, name, text }) =>
            link(name, addressOf('category', address), text),
        ),
        ...articleLines,
    ].join('\n')}\n`;
}
