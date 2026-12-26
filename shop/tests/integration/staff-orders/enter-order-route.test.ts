import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { startChanging } from '../../../apps/medusa/src/workflows/staff-orders/confirm-change.ts';
import {
    EnterBody,
    startEntering,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-enter.ts';
import { readOrder } from '../../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import {
    inventDish,
    inventStaff,
    problemOf,
} from '../money/invented-order.ts';
import { fillTime, nextTime } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    askerOf,
    codeOf,
    type InventedPerson,
    questionOf,
} from './asker.ts';

let shop: StartedShop;
let dishId: string;
let noor: InventedPerson;

function wanted(changes: Record<string, unknown> = {}) {
    return {
        contact: {
            email: null,
            firstName: 'Piet',
            lastName: 'Verzonnen',
            phone: '0612345678',
        },
        dishes: [{ choices: [], dishId, pieces: 2 }],
        pickup: nextTime(),
        way: WayToPay.Cash,
        ...changes,
    };
}

const send = (body: unknown) =>
    startEntering(shop.scope, askerOf(noor), EnterBody.parse(body));

async function previewed(order: ReturnType<typeof wanted>) {
    const preview = await send({ ...order, work: 'preview' });
    if (!('amounts' in preview)) {
        throw new Error('The preview placed an order.');
    }
    return {
        ...order,
        expectedTotalCents: preview.amounts.total.netCents,
        work: 'place',
    };
}

async function placed(body: unknown): Promise<string> {
    const answer = await send(body);
    if (!('orderId' in answer)) {
        throw new Error('The order was not placed.');
    }
    return answer.orderId;
}

beforeAll(async () => {
    shop = await startShop();
    dishId = (await inventDish(shop.scope)).productId;
    noor = await inventStaff(shop.scope, Role.Owner);
});

afterAll(() => shop.stop());

describe('entering an order for a guest', () => {
    it('asks once with the total, and places it once', async () => {
        const order = await previewed(wanted());
        const problem = await problemOf(send(order));
        expect(questionOf(problem).lines.join(' ')).toContain(
            'De klant betaalt bij het afhalen.',
        );
        const orderId = await placed(codeOf(problem));
        const read = await readOrder(shop.scope, orderId);
        expect(read).toMatchObject({
            contact: { firstName: 'Piet' },
            enteredBy: { name: 'Noor' },
            state: 'received',
        });
        expect((await problemOf(send(codeOf(problem))))?.code).toBe(
            ProblemCode.ConfirmationUsed,
        );
    });

    it('asks a second time for a full time', async () => {
        const pickup = nextTime();
        await fillTime(shop.scope, pickup);
        const order = await previewed(wanted({ pickup }));
        const first = codeOf(await problemOf(send(order)));
        const second = await problemOf(send(first));
        expect(questionOf(second).lines.join(' ')).toContain(
            'Toch inplannen?',
        );
        expect(await placed(codeOf(second))).not.toBe('');
    });

    it('places nothing when a dish is gone after the preview', async () => {
        const gone = (await inventDish(shop.scope)).productId;
        const order = await previewed(
            wanted({ dishes: [{ choices: [], dishId: gone, pieces: 1 }] }),
        );
        const code = codeOf(await problemOf(send(order)));
        await shop.scope
            .resolve(Modules.PRODUCT)
            .updateProducts(gone, { status: ProductStatus.DRAFT });
        expect([ProblemCode.DishGone, ProblemCode.DishOff]).toContain(
            (await problemOf(send(code)))?.code,
        );
    });

    it('refuses a total that nobody saw, and an unknown coupon', async () => {
        const order = await previewed(wanted());
        expect(
            (await problemOf(send({ ...order, expectedTotalCents: 1 })))
                ?.code,
        ).toBe(ProblemCode.TotalChanged);
        const withCoupon = wanted({ couponCode: 'BESTAATNIET' });
        expect(
            (await problemOf(send({ ...withCoupon, work: 'preview' })))?.code,
        ).toBe(ProblemCode.CouponUnknown);
    });
});

describe('a confirmation to change', () => {
    it('does not work for another order', async () => {
        const orders = [];
        for (let turn = 0; turn < 2; turn += 1) {
            const order = await previewed(wanted());
            orders.push(await placed(codeOf(await problemOf(send(order)))));
        }
        const [one = '', other = ''] = orders;
        const change = {
            contact: {
                email: null,
                firstName: 'Bep',
                lastName: '',
                phone: '0687654321',
            },
            seenState: 'received' as const,
            work: 'contact' as const,
        };
        const asker = askerOf(noor);
        const code = codeOf(
            await problemOf(startChanging(shop.scope, asker, one, change)),
        );
        expect(
            (await problemOf(startChanging(shop.scope, asker, other, code)))
                ?.code,
        ).toBe(ProblemCode.NotFound);
    });
});
