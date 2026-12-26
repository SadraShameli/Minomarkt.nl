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
import * as z from 'zod';

import { DirectOrderField } from '~/features/menu/direct-order-field';
import {
    addCoupon,
    addDish,
    addPackage,
    changeLine,
    changePackage,
    rememberWelcome,
    removeCoupon,
    removeLine,
    removePackage,
    restoreLine,
    setPoints,
} from '~/server/shop';

import type { CartAnswer } from '../cart-answer';
import {
    changeCart,
    NOTHING_CHANGED,
    openOrderAgain,
    readCartAgain,
} from './cart-calls';

const FROM_SERVER = { actor: true, cartId: true, channel: true } as const;

const NewDish = AddDishInput.omit(FROM_SERVER);
const NewPackage = AddPackageInput.omit(FROM_SERVER);
const ChangedLine = ChangeLineInput.omit(FROM_SERVER);
const ChangedPackage = ChangePackageInput.omit(FROM_SERVER);
const RemovedLine = RemoveLineInput.omit(FROM_SERVER);
const RemovedPackage = RemovePackageInput.omit(FROM_SERVER);
const RestoredLine = RestoreLineInput.omit(FROM_SERVER);
const NewCoupon = AddCouponInput.omit(FROM_SERVER);
const RemovedCoupon = RemoveCouponInput.omit(FROM_SERVER);
const ChosenPoints = SetPointsInput.omit(FROM_SERVER);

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
    return withInput(NewDish, sent, (input) =>
        changeCart({
            key: input.key,
            makesCart: true,
            send: (cartId) => addDish(cartId, input),
        }),
    );
}

export async function submitDishForm(form: FormData): Promise<void> {
    await submitDish({
        choices: [],
        dishId: String(form.get(DirectOrderField.DishId)),
        key: randomUUID(),
        pieces: Number(form.get(DirectOrderField.Pieces)),
    });
}

export async function submitPackage(
    sent: z.input<typeof NewPackage>,
): Promise<CartAnswer> {
    return withInput(NewPackage, sent, (input) =>
        changeCart({
            key: input.key,
            makesCart: true,
            send: (cartId) => addPackage(cartId, input),
        }),
    );
}

export async function submitChangedLine(
    sent: z.input<typeof ChangedLine>,
): Promise<CartAnswer> {
    return withInput(ChangedLine, sent, ({ lineId, ...input }) =>
        changeCart({
            key: input.key,
            send: (cartId, moved) =>
                changeLine(cartId, moved.lineId(lineId), input),
        }),
    );
}

export async function submitChangedPackage(
    sent: z.input<typeof ChangedPackage>,
): Promise<CartAnswer> {
    return withInput(ChangedPackage, sent, ({ packageKey, ...input }) =>
        changeCart({
            key: input.key,
            send: (cartId, moved) =>
                changePackage(cartId, moved.packageKey(packageKey), input),
        }),
    );
}

export async function submitRemovedLine(
    sent: z.input<typeof RemovedLine>,
): Promise<CartAnswer> {
    return withInput(RemovedLine, sent, ({ key, lineId }) =>
        changeCart({
            key,
            send: (cartId, moved) =>
                removeLine(cartId, moved.lineId(lineId), { key }),
        }),
    );
}

export async function submitRemovedPackage(
    sent: z.input<typeof RemovedPackage>,
): Promise<CartAnswer> {
    return withInput(RemovedPackage, sent, ({ key, packageKey }) =>
        changeCart({
            key,
            send: (cartId, moved) =>
                removePackage(cartId, moved.packageKey(packageKey), { key }),
        }),
    );
}

export async function submitRestoredLine(
    sent: z.input<typeof RestoredLine>,
): Promise<CartAnswer> {
    return withInput(RestoredLine, sent, ({ key, removedKey }) =>
        changeCart({
            key,
            send: (cartId) => restoreLine(cartId, removedKey, { key }),
        }),
    );
}

export async function submitCoupon(
    sent: z.input<typeof NewCoupon>,
): Promise<CartAnswer> {
    return withInput(NewCoupon, sent, (input) =>
        changeCart({
            key: input.key,
            send: (cartId) => addCoupon(cartId, input),
        }),
    );
}

export async function submitRemovedCoupon(
    sent: z.input<typeof RemovedCoupon>,
): Promise<CartAnswer> {
    return withInput(RemovedCoupon, sent, (input) =>
        changeCart({
            key: input.key,
            send: (cartId) => removeCoupon(cartId, input),
        }),
    );
}

export async function submitPoints(
    sent: z.input<typeof ChosenPoints>,
): Promise<CartAnswer> {
    return withInput(ChosenPoints, sent, (input) =>
        changeCart({
            key: input.key,
            send: (cartId) => setPoints(cartId, input),
        }),
    );
}

export async function submitWelcome(
    sent: ActionInput,
): Promise<CartAnswer> {
    return withInput(ActionInput, sent, (input) =>
        changeCart({
            keepsOrder: true,
            key: input.key,
            makesCart: true,
            send: (cartId) => rememberWelcome(cartId, input),
        }),
    );
}

export async function submitOpenedOrder(
    sent: ActionInput,
): Promise<CartAnswer> {
    return withInput(ActionInput, sent, ({ key }) => openOrderAgain(key));
}

export async function askCart(): Promise<CartAnswer> {
    return readCartAgain();
}
