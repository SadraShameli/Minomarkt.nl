'use server';

import { randomUUID } from 'node:crypto';

import { ActionInput } from '@minomarkt/shared/shapes/answers';
import {
    AddCouponInput,
    AddDishInput,
    AddPackageInput,
    ChangeLineInput,
    ChangePackageInput,
    RemoveCouponInput,
    RemoveLineInput,
    RemovePackageInput,
    RestoreLineInput,
    SetPointsInput,
} from '@minomarkt/shared/shapes/cart';
import { redirect } from 'next/navigation';
import * as z from 'zod';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { addedText } from '~/features/cart/added-text';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { refusalText } from '~/features/cart/refusal-text';
import { DirectOrderField } from '~/features/menu/direct-order-field';
import {
    addCoupon,
    addDish,
    addPackage,
    changeLine,
    changePackage,
    readCart,
    removeCoupon,
    removeLine,
    removePackage,
    restoreLine,
    setPoints,
} from '~/server/shop';

import {
    changeCart,
    NOTHING_CHANGED,
    openOrderAgain,
    readCartAgain,
} from './cart-calls';

const FROM_SERVER = { actor: true, cartId: true, channel: true } as const;
const CONSENT = { cancelsOrder: z.boolean().default(false) } as const;

const NewDish = AddDishInput.omit(FROM_SERVER).extend(CONSENT);
const NewPackage = AddPackageInput.omit(FROM_SERVER).extend(CONSENT);
const ChangedLine = ChangeLineInput.omit(FROM_SERVER).extend(CONSENT);
const ChangedPackage = ChangePackageInput.omit(FROM_SERVER).extend(CONSENT);
const RemovedLine = RemoveLineInput.omit(FROM_SERVER).extend(CONSENT);
const RemovedPackage = RemovePackageInput.omit(FROM_SERVER).extend(CONSENT);
const RestoredLine = RestoreLineInput.omit(FROM_SERVER).extend(CONSENT);
const NewCoupon = AddCouponInput.omit(FROM_SERVER).extend(CONSENT);
const RemovedCoupon = RemoveCouponInput.omit(FROM_SERVER).extend(CONSENT);
const ChosenPoints = SetPointsInput.omit(FROM_SERVER).extend(CONSENT);
const OpenedOrder = ActionInput.extend(CONSENT);

async function withInput<Shape extends z.ZodType>(
    shape: Shape,
    sent: z.input<Shape>,
    change: (input: z.output<Shape>) => Promise<CartAnswer>,
): Promise<CartAnswer> {
    const input = shape.safeParse(sent);
    return input.success ? change(input.data) : NOTHING_CHANGED;
}

export async function submitDish(
    sent: z.input<typeof NewDish>,
): Promise<CartAnswer> {
    return withInput(NewDish, sent, ({ cancelsOrder, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            makesCart: true,
            send: (cartId) => addDish(cartId, input),
        }),
    );
}

function messageAfter(
    { kept, problem }: CartAnswer,
    dishId: string,
    pieces: number,
): PassedMessage {
    if (problem !== null) {
        return { kind: 'error', text: refusalText(problem) };
    }
    const line = kept?.cart.lines.findLast((one) => one.dishId === dishId);
    return {
        kind: 'success',
        text: addedText(line?.name ?? 'Gerecht', pieces),
    };
}

export async function submitDishForm(form: FormData): Promise<void> {
    const asked = form.get(DirectOrderField.DishId);
    const dishId = typeof asked === 'string' ? asked : '';
    const pieces = Number(form.get(DirectOrderField.Pieces));
    const answer = await submitDish({
        choices: [],
        dishId,
        key: randomUUID(),
        pieces,
    });
    await passMessages(
        [messageAfter(answer, dishId, pieces)],
        PassedFor.NextPage,
    );
    redirect('/cart/');
}

export async function submitPackage(
    sent: z.input<typeof NewPackage>,
): Promise<CartAnswer> {
    return withInput(NewPackage, sent, ({ cancelsOrder, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            makesCart: true,
            send: (cartId) => addPackage(cartId, input),
        }),
    );
}

export async function submitChangedLine(
    sent: z.input<typeof ChangedLine>,
): Promise<CartAnswer> {
    return withInput(ChangedLine, sent, ({ cancelsOrder, lineId, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            send: (cartId, moved) =>
                changeLine(cartId, moved.lineId(lineId), input),
        }),
    );
}

export async function submitChangedPackage(
    sent: z.input<typeof ChangedPackage>,
): Promise<CartAnswer> {
    return withInput(
        ChangedPackage,
        sent,
        ({ cancelsOrder, packageKey, ...input }) =>
            changeCart({
                cancelsOrder,
                key: input.key,
                send: (cartId, moved) =>
                    changePackage(cartId, moved.packageKey(packageKey), input),
            }),
    );
}

export async function submitRemovedLine(
    sent: z.input<typeof RemovedLine>,
): Promise<CartAnswer> {
    return withInput(RemovedLine, sent, ({ cancelsOrder, key, lineId }) =>
        changeCart({
            cancelsOrder,
            key,
            send: (cartId, moved) =>
                removeLine(cartId, moved.lineId(lineId), { key }),
        }),
    );
}

export async function submitRemovedPackage(
    sent: z.input<typeof RemovedPackage>,
): Promise<CartAnswer> {
    return withInput(
        RemovedPackage,
        sent,
        ({ cancelsOrder, key, packageKey }) =>
            changeCart({
                cancelsOrder,
                key,
                send: (cartId, moved) =>
                    removePackage(cartId, moved.packageKey(packageKey), {
                        key,
                    }),
            }),
    );
}

export async function submitRestoredLine(
    sent: z.input<typeof RestoredLine>,
): Promise<CartAnswer> {
    return withInput(RestoredLine, sent, ({ cancelsOrder, key, removedKey }) =>
        changeCart({
            cancelsOrder,
            key,
            send: (cartId) => restoreLine(cartId, removedKey, { key }),
        }),
    );
}

export async function submitCoupon(
    sent: z.input<typeof NewCoupon>,
): Promise<CartAnswer> {
    return withInput(NewCoupon, sent, ({ cancelsOrder, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            send: (cartId) => addCoupon(cartId, input),
        }),
    );
}

export async function submitRemovedCoupon(
    sent: z.input<typeof RemovedCoupon>,
): Promise<CartAnswer> {
    return withInput(RemovedCoupon, sent, ({ cancelsOrder, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            send: (cartId) => removeCoupon(cartId, input),
        }),
    );
}

export async function submitPoints(
    sent: z.input<typeof ChosenPoints>,
): Promise<CartAnswer> {
    return withInput(ChosenPoints, sent, ({ cancelsOrder, ...input }) =>
        changeCart({
            cancelsOrder,
            key: input.key,
            send: (cartId) => setPoints(cartId, input),
        }),
    );
}

export async function submitWelcome(sent: ActionInput): Promise<CartAnswer> {
    return withInput(ActionInput, sent, (input) =>
        changeCart({
            keepsOrder: true,
            key: input.key,
            send: readCart,
        }),
    );
}

export async function submitOpenedOrder(
    sent: z.input<typeof OpenedOrder>,
): Promise<CartAnswer> {
    return withInput(OpenedOrder, sent, openOrderAgain);
}

export async function askCart(): Promise<CartAnswer> {
    return readCartAgain();
}
