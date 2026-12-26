import { describe, expect, it, vi } from 'vitest';

import { readCommand, readWishes } from '../../src/scripts/measure.ts';

vi.mock('../../src/environment.ts', () => ({ readEnvironment: () => ({}) }));
vi.mock('../../src/workflows/running/read-speed.ts', () => ({
    USUAL_ROWS: 15,
}));

describe('the words of the command', () => {
    it('hold a name and values', () => {
        expect(
            readCommand(['report', 'invented', 'address=/menu', 'rows=5']),
        ).toEqual({
            name: 'invented',
            values: { address: '/menu', rows: '5' },
            word: 'report',
        });
    });

    it.each([
        [[]],
        [['begin']],
        [['stop', 'now=1']],
        [['report', 'one', 'two']],
    ])('refuse %j and say what is possible', (args) => {
        expect(() => readCommand(args)).toThrow('Use one of');
    });

    it('become the wishes of a measurement', () => {
        expect(
            readWishes(
                readCommand([
                    'start',
                    'minutes=30',
                    'share=5',
                    'kind=job',
                    'slower=200',
                    'period=10',
                    'clock=processor',
                ]),
            ),
        ).toEqual({
            clock: 'processor',
            kind: 'job',
            minutes: 30,
            periodMilliseconds: 10,
            sharePercent: 5,
            slowerThanMilliseconds: 200,
        });
    });

    it.each(['minutes=1441', 'minutes=x', 'share=0', 'kind=other'])(
        'refuse %s',
        (word) => {
            expect(() => readWishes(readCommand(['start', word]))).toThrow(
                'Use one of',
            );
        },
    );
});
