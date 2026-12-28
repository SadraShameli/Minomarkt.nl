import * as z from 'zod';

import { ChoiceKind, TermKind } from '../values/catalogue.ts';
import { Cents, Id } from './basics.ts';

export const Term = z.object({
    id: Id,
    kind: z.enum(TermKind),
    name: z.string(),
    address: z.string(),
    localAddress: z.string().optional(),
    text: z.string(),
    position: z.int(),
});
export type Term = z.infer<typeof Term>;

export const Choice = z.object({
    id: Id,
    label: z.string(),
    text: z.string(),
    priceCents: Cents,
    startAnswer: z.boolean(),
    available: z.boolean(),
    stock: z.int().nullable(),
    allergens: z.array(Term),
    ingredientId: Id.nullable(),
    position: z.int(),
});
export type Choice = z.infer<typeof Choice>;

export const ChoiceGroup = z.object({
    id: Id,
    title: z.string(),
    dutchTitle: z.string().optional(),
    helpText: z.string(),
    kind: z.enum(ChoiceKind),
    required: z.boolean(),
    isSize: z.boolean().default(false),
    minimum: z.int().nonnegative(),
    maximum: z.int().nonnegative(),
    shownWhen: z
        .object({ groupId: Id, choiceIds: z.array(Id).min(1) })
        .nullable(),
    choices: z.array(Choice),
    position: z.int(),
});
export type ChoiceGroup = z.infer<typeof ChoiceGroup>;

export const LineChoice = z.object({
    groupId: Id,
    groupTitle: z.string(),
    choiceId: Id,
    label: z.string(),
    priceCents: Cents,
});
export type LineChoice = z.infer<typeof LineChoice>;

export const LineChoices = z.array(LineChoice);
export type LineChoices = z.infer<typeof LineChoices>;

export const OrderedChoices = z.array(
    LineChoice.extend({
        groupId: Id.nullable(),
        choiceId: Id.nullable(),
    }),
);
export type OrderedChoices = z.infer<typeof OrderedChoices>;

export const ChoiceAnswers = z
    .array(
        z.object({
            groupId: Id,
            choiceIds: z.array(Id).max(100),
        }),
    )
    .max(100);
export type ChoiceAnswers = z.infer<typeof ChoiceAnswers>;
