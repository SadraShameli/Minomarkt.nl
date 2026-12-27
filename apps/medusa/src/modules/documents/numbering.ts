import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import { generateEntityId } from '@medusajs/framework/utils';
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

const KEEP_NUMBER_WITHOUT_DOCUMENT = `
    insert into "document" (
        "id", "number", "kind", "order_id", "content", "fingerprint",
        "made_on", "deleted_at"
    )
    values (?, ?, ?, ?, '{}', '', ?, now())`;

const NO_ORDER = 'after-restore';

type Manager = Pick<SqlEntityManager, 'execute'>;

function seriesOf(kind: DocumentKind, now: Date): string {
    const year = dayOf(now).slice(0, YEAR_DIGITS);
    return `${PREFIXES[kind]}-${year}-`;
}

async function numberAfter(
    manager: Manager,
    kind: DocumentKind,
    now: Date,
    steps: number,
): Promise<string> {
    const series = seriesOf(kind, now);
    const [row] = await manager.execute<{ last: number | null }[]>(
        LAST_NUMBER,
        [kind, `${series}%`],
    );
    const next = (row?.last ?? 0) + steps;
    return `${series}${String(next).padStart(DIGITS, '0')}`;
}

export function nextNumber(
    manager: Manager,
    kind: DocumentKind,
    now: Date,
): Promise<string> {
    return numberAfter(manager, kind, now, 1);
}

export async function skipNumbers(
    manager: Manager,
    kind: DocumentKind,
    now: Date,
    skipped: number,
): Promise<void> {
    await manager.execute(KEEP_NUMBER_WITHOUT_DOCUMENT, [
        generateEntityId(undefined, 'doc'),
        await numberAfter(manager, kind, now, skipped),
        kind,
        NO_ORDER,
        now,
    ]);
}
