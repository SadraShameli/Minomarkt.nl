import 'server-only';

import type { Payload } from 'payload';

import { openPayload } from './read';

const MOST_UNKNOWN_ADDRESSES = 2000;

async function dropUnknownAddresses(payload: Payload): Promise<void> {
    const { totalDocs } = await payload.count({
        collection: 'unknown-addresses',
    });
    if (totalDocs <= MOST_UNKNOWN_ADDRESSES) {
        return;
    }
    const { docs } = await payload.find({
        collection: 'unknown-addresses',
        depth: 0,
        limit: totalDocs - MOST_UNKNOWN_ADDRESSES,
        sort: ['times', 'lastSeen'],
    });
    await payload.delete({
        collection: 'unknown-addresses',
        where: { id: { in: docs.map(({ id }) => id) } },
    });
}

export async function noteUnknownAddress(address: string): Promise<void> {
    const payload = await openPayload();
    const now = new Date().toISOString();
    const countAgain = (): Promise<unknown> =>
        payload.db.updateOne({
            collection: 'unknown-addresses',
            data: { lastSeen: now, times: { $inc: 1 } },
            options: { atomic: true },
            where: { address: { equals: address } },
        });
    if ((await countAgain()) !== null) {
        return;
    }
    try {
        await payload.create({
            collection: 'unknown-addresses',
            data: { address, firstSeen: now, lastSeen: now, times: 1 },
            depth: 0,
        });
    } catch (error) {
        if ((await countAgain()) === null) {
            throw error;
        }
        return;
    }
    await dropUnknownAddresses(payload);
}
