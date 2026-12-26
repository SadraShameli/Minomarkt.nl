import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, type Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortDayText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { Role } from '@minomarkt/shared/values/people';

import {
    type CustomerExpiry,
    type CustomerPoints,
    EXPIRY_DAYS,
    KIND_NAMES,
    nameOf,
    type PointsFacts,
    pointsNeverExpire,
    PointsQuestion,
    readPointsFacts,
} from '../../workflows/reports/read/points.ts';
import { count, periodText } from '../../workflows/reports/read/view.ts';
import { valueText } from '../../workflows/reports/value-text.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen, type ScreenButton } from '../screen.ts';
import { usageScreen } from '../usage.ts';

const BETWEEN = ' · ';
const DAY_CHOICES = [7, 30, 90] as const;
const EXPIRY = 'e';
const LONGEST_NAME = 32;
const SCREEN_SUBJECT = 'points-figures';
const SUBJECT = /^(e?)(\d{0,3})$/;

function numberText(value: number): string {
    return valueText(count(value));
}

function pointsText(points: number): string {
    return `${numberText(points)} ${Math.abs(points) === 1 ? 'punt' : 'punten'}`;
}

function customersText(customers: number): string {
    return `${numberText(customers)} ${customers === 1 ? 'klant' : 'klanten'}`;
}

function shortName(
    { names }: Pick<PointsFacts, 'names'>,
    customerId: string,
): string {
    const signs = [...nameOf(names, customerId)];
    return signs.length > LONGEST_NAME
        ? `${signs.slice(0, LONGEST_NAME - 1).join('')}…`
        : signs.join('');
}

function customerButtons(
    facts: Pick<PointsFacts, 'names'>,
    customers: readonly Pick<CustomerPoints, 'customerId'>[],
    code: ScreenCode,
): ScreenButton[] {
    return customers
        .filter(({ customerId }) => facts.names.has(customerId))
        .map(({ customerId }) =>
            toScreen(
                code,
                `${Sign.Customer} ${shortName(facts, customerId)}`,
                customerId,
            ),
        );
}

function kindLines({ kinds }: PointsFacts): Line[] {
    return kinds.length === 0
        ? [
              `${Sign.Empty} Er zijn in deze periode geen punten bijgeboekt of afgeschreven.`,
          ]
        : kinds.map(({ bookings, kind, points }) => [
              `${KIND_NAMES[kind]}: `,
              bold(`${points > 0 ? '+' : ''}${pointsText(points)}`),
              ` (${numberText(bookings)} ${bookings === 1 ? 'boeking' : 'boekingen'})`,
          ]);
}

function openLines({ open, settings }: PointsFacts): Line[] {
    return [
        [
            `${Sign.Points} `,
            bold(pointsText(open.points)),
            ` ≈ ${amountText(open.worthCents)}${BETWEEN}bij ${customersText(open.customers)}`,
        ],
        ...(open.customersBelow === 0
            ? []
            : [
                  `${Sign.Warning} ${customersText(open.customersBelow)} onder nul${BETWEEN}${pointsText(open.pointsBelow)}`,
              ]),
        ...(settings.enabled
            ? []
            : [`${Sign.Off} Sparen staat uit bij de instellingen.`]),
    ];
}

export function pointsScreen(facts: PointsFacts, days: number): Screen {
    const { period, top } = facts;
    return {
        back: [
            toScreen(ScreenCode.Figures, ButtonText.Back),
            toScreen(
                ScreenCode.PointsFigures,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                String(days),
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: customerButtons(facts, top, ScreenCode.Customer),
        rows: [
            DAY_CHOICES.map((choice) =>
                choice === days
                    ? { isOff: true, text: `${choice} dagen` }
                    : toScreen(
                          ScreenCode.PointsFigures,
                          `${choice} dagen`,
                          String(choice),
                      ),
            ),
            [
                toScreen(
                    ScreenCode.PointsFigures,
                    `${Sign.Time} Vervalt binnenkort`,
                    `${EXPIRY}${days}`,
                ),
            ],
        ],
        sections: [
            { heading: periodText(period), lines: kindLines(facts) },
            { heading: 'Punten op klantaccounts', lines: openLines(facts) },
            ...(top.length === 0
                ? []
                : [
                      {
                          heading: 'Klanten met de meeste punten',
                          lines: top.map(
                              ({ customerId, points }): Line => [
                                  `${Sign.Customer} ${shortName(facts, customerId)}${BETWEEN}`,
                                  bold(numberText(points)),
                              ],
                          ),
                      },
                  ]),
        ],
        sign: Sign.Points,
        title: 'Mino Punten',
    };
}

function expiryLines(
    facts: Pick<PointsFacts, 'expiries' | 'names' | 'settings'>,
    items: readonly CustomerExpiry[],
): Line[] {
    const { expiries, settings } = facts;
    const none = pointsNeverExpire(settings)
        ? 'Mino Punten vervallen nu niet.'
        : `Er vervallen geen punten binnen ${EXPIRY_DAYS} dagen.`;
    return [
        ...(items.length === 0
            ? [`${Sign.Empty} ${none}`]
            : items.map(
                  ({ at, customerId, points }) =>
                      `${Sign.Points} ${[
                          shortName(facts, customerId),
                          pointsText(points),
                          shortDayText(dayOf(at)),
                      ].join(BETWEEN)}`,
              )),
        ...(expiries.unknown === 0
            ? []
            : [
                  `${Sign.Warning} Voor ${customersText(expiries.unknown)} kon ik het verval niet bepalen.`,
              ]),
    ];
}

export function expiryScreen(
    facts: PointsFacts,
    days: number,
    wanted: number,
): Screen {
    const { items, page, total } = pageOf(facts.expiries.coming, wanted);
    const subject = `${EXPIRY}${days}`;
    const until = addDays(facts.period.to, EXPIRY_DAYS);
    return {
        back: [
            toScreen(ScreenCode.PointsFigures, ButtonText.Back, String(days)),
            toScreen(
                ScreenCode.PointsFigures,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: customerButtons(facts, items, ScreenCode.CustomerPoints),
        pages: { code: ScreenCode.PointsFigures, page, subject, total },
        sections: [
            {
                heading: `Eerstvolgend verval per klant t/m ${shortDayText(until)}`,
                lines: expiryLines(facts, items),
            },
        ],
        sign: Sign.Points,
        title: 'Vervalt binnenkort',
    };
}

async function show(
    { shop }: ShopContext,
    question: PointsQuestion,
    expiryPage: number | null,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.PointsFigures, SCREEN_SUBJECT);
    const facts = await readPointsFacts(shop.scope, question);
    return expiryPage === null
        ? pointsScreen(facts, question.days)
        : expiryScreen(facts, question.days, expiryPage);
}

function readQuestion(days: string): PointsQuestion | null {
    const question = PointsQuestion.safeParse(days === '' ? {} : { days });
    return question.success ? question.data : null;
}

async function open(context: ShopContext): Promise<Screen> {
    const question = readQuestion(wordsOf(context));
    return question === null
        ? usageScreen(
              'Kies een aantal dagen van 1 tot en met 365.',
              '/puntenstats 90',
          )
        : show(context, question, null);
}

async function openPressed(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const [, expiry = '', days = ''] = SUBJECT.exec(subject) ?? [];
    return show(
        context,
        readQuestion(days) ?? PointsQuestion.parse({}),
        expiry === EXPIRY ? page : null,
    );
}

const part: TelegramPart = {
    command: {
        name: 'puntenstats',
        open,
        screen: ScreenCode.PointsFigures,
    },
    screens: [
        {
            code: ScreenCode.PointsFigures,
            open: openPressed,
            role: Role.Owner,
        },
    ],
};

export default part;
