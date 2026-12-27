import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';

export const STAFF_LIST = '/admin/shop/staff';
export const STAFF_LIST_KEY = ['shop', 'staff'] as const;

const StaffMember = z.object({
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
    waitsForEmail: z.boolean(),
});

async function readStaff(): Promise<readonly StaffMember[]> {
    const asked = await askShop(STAFF_LIST);
    if (!asked.isDone) {
        throw new Error('The staff could not be read');
    }
    return StaffList.parse(asked.answer).staff;
}

export function useStaffList() {
    return useQuery({ queryFn: readStaff, queryKey: STAFF_LIST_KEY });
}
