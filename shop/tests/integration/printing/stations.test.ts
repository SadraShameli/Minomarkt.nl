import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrintingService } from '../../../apps/medusa/src/modules/printing/service.ts';
import { requireStation } from '../../../apps/medusa/src/modules/staff/access/print-station.ts';
import { type StartedShop, startShop } from '../start.ts';
import { addStation, printingOf } from './samples.ts';

let shop: StartedShop;
let printing: PrintingService;

beforeAll(async () => {
    shop = await startShop();
    printing = printingOf(shop);
});

afterAll(() => shop.stop());

describe('a station', () => {
    it('is known by its own number and key only', async () => {
        const kitchen = await addStation(printing);
        const bar = await addStation(printing);
        await expect(
            requireStation(shop.scope, kitchen.id, kitchen.key),
        ).resolves.toMatchObject({ id: kitchen.id });
        await expect(
            requireStation(shop.scope, kitchen.id, bar.key),
        ).rejects.toThrow('Unauthorized');
        await expect(
            requireStation(shop.scope, kitchen.id, 'invented-wrong-key'),
        ).rejects.toThrow('Unauthorized');
    });

    it('is refused at its next call after it was withdrawn', async () => {
        const { id, key } = await addStation(printing);
        expect(await printing.withdrawStation(id)).toMatchObject({
            key_hash: '',
            on: false,
        });
        await expect(requireStation(shop.scope, id, key)).rejects.toThrow(
            'Unauthorized',
        );
        expect(await printing.withdrawStation(id)).toBeNull();
    });

    it('keeps when it was seen and its last fault', async () => {
        const { id } = await addStation(printing);
        const now = new Date();
        await printing.noteStationSeen(id, now, 'De printer reageert niet.');
        const [station] = await printing.listPrintStations({ id });
        expect(station).toMatchObject({
            last_seen_at: now,
            message: 'De printer reageert niet.',
        });
    });
});
