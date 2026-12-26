import { beforeEach, describe, expect, it, vi } from 'vitest';

import availability from '../../../src/scripts/shop/availability.ts';
import { contextWith, onlyLook } from './person.ts';

const { readAvailability, startSettingAvailability } = vi.hoisted(() => ({
    readAvailability: vi.fn(),
    startSettingAvailability: vi.fn(),
}));

vi.mock(
    '../../../src/workflows/catalogue/read/read-availability.ts',
    () => ({ readAvailability }),
);
vi.mock('../../../src/workflows/catalogue/set-availability.ts', () => ({
    startSettingAvailability,
}));

const { list, off, on } = availability.works;
const context = contextWith();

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
    readAvailability.mockResolvedValue({ found: [PIZZA], off: [SOUP] });
});

describe('availability', () => {
    it('lists what is off, or what the words find', async () => {
        expect(await list?.run(context, {})).toMatchObject({
            rows: [{ naam: 'Soep', staat: 'uit' }],
        });
        expect(
            await list?.run(context, { words: ['pizza'] }),
        ).toMatchObject({ rows: [{ id: 'prod_1' }] });
    });

    it('switches the one dish that is found', async () => {
        await off?.run(context, { words: ['pizza', 'zon'] });
        expect(readAvailability).toHaveBeenCalledWith(context.scope, {
            words: 'pizza zon',
        });
        expect(startSettingAvailability).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            context.person,
            { id: 'prod_1', seen: 'on', wanted: 'off' },
            { channel: 'system' },
        );
    });

    it('asks to choose when more dishes fit', async () => {
        readAvailability.mockResolvedValue({ found: [PIZZA, OTHER], off: [] });
        await expect(off?.run(context, { words: ['pizza'] })).rejects.toThrow(
            'Pizza Duinpad id=prod_2',
        );
        expect(startSettingAvailability).not.toHaveBeenCalled();
    });

    it('finds nothing to switch on among what is on', async () => {
        await expect(on?.run(context, { words: ['pizza'] })).rejects.toThrow(
            'uit staat',
        );
    });

    it('changes nothing with test', async () => {
        expect(await onlyLook(off, context, { id: 'prod_1' })).toEqual({
            lines: ['Pizza Zonnewijzer staat nu aan en zou uit gaan.'],
        });
        expect(startSettingAvailability).not.toHaveBeenCalled();
    });

    it.each([{}, { id: 'prod_1', words: ['pizza'] }])(
        'wants words or an id: %o',
        (input) => {
            expect(off?.input.safeParse(input).success).toBe(false);
        },
    );
});
