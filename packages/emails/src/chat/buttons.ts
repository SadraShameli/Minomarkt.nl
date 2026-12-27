import * as z from 'zod';

import { ActionCode, ScreenCode } from './codes.ts';

export { ActionCode, ScreenCode } from './codes.ts';

export const LONGEST_BUTTON_BYTES = 64;

const MARK = '2';
const BETWEEN = ':';
const PIECES = 5;

export const ButtonKind = {
    Action: 'a',
    Cancel: 'x',
    Close: 'd',
    Confirm: 'c',
    Screen: 's',
} as const;

export type ButtonKind = (typeof ButtonKind)[keyof typeof ButtonKind];

const FIRST_PAGE = 1;
const Page = z.int().min(FIRST_PAGE).max(9999);
const Subject = z.string().regex(/^[\w.~-]*$/);
const Code = z.string().regex(/^[\w-]{1,40}$/);

const ButtonContent = z.discriminatedUnion('kind', [
    z.strictObject({
        code: z.enum(ScreenCode),
        kind: z.literal(ButtonKind.Screen),
        page: Page.default(FIRST_PAGE),
        subject: Subject.default(''),
    }),
    z.strictObject({
        code: z.enum(ActionCode),
        kind: z.literal(ButtonKind.Action),
        page: Page.default(FIRST_PAGE),
        subject: Subject.default(''),
    }),
    z.strictObject({
        code: z.enum(ActionCode),
        kind: z.enum([ButtonKind.Confirm, ButtonKind.Cancel]),
        subject: Code,
    }),
    z.strictObject({ kind: z.literal(ButtonKind.Close) }),
]);

export type ButtonContent = z.output<typeof ButtonContent>;

export function writeButton(content: z.input<typeof ButtonContent>): string {
    const button = ButtonContent.parse(content);
    const data = [
        MARK,
        button.kind,
        'code' in button ? button.code : '',
        'subject' in button ? button.subject : '',
        'page' in button && button.page > FIRST_PAGE ? button.page : '',
    ].join(BETWEEN);
    if (Buffer.byteLength(data) > LONGEST_BUTTON_BYTES) {
        throw new Error(
            `A button holds at most ${LONGEST_BUTTON_BYTES} bytes. Keep a long subject in telegram_session`,
        );
    }
    return data;
}

export function readButton(data: string): ButtonContent | null {
    const pieces = data.split(BETWEEN);
    const [mark, kind, code, subject, page] = pieces;
    if (
        mark !== MARK ||
        pieces.length !== PIECES ||
        Buffer.byteLength(data) > LONGEST_BUTTON_BYTES
    ) {
        return null;
    }
    const button = ButtonContent.safeParse({
        kind,
        ...(code === '' ? {} : { code }),
        ...(subject === '' ? {} : { subject }),
        ...(page === '' ? {} : { page: Number(page) }),
    });
    return button.success ? button.data : null;
}
