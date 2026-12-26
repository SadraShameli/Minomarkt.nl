import * as z from 'zod';

import { ActorKind, Channel, Role } from '../values/people.ts';
import { ActionKey, Id } from './basics.ts';

export const TelegramNumber = z.string().regex(/^\d{1,20}$/);
export type TelegramNumber = z.infer<typeof TelegramNumber>;

export const StaffPerson = z.object({
    id: Id,
    userId: Id.nullable(),
    name: z.string(),
    email: z.string().nullable(),
    role: z.enum(Role),
    telegramNumbers: z.array(TelegramNumber),
    secondStepDone: z.boolean(),
});
export type StaffPerson = z.infer<typeof StaffPerson>;

export const NamedPerson = z.object({ id: Id, name: z.string() });
export type NamedPerson = z.infer<typeof NamedPerson>;

export const Actor = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal(ActorKind.Customer), customerId: Id }),
    z.object({ kind: z.literal(ActorKind.Guest) }),
    z.object({
        kind: z.literal(ActorKind.Staff),
        staffId: Id,
        name: z.string(),
        role: z.enum(Role),
    }),
    z.object({ kind: z.literal(ActorKind.System) }),
]);
export type Actor = z.infer<typeof Actor>;

export const ActorInput = z.object({
    actor: Actor,
    channel: z.enum(Channel),
    key: ActionKey,
});
export type ActorInput = z.infer<typeof ActorInput>;
