import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { type Line, link } from '@minomarkt/emails/chat/markup';
import { problemText } from '@minomarkt/emails/chat/problems';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    type AvailabilityItem,
    AvailabilityKind,
    AvailabilityState,
} from '../../workflows/catalogue/availability.ts';
import { readAvailability } from '../../workflows/catalogue/read/read-availability.ts';
import { startSettingAvailability } from '../../workflows/catalogue/set-availability.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { answerShort, isOnScreen } from '../deliver.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { keyOfUpdate } from './order-actions.ts';

const BETWEEN = '.';
const LONGEST_NAME = 60;
const NOT_IN_THE_LIST =
    'Dit product of deze optie staat niet in de actuele lijst. Zoek het opnieuw op via Voorraad.';

const STATE_LETTERS = {
    [AvailabilityState.Off]: 'f',
    [AvailabilityState.OffUntilTomorrow]: 't',
    [AvailabilityState.On]: 'o',
} as const satisfies Readonly<Record<AvailabilityState, string>>;

const STATES = {
    f: AvailabilityState.Off,
    o: AvailabilityState.On,
    t: AvailabilityState.OffUntilTomorrow,
} as const;

const Letter = z
    .enum(['f', 'o', 't'])
    .transform((letter): AvailabilityState => STATES[letter]);

const ItemSubject = z
    .tuple([Id, z.string()])
    .transform(([id, list]) => ({ id, list }));

const SwitchSubject = z
    .tuple([Id, z.string(), Letter, Letter])
    .transform(([id, list, seen, wanted]) => ({ id, list, seen, wanted }));

export interface ItemPlace {
    readonly id: string;
    readonly list: string;
    readonly page: number;
}

function readSubject<Schema extends z.ZodType>(
    schema: Schema,
    subject: string,
): z.output<Schema> {
    const result = schema.safeParse(subject.split(BETWEEN));
    return result.success
        ? result.data
        : throwProblem(ProblemCode.NotFound, {});
}

export function shortenName(name: string): string {
    const signs = [...name];
    return signs.length > LONGEST_NAME
        ? `${signs.slice(0, LONGEST_NAME - 1).join('')}…`
        : name;
}

export function isForSale({ state, stock }: AvailabilityItem): boolean {
    return state === AvailabilityState.On && stock !== 0;
}

export function placeText({ kind, place }: AvailabilityItem): string {
    return kind === AvailabilityKind.Dish || place === null
        ? 'product'
        : place;
}

export function itemButton(
    item: AvailabilityItem,
    list: string,
    page: number,
): ScreenButton {
    const { id, name, stock } = item;
    const text = [
        `${isForSale(item) ? Sign.On : Sign.Off} ${name}`,
        placeText(item),
        ...(stock === null ? [] : [`voorraad ${stock}`]),
    ].join(' · ');
    return toScreen(
        ScreenCode.StockItem,
        shortenName(text),
        [id, list].join(BETWEEN),
        page,
    );
}

function switchedOffLine({ offBy, offSince }: AvailabilityItem): Line[] {
    const details = [
        ...(offBy === null ? [] : [`door ${offBy}`]),
        ...(offSince === null ? [] : [`op ${shortMomentText(offSince)}`]),
    ];
    return details.length === 0
        ? []
        : [`${Sign.Locked} Met de hand uitgezet ${details.join(' ')}.`];
}

function websiteLines(item: AvailabilityItem): Line[] {
    const { offUntil, stock } = item;
    return [
        isForSale(item)
            ? `${Sign.On} Beschikbaar`
            : `${Sign.Off} Uitgeschakeld`,
        ...switchedOffLine(item),
        ...(offUntil === null
            ? []
            : [
                  `${Sign.Time} Automatisch aan vanaf ${shortMomentText(offUntil)}.`,
              ]),
        ...(stock === null ? [] : [`Voorraad: ${stock}`]),
        ...(stock === 0
            ? [
                  `${Sign.Locked} De voorraad is op. De eigenaar past het aantal aan in het dashboard.`,
              ]
            : []),
    ];
}

function reminderLines(item: AvailabilityItem, deliveryUrl: string): Line[] {
    return [
        `${Sign.Search} Zoek hetzelfde product of dezelfde optie in het Partner Hub-menu.`,
        isForSale(item)
            ? `${Sign.Warning} Controleer of het item daar ook beschikbaar is.`
            : `${Sign.Warning} Controleer of het item daar ook uitstaat.`,
        ...(item.state === AvailabilityState.OffUntilTomorrow
            ? [
                  `${Sign.Time} Controleer morgen opnieuw of het item daar aan kan.`,
              ]
            : []),
        ...(deliveryUrl === ''
            ? []
            : [[link('Bekijk Mino op Thuisbezorgd', deliveryUrl)]]),
    ];
}

function switchRows(
    { state }: AvailabilityItem,
    { id, list, page }: ItemPlace,
): ScreenButton[][] {
    const to = (
        wanted: AvailabilityState,
        text: string,
        style?: 'success',
    ): ScreenButton[] => [
        {
            data: writeButton({
                code: ActionCode.AvailabilitySet,
                kind: ButtonKind.Action,
                page,
                subject: [
                    id,
                    list,
                    STATE_LETTERS[state],
                    STATE_LETTERS[wanted],
                ].join(BETWEEN),
            }),
            ...(style ? { style } : {}),
            text,
        },
    ];
    switch (state) {
        case AvailabilityState.On:
            return [
                to(AvailabilityState.Off, 'Zet uit'),
                to(AvailabilityState.OffUntilTomorrow, 'Uit tot morgen'),
            ];
        case AvailabilityState.Off:
            return [to(AvailabilityState.On, 'Zet aan', 'success')];
        case AvailabilityState.OffUntilTomorrow:
            return [
                to(AvailabilityState.On, 'Zet aan', 'success'),
                to(AvailabilityState.Off, 'Laat uitgeschakeld'),
            ];
    }
}

export function itemScreen(
    item: AvailabilityItem,
    deliveryUrl: string,
    where: ItemPlace,
): Screen {
    const { id, list, page } = where;
    return {
        back: [
            toScreen(
                ScreenCode.Stock,
                '‹ Terug naar voorraad',
                list,
                page,
            ),
            toScreen(
                ScreenCode.StockItem,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                [id, list].join(BETWEEN),
                page,
            ),
        ],
        isPrivate: true,
        isProtected: false,
        rows: switchRows(item, where),
        sections: [
            {
                heading: `Website · ${placeText(item)}`,
                lines: websiteLines(item),
            },
            {
                heading: 'Thuisbezorgd · handmatig controleren',
                lines: reminderLines(item, deliveryUrl),
            },
        ],
        sign: Sign.On,
        title: shortenName(item.name),
    };
}

function goneScreen(): Screen {
    return {
        back: [
            toScreen(ScreenCode.Stock, `${Sign.On} Voorraad`),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [{ lines: [NOT_IN_THE_LIST] }],
        sign: Sign.Warning,
        title: 'Voorraad',
    };
}

async function showItem(
    { shop: { scope } }: ShopContext,
    where: ItemPlace,
): Promise<Screen> {
    const { deliveryUrl, found } = await readAvailability(scope, {
        id: where.id,
    });
    const [item] = found;
    return item ? itemScreen(item, deliveryUrl, where) : goneScreen();
}

function resultText(name: string, wanted: AvailabilityState): string {
    switch (wanted) {
        case AvailabilityState.Off:
            return `${Sign.Off} ‘${name}’ staat nu uit op de website.`;
        case AvailabilityState.OffUntilTomorrow:
            return `${Sign.Off} ‘${name}’ staat tot morgen uit op de website.`;
        case AvailabilityState.On:
            return `${Sign.On} ‘${name}’ is weer beschikbaar op de website.`;
    }
}

function wantedText(item: AvailabilityItem, wanted: AvailabilityState): string {
    const name = shortenName(item.name);
    return wanted === AvailabilityState.On && !isForSale(item)
        ? `${Sign.Locked} ‘${name}’ staat aan, maar de voorraad is op.`
        : resultText(name, wanted);
}

async function switchItem(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen | null> {
    const { id, list, seen, wanted } = readSubject(SwitchSubject, subject);
    const { person, scope } = context.shop;
    let text: string;
    try {
        const item = await startSettingAvailability(
            scope,
            person,
            { id, seen, wanted },
            { channel: Channel.Telegram, key: keyOfUpdate(context) },
        );
        text = wantedText(item, wanted);
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        text =
            problem.code === ProblemCode.NotFound
                ? NOT_IN_THE_LIST
                : problemText(problem);
    }
    await answerShort(context, text);
    return (await isOnScreen(context))
        ? showItem(context, { id, list, page })
        : null;
}

const part: TelegramPart = {
    actions: [{ code: ActionCode.AvailabilitySet, start: switchItem }],
    screens: [
        {
            code: ScreenCode.StockItem,
            open: (context, { page, subject }) =>
                showItem(context, {
                    ...readSubject(ItemSubject, subject),
                    page,
                }),
            role: Role.Staff,
        },
    ],
};

export default part;
