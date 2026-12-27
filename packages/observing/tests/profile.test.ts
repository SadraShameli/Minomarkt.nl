import { describe, expect, it } from 'vitest';

import {
    joinProfiles,
    type Profile,
    ProfileClock,
    readFunctionTimes,
    readHottestPath,
    separateWaiting,
} from '../src/profile.ts';

function makeNode(id: number, functionName: string, children: number[] = []) {
    return {
        callFrame: {
            columnNumber: 0,
            functionName,
            lineNumber: 4,
            scriptId: '1',
            url: 'file:///shop/apps/web/a.ts',
        },
        children,
        hitCount: 0,
        id,
    };
}

function makeProfile(samples: number[], timeDeltas: number[]): Profile {
    return {
        endTime: 0,
        nodes: [
            makeNode(1, '(root)', [2]),
            makeNode(2, 'readMenu', [3]),
            makeNode(3, 'countDishes'),
        ],
        samples,
        startTime: 0,
        timeDeltas,
    };
}

const PIECES = [
    { name: 'GET /menu/', profile: makeProfile([2, 3, 3], [2000, 4000, 4000]) },
    { name: 'GET /cart/', profile: makeProfile([3], [2000]) },
];

it('shows waiting as waiting, not as the next function', () => {
    const { nodes, samples, timeDeltas } = separateWaiting(
        makeProfile([2, 3], [2000, 202_000]),
        2,
        ProfileClock.Real,
    );
    const names = samples?.map(
        (id) => nodes.find((node) => node.id === id)?.callFrame.functionName,
    );
    expect(names).toEqual(['readMenu', '(waiting)', 'countDishes']);
    expect(timeDeltas).toEqual([2000, 200_000, 2000]);
});

it('leaves waiting out with the clock of the processor', () => {
    const { timeDeltas } = separateWaiting(
        makeProfile([2, 3], [2000, 202_000]),
        2,
        ProfileClock.Processor,
    );
    expect(timeDeltas).toEqual([2000, 2000]);
});

describe('several pieces', () => {
    it('stand side by side under their own address', () => {
        const { nodes, samples, timeDeltas } = joinProfiles(PIECES);
        expect(
            nodes[0]?.children?.map(
                (id) =>
                    nodes.find((node) => node.id === id)?.callFrame
                        .functionName,
            ),
        ).toEqual(['GET /menu/', 'GET /cart/']);
        expect(samples).toHaveLength(4);
        expect(timeDeltas).toEqual([2000, 4000, 4000, 2000]);
    });

    it('give the time of each function over all addresses', () => {
        expect(readFunctionTimes(PIECES)).toEqual(
            expect.arrayContaining([
                {
                    name: 'readMenu web/a.ts:5',
                    ownMilliseconds: 2,
                    totalMilliseconds: 12,
                },
                {
                    name: 'countDishes web/a.ts:5',
                    ownMilliseconds: 10,
                    totalMilliseconds: 10,
                },
            ]),
        );
    });

    it('give the hottest path with its share', () => {
        const steps = readHottestPath(joinProfiles(PIECES));
        expect(steps.map(({ name }) => name)).toEqual([
            'GET /menu/',
            'readMenu web/a.ts:5',
            'countDishes web/a.ts:5',
        ]);
        expect(steps[0]?.share).toBeCloseTo(10 / 12);
    });
});
