import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import { LimitName } from '@minomarkt/shared/limits';
import * as z from 'zod';

import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';

const PACKAGES = '/pakketten/';
const NOT_ORDERED = 'Bestelling kon niet opnieuw worden geplaatst.';
const NOTHING_LEFT =
    'Geen producten uit deze bestelling konden opnieuw worden toegevoegd.';

const NOT_AVAILABLE: readonly ProblemCode[] = [
    ProblemCode.DishGone,
    ProblemCode.DishOff,
];

export const AgainMessage = z.object({
    kind: z.enum(['error', 'info', 'success']),
    link: z.object({ address: z.string(), text: z.string() }).optional(),
    text: z.string(),
});
export type AgainMessage = z.infer<typeof AgainMessage>;

type NotAdded = OrderAgain['skipped'][number];

function reasonOf(problem: ShopProblem): string {
    if (problem.code === ProblemCode.PackageGone) {
        return 'Dit pakket is niet meer beschikbaar.';
    }
    return (
        cartProblemText(problem) ??
        checkoutProblemTexts(problem)?.[0]?.text ??
        ''
    );
}

function sentences(...parts: readonly string[]): string {
    return parts.filter(Boolean).join(' ');
}

function addedText({ added }: OrderAgain): string {
    const pieces = added.reduce((sum, { quantity }) => sum + quantity, 0);
    return pieces === 1
        ? '1 product opnieuw toegevoegd.'
        : `${pieces} producten opnieuw toegevoegd.`;
}

function isUnavailable({ problem }: NotAdded): boolean {
    return NOT_AVAILABLE.includes(problem.code);
}

export function againMessages(again: OrderAgain): AgainMessage[] {
    const { added, separated, skipped } = again;
    const kind = added.length > 0 ? 'info' : 'error';
    const unavailable = new Set(
        skipped.filter(isUnavailable).map(({ name }) => name),
    );
    return [
        ...separated.map(
            ({ address, name, problem }): AgainMessage => ({
                kind,
                link:
                    address === null
                        ? { address: PACKAGES, text: 'Bekijk alle pakketten' }
                        : {
                              address: `${PACKAGES}${address}/`,
                              text: 'Bekijk het pakket',
                          },
                text: sentences(
                    `${name} kan niet als pakket worden toegevoegd.`,
                    reasonOf(problem),
                    added.length > 0
                        ? `De producten uit ${name} staan los in je winkelmandje, zonder pakketkorting.`
                        : '',
                ),
            }),
        ),
        ...skipped
            .filter((dish) => !isUnavailable(dish))
            .map(
                ({ address, name, problem }): AgainMessage => ({
                    kind,
                    ...(address === null
                        ? {}
                        : {
                              link: {
                                  address: `/product/${address}/`,
                                  text: `Bekijk ${name}`,
                              },
                          }),
                    text: sentences(
                        `${name} is niet toegevoegd.`,
                        reasonOf(problem),
                    ),
                }),
            ),
        ...(unavailable.size > 0
            ? [
                  {
                      kind,
                      text: `Sommige producten zijn niet beschikbaar en zijn overgeslagen: ${[...unavailable].join(', ')}`,
                  } as const,
              ]
            : []),
        added.length > 0
            ? { kind: 'success', text: addedText(again) }
            : { kind: 'error', text: NOTHING_LEFT },
    ];
}

export function refusedMessages(problem: Refusal): AgainMessage[] {
    if (
        problem.code === ProblemCode.TooManyAttempts &&
        problem.values.limit === LimitName.ReorderClick
    ) {
        return [];
    }
    const text =
        problem.code === ProblemCode.OrderingOff
            ? 'Online bestellen staat op dit moment uit.'
            : NOT_ORDERED;
    return [{ kind: 'error', text }];
}
