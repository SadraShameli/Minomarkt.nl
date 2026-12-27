import { container } from '@medusajs/framework';
import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { readAvailability, startSettingAvailability } = vi.hoisted(() => ({
    readAvailability: vi.fn(),
    startSettingAvailability: vi.fn(),
}));

vi.mock('~/workflows/catalogue/read/read-availability', () => ({
    readAvailability,
}));
vi.mock('~/workflows/catalogue/set-availability', () => ({
    startSettingAvailability,
}));

function item(id: string, name: string, state = 'on') {
    return {
        id,
        kind: 'dish',
        name,
        offBy: null,
        offSince: null,
        offUntil: null,
        place: null,
        state,
        stock: null,
    };
}

const PIZZA = item('prod_1', 'Pizza Zonnewijzer');
const OTHER = item('prod_2', 'Pizza Duinpad');
const SOUP = item('prod_3', 'Soep', 'off');

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    readAvailability.mockResolvedValue({ found: [PIZZA], off: [SOUP] });
});

describe('availability', () => {
    it('lists what is off, or what the words find', async () => {
        expect(await runForRows('availability', 'list')).toMatchObject([
            { naam: 'Soep', staat: 'uit' },
        ]);
        expect(await runForRows('availability', 'list', 'pizza')).toMatchObject(
            [{ id: 'prod_1' }],
        );
    });

    it('switches the one dish that is found', async () => {
        await runCli('availability', 'off', 'pizza', 'zon', ...OWNER_CONFIRMS);
        expect(readAvailability).toHaveBeenCalledWith(
            container,
            expect.objectContaining({ words: 'pizza zon' }),
        );
        expect(startSettingAvailability).toHaveBeenCalledExactlyOnceWith(
            container,
            expect.objectContaining({ id: 'staff_owner' }),
            { id: 'prod_1', seen: 'on', wanted: 'off' },
            { channel: 'system' },
        );
    });

    it.each([
        ['off', 'Pizza Duinpad --id prod_2'],
        ['on', 'uit staat'],
    ])('%s changes nothing without one clear dish', async (word, fault) => {
        readAvailability.mockResolvedValue({ found: [PIZZA, OTHER], off: [] });
        const { exitCode, output } = await runCli(
            'availability',
            word,
            'pizza',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain(fault);
        expect(startSettingAvailability).not.toHaveBeenCalled();
    });

    it('changes nothing with --dry-run', async () => {
        const { output } = await runCli(
            'availability',
            'off',
            '--id',
            'prod_1',
            '--dry-run',
        );
        expect(output).toContain(
            'Pizza Zonnewijzer staat nu aan en zou uit gaan.',
        );
        expect(startSettingAvailability).not.toHaveBeenCalled();
    });

    it.each([[[]], [['--id', 'prod_1', 'pizza']]])(
        'wants words or an id: %j',
        async (words) => {
            const { exitCode, output } = await runCli(
                'availability',
                'off',
                ...words,
                ...OWNER_CONFIRMS,
            );
            expect(exitCode).toBe(1);
            expect(output).toContain('--id');
        },
    );
});
