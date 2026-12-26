import {
    ButtonKind,
    readButton,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { z } from 'zod';

import type { ShopContext } from './context.ts';
import type { Pressed } from './part.ts';
import type { ScreenButton } from './screen.ts';

const PIECE = '.';
const BACK_TO_LIST = '‹ Terug naar lijst';

const KnownScreen = z.enum(ScreenCode);

const PressedMessage = z.object({
    reply_markup: z.object({
        inline_keyboard: z.array(
            z.array(
                z.object({
                    callback_data: z.string().optional(),
                    text: z.string(),
                }),
            ),
        ),
    }),
});

export interface ListPlace {
    readonly code: ScreenCode;
    readonly page: number;
    readonly subject: string;
}

interface OpenedFromList {
    readonly id: string;
    readonly place: ListPlace | null;
}

export function subjectIn(id: string, place: ListPlace | null): string {
    return place === null
        ? id
        : [id, place.code, place.subject].join(PIECE);
}

export function readPlace({ page, subject }: Pressed): OpenedFromList {
    const [id = '', code, ...rest] = subject.split(PIECE);
    const screen = KnownScreen.safeParse(code);
    return {
        id,
        place: screen.success
            ? { code: screen.data, page, subject: rest.join(PIECE) }
            : null,
    };
}

export function toList(
    { code, page, subject }: ListPlace,
    text: string = BACK_TO_LIST,
): ScreenButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Screen, page, subject }),
        text,
    };
}

function placeOf(data: string | undefined): ListPlace | null {
    const button = data === undefined ? null : readButton(data);
    if (button?.kind !== ButtonKind.Screen) {
        return null;
    }
    const { code, page, subject } = button;
    return code === ScreenCode.Order
        ? readPlace({ page, subject }).place
        : null;
}

export function listPlaceOn({ callbackQuery }: ShopContext): ListPlace | null {
    const message = PressedMessage.safeParse(callbackQuery?.message);
    const buttons = message.data?.reply_markup.inline_keyboard.flat() ?? [];
    for (const { callback_data: data, text } of buttons) {
        const list =
            text === BACK_TO_LIST && data !== undefined
                ? readButton(data)
                : null;
        if (list?.kind === ButtonKind.Screen) {
            const { code, page, subject } = list;
            return { code, page, subject };
        }
        const place = placeOf(data);
        if (place !== null) {
            return place;
        }
    }
    return null;
}

export function listButtonOn(context: ShopContext): ScreenButton | null {
    const place = listPlaceOn(context);
    return place === null ? null : toList(place);
}

export function toOrder(
    number: string,
    text: string,
    place: ListPlace | null,
): ScreenButton {
    return toList(
        {
            code: ScreenCode.Order,
            page: place?.page ?? 1,
            subject: subjectIn(number, place),
        },
        text,
    );
}
