import { TelegramNumber } from '@minomarkt/shared/shapes/staff';
import { LONGEST_EMAIL, LONGEST_NAME } from '@minomarkt/shared/values/lengths';
import { Role } from '@minomarkt/shared/values/people';
import * as z from 'zod';

export const StaffWork = {
    InviteAgain: 'invite_again',
    PasswordLink: 'password_link',
    ReleaseAddress: 'release_address',
    Remove: 'remove',
    Save: 'save',
    SecondStep: 'second_step',
} as const;

export type StaffWork = (typeof StaffWork)[keyof typeof StaffWork];

export const NoMail = {
    Blocked: 'blocked',
    Off: 'off',
} as const;

export type NoMail = (typeof NoMail)[keyof typeof NoMail];

export const NewStaff = z.strictObject({
    email: z.string().trim().toLowerCase().pipe(z.email().max(LONGEST_EMAIL)),
    name: z.string().trim().min(1).max(LONGEST_NAME),
    role: z.enum(Role),
    telegramNumbers: z
        .array(TelegramNumber)
        .refine((numbers) => new Set(numbers).size === numbers.length)
        .default([]),
});

export type NewStaff = z.infer<typeof NewStaff>;

export const StaffChanges = z
    .strictObject({
        ...NewStaff.shape,
        on: z.boolean(),
        telegramNumbers: NewStaff.shape.telegramNumbers.unwrap(),
    })
    .partial();

export type StaffChanges = z.infer<typeof StaffChanges>;

export const StaffRequest = z.discriminatedUnion('work', [
    StaffChanges.extend({
        seen: z.string().min(1),
        work: z.literal(StaffWork.Save),
    }),
    z.strictObject({ work: z.literal(StaffWork.InviteAgain) }),
    z.strictObject({ work: z.literal(StaffWork.PasswordLink) }),
    z.strictObject({ work: z.literal(StaffWork.ReleaseAddress) }),
    z.strictObject({ work: z.literal(StaffWork.Remove) }),
    z.strictObject({ work: z.literal(StaffWork.SecondStep) }),
]);

export type StaffRequest = z.infer<typeof StaffRequest>;
