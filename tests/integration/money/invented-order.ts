import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { orderReceived } from '@minomarkt/medusa/src/workflows/place/order-received';
import { saveLineAmounts } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { saveOrderRecord } from '@minomarkt/medusa/src/workflows/place/save-order-record';
import { dishes } from '@minomarkt/scripts/seed/catalogue';
import { momentOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import {
    AmountPart,
    BookingState,
    OrderSource,
    OrderState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

export const SOUP_CENTS = 550;
const SOUP_VAT_CENTS = 45;
const FIRST_NUMBER = 900_000;

export interface InventedDish {
    readonly productId: string;
    readonly variantId: string;
}

interface NewOrder {
    readonly lineId: string;
    readonly number: number;
    readonly orderId: string;
    readonly preorderDay: Day | null;
}

interface WantedOrder {
    readonly day: Day;
    readonly end: string;
    readonly preorderDay?: Day;
    readonly start: string;
}

const receiveSoup = createWorkflow(
    'receive-invented-soup',
    (input: WorkflowData<NewOrder>) => {
        saveOrderRecord(
            transform({ input }, ({ input: order }) => ({
                orderId: order.orderId,
                visibleNumber: order.number,
                wayToPay: WayToPay.Cash,
                channel: Channel.Site,
                contact: { email: 'klant@example.test', phone: '0612345678' },
                origin: { source: OrderSource.Direct, detail: '' },
                measuring: null,
                holdUntil: null,
                placedAt: new Date(),
                preorderDay: order.preorderDay,
                reviewNoticeShown: false,
                reviewRefused: false,
                wantsAccount: false,
                note: '',
            })),
        );
        saveLineAmounts(
            transform({ input }, ({ input: { lineId, orderId } }) => ({
                orderId,
                lines: [
                    {
                        name: 'Soep',
                        choices: [],
                        amounts: {
                            lineId,
                            part: AmountPart.Goods,
                            vatRate: 900,
                            pieces: 1,
                            grossCents: SOUP_CENTS,
                            packageCents: 0,
                            couponCents: 0,
                            pointsCents: 0,
                            netCents: SOUP_CENTS,
                            baseCents: SOUP_CENTS - SOUP_VAT_CENTS,
                            vatCents: SOUP_VAT_CENTS,
                            coupons: [],
                        },
                        depositInPriceCents: 0,
                    },
                ],
            })),
        );
        orderReceived(
            transform({ input }, ({ input: { orderId } }) => ({
                actor: { kind: ActorKind.System },
                channel: Channel.System,
                orderId,
                paidAfterHold: false,
            })),
        );
        return new WorkflowResponse(input.orderId);
    },
);

const Rows = z.array(z.object({ id: z.string() }));

async function readId(
    scope: MedusaContainer,
    entity: 'region' | 'shipping_option' | 'shipping_profile',
): Promise<string> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity, fields: ['id'] });
    const [row] = Rows.parse(data);
    if (!row) {
        throw new Error(`The new shop has no ${entity}.`);
    }
    return row.id;
}

export async function inventDish(
    scope: MedusaContainer,
): Promise<InventedDish> {
    const { result } = await createProductsWorkflow(scope).run({
        input: {
            products: [
                {
                    title: 'Soep',
                    status: ProductStatus.PUBLISHED,
                    shipping_profile_id: await readId(
                        scope,
                        'shipping_profile',
                    ),
                    options: [{ title: 'Maat', values: ['Gewoon'] }],
                    variants: [
                        {
                            title: 'Gewoon',
                            options: { Maat: 'Gewoon' },
                            manage_inventory: false,
                            prices: [{ currency_code: 'eur', amount: 5.5 }],
                        },
                    ],
                },
            ],
        },
    });
    const productId = result[0]?.id ?? '';
    const taxes = scope.resolve(Modules.TAX);
    const [low] = await taxes.listTaxRates({ code: VatClass.Low });
    await taxes.createTaxRateRules([
        {
            tax_rate_id: low?.id ?? '',
            reference: 'product',
            reference_id: productId,
        },
    ]);
    return { productId, variantId: result[0]?.variants[0]?.id ?? '' };
}

export async function findStartDishes(
    scope: MedusaContainer,
    amount: number,
): Promise<string[]> {
    const wanted = dishes
        .filter(
            ({ availability, preorder, state, stock }) =>
                availability === 'on' &&
                preorder === null &&
                state === 'published' &&
                stock === null,
        )
        .slice(0, amount)
        .map(({ address }) => address);
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts({ handle: wanted }, { select: ['id'] });
    if (products.length !== amount) {
        throw new Error('The seed has too few dishes to order.');
    }
    return products.map(({ id }) => id);
}

export async function inventStaff(
    scope: MedusaContainer,
    role: Role,
): Promise<Extract<Actor, { kind: typeof ActorKind.Staff }>> {
    const name = role === Role.Owner ? 'Noor' : 'Sam';
    const { id } = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .createStaffMembers({
            email: `${role}@example.test`,
            name,
            role,
            user_id: `user_${role}`,
        });
    return { kind: ActorKind.Staff, name, role, staffId: id };
}

export function handingOver(
    actor: Extract<Actor, { kind: typeof ActorKind.Staff }>,
    orderIds: readonly string[],
) {
    return {
        asker: {
            channel: Channel.Dashboard,
            person: {
                email: null,
                id: actor.staffId,
                name: actor.name,
                role: actor.role,
                secondStepDone: true,
                telegramNumbers: [],
                userId: null,
            },
        },
        content: {
            key: randomUUID(),
            orders: orderIds.map((orderId) => ({
                orderId,
                seenState: OrderState.Ready,
            })),
            skipped: [],
        },
    };
}

let lastNumber = FIRST_NUMBER;

export async function inventOrder(
    scope: MedusaContainer,
    { productId, variantId }: InventedDish,
    { day, end, preorderDay, start }: WantedOrder,
): Promise<string> {
    const order = await scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        email: 'klant@example.test',
        region_id: await readId(scope, 'region'),
        shipping_address: {
            first_name: 'Verzonnen',
            last_name: 'Klant',
            phone: '0612345678',
            country_code: 'nl',
        },
        shipping_methods: [
            {
                name: 'Afhalen',
                amount: 0,
                shipping_option_id: await readId(scope, 'shipping_option'),
            },
        ],
        items: [
            {
                title: 'Soep',
                product_id: productId,
                product_title: 'Soep',
                variant_id: variantId,
                quantity: 1,
                unit_price: 5.5,
                is_tax_inclusive: true,
                requires_shipping: true,
                tax_lines: [{ code: VatClass.Low, rate: 9 }],
            },
        ],
    });
    await scope.resolve<PickupService>(PICKUP_MODULE).createPickupBookings({
        order_id: order.id,
        day,
        starts_at: momentOf(day, start),
        ends_at: momentOf(day, end),
        hold_until: null,
        state: BookingState.Active,
    });
    lastNumber += 1;
    await receiveSoup(scope).run({
        input: {
            lineId: order.items?.[0]?.id ?? '',
            number: lastNumber,
            orderId: order.id,
            preorderDay: preorderDay ?? null,
        },
    });
    return order.id;
}

export function askedBy<By extends Actor>(actor: By) {
    return { actor, channel: Channel.Dashboard, key: randomUUID() };
}

export async function problemOf(work: Promise<unknown>) {
    try {
        await work;
        return null;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        return problem;
    }
}
