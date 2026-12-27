import { dayText } from '@minomarkt/emails/lib/dutch';
import { DiscountKind } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';

import {
    type CouponDiscount,
    type CouponInput,
    isErasedAddress,
} from './coupon-input.ts';

const PERCENT_IN_HUNDREDTHS = 100;

export type NamesById = ReadonlyMap<string, string>;

function percentText(hundredths: number): string {
    return `${(hundredths / PERCENT_IN_HUNDREDTHS).toLocaleString('nl-NL')}%`;
}

export function discountText(discount: CouponDiscount): string {
    switch (discount.kind) {
        case DiscountKind.Percent: {
            return percentText(discount.percentHundredths);
        }
        case DiscountKind.Fixed: {
            return `${amountText(discount.amountCents)} op de hele bestelling`;
        }
        case DiscountKind.PerProduct: {
            return `${amountText(discount.amountCents)} per stuk`;
        }
    }
}

function amountLine(label: string, cents: Cents | null): string[] {
    return cents === null ? [] : [`${label}: ${amountText(cents)}.`];
}

function numberLine(label: string, number: number | null): string[] {
    return number === null ? [] : [`${label}: ${number}.`];
}

function namesLine(
    label: string,
    ids: readonly string[],
    names: NamesById,
): string[] {
    return ids.length === 0
        ? []
        : [`${label}: ${ids.map((id) => names.get(id) ?? id).join(', ')}.`];
}

export function erasedText(entries: readonly string[]): string | null {
    const count = entries.filter(isErasedAddress).length;
    if (count === 0) {
        return null;
    }
    return count === 1 ? '1 gewist adres' : `${count} gewiste adressen`;
}

function addressLine(entries: readonly string[]): string[] {
    const shown = [
        ...entries.filter((entry) => !isErasedAddress(entry)),
        erasedText(entries),
    ].filter((entry) => entry !== null);
    return shown.length === 0
        ? []
        : [`Alleen voor deze e-mailadressen: ${shown.join(', ')}.`];
}

export function conditionLines(
    { conditions, endsOn, startsOn }: CouponInput,
    names: NamesById,
): string[] {
    return [
        ...amountLine('Minimaal bestelbedrag', conditions.minimumCents),
        ...amountLine('Maximaal bestelbedrag', conditions.maximumCents),
        ...(conditions.notWithOffers ? ['Niet met aanbiedingen.'] : []),
        ...namesLine(
            'Alleen voor',
            [...conditions.onlyDishIds, ...conditions.onlyCategoryIds],
            names,
        ),
        ...namesLine(
            'Niet voor',
            [...conditions.notDishIds, ...conditions.notCategoryIds],
            names,
        ),
        ...addressLine(conditions.allowedEmails),
        ...numberLine('Voor hoogstens zoveel stuks', conditions.maximumPieces),
        ...numberLine('Keer per persoon', conditions.timesPerPerson),
        ...numberLine('Keer in totaal', conditions.timesInTotal),
        ...(startsOn ? [`Geldig vanaf: ${dayText(startsOn)}.`] : []),
        ...(endsOn ? [`Geldig tot en met: ${dayText(endsOn)}.`] : []),
        ...(conditions.standsAlone ? ['Niet samen met andere codes.'] : []),
    ];
}

export function couponLines(coupon: CouponInput, names: NamesById): string[] {
    return [
        `Code: ${coupon.code}.`,
        `Korting: ${discountText(coupon.discount)}.`,
        ...conditionLines(coupon, names),
        ...(coupon.isWelcome ? ['Dit is de welkomstaanbieding.'] : []),
        ...(coupon.note ? [`Notitie: ${coupon.note}`] : []),
    ];
}
