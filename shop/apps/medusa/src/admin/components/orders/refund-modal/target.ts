import { toCents } from '@minomarkt/money';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { RefundTarget, RefundWhat } from '@minomarkt/shared/shapes/refund';

export interface Choice {
    readonly amount: string;
    readonly pieces: Readonly<Record<string, number>>;
    readonly what: RefundWhat;
}

const AMOUNT = /^€?\s*(\d{1,7})(?:[.,](\d{1,2}))?$/;

export function readCents(text: string): number | null {
    const found = AMOUNT.exec(text.trim());
    return found ? toCents(`${found[1]}.${found[2] ?? '0'}`) : null;
}

export function targetOf({
    amount,
    pieces,
    what,
}: Choice): RefundTarget | null {
    const wanted = {
        [RefundWhat.All]: { what },
        [RefundWhat.Amount]: { amountCents: readCents(amount), what },
        [RefundWhat.Lines]: {
            lines: Object.entries(pieces)
                .filter(([, count]) => count > 0)
                .map(([lineId, count]) => ({ lineId, pieces: count })),
            what,
        },
    }[what];
    return RefundTarget.safeParse(wanted).data ?? null;
}

export function piecesLeft({
    pieces,
    refundedPieces,
}: Pick<OrderLine, 'pieces' | 'refundedPieces'>): number {
    return Math.max(0, pieces - refundedPieces);
}

export function netPerPiece(line: OrderLine): number {
    const left = piecesLeft(line);
    const net = line.amounts.reduce((sum, { netCents }) => sum + netCents, 0);
    return left === 0
        ? 0
        : Math.round((net - line.refunded.netCents) / left);
}
