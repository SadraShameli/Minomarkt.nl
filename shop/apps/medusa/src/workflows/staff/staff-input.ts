import {
    LONGEST_EMAIL,
    LONGEST_NAME,
} from '@minomarkt/shared/shapes/basics';
import { TelegramNumber } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import * as z from 'zod';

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

export const SeenStaffChanges = StaffChanges.extend({
    seen: z.string().min(1),
});

export type StaffChanges = z.infer<typeof StaffChanges>;
