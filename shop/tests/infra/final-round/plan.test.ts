import { describe, expect, it } from 'vitest';

import { Machine } from '@minomarkt/infra/final-round/machines';
import { type Job, Phase } from '@minomarkt/infra/final-round/parts';
import {
    chooseNext,
    machinesFor,
    type Place,
    waitsForRoom,
    whyNowhere,
} from '@minomarkt/infra/final-round/plan';

function jobOf(id: string, own: Partial<Job> = {}): Job {
    return {
        id,
        machines: [Machine.Pc, Machine.Mac],
        memoryGb: 6,
        phase: Phase.Running,
        steps: [],
        ...own,
    };
}

function placeOf(machine: Machine, own: Partial<Place> = {}): Place {
    return { hasImages: true, machine, roomGb: 7, running: [], ...own };
}

const pc = (own: Partial<Place> = {}) =>
    placeOf(Machine.Pc, { roomGb: 20, ...own });
const mac = (own: Partial<Place> = {}) => placeOf(Machine.Mac, own);
const small = jobOf('small');
const shop = jobOf('shop', { isWithShop: true, memoryGb: 7 });
const speed = jobOf('speed', {
    isMeasured: true,
    isWithShop: true,
    memoryGb: 7,
});

describe('on the Mac', () => {
    it('runs one thing at a time', () => {
        const light = jobOf('light', { memoryGb: 1 });

        expect(chooseNext([small], [mac()])).toEqual({
            job: small,
            machine: Machine.Mac,
        });
        expect(chooseNext([light], [mac({ running: [light] })])).toBeNull();
    });

    it('waits while there is too little memory', () => {
        const places = [mac({ roomGb: 5 })];

        expect(chooseNext([small], places)).toBeNull();
        expect(whyNowhere(small, places)).toContain('mac 5.0 van 6 GB');
        expect(waitsForRoom([small], places)).toBe(true);
    });

    it('does not count the memory that Docker already holds', () => {
        const places = [mac({ roomGb: 3 })];
        const held = { ...shop, containersGb: 4.25 };

        expect(chooseNext([held], places)?.job).toBe(held);
        expect(chooseNext([held], [pc({ roomGb: 6 })])).toBeNull();
    });
});

describe('on the PC', () => {
    it('runs next to each other what fits in its memory', () => {
        expect(
            chooseNext([small], [pc({ running: [small, small] })])?.machine,
        ).toBe(Machine.Pc);
        expect(
            chooseNext([small], [pc({ running: [small, small, small] })]),
        ).toBeNull();
    });

    it('has one shop at a time', () => {
        expect(chooseNext([shop], [pc({ running: [shop] })])).toBeNull();
        expect(chooseNext([shop, small], [pc({ running: [shop] })])).toEqual({
            job: small,
            machine: Machine.Pc,
        });
    });

    it('measures speed alone, and only there when it takes part', () => {
        const busy = [pc({ running: [small] }), mac()];

        expect(chooseNext([speed], busy)).toBeNull();
        expect(chooseNext([small], [pc({ running: [speed] })])).toBeNull();
        expect(machinesFor(speed, [mac()])).toEqual([Machine.Mac]);
    });
});

describe('what runs nowhere', () => {
    it('says that the images are missing', () => {
        const places = [mac({ hasImages: false })];

        expect(chooseNext([shop], places)).toBeNull();
        expect(whyNowhere(shop, places)).toContain('images');
        expect(waitsForRoom([shop], places)).toBe(false);
    });

    it('says that the computer does not take part', () => {
        const carts = jobOf('carts', { machines: [Machine.Mac] });

        expect(whyNowhere(carts, [pc()])).toContain('alleen op: mac');
    });
});
