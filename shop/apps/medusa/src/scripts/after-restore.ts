import type { ExecArgs } from '@medusajs/framework/types';
import { z } from 'zod';

import {
    afterRestore,
    NUMBERS_SKIPPED,
} from '../workflows/running/after-restore.ts';

const WORD = 'restored=';
const USE = `Use: restored=<the moment that was put back, such as 2027-01-09T21:30:00+01:00> confirm
For the newest copy: the last moment at which the shop still worked. Earlier does no harm.`;

const euros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});

export function readRestoredAt(args: readonly string[], now: Date): string {
    const [word = '', confirmed, ...more] = args;
    const moment = z.iso
        .datetime({ offset: true })
        .safeParse(word.startsWith(WORD) ? word.slice(WORD.length) : '');
    if (
        !moment.success ||
        new Date(moment.data) > now ||
        confirmed !== 'confirm' ||
        more.length > 0
    ) {
        throw new Error(USE);
    }
    return new Date(moment.data).toISOString();
}

export default async function runAfterRestore({
    args,
    container,
}: ExecArgs): Promise<void> {
    const restoredAt = readRestoredAt(args, new Date());
    const { result: missing } = await afterRestore(container).run({
        input: { restoredAt },
    });
    console.log(
        `Redis is empty, ${NUMBERS_SKIPPED} numbers of orders, receipts and invoices are skipped, the known payments are booked, the jobs are on and the programs restart.`,
    );
    if (missing.length === 0) {
        console.log('Every payment at Mollie has its order.');
        return;
    }
    console.log('These payments at Mollie have no order here:');
    console.table(
        missing.map(({ amountCents, createdAt, description, id, status }) => ({
            payment: id,
            amount: euros.format(amountCents / 100),
            made: createdAt,
            description,
            state: status,
        })),
    );
}
