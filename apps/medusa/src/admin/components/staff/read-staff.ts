import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';
import { NoMail } from '~/workflows/staff/staff-input';

export const STAFF_LIST = '/admin/shop/staff';
export const STAFF_LIST_KEY = ['shop', 'staff'] as const;

const StaffMember = z.object({
    askedEmail: z.string().nullable(),
    blockedEmails: z.array(z.string()),
    email: z.string(),
    id: z.string(),
    invitation: z
        .object({
            expiresAt: z.string().nullable(),
            isExpired: z.boolean(),
            mail: z.enum(MessageState).nullable(),
        })
        .nullable(),
    lastSignInAt: z.string().nullable(),
    name: z.string(),
    on: z.boolean(),
    role: z.enum(Role),
    savedState: z.string(),
    secondStepDone: z.boolean(),
    telegramNumbers: z.array(z.string()),
    userId: z.string().nullable(),
});

export type StaffMember = z.infer<typeof StaffMember>;

const StaffList = z.object({ staff: z.array(StaffMember) });

export const StaffAnswer = z.object({
    link: z.string().nullable(),
    noMail: z.enum(NoMail).nullable(),
    released: z.enum(['held_back', 'in_review', 'released']).nullable(),
    waitsForEmail: z.boolean(),
});

export function useStaffList() {
    return useQuery({
        queryFn: async () => (await readFromShop(STAFF_LIST, StaffList)).staff,
        queryKey: STAFF_LIST_KEY,
    });
}
