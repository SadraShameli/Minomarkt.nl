'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type {
    SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    MessageSource,
    MessageType,
    replaceMessages,
    showMessage,
} from '~/components/messages';
import { Toggle } from '~/components/ui/toggle';
import {
    dishItem,
    measureAddToWishlist,
    type MeasuredDish,
    measureRemoveFromWishlist,
} from '~/features/measuring';
import { answered, Refused, Unanswered } from '~/lib/query/answered';
import { queryKeys } from '~/lib/query/query-keys';
import { cn } from '~/lib/utils';

import { submitSavedDish } from './actions';
import { DishPhoto } from './dish-photo';
import { PHOTO_SIZES } from './photo-sizes';
import { useVisitor } from './visitor';
import { savedDishes } from './visitor-query';

type SavableDish = MeasuredDish & Pick<DishCard, 'id' | 'photo'>;

interface Wish extends SaveDishInput {
    readonly dish: SavableDish;
}

const ONE_BY_ONE = { id: 'saved-dishes' } as const;

function withDish(
    dishIds: readonly Id[],
    dishId: Id,
    position: number | null,
): readonly Id[] {
    return dishIds.includes(dishId)
        ? dishIds
        : dishIds.toSpliced(position ?? dishIds.length, 0, dishId);
}

function withWish(
    dishIds: readonly Id[],
    { dishId, position, saved }: SaveDishInput,
): readonly Id[] {
    return saved
        ? withDish(dishIds, dishId, position)
        : dishIds.filter((id) => id !== dishId);
}

function useWish(owner: Id): (wish: Wish) => void {
    const t = useTranslations('common.wishlist');
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const client = useQueryClient();
    const { queryKey } = savedDishes(owner);

    function confirm({ dish, saved }: Wish, formerPlace: number): void {
        const measure = saved
            ? measureAddToWishlist
            : measureRemoveFromWishlist;
        measure(dishItem(dish));
        replaceMessages(MessageSource.SavedDishes, []);
        showMessage({
            kind: MessageType.Success,
            photo: (
                <DishPhoto
                    photo={dish.photo}
                    sizes={PHOTO_SIZES.packageWindowRest}
                />
            ),
            text: t(saved ? 'added' : 'removed'),
            ...(!saved && {
                undo: {
                    key: dish.id,
                    run: () => {
                        mutate({
                            dish,
                            dishId: dish.id,
                            position: formerPlace,
                            saved: true,
                        });
                    },
                },
            }),
        });
    }

    function complain(error: Error): void {
        const code = error instanceof Refused ? error.refusal.code : null;
        const hasEnded = code === ProblemCode.NotAllowed;
        const isOther = code === ProblemCode.ChangedMeanwhile;
        const text = hasEnded
            ? t('signIn')
            : isOther
              ? problems('otherCustomer')
              : error instanceof Unanswered
                ? error.text
                : faults('general');
        showMessage({
            kind: hasEnded ? MessageType.Info : MessageType.Error,
            source: MessageSource.SavedDishes,
            stays: hasEnded,
            text,
        });
        if (hasEnded || isOther || error instanceof Unanswered) {
            void client.invalidateQueries({ queryKey: queryKeys.visitor });
        }
    }

    const { mutate } = useMutation<SavedDishes, Error, Wish, number>({
        mutationFn: ({ dishId, position, saved }: Wish) =>
            answered(() => submitSavedDish({ dishId, position, saved }, owner)),
        mutationKey: queryKey,
        networkMode: 'always',
        onError: (error, wish, formerPlace) => {
            client.setQueryData(
                queryKey,
                (known) =>
                    known &&
                    withWish(known, {
                        dishId: wish.dishId,
                        position: formerPlace ?? null,
                        saved: !wish.saved,
                    }),
            );
            complain(error);
        },
        onMutate: (wish): number => {
            const known = client.getQueryData(queryKey) ?? [];
            client.setQueryData(queryKey, withWish(known, wish));
            return known.indexOf(wish.dishId);
        },
        onSettled: async () => {
            if (client.isMutating({ mutationKey: queryKey }) === 1) {
                await Promise.all([
                    client.invalidateQueries({
                        queryKey: queryKeys.savedLists(owner),
                    }),
                    client.invalidateQueries({
                        queryKey: queryKeys.accountOverviews(owner),
                    }),
                ]);
            }
        },
        onSuccess: ({ dishIds }, wish, formerPlace) => {
            if (client.isMutating({ mutationKey: queryKey }) === 1) {
                client.setQueryData(queryKey, (known) => known && dishIds);
            }
            confirm(wish, formerPlace);
        },
        scope: ONE_BY_ONE,
    });

    return mutate;
}

function SaveToggle({
    className,
    dish,
    isSaved,
    owner,
}: {
    readonly className: string | undefined;
    readonly dish: SavableDish;
    readonly isSaved: boolean;
    readonly owner: Id;
}) {
    const t = useTranslations('common.wishlist');
    const wish = useWish(owner);

    return (
        <Toggle
            aria-label={t('save', { dish: dish.name })}
            className={cn(
                'absolute end-(--wishlist-gap,10px) top-(--wishlist-gap,10px) z-4 size-(--wishlist-size,44px) animate-in bg-white text-primary-950 fade-in after:absolute after:inset-[calc(var(--wishlist-size,44px)/2-22px)] hover:bg-primary-300 focus-visible:bg-primary-300 aria-pressed:bg-white aria-pressed:text-primary-700 aria-pressed:hover:bg-primary-300 aria-pressed:focus-visible:bg-primary-300 large-text:h-(--wishlist-size,44px) large-text:min-h-0 [&>svg]:size-1/2 [&>svg]:[stroke-width:2.2] aria-pressed:[&>svg]:fill-current',
                className,
            )}
            onPressedChange={(isPressed) => {
                wish({
                    dish,
                    dishId: dish.id,
                    position: null,
                    saved: isPressed,
                });
            }}
            pressed={isSaved}
            size="none"
            variant="ghost"
        >
            <Heart />
        </Toggle>
    );
}

export function SaveDish({
    className,
    dish,
}: {
    readonly className?: string;
    readonly dish: SavableDish;
}) {
    const { customerId, savedDishIds } = useVisitor();

    return (
        customerId !== null && (
            <SaveToggle
                className={className}
                dish={dish}
                isSaved={savedDishIds.includes(dish.id)}
                owner={customerId}
            />
        )
    );
}
