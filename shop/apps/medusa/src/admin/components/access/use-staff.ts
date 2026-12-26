import { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';

import { askShop } from './ask-shop.ts';

export const STAFF_KEY = ['shop', 'me'] as const;

async function readMe(): Promise<StaffPerson | null> {
    const asked = await askShop('/admin/shop/me');
    return asked.isDone ? StaffPerson.parse(asked.answer) : null;
}

export function useStaff() {
    const { data, isFetching, isPending, refetch } = useQuery({
        queryFn: readMe,
        queryKey: STAFF_KEY,
    });
    const person = data ?? null;
    return {
        isFetching,
        isOwner: person?.role === Role.Owner,
        isPending,
        person,
        refetch,
    };
}
