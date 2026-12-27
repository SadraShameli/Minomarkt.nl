import type {
    Context,
    DAL,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CouponUseState } from '@minomarkt/shared/values/order';

import { inTransaction } from '~/lib/in-transaction';
import { lockedTransaction } from '~/lib/locked-transaction';
import { SmallLock } from '~/lib/locks';
import type { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';

import { CouponRule } from './models/coupon-rule.ts';
import { CouponUse } from './models/coupon-use.ts';

type Use = InferTypeOf<typeof CouponUse>;

export interface CouponPerson extends ReturnType<typeof personKeys> {
    customerId: string | null;
}

export interface CouponCounts {
    byPerson: number;
    inTotal: number;
}

interface CouponOnCart {
    promotionId: string;
    cartId: string;
}

interface CouponOnOrder {
    promotionId: string;
    orderId: string;
}

interface CouponToTake {
    code: string;
    person: CouponPerson;
}

interface TakeCoupon extends CouponOnCart, CouponToTake {
    holdUntil: Date;
}

interface GiveCouponToOrder extends CouponOnCart, CouponOnOrder {
    holdUntil: Date | null;
}

interface TakeCouponAgain extends CouponOnOrder, CouponToTake {
    cartId: string | null;
    holdUntil: Date | null;
    mayGoOverLimit: boolean;
}

function rowsOf({ customerId, emailKey, phoneKey }: CouponPerson) {
    return [
        ...(customerId ? [{ customer_id: customerId }] : []),
        ...(emailKey ? [{ email_key: emailKey }] : []),
        ...(phoneKey ? [{ phone_key: phoneKey }] : []),
    ];
}

function columnsOf({ customerId, emailKey, phoneKey }: CouponPerson) {
    return {
        customer_id: customerId,
        email_key: emailKey ?? null,
        phone_key: phoneKey ?? null,
    };
}

interface CountedUses {
    readonly promotion_id: string;
    readonly uses: number;
}

export function isUsedUp(
    rule: Pick<
        InferTypeOf<typeof CouponRule>,
        'times_in_total' | 'times_per_person'
    >,
    { byPerson, inTotal }: CouponCounts,
): boolean {
    const isReached = (limit: number | null, count: number): boolean =>
        limit !== null && count >= limit;
    return (
        isReached(rule.times_per_person, byPerson) ||
        isReached(rule.times_in_total, inTotal)
    );
}

export class CouponsService extends MedusaService({ CouponRule, CouponUse }) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    async countUse(
        promotionId: string,
        person: CouponPerson,
        cartId?: string,
    ): Promise<CouponCounts> {
        const own = cartId
            ? await this.findActive(promotionId, [{ cart_id: cartId }], {})
            : undefined;
        return this.countOthers(promotionId, person, own, {});
    }

    async countUses(
        promotionIds: readonly string[],
    ): Promise<ReadonlyMap<string, number>> {
        if (promotionIds.length === 0) {
            return new Map();
        }
        const places = promotionIds.map(() => '?').join(', ');
        const rows = await inTransaction(this.baseRepository_, (manager) =>
            manager.execute<CountedUses[]>(
                `select "promotion_id", count(*)::int as "uses"
                    from "coupon_use"
                    where "promotion_id" in (${places})
                        and "state" <> ? and "deleted_at" is null
                    group by "promotion_id"`,
                [...promotionIds, CouponUseState.GivenBack],
            ),
        );
        return new Map(rows.map((row) => [row.promotion_id, row.uses]));
    }

    take(
        scope: MedusaContainer,
        { promotionId, cartId, code, person, holdUntil }: TakeCoupon,
    ): Promise<void> {
        return this.change(scope, promotionId, async (context) => {
            const own = await this.findActive(
                promotionId,
                [{ cart_id: cartId }],
                context,
            );
            if (own?.order_id) {
                return;
            }
            if (await this.isUsedUp(promotionId, code, person, own, context)) {
                throwProblem(ProblemCode.CouponUsed, { code });
            }
            const hold = { ...columnsOf(person), hold_until: holdUntil };
            if (own) {
                await this.updateCouponUses({ id: own.id, ...hold }, context);
                return;
            }
            await this.createCouponUses(
                { promotion_id: promotionId, cart_id: cartId, ...hold },
                context,
            );
        });
    }

    giveOrder(
        scope: MedusaContainer,
        { promotionId, cartId, orderId, holdUntil }: GiveCouponToOrder,
    ): Promise<boolean> {
        return this.change(scope, promotionId, async (context) => {
            const own = await this.findActive(
                promotionId,
                [{ cart_id: cartId }, { order_id: orderId }],
                context,
            );
            if (own?.state === CouponUseState.Held) {
                await this.updateCouponUses(
                    { id: own.id, order_id: orderId, hold_until: holdUntil },
                    context,
                );
            }
            return own !== undefined;
        });
    }

    use(
        scope: MedusaContainer,
        { promotionId, orderId }: CouponOnOrder,
    ): Promise<boolean> {
        return this.change(scope, promotionId, async (context) => {
            const own = await this.findActive(
                promotionId,
                [{ order_id: orderId }],
                context,
            );
            if (own?.state === CouponUseState.Held) {
                await this.updateCouponUses(
                    {
                        id: own.id,
                        state: CouponUseState.Used,
                        hold_until: null,
                    },
                    context,
                );
            }
            return own !== undefined;
        });
    }

    giveBack(
        scope: MedusaContainer,
        coupon: CouponOnCart | CouponOnOrder,
    ): Promise<void> {
        const owner: Record<string, string | null> =
            'orderId' in coupon
                ? { order_id: coupon.orderId }
                : { cart_id: coupon.cartId, order_id: null };
        return this.change(scope, coupon.promotionId, async (context) => {
            const own = await this.findActive(
                coupon.promotionId,
                [owner],
                context,
            );
            if (own) {
                await this.updateCouponUses(
                    {
                        id: own.id,
                        state: CouponUseState.GivenBack,
                        hold_until: null,
                    },
                    context,
                );
            }
        });
    }

    useAgain(
        scope: MedusaContainer,
        { promotionId, orderId }: CouponOnOrder,
    ): Promise<boolean> {
        return this.change(scope, promotionId, async (context) => {
            const owner = { order_id: orderId };
            if (await this.findActive(promotionId, [owner], context)) {
                return false;
            }
            const [last] = await this.listCouponUses(
                {
                    ...owner,
                    promotion_id: promotionId,
                    state: CouponUseState.GivenBack,
                },
                { order: { updated_at: 'DESC' }, take: 1 },
                context,
            );
            if (last) {
                await this.updateCouponUses(
                    { id: last.id, state: CouponUseState.Used },
                    context,
                );
            }
            return last !== undefined;
        });
    }

    takeAgain(
        scope: MedusaContainer,
        {
            promotionId,
            orderId,
            cartId,
            code,
            person,
            holdUntil,
            mayGoOverLimit,
        }: TakeCouponAgain,
    ): Promise<{ overLimit: boolean }> {
        return this.change(scope, promotionId, async (context) => {
            const own = await this.findActive(
                promotionId,
                [
                    { order_id: orderId },
                    ...(cartId ? [{ cart_id: cartId }] : []),
                ],
                context,
            );
            if (own) {
                if (own.state === CouponUseState.Held) {
                    await this.updateCouponUses(
                        {
                            id: own.id,
                            order_id: orderId,
                            hold_until: holdUntil,
                        },
                        context,
                    );
                }
                return { overLimit: false };
            }
            const overLimit = await this.isUsedUp(
                promotionId,
                code,
                person,
                own,
                context,
            );
            if (overLimit && !mayGoOverLimit) {
                throwProblem(ProblemCode.CouponUsed, { code });
            }
            await this.createCouponUses(
                {
                    promotion_id: promotionId,
                    cart_id: cartId,
                    order_id: orderId,
                    ...columnsOf(person),
                    hold_until: holdUntil,
                },
                context,
            );
            return { overLimit };
        });
    }

    private change<Result>(
        scope: MedusaContainer,
        promotionId: string,
        work: (context: Context) => Promise<Result>,
    ): Promise<Result> {
        return lockedTransaction(
            scope,
            SmallLock.coupon(promotionId),
            this.baseRepository_,
            work,
        );
    }

    private async findActive(
        promotionId: string,
        owners: Record<string, string | null>[],
        context: Context,
    ): Promise<Use | undefined> {
        const [use] = await this.listCouponUses(
            {
                promotion_id: promotionId,
                state: { $ne: CouponUseState.GivenBack },
                $or: owners,
            },
            { take: 1 },
            context,
        );
        return use;
    }

    private async countOthers(
        promotionId: string,
        person: CouponPerson,
        own: Use | undefined,
        context: Context,
    ): Promise<CouponCounts> {
        const others = {
            promotion_id: promotionId,
            state: { $ne: CouponUseState.GivenBack },
            ...(own && { id: { $ne: own.id } }),
        };
        const count = async (filters: object): Promise<number> => {
            const [, total] = await this.listAndCountCouponUses(
                filters,
                { take: 1 },
                context,
            );
            return total;
        };
        const rows = rowsOf(person);
        return {
            byPerson:
                rows.length > 0 ? await count({ ...others, $or: rows }) : 0,
            inTotal: await count(others),
        };
    }

    private async isUsedUp(
        promotionId: string,
        code: string,
        person: CouponPerson,
        own: Use | undefined,
        context: Context,
    ): Promise<boolean> {
        const [rule] = await this.listCouponRules(
            { promotion_id: promotionId },
            { take: 1 },
            context,
        );
        if (!rule) {
            throwProblem(ProblemCode.CouponUnknown, { code });
        }
        return isUsedUp(
            rule,
            await this.countOthers(promotionId, person, own, context),
        );
    }
}
