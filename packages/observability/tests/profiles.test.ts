import { afterEach, expect, it, vi } from 'vitest';

import { foldProfile, startProfiles } from '../src/profiles.ts';

function node(
    id: number,
    functionName: string,
    children: number[] = [],
    url = '',
) {
    return {
        callFrame: {
            columnNumber: 0,
            functionName,
            lineNumber: 6,
            scriptId: '1',
            url,
        },
        children,
        id,
    };
}

const profile = {
    endTime: 1,
    nodes: [
        node(1, '(root)', [2, 5]),
        node(2, 'serve', [3, 4], 'file:///app/src/serve.ts'),
        node(3, 'read menu;now', [], 'file:///app/src/menu.ts'),
        node(4, '', []),
        node(5, '(idle)'),
    ],
    startTime: 0,
};

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

it('gives each stack its milliseconds and leaves out idle time', () => {
    expect(
        foldProfile({
            ...profile,
            samples: [3, 3, 5, 4, 2],
            timeDeltas: [10_000, 12_000, 10_000, 9000, 400],
        }),
    ).toBe(
        'serve serve.ts:7;read menu now menu.ts:7 22\nserve serve.ts:7;anonymous 9',
    );
});

it('does not count a long silence as work', () => {
    expect(
        foldProfile({ ...profile, samples: [2], timeDeltas: [5_000_000] }),
    ).toBe('serve serve.ts:7 20');
});

it('asks nothing of the program without an address', () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    startProfiles('web');
    expect(fetched).not.toHaveBeenCalled();
});
