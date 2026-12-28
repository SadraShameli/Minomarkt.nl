import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';
import type {
    ChoiceGroupForOwner,
    ListedGroup,
} from '~/workflows/catalogue/read/read-choice-groups';
import type { SavedChoiceGroup } from '~/workflows/catalogue/save-choice-group';

import { CATALOGUE_KEY } from './catalogue-client';

export const CHOICE_GROUPS = '/admin/shop/choice-groups';

export const CHOICES_PAGE = '/keuzes';

export const NEW_GROUP = 'nieuw';

const Groups: z.ZodType<{ groups: ListedGroup[] }> = z.object({
    groups: z.array(
        z.object({
            dishCount: z.int(),
            id: z.string(),
            labels: z.array(z.string()),
            position: z.int(),
            staffName: z.string(),
            title: z.string(),
        }),
    ),
});

const Group: z.ZodType<ChoiceGroupForOwner> = z.object({
    choices: z.array(
        z.object({
            allergen_ids: z.array(z.string()),
            available: z.boolean(),
            held: z.int(),
            id: z.string(),
            ingredient_id: z.string().nullable(),
            label: z.string(),
            off_until: z.string().nullable(),
            preselected: z.boolean(),
            price_cents: z.int().nullable(),
            short_text: z.string().nullable(),
            stock: z.int().nullable(),
            variant_id: z.string(),
        }),
    ),
    dishes: z.array(z.object({ id: z.string(), name: z.string() })),
    help_text: z.string().nullable(),
    id: z.string(),
    kind: z.enum(ChoiceKind),
    maximum: z.int(),
    minimum: z.int(),
    position: z.int(),
    required: z.boolean(),
    shown_when: z
        .object({ choice_ids: z.array(z.string()), group_id: z.string() })
        .nullable(),
    staff_name: z.string(),
    state: z.string(),
    title: z.string(),
});

export const SavedGroup: z.ZodType<SavedChoiceGroup> = z.object({
    fields: z.array(z.string()),
    groupId: z.string(),
});

export function groupAddress(id: string) {
    return `${CHOICE_GROUPS}/${encodeURIComponent(id)}` as const;
}

export function useChoiceGroups() {
    return useQuery({
        queryFn: async () => (await readFromShop(CHOICE_GROUPS, Groups)).groups,
        queryKey: [...CATALOGUE_KEY, 'choice-groups'],
    });
}

export function readChoiceGroup(id: string): Promise<ChoiceGroupForOwner> {
    return readFromShop(groupAddress(id), Group);
}

export function useChoiceGroup(id: string | null, isRead = true) {
    return useQuery({
        enabled: isRead && id !== null,
        gcTime: 0,
        queryFn: () => readChoiceGroup(id ?? ''),
        queryKey: [...CATALOGUE_KEY, 'choice-group', id],
        refetchOnReconnect: false,
    });
}
