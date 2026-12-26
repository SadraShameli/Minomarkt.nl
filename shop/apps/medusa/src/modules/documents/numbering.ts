import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import { dayOf } from '@minomarkt/shared/dates';
import { DocumentKind } from '@minomarkt/shared/values/order';

const DIGITS = 5;
const YEAR_DIGITS = 4;

const PREFIXES = {
    [DocumentKind.Receipt]: 'BON',
    [DocumentKind.RefundReceipt]: 'TERUG',
    [DocumentKind.Invoice]: 'FACTUUR',
} as const satisfies Readonly<Record<DocumentKind, string>>;

const LAST_NUMBER = `
    select max(split_part("number", '-', 3)::int) as "last"
    from "document"
    where "kind" = ? and "number" like ?`;

function seriesOf(kind: DocumentKind, now: Date): string {
    const year = dayOf(now).slice(0, YEAR_DIGITS);
    return `${PREFIXES[kind]}-${year}-`;
}

export async function nextNumber(
    manager: Pick<SqlEntityManager, 'execute'>,
    kind: DocumentKind,
    now: Date,
): Promise<string> {
    const series = seriesOf(kind, now);
    const [row] = await manager.execute<{ last: number | null }[]>(
        LAST_NUMBER,
        [kind, `${series}%`],
    );
    return `${series}${String((row?.last ?? 0) + 1).padStart(DIGITS, '0')}`;
}
