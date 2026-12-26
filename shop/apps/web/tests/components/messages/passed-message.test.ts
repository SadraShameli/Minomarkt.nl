import { expect, it } from 'vitest';

import {
    readPassed,
    writePassed,
} from '~/components/messages/passed-message';

const DONE = { kind: 'success', text: '1 product toegevoegd.' } as const;

it('brings messages over as they were', () => {
    const messages = [
        {
            kind: 'info',
            link: { address: '/product/ayran/', text: 'Bekijk Ayran' },
            text: 'Ayran is niet toegevoegd.',
        },
        DONE,
    ] as const;
    expect(readPassed(writePassed(messages))).toEqual(messages);
});

it('fits in a cookie and always keeps the conclusion', () => {
    const long = Array.from({ length: 60 }, (_, place) => ({
        kind: 'info' as const,
        text: `Verzonnen gerecht ${place} is niet toegevoegd.`,
    }));
    const written = writePassed([...long, DONE]);
    expect(encodeURIComponent(written).length).toBeLessThanOrEqual(3000);
    expect(readPassed(written).at(-1)).toEqual(DONE);
    expect(readPassed(written)[0]).toEqual(long[0]);
});

it('reads a bare sentence as information', () => {
    expect(readPassed('["Verzonnen zin."]')).toEqual([
        { kind: 'info', text: 'Verzonnen zin.' },
    ]);
});

it.each([undefined, '', 'geen lijst', '{"text":"x"}'])(
    'reads nothing from %s',
    (value) => {
        expect(readPassed(value)).toEqual([]);
    },
);
