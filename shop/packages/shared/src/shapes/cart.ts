import * as z from 'zod';

import { ShopProblem } from '../problems.ts';
import {
    CartSubject,
    CoolingOff,
    PayMethod,
    WayToPay,
} from '../values/order.ts';
import { MeasuringChoice } from '../values/people.ts';
import { Amounts } from './amounts.ts';
import {
    ActionKey,
    Cents,
    Id,
    LONGEST_EMAIL,
    LONGEST_NAME,
    LONGEST_NOTE,
    Moment,
    Pieces,
} from './basics.ts';
import { DishCard, PackageLine, Photo, Preorder } from './catalogue.ts';
import { ChoiceAnswers, LineChoices } from './choices.ts';
import { Contact } from './people.ts';
import { ChosenTime } from './pickup.ts';
import { ActorInput } from './staff.ts';

export const LONGEST_AMOUNT = 99;
export const POINTS_DISCOUNT = 'points';

export const CoolingOffAnswer = z.object({
    answer: z.enum(CoolingOff),
    dishes: z.array(z.string()),
});
export type CoolingOffAnswer = z.infer<typeof CoolingOffAnswer>;

export const RemovedLine = z.object({
    key: Id,
    position: z.int().nonnegative(),
    lines: z
        .array(
            z.object({
                dishId: Id,
                pieces: Pieces,
                choices: LineChoices,
                package: PackageLine.nullable(),
                position: z.int().nonnegative(),
            }),
        )
        .min(1),
    coupons: z.array(z.string()),
    removedAt: Moment,
});
export type RemovedLine = z.infer<typeof RemovedLine>;

export const HandledAction = z.object({ key: ActionKey, answer: Id });
export type HandledAction = z.infer<typeof HandledAction>;

export const CartNotes = z.object({
    pickup: ChosenTime.nullable(),
    way: z.enum(WayToPay).nullable(),
    method: z.enum(PayMethod).nullable(),
    pointsWanted: z.int().nonnegative(),
    discountOrder: z.array(z.string()),
    rememberedWelcome: z.boolean(),
    removedLines: z.array(RemovedLine),
    handledActions: z.array(HandledAction),
    pickupConfirmed: z.boolean(),
    reviewNoticeShown: z.boolean(),
    reviewRefused: z.boolean(),
    measuring: z.enum(MeasuringChoice).nullable(),
    note: z.string().max(LONGEST_NOTE),
    keptUntil: Moment.nullable(),
});
export type CartNotes = z.infer<typeof CartNotes>;

export const CartLine = z.object({
    id: Id,
    position: z.int().nonnegative(),
    dishId: Id,
    googleId: Id,
    address: z.string(),
    name: z.string(),
    photo: Photo.nullable(),
    choices: LineChoices,
    hasChoices: z.boolean(),
    preorder: Preorder.nullable(),
    pieces: Pieces,
    maximumPieces: Pieces,
    pieceCents: Cents,
    wasPieceCents: Cents.nullable(),
    totalCents: Cents,
    depositCents: Cents,
    problems: z.array(ShopProblem),
});
export type CartLine = z.infer<typeof CartLine>;

export const CartPackage = z.object({
    key: Id,
    position: z.int().nonnegative(),
    packageId: Id,
    googleId: Id,
    address: z.string(),
    name: z.string(),
    photo: Photo.nullable(),
    pieces: Pieces,
    maximumPieces: Pieces,
    hasChoices: z.boolean(),
    lines: z.array(CartLine.extend({ itemId: Id })).min(1),
    dishesCents: Cents,
    savingCents: Cents,
    totalCents: Cents,
    problems: z.array(ShopProblem),
});
export type CartPackage = z.infer<typeof CartPackage>;

export const CartChange = z.object({
    subject: z.enum(CartSubject),
    name: z.string(),
    problem: ShopProblem,
});
export type CartChange = z.infer<typeof CartChange>;

export const CartView = z.object({
    mark: z.string(),
    keptUntil: Moment,
    count: z.int().nonnegative(),
    lines: z.array(CartLine),
    packages: z.array(CartPackage),
    removed: z.array(
        z.object({
            key: Id,
            name: z.string(),
            position: z.int().nonnegative(),
        }),
    ),
    amounts: Amounts,
    coupons: z.array(
        z.object({
            code: z.string(),
            savingCents: Cents,
            pieces: Pieces.nullable(),
            welcome: z.boolean(),
        }),
    ),
    welcome: z.object({
        remembered: z.boolean(),
        applied: z.boolean(),
        missingCents: Cents,
    }),
    extras: z.array(DishCard).max(6),
    contact: Contact.partial(),
    note: z.string(),
    mayAskReview: z.boolean(),
    reviewRefused: z.boolean(),
    way: z.enum(WayToPay).nullable(),
    method: z.enum(PayMethod).nullable(),
    pickup: ChosenTime.nullable(),
    firstPickup: ChosenTime.nullable(),
    preorder: Preorder.nullable(),
    points: z
        .object({
            signedIn: z.boolean(),
            balance: z.int(),
            spendable: z.int().nonnegative(),
            spendableCents: Cents,
            spent: z.int().nonnegative(),
            spentCents: Cents,
            earned: z.int().nonnegative(),
            earnedCents: Cents,
            needed: z.int().nonnegative(),
            neededForCents: Cents,
        })
        .nullable(),
    coolingOff: CoolingOffAnswer,
    changes: z.array(CartChange),
    openOrder: z
        .object({ address: z.string(), heldUntil: Moment.nullable() })
        .nullable(),
    problems: z.array(ShopProblem),
});
export type CartView = z.infer<typeof CartView>;

export const CartAnswer = z.object({ cartId: Id, cart: CartView });
export type CartAnswer = z.infer<typeof CartAnswer>;

export const ReopenedCart = CartAnswer.extend({
    lines: z.array(z.object({ oldLineId: Id, newLineId: Id })),
});
export type ReopenedCart = z.infer<typeof ReopenedCart>;

const Amount = Pieces.max(LONGEST_AMOUNT);
const code = z.string().trim().min(1).max(100);

export const DishOrder = z.object({
    dishId: Id,
    pieces: Amount,
    choices: ChoiceAnswers,
});
export type DishOrder = z.infer<typeof DishOrder>;

const packageItems = z
    .array(z.object({ itemId: Id, choices: ChoiceAnswers }))
    .min(1)
    .max(50);

export const PackageOrder = z.object({
    packageId: Id,
    pieces: Amount,
    items: packageItems,
});
export type PackageOrder = z.infer<typeof PackageOrder>;

const CartInput = ActorInput.extend({ cartId: Id });

export const MakeCartInput = ActorInput;
export type MakeCartInput = z.infer<typeof MakeCartInput>;

export const AddDishInput = CartInput.extend(DishOrder.shape);
export type AddDishInput = z.infer<typeof AddDishInput>;

export const ChangeLineInput = CartInput.extend({
    lineId: Id,
    pieces: Amount.optional(),
    choices: ChoiceAnswers.optional(),
});
export type ChangeLineInput = z.infer<typeof ChangeLineInput>;

export const RemoveLineInput = CartInput.extend({ lineId: Id });
export type RemoveLineInput = z.infer<typeof RemoveLineInput>;

export const RestoreLineInput = CartInput.extend({ removedKey: Id });
export type RestoreLineInput = z.infer<typeof RestoreLineInput>;

export const AddPackageInput = CartInput.extend(PackageOrder.shape);
export type AddPackageInput = z.infer<typeof AddPackageInput>;

export const ChangePackageInput = CartInput.extend({
    packageKey: Id,
    pieces: Amount.optional(),
    items: packageItems.optional(),
});
export type ChangePackageInput = z.infer<typeof ChangePackageInput>;

export const RemovePackageInput = CartInput.extend({ packageKey: Id });
export type RemovePackageInput = z.infer<typeof RemovePackageInput>;

export const AddCouponInput = CartInput.extend({ code });
export type AddCouponInput = z.infer<typeof AddCouponInput>;

export const RemoveCouponInput = CartInput.extend({ code });
export type RemoveCouponInput = z.infer<typeof RemoveCouponInput>;

export const SetPointsInput = CartInput.extend({
    points: z.int().nonnegative(),
});
export type SetPointsInput = z.infer<typeof SetPointsInput>;

export const RememberWelcomeInput = CartInput;
export type RememberWelcomeInput = z.infer<typeof RememberWelcomeInput>;

export const KeepCartInput = CartInput;
export type KeepCartInput = z.infer<typeof KeepCartInput>;

export const JoinCartsInput = ActorInput.extend({
    guestCartId: Id,
    customerId: Id,
});
export type JoinCartsInput = z.infer<typeof JoinCartsInput>;

export const CartDetails = z
    .object({
        firstName: z.string().trim().max(LONGEST_NAME),
        lastName: z.string().trim().max(LONGEST_NAME),
        phone: z.string().trim().max(50),
        email: z.string().trim().max(LONGEST_EMAIL),
        note: z.string().trim().max(LONGEST_NOTE),
        pickup: ChosenTime,
        way: z.enum(WayToPay),
        method: z.enum(PayMethod).nullable(),
        reviewNoticeShown: z.boolean(),
        reviewRefused: z.boolean(),
    })
    .partial();
export type CartDetails = z.infer<typeof CartDetails>;

export const SetDetailsInput = CartInput.extend({ details: CartDetails });
export type SetDetailsInput = z.infer<typeof SetDetailsInput>;
