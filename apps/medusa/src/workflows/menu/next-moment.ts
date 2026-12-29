import { momentsOfPreorder, preorderOf } from './dish-state';
import type { StoredNow } from './stored-catalogue';

export function nextMoment(
    {
        choices,
        details,
        dishChoices,
        priceRows,
        prices,
    }: Pick<
        StoredNow,
        'choices' | 'details' | 'dishChoices' | 'priceRows' | 'prices'
    >,
    now: Date,
): Date | null {
    const moments = [
        ...[...prices.values()].flatMap(({ offers }) =>
            offers.flatMap(({ from, to }) => [from, to]),
        ),
        ...[...priceRows.values()]
            .flat()
            .flatMap(({ valid_from, valid_to }) => [valid_from, valid_to]),
        ...details.flatMap(({ order_until, preorder_day }) => {
            const preorder = preorderOf(preorder_day, order_until);
            return preorder === null ? [] : momentsOfPreorder(preorder);
        }),
        ...[...details, ...choices, ...dishChoices].map(
            ({ off_until }) => off_until,
        ),
    ];
    return moments.reduce<Date | null>(
        (first, moment) =>
            moment !== null &&
            moment >= now &&
            (first === null || moment < first)
                ? moment
                : first,
        null,
    );
}
