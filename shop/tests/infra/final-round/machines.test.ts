import { expect, it } from 'vitest';

import { linesIn, readLines } from '@minomarkt/infra/final-round/lines';
import { Machine, readMachines } from '@minomarkt/infra/final-round/machines';
import { receiveCode } from '@minomarkt/infra/final-round/pc';

const FINAL_ROUND_PC = 'tester@pc.example.test';

it('runs on the Mac alone when nothing is set', () => {
    expect(readMachines({}).names).toEqual([Machine.Mac]);
});

it('runs on both when the PC has an address', () => {
    const { names, pcAddress } = readMachines({
        FINAL_ROUND_MACHINES: 'pc, mac',
        FINAL_ROUND_PC,
    });

    expect(names).toEqual([Machine.Pc, Machine.Mac]);
    expect(pcAddress).toBe(FINAL_ROUND_PC);
});

it.each([
    { FINAL_ROUND_MACHINES: 'pc' },
    { FINAL_ROUND_MACHINES: 'server' },
    { FINAL_ROUND_PC: '-oProxyCommand=other@example.test' },
    { FINAL_ROUND_PC_FOLDER: '../other' },
    { FINAL_ROUND_PC_FOLDER: '' },
])('refuses %o', (settings) => {
    expect(() => readMachines(settings)).toThrow();
});

it('empties only a folder that is its own', () => {
    const lines = receiveCode('round').split('\n');
    const guard = lines.findIndex((line) => line.includes('exit 1'));

    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(
        lines.findIndex((line) => line.includes('rm -rf')),
    );
});

it('reads every line for the final round once', () => {
    const numbers = readLines().map(({ number }) => number);

    expect(numbers).not.toEqual([]);
    expect(numbers).toEqual([...new Set(numbers)]);
});

it('refuses a line for the final round that it cannot read', () => {
    expect(() => linesIn('| 7 | P01 | Run a | b | Good |')).toThrow('P01');
});
