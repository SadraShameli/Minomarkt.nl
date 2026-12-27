import { GrammyError } from 'grammy';
import { expect, it, vi } from 'vitest';

import { reportFault } from '~/telegram/faults';

const { captureError } = vi.hoisted(() => ({ captureError: vi.fn() }));

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));

it('says what Telegram refused, without the words it quotes', () => {
    const refusal = new GrammyError(
        'Call failed',
        {
            description: 'Bad Request: unsupported start tag "noor"',
            error_code: 400,
            ok: false,
        },
        'sendMessage',
        { text: '<noor>' },
    );
    reportFault(refusal, 'orders');
    expect(captureError).toHaveBeenCalledExactlyOnceWith(
        new Error('Telegram refused sendMessage (400)'),
        { fields: { bot: 'orders' }, tag: 'telegram' },
    );
});
