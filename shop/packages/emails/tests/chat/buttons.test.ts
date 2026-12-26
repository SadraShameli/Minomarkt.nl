import { describe, expect, it } from 'vitest';

import {
    ActionCode,
    type ButtonContent,
    ButtonKind,
    LONGEST_BUTTON_BYTES,
    readButton,
    readOldButton,
    ScreenCode,
    writeButton,
} from '../../src/chat/buttons.ts';

const SIGN = 'abcdEFGH0123_-xy';
const SHORT_SIGN = '0123abcd';

describe('the codes', () => {
    const codes = [...Object.values(ScreenCode), ...Object.values(ActionCode)];

    it('exist once and have two letters', () => {
        expect(new Set(codes).size).toBe(codes.length);
        for (const code of codes) {
            expect(code).toMatch(/^[a-z]{2}$/);
        }
    });
});

describe('a button', () => {
    it.each<[string, ButtonContent]>([
        [
            '2:s:op:now:3',
            {
                code: ScreenCode.Open,
                kind: ButtonKind.Screen,
                page: 3,
                subject: 'now',
            },
        ],
        [
            '2:a:os:1234.ready:',
            {
                code: ActionCode.OrderStep,
                kind: ButtonKind.Action,
                page: 1,
                subject: '1234.ready',
            },
        ],
        [
            '2:c:ox:abcdefghijklmnopqrst_-:',
            {
                code: ActionCode.OrderCancel,
                kind: ButtonKind.Confirm,
                subject: 'abcdefghijklmnopqrst_-',
            },
        ],
        ['2:d:::', { kind: ButtonKind.Close }],
    ])('%s is written and read the same', (data, content) => {
        expect(writeButton(content)).toBe(data);
        expect(readButton(data)).toEqual(content);
    });

    it('is never longer than Telegram takes', () => {
        const make = (length: number) =>
            writeButton({
                code: ScreenCode.Search,
                kind: ButtonKind.Screen,
                page: 9999,
                subject: 'x'.repeat(length),
            });
        expect(make(52)).toHaveLength(LONGEST_BUTTON_BYTES);
        expect(() => make(53)).toThrow('64 bytes');
    });

    it('never holds typed words', () => {
        expect(() =>
            writeButton({
                code: ScreenCode.Search,
                kind: ButtonKind.Screen,
                subject: 'Anna de Vries',
            }),
        ).toThrow();
    });

    it.each([
        '',
        '2',
        '1:s:op::',
        '2:s:zz::',
        '2:s:os::',
        '2:a:op::',
        '2:z:op::',
        '2:c:ox::',
        '2:d:op::',
        '2:s:op::0',
        '2:s:op::x',
        '2:s:op:a b:',
        '2:s:op:::',
        `2:s:op:${'x'.repeat(60)}:`,
    ])('is refused when nobody knows it: "%s"', (data) => {
        expect(readButton(data)).toBeNull();
    });
});

describe('a button of the old shop', () => {
    it.each([
        [`mino:ready:1234:${SHORT_SIGN}`, '1234'],
        [`mino:delay:1234:${SHORT_SIGN}`, '1234'],
        [`mino:avoff:77:${SHORT_SIGN}`, null],
        [`A:os:1234.ready.op.0.::${SIGN}`, null],
        [`A:os:1234.ready:: ${SIGN}`, null],
        [`A:os:1234.ready::${SIGN}`, '1234'],
        [`a:od:1234.1700000000::${SIGN}`, '1234'],
        [`N:oc:1234.op.2.:1:${SIGN}`, '1234'],
        [`A:pe:pdf.1234.1001::${SIGN}`, '1234'],
        [`A:pa:12.13::${SIGN}`, null],
        [`N:cu:1234::${SIGN}`, null],
        [`n:oc:~0123456789abcdef::${SIGN}`, null],
        [`D::::${SIGN}`, null],
    ])('%s gives only the number %s', (data, number) => {
        expect(readOldButton(data)?.number ?? null).toBe(number);
        expect(readButton(data)).toBeNull();
    });

    it('is told apart from a button that nobody knows', () => {
        expect(readOldButton(`N:hm:::${SIGN}`)).toEqual({ number: null });
        expect(readOldButton('mino:ready:1234:wrong')).toBeNull();
        expect(readOldButton('2:s:op:now:3')).toBeNull();
        expect(readOldButton('anything')).toBeNull();
    });
});
