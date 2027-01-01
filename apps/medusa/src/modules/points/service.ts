import type {
    Context,
    DAL,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PointsKind, PointsState } from '@minomarkt/shared/values/order';

import { lockedTransaction } from '~/lib/locked-transaction';
import { SmallLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';

import {
    balanceOf,
    expiryOfNewPoints,
    type ExpiryRule,
    type NextExpiry,
    nextExpiryOf,
    pointsExpiringBy,
} from './lots';
import { PointsEntry } from './models/points-entry';

type Entry = InferTypeOf<typeof PointsEntry>;

export const PointsCause = {
    Checkout: 'checkout',
    LatePayment: 'late_payment',
    Received: 'received',
    PickedUp: 'picked_up',
    NotPickedUp: 'not_picked_up',
    StepBack: 'step_back',
    OrderChanged: 'order_changed',
    Refunded: 'refunded',
    Cancelled: 'cancelled',
    PaymentExpired: 'payment_expired',
    OrderClaimed: 'order_claimed',
    Correction: 'correction',
    Expiry: 'expiry',
} as const;

export type PointsCause = (typeof PointsCause)[keyof typeof PointsCause];

export interface PointsBalance {
    balance: number;
    free: number;
    pending: number;
}

interface Booking {
    customerId: string;
    key: string;
    cause: PointsCause;
}

interface PointsOfCart {
    cartId: string;
    orderId: null;
}

interface PointsOfOrder {
    cartId: string | null;
    orderId: string;
}

type PointsOwner = PointsOfCart | PointsOfOrder;

type HoldPoints = PointsOwner & {
    customerId: string;
    cause: PointsCause;
    points: number;
    pointValueHundredths: number;
    holdUntil: Date | null;
    mayGoBelowZero: boolean;
};

type Part = number | 'all';

interface GivePointsToOrder {
    customerId: string;
    cartId: string;
    orderId: string;
    holdUntil: Date | null;
}

type GivePointsBack = Booking & PointsOwner & { points: Part };

interface EarnPoints extends Booking {
    orderId: string;
    points: number;
    state: typeof PointsState.Final | typeof PointsState.Pending;
    expiry: ExpiryRule;
}

interface ReversePoints extends Booking {
    orderId: string;
    points: Part;
}

interface AddPoints {
    customerId: string;
    key: string;
    points: number;
    reason: string;
    person: string;
    orderId: string | null;
    expiresAt: Date | null;
}

interface ExpirePoints {
    customerId: string;
    key: string;
    at: Date;
    expiry: ExpiryRule;
}

function isFinal({ state }: Entry): boolean {
    return state === PointsState.Final;
}

function counts({ state }: Entry): boolean {
    return state === PointsState.Final || state === PointsState.Held;
}

export function balancesOf(entries: readonly Entry[]): PointsBalance {
    return {
        balance: balanceOf(entries.filter(isFinal)),
        free: balanceOf(entries.filter(counts)),
        pending: balanceOf(
            entries.filter(({ state }) => state === PointsState.Pending),
        ),
    };
}

export function expiryOf(
    entries: readonly Entry[],
    expiry: ExpiryRule,
): NextExpiry | null {
    return nextExpiryOf(entries.filter(counts), expiry);
}

function belongsTo(entry: Entry, { cartId, orderId }: PointsOwner): boolean {
    if (entry.order_id !== null) {
        return entry.order_id === orderId;
    }
    return cartId !== null && entry.cart_id === cartId;
}

function netOf(
    entries: readonly Entry[],
    orderId: string | null,
    kinds: readonly PointsKind[],
): number {
    return orderId === null
        ? 0
        : balanceOf(
              entries.filter(
                  (entry) =>
                      isFinal(entry) &&
                      entry.order_id === orderId &&
                      kinds.includes(entry.kind),
              ),
          );
}

function spentOn(entries: readonly Entry[], orderId: string | null): number {
    return -netOf(entries, orderId, [PointsKind.Redeemed, PointsKind.Restored]);
}

function earnedWith(entries: readonly Entry[], orderId: string): number {
    return netOf(entries, orderId, [PointsKind.Earned, PointsKind.Reversed]);
}

function heldFor(
    entries: readonly Entry[],
    owner: PointsOwner,
): Entry | undefined {
    return entries.find(
        (entry) => entry.state === PointsState.Held && belongsTo(entry, owner),
    );
}

function partOf(total: number, part: Part): number {
    return part === 'all' ? total : Math.min(total, part);
}

function pendingFor(entries: readonly Entry[], orderId: string): Entry[] {
    return entries.filter(
        ({ order_id, state }) =>
            order_id === orderId && state === PointsState.Pending,
    );
}

export class PointsService extends MedusaService({ PointsEntry }) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    async readBalance(customerId: string): Promise<PointsBalance> {
        return balancesOf(await this.entriesOf(customerId, {}));
    }

    async readCounting(
        customerIds: readonly string[],
    ): Promise<ReadonlyMap<string, Entry[]>> {
        const entries = await this.listPointsEntries({
            customer_id: [...customerIds],
        });
        return Map.groupBy(
            entries.filter(counts),
            ({ customer_id }) => customer_id,
        );
    }

    async nextExpiry(
        customerId: string,
        expiry: ExpiryRule,
    ): Promise<NextExpiry | null> {
        return expiryOf(await this.entriesOf(customerId, {}), expiry);
    }

    hold(
        scope: MedusaContainer,
        input: HoldPoints,
    ): Promise<{ shortBy: number }> {
        const { customerId, cartId, orderId, points } = input;
        return this.change(scope, customerId, async (entries, context) => {
            const own = heldFor(entries, input);
            const free = balanceOf(entries.filter(counts)) - (own?.points ?? 0);
            const wanted = Math.max(0, points - spentOn(entries, orderId));
            const shortBy = Math.max(0, wanted - Math.max(0, free));
            if (shortBy > 0 && !input.mayGoBelowZero) {
                throwProblem(ProblemCode.PointsTooFew, {
                    balance: Math.max(0, free),
                });
            }
            if (wanted === 0) {
                await this.voidEntries(own ? [own] : [], context);
                return { shortBy };
            }
            const hold = {
                points: -wanted,
                order_id: orderId,
                hold_until: input.holdUntil,
                point_value: input.pointValueHundredths,
                cause: input.cause,
            };
            if (own) {
                await this.updatePointsEntries(
                    { id: own.id, ...hold },
                    context,
                );
                return { shortBy };
            }
            const round = `hold:${customerId}:${orderId ?? cartId}:`;
            const rounds = entries.filter(({ key }) => key.startsWith(round));
            await this.createPointsEntries(
                {
                    ...hold,
                    customer_id: customerId,
                    cart_id: cartId,
                    kind: PointsKind.Redeemed,
                    state: PointsState.Held,
                    key: `${round}${rounds.length}`,
                },
                context,
            );
            return { shortBy };
        });
    }

    giveOrder(
        scope: MedusaContainer,
        { customerId, cartId, orderId, holdUntil }: GivePointsToOrder,
    ): Promise<boolean> {
        return this.change(scope, customerId, async (entries, context) => {
            const own = heldFor(entries, { cartId, orderId });
            if (own) {
                await this.updatePointsEntries(
                    { id: own.id, order_id: orderId, hold_until: holdUntil },
                    context,
                );
            }
            return own !== undefined || spentOn(entries, orderId) > 0;
        });
    }

    finish(
        scope: MedusaContainer,
        { customerId, orderId }: { customerId: string; orderId: string },
    ): Promise<boolean> {
        return this.change(scope, customerId, async (entries, context) => {
            const own = heldFor(entries, { cartId: null, orderId });
            if (own) {
                await this.updatePointsEntries(
                    {
                        id: own.id,
                        state: PointsState.Final,
                        hold_until: null,
                    },
                    context,
                );
            }
            return own !== undefined || spentOn(entries, orderId) > 0;
        });
    }

    giveBack(scope: MedusaContainer, input: GivePointsBack): Promise<void> {
        const { orderId, points } = input;
        return this.changeOnce(scope, input, async (entries, context) => {
            const own = heldFor(entries, input);
            await this.voidWhole(own ? [own] : [], points, context);
            const spent = spentOn(entries, orderId);
            await this.book(
                input,
                {
                    kind: PointsKind.Restored,
                    order_id: orderId,
                    points: Math.max(0, partOf(spent, points)),
                },
                context,
            );
        });
    }

    earn(scope: MedusaContainer, input: EarnPoints): Promise<void> {
        const { orderId, points, state, expiry } = input;
        return this.changeOnce(scope, input, async (entries, context) => {
            await this.voidEntries(pendingFor(entries, orderId), context);
            await this.book(
                input,
                {
                    kind: PointsKind.Earned,
                    order_id: orderId,
                    points,
                    state,
                    expires_at:
                        state === PointsState.Final
                            ? expiryOfNewPoints(new Date(), expiry)
                            : null,
                },
                context,
            );
        });
    }

    reverse(scope: MedusaContainer, input: ReversePoints): Promise<void> {
        const { orderId, points } = input;
        return this.changeOnce(scope, input, async (entries, context) => {
            await this.voidWhole(pendingFor(entries, orderId), points, context);
            const taken = partOf(earnedWith(entries, orderId), points);
            await this.book(
                input,
                {
                    kind: PointsKind.Reversed,
                    order_id: orderId,
                    points: Math.min(0, -taken),
                },
                context,
            );
        });
    }

    add(scope: MedusaContainer, input: AddPoints): Promise<void> {
        const { orderId, points } = input;
        return this.changeOnce(scope, input, async (entries, context) => {
            const free = balanceOf(entries.filter(counts));
            if (free + points < 0) {
                throwProblem(ProblemCode.PointsTooFew, {
                    balance: Math.max(0, free),
                });
            }
            await this.book(
                { ...input, cause: PointsCause.Correction },
                {
                    kind: PointsKind.Manual,
                    order_id: orderId,
                    points,
                    expires_at: input.expiresAt,
                    reason: input.reason,
                    person: input.person,
                },
                context,
            );
        });
    }

    expire(scope: MedusaContainer, input: ExpirePoints): Promise<void> {
        return this.changeOnce(scope, input, async (entries, context) => {
            const points = pointsExpiringBy(
                entries.filter(counts),
                input.at,
                input.expiry,
            );
            await this.book(
                { ...input, cause: PointsCause.Expiry },
                { kind: PointsKind.Expired, points: Math.min(0, -points) },
                context,
            );
        });
    }

    takeBack(
        scope: MedusaContainer,
        { customerId, key }: Pick<Booking, 'customerId' | 'key'>,
    ): Promise<void> {
        return this.change(scope, customerId, async (entries, context) => {
            const booked = entries.filter((entry) => entry.key === key);
            await this.deletePointsEntries(
                booked.map(({ id }) => id),
                context,
            );
        });
    }

    private change<Result>(
        scope: MedusaContainer,
        customerId: string,
        work: (entries: Entry[], context: Context) => Promise<Result>,
    ): Promise<Result> {
        return lockedTransaction(
            scope,
            SmallLock.points(customerId),
            this.baseRepository_,
            async (context) =>
                work(await this.entriesOf(customerId, context), context),
        );
    }

    private changeOnce(
        scope: MedusaContainer,
        { customerId, key }: Pick<Booking, 'customerId' | 'key'>,
        work: (entries: Entry[], context: Context) => Promise<void>,
    ): Promise<void> {
        return this.change(scope, customerId, async (entries, context) => {
            if (entries.every((entry) => entry.key !== key)) {
                await work(entries, context);
            }
        });
    }

    private entriesOf(customerId: string, context: Context): Promise<Entry[]> {
        return this.listPointsEntries({ customer_id: customerId }, {}, context);
    }

    private async voidEntries(
        entries: readonly Entry[],
        context: Context,
    ): Promise<void> {
        await this.updatePointsEntries(
            entries.map(({ id }) => ({
                id,
                state: PointsState.Void,
                hold_until: null,
            })),
            context,
        );
    }

    private async voidWhole(
        entries: readonly Entry[],
        part: Part,
        context: Context,
    ): Promise<void> {
        if (entries.length > 0 && part !== 'all') {
            throw new Error(
                'Change held points with hold and pending points with earn.',
            );
        }
        await this.voidEntries(entries, context);
    }

    private async book(
        { customerId, key, cause }: Booking,
        entry: Partial<Entry> & Pick<Entry, 'kind' | 'points'>,
        context: Context,
    ): Promise<void> {
        if (entry.points === 0) {
            return;
        }
        await this.createPointsEntries(
            {
                state: PointsState.Final,
                ...entry,
                customer_id: customerId,
                key,
                cause,
            },
            context,
        );
    }
}
