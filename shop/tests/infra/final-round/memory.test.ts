import { describe, expect, it } from 'vitest';

import {
    bytesOf,
    GIBIBYTE,
    limitsFor,
    readFreeShare,
    readProcesses,
    readRoomOfPc,
    roomIn,
    treeOf,
} from '@minomarkt/infra/final-round/memory';

const PC = 'MemTotal:       33554432 kB\nMemAvailable:   25165824 kB\n';

describe('the free memory', () => {
    it('is read on a Mac and on a PC', () => {
        const mac = 'System-wide memory free percentage: 62%\n';

        expect(readFreeShare('darwin', mac)).toBe(0.62);
        expect(readFreeShare('linux', PC)).toBe(0.75);
    });

    it('is never guessed', () => {
        expect(() => readFreeShare('darwin', '')).toThrow();
        expect(() => readFreeShare('linux', '')).toThrow();
    });

    it('leaves a quarter alone', () => {
        expect(readRoomOfPc(PC)).toBe(16);
        expect(roomIn(24 * GIBIBYTE, 0.2)).toBe(0);
    });
});

describe('a run', () => {
    it('counts every program below it, and no other', () => {
        const rows = readProcesses(
            '  1 0 100\n 20 1 200\n 30 20 300\n 40 30 400\n 50 1 500\n',
        );
        const tree = treeOf(20, rows);

        expect(tree.map(({ pid }) => pid)).toEqual([20, 30, 40]);
        expect(bytesOf(tree)).toBe(900 * 1024);
    });

    it('tells Bun and Go to stay below its limit', () => {
        expect(limitsFor(4)).toEqual({
            BUN_JSC_forceRAMSize: String(2 * GIBIBYTE),
            GOMEMLIMIT: `${3 * GIBIBYTE}B`,
        });
    });
});
