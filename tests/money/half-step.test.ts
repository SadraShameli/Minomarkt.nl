import { Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import {
    type StockWish,
    writeVariantStock,
} from '@minomarkt/medusa/src/workflows/catalogue/variant-stock';
import { findUnsettledOrders } from '@minomarkt/medusa/src/workflows/customers/find-unsettled-orders';
import { changeContact } from '@minomarkt/medusa/src/workflows/orders/change-contact';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { finishStoppedWork } from '@minomarkt/medusa/src/workflows/orders/whole-order';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readStockItems } from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { askedBy } from '../integration/money/invented-order.ts';
import { changeDishes } from './change.ts';
import {
    HALF_BACK_FROM_PICKED_UP,
    HALF_CONTACT,
    HALF_READY,
} from './half-step.ts';
import { expectCancelled, orderUpTo } from './kills/stocked-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop } from './shop.ts';
import { stopActionAt, StoppedAction } from './stop-at.ts';
import { waitFor } from './together.ts';

const DISH_CENTS = 1950;
const SOUP_CENTS = 350;
const PART_CENTS = 300;
const STOCK = 5;
const LONG_TEST = 240_000;

const FIRST_CONTACT = {
    email: 'bep@example.test',
    firstName: 'Bep',
    lastName: 'Voorbeeld',
    phone: '0600000021',
};
const REFUSED_CONTACT = {
    email: null,
    firstName: 'Noor',
    lastName: 'Verzonnen',
    phone: '0600000022',
};

const writeStock = createWorkflow(
    'half-step-write-stock',
    (input: WorkflowData<{ wishes: StockWish[] }>) =>
        new WorkflowResponse(writeVariantStock(input)),
);

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function cancel(orderId: string) {
    return startCancel(shop.scope, {
        ...askedBy(owner),
        cause: CancelCause.Staff,
        orderId,
        reason: '',
    });
}

async function loseItsPlace(variantId: string): Promise<void> {
    await writeStock(shop.scope).run({
        input: {
            wishes: [
                {
                    name: 'Verzonnen gerecht',
                    seen: null,
                    stock: STOCK,
                    variantId,
                },
            ],
        },
    });
    const item = (await readStockItems(shop.scope, [variantId])).get(variantId);
    await shop.scope
        .resolve(Modules.INVENTORY)
        .deleteInventoryLevel(item?.itemId ?? '', item?.locationId ?? '');
}

async function readyThatCannotBeFinished(
    beforeTheStop: (orderId: string) => Promise<unknown> = async () => null,
): Promise<string> {
    const [dish, soup] = await Promise.all([
        shop.newDish({ priceCents: DISH_CENTS }),
        shop.newDish({ priceCents: SOUP_CENTS }),
    ]);
    const orderId = await orderUpTo(
        shop,
        owner,
        { dishes: [{ dishId: dish.id }] },
        WayToPay.Online,
        OrderState.Preparing,
    );
    await changeDishes(shop, owner, orderId, {
        newDishes: [{ choices: [], dishId: soup.id, pieces: 1 }],
    });
    await beforeTheStop(orderId);
    await loseItsPlace(dish.variantId);
    await stopActionAt(
        shop,
        {
            action: StoppedAction.MakeReady,
            input: { ...askedBy(owner), orderId },
        },
        HALF_READY,
    );
    expect(await shop.readState(orderId)).toBe(OrderState.Ready);
    await expect(
        handOver(shop.scope, { ...askedBy(owner), orderId }),
    ).rejects.toThrow('counts stock without a place');
    return orderId;
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
});

afterEach(() => {
    vi.restoreAllMocks();
});

afterAll(() => shop.stop());

describe('money of an order with a half step that cannot be finished', () => {
    it(
        'books a payment',
        async () => {
            const orderId = await readyThatCannotBeFinished((id) =>
                shop.startPaying(id),
            );
            await shop.pay(orderId);
            await waitFor(
                'The booked payment',
                () => shop.checkMoney(orderId),
                ({ openCents }) => openCents === 0,
            );
            expect(await shop.checkMoney(orderId)).toMatchObject({
                paidCents: DISH_CENTS + SOUP_CENTS,
            });
        },
        LONG_TEST,
    );

    it(
        'gives a part back',
        async () => {
            const orderId = await readyThatCannotBeFinished();
            const target = {
                amountCents: PART_CENTS,
                what: RefundWhat.Amount,
            } as const;
            const { key } = await previewRefund(shop.scope, {
                orderId,
                target,
            });
            await refundOrder(shop.scope, {
                ...askedBy(owner),
                orderId,
                previewKey: key,
                reason: 'Verzonnen',
                stock: [],
                target,
            });
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: PART_CENTS,
                paidCents: DISH_CENTS,
            });
        },
        LONG_TEST,
    );

    it(
        'cancels to zero',
        async () => {
            const orderId = await readyThatCannotBeFinished();
            await cancel(orderId);
            await expectCancelled(shop, orderId);
        },
        LONG_TEST,
    );

    it(
        'waits when a step back from picked up is not finished',
        async () => {
            const { id } = await shop.newDish({ priceCents: DISH_CENTS });
            const orderId = await orderUpTo(
                shop,
                owner,
                { dishes: [{ dishId: id }] },
                WayToPay.Cash,
                OrderState.PickedUp,
            );
            await stopActionAt(
                shop,
                {
                    action: StoppedAction.CorrectStep,
                    input: {
                        ...askedBy(owner),
                        orderId,
                        reason: 'Verkeerde knop',
                        seenState: OrderState.PickedUp,
                    },
                },
                HALF_BACK_FROM_PICKED_UP,
            );
            vi.spyOn(
                shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE),
                'updateCashPayments',
            ).mockRejectedValue(new Error('No cash today'));
            await expect(cancel(orderId)).rejects.toThrow('No cash today');
            expect(await shop.readState(orderId)).toBe(OrderState.Ready);
            vi.restoreAllMocks();
            await cancel(orderId);
            await expectCancelled(shop, orderId);
        },
        LONG_TEST,
    );
});

describe('a new contact that is refused halfway', () => {
    async function readNotes(orderId: string) {
        const { email, metadata, shipping_address } = await shop.scope
            .resolve(Modules.ORDER)
            .retrieveOrder(orderId, { relations: ['shipping_address'] });
        return {
            change: metadata?.contact_change ?? null,
            email,
            firstName: shipping_address?.first_name,
        };
    }

    async function refuse(orderId: string): Promise<void> {
        vi.spyOn(
            shop.scope.resolve<CouponsService>(COUPONS_MODULE),
            'updateCouponUses',
        ).mockRejectedValueOnce(new Error('No keys today'));
        await expect(
            changeContact(shop.scope, {
                ...askedBy(owner),
                contact: REFUSED_CONTACT,
                orderId,
            }),
        ).rejects.toThrow('No keys today');
    }

    async function expectUntouched(
        orderId: string,
        lines: number,
    ): Promise<void> {
        const before = await readNotes(orderId);
        await refuse(orderId);
        await finishStoppedWork(shop.scope).run({ input: { orderId } });
        expect(await readNotes(orderId)).toEqual(before);
        expect(before.email).not.toBeNull();
        expect(
            await shop.scope
                .resolve<StaffService>(STAFF_MODULE)
                .listActionLogs({
                    action: StaffAction.OrderChange,
                    subject: orderId,
                }),
        ).toHaveLength(lines);
    }

    it('leaves nothing to follow, also after an earlier one', async () => {
        const { id } = await shop.newDish({ priceCents: DISH_CENTS });
        const { orderId } = await shop.order(
            { dishes: [{ dishId: id }] },
            WayToPay.Cash,
        );
        await expectUntouched(orderId, 0);
        await changeContact(shop.scope, {
            ...askedBy(owner),
            contact: FIRST_CONTACT,
            orderId,
        });
        await expectUntouched(orderId, 1);
    });
});

describe('the night of points and an order that stopped halfway', () => {
    it(
        'finds a half step and a half contact until they are finished',
        async () => {
            const { id } = await shop.newDish({ priceCents: DISH_CENTS });
            const prepared = () =>
                orderUpTo(
                    shop,
                    owner,
                    { dishes: [{ dishId: id }] },
                    WayToPay.Cash,
                    OrderState.Preparing,
                );
            const [whole, ready, contact] = [
                await prepared(),
                await prepared(),
                await prepared(),
            ];
            const orderIds = [whole, ready, contact];
            expect(await findUnsettledOrders(shop.scope, orderIds)).toEqual([]);
            await stopActionAt(
                shop,
                {
                    action: StoppedAction.MakeReady,
                    input: { ...askedBy(owner), orderId: ready },
                },
                HALF_READY,
            );
            await stopActionAt(
                shop,
                {
                    action: StoppedAction.ChangeContact,
                    input: {
                        ...askedBy(owner),
                        contact: FIRST_CONTACT,
                        orderId: contact,
                    },
                },
                HALF_CONTACT,
            );
            expect(await findUnsettledOrders(shop.scope, orderIds)).toEqual([
                ready,
                contact,
            ]);
            for (const orderId of [ready, contact]) {
                await finishStoppedWork(shop.scope).run({ input: { orderId } });
            }
            expect(await findUnsettledOrders(shop.scope, orderIds)).toEqual([]);
        },
        LONG_TEST,
    );
});
