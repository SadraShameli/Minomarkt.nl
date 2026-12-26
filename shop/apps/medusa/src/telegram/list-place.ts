import {
    ButtonKind,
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

export function listButtonOn({
    callbackQuery,
}: ShopContext): ScreenButton | null {
    const message = PressedMessage.safeParse(callbackQuery?.message);
    const button = message.data?.reply_markup.inline_keyboard
        .flat()
        .find(({ text }) => text === BACK_TO_LIST);
    return button?.callback_data === undefined
        ? null
        : { data: button.callback_data, text: BACK_TO_LIST };
}
