import { describe, expect, it } from 'vitest';

import { unknownErrorInDutch } from '~/content/hooks/unknown-error';

function answerTo(message: string) {
    return unknownErrorInDutch({
        result: { errors: [{ message }] },
    } as unknown as Parameters<typeof unknownErrorInDutch>[0]);
}

describe('unknownErrorInDutch', () => {
    it('says it in Dutch when Payload hides the reason', () => {
        expect(answerTo('Something went wrong.')).toEqual({
            response: {
                errors: [{ message: 'Er ging iets mis. Probeer het opnieuw.' }],
            },
        });
    });

    it('leaves a known reason alone', () => {
        expect(answerTo('Niet gevonden')).toBeUndefined();
    });
});
