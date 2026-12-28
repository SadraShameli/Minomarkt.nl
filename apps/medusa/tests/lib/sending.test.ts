import { describe, expect, it } from 'vitest';

import {
    faultNamed,
    keyOfTurn,
    readSendFault,
    SendFaultName,
    throwSendFault,
} from '~/lib/sending';

function thrownBy(work: () => never): Error {
    try {
        return work();
    } catch (error) {
        if (error instanceof Error) {
            return error;
        }
        throw error;
    }
}

describe('a fault of sending', () => {
    it("is still readable inside the text of Medusa's own error", () => {
        const { message } = thrownBy(() =>
            throwSendFault(
                faultNamed(SendFaultName.TooMany, {
                    status: 429,
                    waitSeconds: 30,
                }),
            ),
        );
        const wrapped = new Error(
            `Failed to send notification with id noti_1:\n${message}`,
        );
        expect(readSendFault(wrapped)).toEqual({
            isFinal: false,
            mayBeSent: false,
            name: 'too_many',
            status: 429,
            waitSeconds: 30,
        });
    });

    it.each([
        ['busy', false, true],
        ['held_back', true, false],
        ['key_missing', false, false],
        ['key_refused', false, false],
        ['key_reused', true, true],
        ['mails_refused', false, false],
        ['no_answer', false, true],
        ['no_credit', false, false],
        ['receiver_blocked', true, false],
        ['receiver_wrong', true, false],
        ['rejected', true, false],
        ['too_many', false, false],
    ] as const)('%s: final %s, may be sent %s', (name, isFinal, mayBeSent) => {
        const error = thrownBy(() => throwSendFault(faultNamed(name)));
        expect(readSendFault(error)).toMatchObject({ isFinal, mayBeSent });
    });

    it.each([[new Error('another fault')], ['text'], [null], [undefined]])(
        'does not know %s',
        (error) => {
            expect(readSendFault(error)).toBeNull();
        },
    );
});

describe('the key of a turn', () => {
    it('is the key itself at first', () => {
        expect(keyOfTurn('order:1:order_ready', 1)).toBe('order:1:order_ready');
        expect(keyOfTurn('order:1:order_ready', 2)).toBe(
            'order:1:order_ready#2',
        );
    });
});
