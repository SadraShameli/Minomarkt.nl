import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import {
    AmountPart,
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type { ShopDetails } from '../define.ts';
import { DashboardPage, inDashboard, onSite } from './addresses.ts';
import { dateText, momentText, pickupText } from './dutch.ts';
import {
    ORDER_STATE_NAMES,
    PAY_METHOD_NAMES,
    SOURCE_NAMES,
} from './names.ts';
import { type CustomerOrder, fullName, type ShopOrder } from './values.ts';

const HUNDREDTHS = 100;

export type MailOrder = CustomerOrder | ShopOrder;

export interface Row {
    label: string;
    value: string;
}

export interface Changed {
    now: string;
    was: string | null;
}

export interface DishRow {
    key: string;
    amount: Changed;
    choices: readonly string[];
    inPackage: boolean;
    mailNote: string;
    name: string;
    photo: Photo | null;
    pieces: Changed;
}

export interface PackageRow {
    key: string;
    amount: string;
    dishes: readonly DishRow[];
    name: string;
    saving: string | null;
}

export type ContentRow = DishRow | PackageRow;

export interface OrderContent {
    address: string;
    card: readonly Row[];
    facts: readonly Row[];
    note: string;
    number: string;
    placedOn: string;
    rows: readonly ContentRow[];
    totals: readonly (Row & { isTotal: boolean })[];
}

function isForShop(order: MailOrder): order is ShopOrder {
    return 'origin' in order;
}

function sum(numbers: readonly number[]): number {
    return numbers.reduce((total, one) => total + one, 0);
}

function goodsOf(line: OrderLine) {
    return line.amounts.filter(({ part }) => part === AmountPart.Goods);
}

function changed(was: string, now: string): Changed {
    return { now, was: was === now ? null : was };
}

function dishRow(line: OrderLine, order: MailOrder): DishRow {
    const gross = sum(goodsOf(line).map(({ grossCents }) => grossCents));
    const refunded = Math.min(gross, line.refunded.grossCents);
    const number =
        isForShop(order) && line.productNumber
            ? ` (#${line.productNumber})`
            : '';

    return {
        key: line.id,
        amount: changed(amountText(gross), amountText(gross - refunded)),
        choices: line.choices.map(choiceText),
        inPackage: line.package !== null,
        mailNote: order.payState === PayState.ToPay ? '' : line.mailNote,
        name: `${line.name}${number}`,
        photo: line.photo,
        pieces: changed(
            `${line.pieces}`,
            `${line.pieces - line.refundedPieces}`,
        ),
    };
}

function contentRows(order: MailOrder): ContentRow[] {
    const { amounts, lines } = order;
    const shown = new Set<string>();

    return lines.flatMap((line): ContentRow[] => {
        const part = line.package;
        if (part === null) {
            return [dishRow(line, order)];
        }
        if (shown.has(part.key)) {
            return [];
        }
        shown.add(part.key);

        const inPackage = lines.filter((one) => one.package?.key === part.key);
        const saving =
            amounts.packages.find(({ key }) => key === part.key)
                ?.savingCents ?? 0;
        const gross = sum(
            inPackage.flatMap(goodsOf).map(({ grossCents }) => grossCents),
        );

        return [
            {
                key: part.key,
                amount: amountText(gross - saving),
                dishes: inPackage.map((one) => dishRow(one, order)),
                name: part.name,
                saving: saving > 0 ? amountText(saving) : null,
            },
        ];
    });
}

function discountRows({ amounts }: MailOrder): Row[] {
    const coupons = amounts.coupons
        .filter(({ code }) => code !== POINTS_DISCOUNT)
        .map(({ cents, code }) => ({
            label: `Kortingscode ${code.toUpperCase()}`,
            value: amountText(-cents),
        }));
    const { pointsCents } = amounts.total;

    return pointsCents > 0
        ? [...coupons, { label: 'Mino Punten', value: amountText(-pointsCents) }]
        : coupons;
}

function separateDeposit({ amounts }: MailOrder): number {
    return sum(
        amounts.rates
            .filter(({ part }) => part === AmountPart.Deposit)
            .map(({ grossCents }) => grossCents),
    );
}

function refundedOf({ lines }: MailOrder): number {
    return sum(lines.map(({ refunded }) => refunded.netCents));
}

function paidOn(order: MailOrder): string | null {
    return isForShop(order)
        ? (order.payments.find(({ paidAt }) => paidAt !== null)?.paidAt ?? null)
        : order.paidAt;
}

function noteOf(order: MailOrder): string {
    return isForShop(order)
        ? order.notes
              .filter(({ fromCustomer }) => fromCustomer)
              .map(({ text }) => text)
              .join('\n')
        : order.note;
}

function pointsRows(order: MailOrder): Row[] {
    const { points, state } = order;
    if (points === null) {
        return [];
    }

    const showsEarned = isForShop(order) || state === OrderState.PickedUp;
    const rows = [
        {
            label: 'Verwachte Mino Punten na afhalen',
            points: points.expected,
        },
        {
            label: 'Bijgeschreven Mino Punten',
            points: showsEarned ? points.earned : 0,
        },
        { label: 'Punten ingezet bij bestelling', points: points.spent },
    ];

    return rows
        .filter((row) => row.points > 0)
        .map((row) => ({ label: row.label, value: `${row.points}` }));
}

function shopRows(order: MailOrder): Row[] {
    if (!isForShop(order)) {
        return [];
    }

    const { detail, source } = order.origin;
    const payments = order.payments
        .map(({ mollieNumber }) => mollieNumber)
        .filter((number) => number !== null);

    return [
        {
            label: 'Bestelbron',
            value: [SOURCE_NAMES[source], detail].filter(Boolean).join(' · '),
        },
        { label: 'Betalingsnummer', value: payments.join('\n') },
    ];
}

function factRows(order: MailOrder): Row[] {
    const { amounts, collector, contact, state } = order;
    const paid = paidOn(order);
    const refunded = refundedOf(order);
    const included =
        separateDeposit(order) === 0 ? amounts.depositCents : 0;

    return [
        { label: 'Ontvangst', value: 'Afhalen in winkel' },
        { label: 'Naam afhaler', value: collector?.name || fullName(contact) },
        { label: 'Contacttelefoon', value: collector?.phone || contact.phone },
        { label: 'Geplaatst op', value: momentText(order.placedAt) },
        { label: 'Bestelstatus', value: ORDER_STATE_NAMES[state] },
        { label: 'Betaald op', value: paid ? momentText(paid) : '' },
        {
            label: 'Toegepaste kortingen',
            value: discountRows(order)
                .map(({ label, value }) => `${label}: ${value}`)
                .join('\n'),
        },
        {
            label: 'Inbegrepen statiegeld',
            value: included > 0 ? amountText(included) : '',
        },
        {
            label: 'Terugbetaald bedrag',
            value: refunded > 0 ? amountText(refunded) : '',
        },
        ...pointsRows(order),
        ...shopRows(order),
    ].filter(({ value }) => value !== '');
}

function totalRows(order: MailOrder): OrderContent['totals'] {
    const { amounts, method, openCents, way } = order;
    const { grossCents, netCents, packageCents } = amounts.total;
    const deposit = separateDeposit(order);
    const refunded = refundedOf(order);
    const vat = amounts.rates.filter(({ vatCents }) => vatCents > 0);
    const wayName = way === WayToPay.Cash ? way : method;
    const plain = [
        {
            label: 'Subtotaal',
            value: amountText(grossCents - deposit - packageCents),
        },
        ...discountRows(order),
        { label: 'Statiegeld', value: deposit > 0 ? amountText(deposit) : '' },
        {
            label: 'Betaalmethode',
            value: wayName ? PAY_METHOD_NAMES[wayName] : '',
        },
        ...vat.map(({ vatCents, vatRate }) => ({
            label: `Inclusief ${vatRate / HUNDREDTHS}% btw`,
            value: amountText(vatCents),
        })),
    ];
    const last = [
        {
            label: 'Terugbetaald',
            value: refunded > 0 ? amountText(-refunded) : '',
        },
        {
            label:
                way === WayToPay.Cash ? 'Te betalen bij afhalen' : 'Nog te betalen',
            value: openCents > 0 ? amountText(openCents) : '',
        },
    ];

    return [
        ...plain.map((row) => ({ ...row, isTotal: false })),
        { isTotal: true, label: 'Totaal', value: amountText(netCents) },
        ...last.map((row) => ({ ...row, isTotal: false })),
    ].filter(({ value }) => value !== '');
}

export function orderContent(
    order: MailOrder,
    shop: ShopDetails,
): OrderContent {
    const { city, postcode, street } = shop.address;

    return {
        address: isForShop(order)
            ? inDashboard(DashboardPage.Orders, shop, order.id)
            : onSite(order.address, shop),
        card: [
            {
                label: 'Gekozen afhaalmoment',
                value: order.pickup
                    ? pickupText(order.pickup)
                    : 'Niet vastgelegd',
            },
            {
                label: 'Afhaaladres',
                value: [street, `${postcode} ${city}`.trim()]
                    .filter(Boolean)
                    .join('\n'),
            },
        ].filter(({ value }) => value !== ''),
        facts: factRows(order),
        note: noteOf(order),
        number: order.number,
        placedOn: dateText(order.placedAt),
        rows: contentRows(order),
        totals: totalRows(order),
    };
}
