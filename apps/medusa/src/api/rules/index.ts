import { access } from './access';
import { account } from './account';
import { cart } from './cart';
import { catalogue } from './catalogue';
import { checkout } from './checkout';
import { content } from './content';
import { customers } from './customers';
import { google } from './google';
import { mailEvents } from './mail-events';
import { medusaAdmin } from './medusa-admin';
import { medusaAuth } from './medusa-auth';
import { medusaStore } from './medusa-store';
import { menu } from './menu';
import { messages } from './messages';
import { money } from './money';
import { printing } from './printing';
import { reports } from './reports';
import { requests } from './requests';
import { search } from './search';
import { settings } from './settings';
import { staffOrders } from './staff-orders';
import { telegram } from './telegram';
import { Method } from './types';
import type { Address, PartRules, Rule } from './types';

const PARTS: readonly PartRules[] = [
    access,
    account,
    cart,
    catalogue,
    checkout,
    content,
    customers,
    google,
    mailEvents,
    medusaAdmin,
    medusaAuth,
    medusaStore,
    menu,
    messages,
    money,
    printing,
    reports,
    requests,
    search,
    settings,
    staffOrders,
    telegram,
];

const PARAMETER = ':';

interface Row {
    readonly key: string;
    readonly rank: string;
    readonly rule: Rule | null;
    readonly segments: readonly string[];
}

export type FindRule = (method: string, address: string) => Rule | null;

function segmentsOf(address: string): readonly string[] {
    return address
        .toLowerCase()
        .split('/')
        .filter((segment) => segment !== '')
        .map((segment) => (segment.startsWith(':') ? PARAMETER : segment));
}

function makeRow(method: Method, address: Address, rule: Rule | null): Row {
    const segments = segmentsOf(address);
    const rank = segments
        .map((segment) => (segment === PARAMETER ? '1' : '0'))
        .join('');
    return {
        key: `${method} /${segments.join('/')}`,
        rank: `${rank}${rule === null ? '1' : '0'}`,
        rule,
        segments: [method, ...segments],
    };
}

function refuseDoubles(rows: readonly Row[]): void {
    const seen = new Set<string>();
    for (const { key, rule } of rows) {
        if (rule === null) {
            continue;
        }
        if (seen.has(key)) {
            throw new Error(
                `Two rules open ${rule.method} ${rule.address}. Keep one, in the file of the part that owns it.`,
            );
        }
        seen.add(key);
    }
}

export function makeFinder(parts: readonly PartRules[]): FindRule {
    const rows = parts.flatMap(({ closed = [], rules }) => [
        ...rules.map((rule) => makeRow(rule.method, rule.address, rule)),
        ...closed.map((address) => makeRow(Method.Post, address, null)),
    ]);
    refuseDoubles(rows);
    rows.sort((one, other) => one.rank.localeCompare(other.rank));

    return (method, address) => {
        const asked = [
            method === 'HEAD' ? Method.Get : method,
            ...address
                .toLowerCase()
                .split('/')
                .filter((segment) => segment !== ''),
        ];
        const found = rows.find(
            ({ segments }) =>
                segments.length === asked.length &&
                segments.every(
                    (segment, place) =>
                        segment === PARAMETER || segment === asked[place],
                ),
        );
        return found?.rule ?? null;
    };
}

export const RULES = PARTS.flatMap(({ rules }) => rules);

export const ADDRESS_WORDS: readonly string[] = [
    ...new Set(RULES.flatMap(({ address }) => address.split('/'))),
].filter((part) => part !== '' && !part.startsWith(PARAMETER));

export const LAYOUTS = PARTS.flatMap(({ layouts = [] }) => layouts);

export const findRule = makeFinder(PARTS);
