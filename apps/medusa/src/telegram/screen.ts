import {
    ButtonKind,
    type ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { bold, type Section, writeHtml } from '@minomarkt/emails/chat/markup';
import type { ChatButton } from '@minomarkt/emails/define';
import { InlineKeyboard } from 'grammy';
import type { InlineKeyboardButton } from 'grammy/types';

export const PAGE_SIZE = 8;

const MOST_ROWS = 5;

export type ScreenButton =
    | ChatButton
    | (Pick<ChatButton, 'style' | 'text'> &
          ({ readonly copy: string } | { readonly isOff: true }));

type ButtonRow = readonly ScreenButton[];

export interface Pages {
    readonly code: ScreenCode;
    readonly page: number;
    readonly subject: string;
    readonly total: number;
}

export interface Screen {
    readonly back?: ButtonRow;
    readonly isPrivate: boolean;
    readonly isProtected: boolean;
    readonly items?: ButtonRow;
    readonly pages?: Pages;
    readonly rows?: readonly ButtonRow[];
    readonly sections: readonly Section[];
    readonly sign?: string;
    readonly title: string;
}

export interface ScreenMessage {
    readonly content: {
        readonly link_preview_options: { readonly is_disabled: true };
        readonly parse_mode: 'HTML';
        readonly reply_markup?: InlineKeyboard;
        readonly text: string;
    };
    readonly isPrivate: boolean;
    readonly isProtected: boolean;
}

export function shorten(text: string, longest: number): string {
    const signs = Array.from(text);
    return signs.length > longest
        ? `${signs.slice(0, longest - 1).join('')}…`
        : text;
}

export interface PageOf<Item> {
    readonly items: readonly Item[];
    readonly page: number;
    readonly total: number;
}

export function pageOf<Item>(
    all: readonly Item[],
    wanted: number,
    size: number = PAGE_SIZE,
): PageOf<Item> {
    const total = Math.max(1, Math.ceil(all.length / size));
    const page = Math.min(Math.max(1, wanted), total);
    return { items: all.slice((page - 1) * size, page * size), page, total };
}

function pageRow({ code, page, subject, total }: Pages): ButtonRow {
    if (total <= 1) {
        return [];
    }
    const to = (text: string, wanted: number): ScreenButton => ({
        data: writeButton({
            code,
            kind: ButtonKind.Screen,
            page: wanted,
            subject,
        }),
        text,
    });
    return [
        ...(page > 1 ? [to('‹ Vorige', page - 1)] : []),
        { isOff: true, text: `Pagina ${page}/${total}` },
        ...(page < total ? [to('Volgende ›', page + 1)] : []),
    ];
}

export function rowsOf({
    back = [],
    items = [],
    pages,
    rows = [],
}: Pick<Screen, 'back' | 'items' | 'pages' | 'rows'>): readonly ButtonRow[] {
    const fixed = [...rows, pages ? pageRow(pages) : [], back].filter(
        (row) => row.length > 0,
    );
    if (fixed.length > MOST_ROWS) {
        throw new Error(`A screen has at most ${MOST_ROWS} rows of buttons`);
    }
    return [...items.map((item) => [item]), ...fixed];
}

export function sectionsOf({
    sections,
    sign,
    title,
}: Pick<Screen, 'sections' | 'sign' | 'title'>): readonly Section[] {
    return title === ''
        ? sections
        : [
              {
                  lines: [
                      [
                          ...(sign === undefined ? [] : [`${sign} `]),
                          bold(title),
                      ],
                  ],
              },
              ...sections,
          ];
}

function toTelegram(button: ScreenButton): InlineKeyboardButton {
    const { style, text } = button;
    const look = style === undefined ? { text } : { style, text };
    if ('data' in button) {
        return InlineKeyboard.text(look, button.data);
    }
    if ('url' in button) {
        return InlineKeyboard.url(look, button.url);
    }
    return 'copy' in button
        ? InlineKeyboard.copyText(look, button.copy)
        : InlineKeyboard.disabled(look);
}

export function toMessage(screen: Screen): ScreenMessage {
    const rows = rowsOf(screen);
    return {
        content: {
            link_preview_options: { is_disabled: true },
            parse_mode: 'HTML',
            ...(rows.length === 0
                ? {}
                : {
                      reply_markup: InlineKeyboard.from(
                          rows.map((row) => row.map(toTelegram)),
                      ),
                  }),
            text: writeHtml(sectionsOf(screen)),
        },
        isPrivate: screen.isPrivate,
        isProtected: screen.isProtected,
    };
}
