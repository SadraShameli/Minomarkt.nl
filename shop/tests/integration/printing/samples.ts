import { randomUUID } from 'node:crypto';

import { PRINTING_MODULE } from '../../../apps/medusa/src/modules/printing/index.ts';
import type {
    NewJob,
    PrintingService,
} from '../../../apps/medusa/src/modules/printing/service.ts';
import {
    hashSecret,
    makeSecret,
} from '../../../apps/medusa/src/modules/printing/stations.ts';
import type { StartedShop } from '../start.ts';

export function printingOf(shop: StartedShop): PrintingService {
    return shop.scope.resolve<PrintingService>(PRINTING_MODULE);
}

export async function addStation(
    printing: PrintingService,
): Promise<{ readonly id: string; readonly key: string }> {
    const id = randomUUID();
    const key = makeSecret();
    await printing.addStation({
        id,
        keyHash: hashSecret(key),
        name: 'Invented kitchen',
        paper: 'thermal',
    });
    return { id, key };
}

export function inventJob(stationId: string, job: Partial<NewJob> = {}): NewJob {
    return {
        fingerprint: 'content',
        isReleased: true,
        now: new Date(),
        orderId: `order_${randomUUID()}`,
        person: null,
        receipt: null,
        requestId: randomUUID(),
        stationId,
        ...job,
    };
}
