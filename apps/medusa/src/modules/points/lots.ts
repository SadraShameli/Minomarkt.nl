import type { InferTypeOf } from '@medusajs/framework/types';
import { addMinutes } from '@minomarkt/shared/dates';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import { PointsExpiry, PointsKind } from '@minomarkt/shared/values/order';

import type { PointsEntry } from './models/points-entry';

const MINUTES_PER_DAY = 1440;

export type LotEntry = Pick<
    InferTypeOf<typeof PointsEntry>,
    'created_at' | 'expires_at' | 'id' | 'kind' | 'order_id' | 'points'
>;

export type ExpiryRule = Pick<
    PointsSettings,
    'enabled' | 'expiry' | 'expiryDays'
>;

export interface NextExpiry {
    at: Date;
    points: number;
}

interface Lot {
    earnedFor: string | null;
    expiresAt: Date | null;
    left: number;
}

interface Taken {
    lot: Lot;
    points: number;
}

function inOrder(first: LotEntry, second: LotEntry): number {
    return (
        first.created_at.getTime() - second.created_at.getTime() ||
        (first.id < second.id ? -1 : 1)
    );
}

function isDue({ expiresAt }: Lot, at: Date): boolean {
    return expiresAt !== null && expiresAt <= at;
}

export function balanceOf(entries: readonly { points: number }[]): number {
    return entries.reduce((total, { points }) => total + points, 0);
}

export class Lots {
    readonly #lots: Lot[] = [];
    readonly #spent = new Map<string | null, Taken[]>();
    #debt = 0;

    constructor(entries: readonly LotEntry[]) {
        for (const entry of entries.toSorted(inOrder)) {
            this.#apply(entry);
        }
    }

    dueBy(at: Date): number {
        return this.#lots
            .filter((lot) => isDue(lot, at))
            .reduce((total, { left }) => total + left, 0);
    }

    next(): NextExpiry | null {
        const moments = this.#lots.flatMap(({ expiresAt, left }) =>
            expiresAt && left > 0 ? [expiresAt.getTime()] : [],
        );
        if (moments.length === 0) {
            return null;
        }
        const at = new Date(Math.min(...moments));
        return { at, points: this.dueBy(at) };
    }

    #apply(entry: LotEntry): void {
        const { created_at, expires_at, id, kind, order_id, points } = entry;
        const adds =
            kind === PointsKind.Earned ||
            kind === PointsKind.Restored ||
            (kind === PointsKind.Manual && points > 0);
        if (adds ? points < 0 : points > 0) {
            throw new Error(`Points entry ${id} has the wrong sign.`);
        }
        switch (kind) {
            case PointsKind.Restored: {
                this.#putBack(points, order_id);
                return;
            }
            case PointsKind.Redeemed: {
                const taken = this.#take(-points, this.#lots);
                this.#spent.set(order_id, [
                    ...(this.#spent.get(order_id) ?? []),
                    ...taken,
                ]);
                return;
            }
            case PointsKind.Reversed: {
                this.#take(-points, [
                    ...this.#lots.filter(
                        ({ earnedFor }) =>
                            order_id !== null && earnedFor === order_id,
                    ),
                    ...this.#lots,
                ]);
                return;
            }
            case PointsKind.Expired: {
                this.#take(-points, [
                    ...this.#lots.filter((lot) => isDue(lot, created_at)),
                    ...this.#lots,
                ]);
                return;
            }
            case PointsKind.Earned:
            case PointsKind.Manual: {
                if (adds) {
                    this.#add(points, {
                        earnedFor: kind === PointsKind.Earned ? order_id : null,
                        expiresAt: expires_at,
                    });
                    return;
                }
                this.#take(-points, this.#lots);
            }
        }
    }

    #payDebt(points: number): number {
        const paid = Math.min(this.#debt, points);
        this.#debt -= paid;
        return points - paid;
    }

    #add(points: number, lot: Omit<Lot, 'left'>): void {
        this.#lots.push({ ...lot, left: this.#payDebt(points) });
    }

    #take(points: number, lots: readonly Lot[]): Taken[] {
        const taken: Taken[] = [];
        let open = points;
        for (const lot of lots) {
            const part = Math.min(lot.left, open);
            if (part <= 0) {
                continue;
            }
            lot.left -= part;
            open -= part;
            taken.push({ lot, points: part });
        }
        this.#debt += open;
        return taken;
    }

    #putBack(points: number, orderId: string | null): void {
        let open = this.#payDebt(points);
        for (const taken of (this.#spent.get(orderId) ?? []).toReversed()) {
            const part = Math.min(taken.points, open);
            taken.points -= part;
            taken.lot.left += part;
            open -= part;
        }
        if (open > 0) {
            this.#lots.push({ earnedFor: null, expiresAt: null, left: open });
        }
    }
}

export function expiryOfNewPoints(
    earnedAt: Date,
    { expiry, expiryDays }: ExpiryRule,
): Date | null {
    return expiry === PointsExpiry.Rolling
        ? addMinutes(earnedAt, expiryDays * MINUTES_PER_DAY)
        : null;
}

export function nextExpiryOf(
    entries: readonly LotEntry[],
    { enabled, expiry, expiryDays }: ExpiryRule,
): NextExpiry | null {
    const balance = balanceOf(entries);
    if (!enabled || expiry === PointsExpiry.Never || balance <= 0) {
        return null;
    }
    if (expiry === PointsExpiry.Rolling) {
        return new Lots(entries).next();
    }
    const lastChange = Math.max(
        ...entries.map(({ created_at }) => created_at.getTime()),
    );
    return {
        at: addMinutes(new Date(lastChange), expiryDays * MINUTES_PER_DAY),
        points: balance,
    };
}

export function pointsExpiringBy(
    entries: readonly LotEntry[],
    at: Date,
    rule: ExpiryRule,
): number {
    const next = nextExpiryOf(entries, rule);
    if (!next || next.at > at) {
        return 0;
    }
    return rule.expiry === PointsExpiry.Rolling
        ? new Lots(entries).dueBy(at)
        : next.points;
}
