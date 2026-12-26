import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { bold } from '@minomarkt/emails/chat/markup';
import { problemText } from '@minomarkt/emails/chat/problems';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    BoardFilter,
    BoardShown,
    readBoard,
} from '../../workflows/staff-orders/read/board.ts';
import type { SeveralAnswer } from '../../workflows/staff-orders/shapes.ts';
import {
    askToHandOver,
    carryOutHandOver,
    MOST_ORDERS,
} from '../../workflows/staff-orders/step-many.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import { orQuestion } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { countText, orderListLine, toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen } from '../screen.ts';
import { readArgument, saveArgument } from '../session-store.ts';

const BETWEEN = ',';
const TAPPED = '.';
const FAILED = 'Er ging iets mis. Controleer deze bestelling.';

export interface Ticked {
    readonly numbers: readonly string[];
    readonly subject: string;
}

function toggle(numbers: readonly string[], tapped: string): string[] {
    return numbers.includes(tapped)
        ? numbers.filter((number) => number !== tapped)
        : [...numbers, tapped];
}

async function readReady({
    shop: { scope },
}: ShopContext): Promise<OrderInShort[]> {
    const { day, toHandOver } = await readBoard(scope, {
        day: null,
        filter: BoardFilter.All,
        shown: BoardShown.Open,
    });
    const orders = new Map(
        day.times.flatMap((time) =>
            time.orders.map((order) => [order.id, order] as const),
        ),
    );
    return toHandOver.flatMap((id) => orders.get(id) ?? []);
}

async function readNumbers(
    { shop: { scope } }: ShopContext,
    subject: string,
): Promise<string[]> {
    const stored =
        subject === '' ? '' : ((await readArgument(scope, subject)) ?? '');
    return stored.split(BETWEEN).filter(Boolean);
}

export async function readTicked(
    context: ShopContext,
    pressed: string,
): Promise<Ticked> {
    const [subject = '', tapped] = pressed.split(TAPPED);
    const numbers = await readNumbers(context, subject);
    if (tapped === undefined) {
        return { numbers, subject };
    }
    const after = toggle(numbers, tapped);
    return {
        numbers: after,
        subject:
            after.length === 0
                ? ''
                : await saveArgument(
                      context.shop.scope,
                      after.join(BETWEEN),
                  ),
    };
}

export function handOverScreen(
    ready: readonly OrderInShort[],
    { numbers, subject }: Ticked,
    wanted: number,
): Screen {
    const { items, page, total } = pageOf(ready, wanted);
    const count = ready.filter(({ number }) =>
        numbers.includes(number),
    ).length;
    return {
        back: [
            HOME_BUTTON,
            toScreen(
                ScreenCode.HandOver,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map(({ number }) =>
            toScreen(
                ScreenCode.HandOver,
                `${numbers.includes(number) ? Sign.PickedUp : '⬜'} ${number}`,
                `${subject}${TAPPED}${number}`,
                page,
            ),
        ),
        pages: { code: ScreenCode.HandOver, page, subject, total },
        rows:
            count === 0
                ? []
                : [
                      [
                          {
                              data: writeButton({
                                  code: ActionCode.HandOverMany,
                                  kind: ButtonKind.Action,
                                  subject,
                              }),
                              style: 'primary',
                              text: `Controleer selectie (${count})`,
                          },
                      ],
                  ],
        sections:
            ready.length === 0
                ? [
                      {
                          lines: [
                              [
                                  `${Sign.Empty} `,
                                  bold(
                                      'Geen bestellingen klaar om af te halen.',
                                  ),
                              ],
                          ],
                      },
                  ]
                : [
                      {
                          lines: [
                              'Tik op de bestellingen die je hebt meegegeven en controleer daarna je selectie.',
                          ],
                      },
                      { lines: items.map(orderListLine) },
                  ],
        sign: Sign.PickedUp,
        title: 'Afhalen kiezen',
    };
}

export function handedOverScreen({ done, skipped }: SeveralAnswer): Screen {
    return {
        back: [
            toScreen(ScreenCode.HandOver, 'Meer bestellingen kiezen'),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    done.length === 0
                        ? `${Sign.Warning} Geen bestelling is als opgehaald gemarkeerd.`
                        : `${Sign.PickedUp} ${countText(done.length)} als opgehaald gemarkeerd.`,
                ],
            },
            ...(skipped.length === 0
                ? []
                : [
                      {
                          heading: 'Overgeslagen',
                          lines: skipped.map(
                              ({ number, problem }) =>
                                  `#${number}: ${problem === null ? FAILED : problemText(problem)}`,
                          ),
                      },
                  ]),
        ],
        title: '',
    };
}

export async function showHandOver(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    if (!subject.includes(TAPPED)) {
        await openPersonal(context.shop, ScreenCode.HandOver, 'hand-over');
    }
    const [ready, ticked] = await Promise.all([
        readReady(context),
        readTicked(context, subject),
    ]);
    return handOverScreen(ready, ticked, page);
}

async function check(
    context: ShopContext,
    { subject }: Pressed,
): Promise<Screen> {
    const { person, scope } = context.shop;
    const [ready, numbers] = await Promise.all([
        readReady(context),
        readNumbers(context, subject),
    ]);
    const chosen = ready
        .filter(({ number }) => numbers.includes(number))
        .slice(0, MOST_ORDERS);
    if (chosen.length === 0) {
        return showHandOver(context, { page: 1, subject: '' });
    }
    return orQuestion(
        {
            action: StaffAction.OrderHandOverMany,
            code: ActionCode.HandOverMany,
            look: {
                no: '‹ Nee, terug',
                title: 'Heb je deze bestellingen meegegeven?',
                yes: `Markeer ${chosen.length} als opgehaald`,
            },
        },
        async () =>
            handedOverScreen(
                await askToHandOver(
                    scope,
                    { channel: Channel.Telegram, person },
                    chosen.map(({ id }) => ({
                        orderId: id,
                        seenState: OrderState.Ready,
                    })),
                ),
            ),
    );
}

const part: TelegramPart = {
    actions: [
        {
            afterConfirming: {
                action: StaffAction.OrderHandOverMany,
                carryOut: async ({ shop: { person, scope } }, content) =>
                    handedOverScreen(
                        await carryOutHandOver(
                            scope,
                            { channel: Channel.Telegram, person },
                            content,
                        ),
                    ),
            },
            code: ActionCode.HandOverMany,
            start: check,
        },
    ],
    screens: [
        { code: ScreenCode.HandOver, open: showHandOver, role: Role.Staff },
    ],
};

export default part;
