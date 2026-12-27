import { toast } from '@medusajs/ui';
import {
    DetailFault,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { ChoiceKind, TermKind } from '@minomarkt/shared/values/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import {
    type QueryKey,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { PRODUCT_STATUS } from '~/workflows/catalogue/product-status';
import type {
    DishForStaff,
    ListedDish,
} from '~/workflows/catalogue/read/read-dishes';
import type { ListedTerm } from '~/workflows/catalogue/read/read-terms';
import type { CatalogueVersionForOwner } from '~/workflows/catalogue/read-version';
import type { RestoredVersion } from '~/workflows/catalogue/restore-version';
import { DishVersion } from '~/workflows/catalogue/version-shapes';
import { askShop } from '../access/ask-shop.ts';
import {
    type ConfirmedAction,
    type Refuse,
    useConfirmedAction,
} from '../access/use-confirmed-action.tsx';
import { readSettings } from '../settings/read-settings.ts';

export const CATALOGUE_KEY = ['shop', 'catalogue'] as const;

const PRODUCTS = 'products';

const MEDUSA_KEYS = [
    'categories',
    'price-lists',
    'product_variants',
    PRODUCTS,
] as const;

const BODY_PARTS = ['change.', 'group.', 'term.'] as const;

const PLACE_IN_LIST = /\.\d+(?=\.)/g;

const Named = z.object({ id: z.string(), name: z.string() });

const count = z.number().int();

const Stock = z.object({
    free: count.nullable(),
    held: count,
    number: count.nullable(),
});

const OwnChoice = z.object({
    available: z.boolean().nullable(),
    held: count,
    label: z.string().nullable(),
    offUntil: z.string().nullable(),
    priceCents: count.nullable(),
    stock: count.nullable(),
});

const Dish: z.ZodType<DishForStaff> = z.object({
    checkedBy: Named.nullable(),
    choices: z.object({
        groups: z.array(
            z.object({
                choices: z.array(
                    z.object({
                        id: z.string(),
                        isAvailableInGroup: z.boolean(),
                        isStartAnswer: z.boolean(),
                        labelInGroup: z.string(),
                        own: OwnChoice,
                        priceCentsInGroup: count.nullable(),
                    }),
                ),
                id: z.string(),
                kind: z.enum(ChoiceKind),
                staffName: z.string(),
                title: z.string(),
            }),
        ),
        state: z.string(),
    }),
    dish: DishVersion,
    googleId: z.string(),
    id: z.string(),
    isAvailable: z.boolean(),
    offUntil: z.string().nullable(),
    stock: Stock,
    version: z.string().nullable(),
});

const Dishes: z.ZodType<{ dishes: ListedDish[] }> = z.object({
    dishes: z.array(
        z.object({
            address: z.string(),
            id: z.string(),
            isHidden: z.boolean(),
            name: z.string(),
            photoAddress: z.string().nullable(),
            position: count,
            status: z.enum(PRODUCT_STATUS),
        }),
    ),
});

const Terms: z.ZodType<{ terms: ListedTerm[] }> = z.object({
    terms: z.array(
        z.object({
            address: z.string(),
            choiceCount: count,
            description: z.string().nullable(),
            dishCount: count,
            id: z.string(),
            kind: z.enum(TermKind),
            name: z.string(),
            position: count,
        }),
    ),
});

const Versions: z.ZodType<{ versions: CatalogueVersionForOwner[] }> =
    z.object({
        versions: z.array(
            z.object({
                fields: z.array(z.string()),
                id: z.string(),
                number: count,
                person: Named.nullable(),
                time: z.string(),
            }),
        ),
    });

export const Restored: z.ZodType<
    Omit<RestoredVersion, 'gone'> & {
        gone: { id: string; kind: string; name: string | null }[];
    }
> = z.object({
    fields: z.array(z.string()),
    gone: z.array(
        z.object({
            id: z.string(),
            kind: z.string(),
            name: z.string().nullable(),
        }),
    ),
    productId: z.string(),
});

export async function readFromShop<Answer>(
    address: `/admin/shop/${string}`,
    schema: z.ZodType<Answer>,
): Promise<Answer> {
    const asked = await askShop(address);
    if (!asked.isDone) {
        throw new Error('The catalogue could not be read');
    }
    return schema.parse(asked.answer);
}

export function dishAddress(id: string) {
    return `/admin/shop/dishes/${id}` as const;
}

const MedusaProduct = z.object({ product: z.object({ id: z.string() }) });

function useFollowedProduct(id: string, queryKey: QueryKey): void {
    const queryClient = useQueryClient();
    const readAgain = useEffectEvent(() => {
        void queryClient.invalidateQueries(
            { queryKey },
            { cancelRefetch: false },
        );
    });
    useEffect(
        () =>
            queryClient.getQueryCache().subscribe((event) => {
                if (
                    event.type !== 'updated' ||
                    event.action.type !== 'success' ||
                    event.query.queryKey[0] !== PRODUCTS
                ) {
                    return;
                }
                const read = MedusaProduct.safeParse(event.query.state.data);
                if (read.data?.product.id === id) {
                    readAgain();
                }
            }),
        [id, queryClient],
    );
}

export function useDish(id: string) {
    const queryKey = [...CATALOGUE_KEY, 'dish', id];
    useFollowedProduct(id, queryKey);
    return useQuery({
        queryFn: () => readFromShop(dishAddress(id), Dish),
        queryKey,
    });
}

export function useDishes() {
    return useQuery({
        queryFn: async () =>
            (await readFromShop('/admin/shop/dishes', Dishes)).dishes,
        queryKey: [...CATALOGUE_KEY, 'dishes'],
    });
}

export function useTerms() {
    return useQuery({
        queryFn: async () =>
            (await readFromShop('/admin/shop/terms', Terms)).terms,
        queryKey: [...CATALOGUE_KEY, 'terms'],
    });
}

export function useVersions(productId: string) {
    const queryKey = [...CATALOGUE_KEY, 'versions', productId];
    useFollowedProduct(productId, queryKey);
    return useQuery({
        queryFn: async () =>
            (
                await readFromShop(
                    `/admin/shop/versions?${new URLSearchParams({ product: productId })}`,
                    Versions,
                )
            ).versions,
        queryKey,
    });
}

export function useSiteAddress(): (address: string) => string | undefined {
    const { data } = useQuery({
        queryFn: async () =>
            (await readSettings(SettingGroup.Company)).facts.siteAddress,
        queryKey: ['shop', 'site-address'],
        staleTime: Infinity,
    });
    return (address) =>
        data === undefined ? undefined : new URL(address, data).href;
}

export function fieldKeyOf(name: string): string {
    return `fields.${name.replace(PLACE_IN_LIST, '.each')}`;
}

export interface WrongField {
    readonly isEmpty: boolean;
    readonly name: string;
}

function withoutBodyPart(field: string): string {
    const part = BODY_PARTS.find((one) => field.startsWith(one)) ?? '';
    return field.slice(part.length);
}

export function wrongFieldsOf(problem: ShopProblem | null): WrongField[] {
    return problem?.code === ProblemCode.DetailsMissing
        ? problem.values.fields.map(({ fault, field }) => ({
              isEmpty: fault === DetailFault.Required,
              name: withoutBodyPart(field),
          }))
        : [];
}

export type SaveOutcome =
    | { readonly answer: unknown; readonly isSaved: true }
    | { readonly isSaved: false; readonly wrong: readonly WrongField[] };

interface UnansweredWork {
    readonly asked: string;
    readonly key: string;
}

export function useCatalogueSave() {
    const { t } = useTranslation('catalogue');
    const { isRunning, run } = useConfirmedAction();
    const queryClient = useQueryClient();
    const unanswered = useRef<UnansweredWork | null>(null);

    function stockNowOf(problem: ShopProblem): string {
        return problem.code === ProblemCode.StockChanged
            ? (problem.values.now?.toString() ?? t('problems.notCounted'))
            : '';
    }

    function namesOf(problem: ShopProblem): string {
        switch (problem.code) {
            case ProblemCode.StillUsed:
                return problem.values.by.map(({ name }) => name).join(', ');
            case ProblemCode.ConditionCircle:
                return problem.values.groups
                    .map(({ name }) => name)
                    .join(', ');
            case ProblemCode.DetailsMissing:
                return [
                    ...new Set(
                        wrongFieldsOf(problem).map(({ name }) =>
                            t(`${fieldKeyOf(name)}.label`, {
                                defaultValue: t('problems.aField'),
                            }),
                        ),
                    ),
                ].join(', ');
            case ProblemCode.StockChanged:
                return problem.values.name;
            case ProblemCode.DishGone:
            case ProblemCode.DishOff:
                return problem.values.dish.name;
            default:
                return '';
        }
    }

    const explain: Refuse = (problem, isUnanswered) => {
        const general = t('access:problems.general');
        toast.warning(
            problem === null
                ? isUnanswered
                    ? t('access:problems.no_answer')
                    : general
                : t(
                      [
                          `problems.${problem.code}`,
                          `access:problems.${problem.code}`,
                      ],
                      {
                          defaultValue: general,
                          names: namesOf(problem),
                          now: stockNowOf(problem),
                      },
                  ),
        );
    };

    async function readAgain(): Promise<void> {
        await Promise.all(
            [CATALOGUE_KEY, ...MEDUSA_KEYS.map((key) => [key])].map(
                (queryKey) => queryClient.invalidateQueries({ queryKey }),
            ),
        );
    }

    async function save(action: ConfirmedAction): Promise<SaveOutcome> {
        const asked = JSON.stringify([action.address, action.body]);
        const { current: before } = unanswered;
        const actionKey =
            before?.asked === asked ? before.key : crypto.randomUUID();
        const outcome = await run({
            actionKey,
            onRefused: explain,
            ...action,
        });
        unanswered.current = null;
        if (!outcome.isDone) {
            const problem = 'problem' in outcome ? outcome.problem : null;
            if ('isUnanswered' in outcome) {
                unanswered.current = { asked, key: actionKey };
                void readAgain();
            } else if (problem?.code === ProblemCode.StockChanged) {
                await readAgain();
            }
            return { isSaved: false, wrong: wrongFieldsOf(problem) };
        }
        await readAgain();
        return { answer: outcome.answer, isSaved: true };
    }

    return { isSaving: isRunning, save };
}
