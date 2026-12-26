import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    ChangeBody,
    PreviewChangeBody,
    startChangePreview,
    startChanging,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-change.ts';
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
import { nextTime } from '../money/ordering.ts';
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

async function enteredOrder(): Promise<string> {
    const enter = (body: unknown) =>
        startEntering(shop.scope, askerOf(noor), EnterBody.parse(body));
    const order = {
        contact: {
            email: null,
            firstName: 'Piet',
            lastName: '',
            phone: '0612345678',
        },
        dishes: [{ choices: [], dishId, pieces: 2 }],
        pickup: nextTime(),
        way: 'cash',
    };
    const preview = await enter({ ...order, work: 'preview' });
    if (!('amounts' in preview)) {
        throw new Error('The preview placed an order.');
    }
    const question = await problemOf(
        enter({
            ...order,
            expectedTotalCents: preview.amounts.total.netCents,
            work: 'place',
        }),
    );
    const placed = await enter(codeOf(question));
    if (!('orderId' in placed)) {
        throw new Error('The order was not placed.');
    }
    return placed.orderId;
}

const change = (orderId: string, body: unknown) =>
    startChanging(shop.scope, askerOf(noor), orderId, ChangeBody.parse(body));

async function wantedPieces(orderId: string, pieces: number) {
    const { lines, state } = await readOrder(shop.scope, orderId);
    const wanted = PreviewChangeBody.parse({
        lines: [{ lineId: lines[0]?.id ?? '', pieces }],
    });
    const preview = await startChangePreview(
        shop.scope,
        askerOf(noor),
        orderId,
        wanted,
    );
    return {
        body: {
            ...wanted,
            previewKey: preview.key,
            seenState: state,
            work: 'order',
        },
        preview,
    };
}

beforeAll(async () => {
    shop = await startShop();
    dishId = (await inventDish(shop.scope)).productId;
    noor = await inventStaff(shop.scope, Role.Owner);
});

afterAll(() => shop.stop());

describe('changing an order', () => {
    it.each([
        [1, 'cheaper'],
        [3, 'dearer'],
    ])('collects the new amount of a cash order with %i', async (pieces) => {
        const orderId = await enteredOrder();
        const { body, preview } = await wantedPieces(orderId, pieces);
        const question = await problemOf(change(orderId, body));
        expect(questionOf(question).lines.join(' ')).toContain(
            'Te betalen bij het afhalen',
        );
        const after = await change(orderId, codeOf(question));
        expect(after.toCollectCents).toBe(preview.new.total.netCents);
        expect(after.lines[0]?.pieces).toBe(pieces);
    });

    it('refuses an old preview', async () => {
        const orderId = await enteredOrder();
        const old = await wantedPieces(orderId, 3);
        const { body } = await wantedPieces(orderId, 1);
        await change(orderId, codeOf(await problemOf(change(orderId, body))));
        expect((await problemOf(change(orderId, old.body)))?.code).toBe(
            ProblemCode.ChangedMeanwhile,
        );
    });

    it('refuses another state than the owner saw', async () => {
        const orderId = await enteredOrder();
        const { body } = await wantedPieces(orderId, 1);
        const seenState = OrderState.Preparing;
        expect(
            (await problemOf(change(orderId, { ...body, seenState })))?.code,
        ).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('changing contact details', () => {
    const contact = {
        email: null,
        firstName: 'Bep',
        lastName: '',
        phone: '0687654321',
    };
    const seen = { seenState: OrderState.Received, work: 'contact' };

    it('changes only this order', async () => {
        const [one, other] = [await enteredOrder(), await enteredOrder()];
        const question = await problemOf(change(one, { ...seen, contact }));
        expect(questionOf(question).lines).toContain(
            'Dit wijzigt alleen deze bestelling.',
        );
        const after = await change(one, codeOf(question));
        expect(after.contact).toMatchObject({
            firstName: 'Bep',
            phone: '0687654321',
        });
        const { contact: untouched } = await readOrder(shop.scope, other);
        expect(untouched.firstName).toBe('Piet');
    });

    it('refuses a number that cannot be right before asking', async () => {
        const wrong = { ...contact, phone: '12' };
        expect(
            (
                await problemOf(
                    change(await enteredOrder(), { ...seen, contact: wrong }),
                )
            )?.code,
        ).toBe(ProblemCode.InvalidPhone);
    });
});
