import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import type { PassedMessage } from '~/components/messages/passed-message';
import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import { typedAddressIn } from '~/features/addresses/menu-places';
import type { Translator } from '~/lib/i18n/translator';
import { nameList } from '~/lib/name-list';
import { routes } from '~/lib/routes';

const NOT_AVAILABLE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DishGone,
    ProblemCode.DishOff,
]);

type NotAdded = OrderAgain['skipped'][number];

function reasonOf(problem: ShopProblem, words: ShopWords): string {
    return (
        cartProblemText(problem, words) ??
        checkoutProblemTexts(problem, words)?.[0]?.text ??
        ''
    );
}

function sentences(...parts: readonly string[]): string {
    return parts.filter(Boolean).join(' ');
}

function piecesOf({ added }: OrderAgain): number {
    return added.reduce((sum, { quantity }) => sum + quantity, 0);
}

function isUnavailable({ problem }: NotAdded): boolean {
    return NOT_AVAILABLE.has(problem.code);
}

export function againMessages(
    again: OrderAgain,
    t: Translator<'cart.again'>,
    words: ShopWords,
    localPaths: ReadonlyMap<string, string>,
): PassedMessage[] {
    const { added, separated, skipped } = again;
    const kind = added.length > 0 ? 'info' : 'error';
    const unavailable = new Set(
        skipped.filter(isUnavailable).map(({ name }) => name),
    );
    return [
        ...separated.map(({ address, name, problem }): PassedMessage => ({
            kind,
            link:
                address === null
                    ? {
                          address: routes.packages,
                          text: words.common('allPackages'),
                      }
                    : {
                          address: typedAddressIn(
                              routes.package({ address }),
                              localPaths,
                          ),
                          text: t('seePackage'),
                      },
            text: sentences(
                t('notAsPackage', { name }),
                reasonOf(problem, words),
                added.length > 0 ? t('apart', { name }) : '',
            ),
        })),
        ...skipped
            .filter((dish) => !isUnavailable(dish))
            .map(({ address, name, problem }): PassedMessage => ({
                kind,
                ...(address === null
                    ? {}
                    : {
                          link: {
                              address: typedAddressIn(
                                  routes.dish({ address }),
                                  localPaths,
                              ),
                              text: t('seeDish', { name }),
                          },
                      }),
                text: sentences(
                    t('notAdded', { name }),
                    reasonOf(problem, words),
                ),
            })),
        ...(unavailable.size > 0
            ? [
                  {
                      kind,
                      text: t('skipped', {
                          names: nameList([...unavailable], words.locale),
                      }),
                  } as const,
              ]
            : []),
        added.length > 0
            ? { kind: 'success', text: t('added', { count: piecesOf(again) }) }
            : { kind: 'error', text: t('nothing') },
    ];
}

export function refusedMessages(
    problem: Refusal,
    t: Translator<'cart.again'>,
    { shop }: ShopWords,
): PassedMessage[] {
    const text =
        problem.code === ProblemCode.OrderingOff
            ? shop('orderingOff')
            : t('notPossible');
    return [{ kind: 'error', text }];
}
