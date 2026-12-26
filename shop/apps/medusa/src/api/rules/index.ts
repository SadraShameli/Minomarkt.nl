import { access } from './access.ts';
import { account } from './account.ts';
import { cart } from './cart.ts';
import { catalogue } from './catalogue.ts';
import { checkout } from './checkout.ts';
import { content } from './content.ts';
import { customers } from './customers.ts';
import { findability } from './findability.ts';
import { google } from './google.ts';
import { live } from './live.ts';
import { mailEvents } from './mail-events.ts';
import { measuring } from './measuring.ts';
import { medusaAdmin } from './medusa-admin.ts';
import { medusaAuth } from './medusa-auth.ts';
import { medusaStore } from './medusa-store.ts';
import { menu } from './menu.ts';
import { menuDesigns } from './menu-designs.ts';
import { messages } from './messages.ts';
import { money } from './money.ts';
import { pages } from './pages.ts';
import { printing } from './printing.ts';
import { reports } from './reports.ts';
import { requests } from './requests.ts';
import { running } from './running.ts';
import { search } from './search.ts';
import { settings } from './settings.ts';
import { staffOrders } from './staff-orders.ts';
import { telegram } from './telegram.ts';
import { Method } from './types.ts';
import type { Address, PartRules, Rule } from './types.ts';

const PARTS: readonly PartRules[] = [
    access,
    account,
    cart,
    catalogue,
    checkout,
    content,
    customers,
    findability,
    google,
    live,
    mailEvents,
    measuring,
    medusaAdmin,
    medusaAuth,
    medusaStore,
    menu,
    menuDesigns,
    messages,
    money,
    pages,
    printing,
    reports,
    requests,
    running,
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
        ...closed.flatMap(({ address, methods }) =>
            methods.map((method) => makeRow(method, address, null)),
        ),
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

export const LAYOUTS = PARTS.flatMap(({ layouts = [] }) => layouts);

export const findRule = makeFinder(PARTS);
