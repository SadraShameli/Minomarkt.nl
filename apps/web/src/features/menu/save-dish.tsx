'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { SaveDishInput } from '@minomarkt/shared/shapes/own-dishes';
import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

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
    measureRemoveFromWishlist,
} from '~/features/measuring';
import { answerInTime } from '~/lib/answer-in-time';
import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

import { submitSavedDish } from './actions';
import { DishPhoto } from './dish-photo';
import { PHOTO_SIZES } from './photo-sizes';
import { useVisitor, type Visitor } from './visitor';

type SavableDish = Pick<
    DishCard,
    | 'googleId'
    | 'googleName'
    | 'id'
    | 'name'
    | 'offer'
    | 'photo'
    | 'priceCents'
>;

interface Keeper extends Pick<
    Visitor,
    'customerId' | 'keepSavedDishes' | 'reload'
> {
    readonly fault: string;
    readonly otherCustomer: string;
    readonly t: Translator<'common.wishlist'>;
}

const wishes = {
    latest: Promise.resolve(),
    shown: [] as readonly Id[],
    waiting: 0,
};

function withDish(
    dishIds: readonly Id[],
    dishId: Id,
    position: number | null,
): readonly Id[] {
    return dishIds.includes(dishId)
        ? dishIds
        : dishIds.toSpliced(position ?? dishIds.length, 0, dishId);
}

function show(dishIds: readonly Id[], keeper: Keeper): void {
    wishes.shown = dishIds;
    keeper.keepSavedDishes(dishIds);
}

function takeBack(
    { dishId, saved }: SaveDishInput,
    formerPlace: number,
    keeper: Keeper,
): void {
    show(
        saved
            ? wishes.shown.filter((id) => id !== dishId)
            : withDish(wishes.shown, dishId, formerPlace),
        keeper,
    );
}

function confirm(
    dish: SavableDish,
    saved: boolean,
    formerPlace: number,
    keeper: Keeper,
): void {
    const measure = saved ? measureAddToWishlist : measureRemoveFromWishlist;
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
        text: keeper.t(saved ? 'added' : 'removed'),
        ...(!saved && {
            undo: {
                key: dish.id,
                run: () => {
                    wish(dish, true, formerPlace, keeper);
                },
            },
        }),
    });
}

async function send(
    dish: SavableDish,
    input: SaveDishInput,
    formerPlace: number,
    keeper: Keeper,
): Promise<void> {
    const answer = await answerInTime(() =>
        submitSavedDish(input, keeper.customerId),
    );
    wishes.waiting -= 1;
    if (typeof answer !== 'string' && !isProblem(answer)) {
        if (wishes.waiting === 0) {
            show(answer.dishIds, keeper);
        }
        confirm(dish, input.saved, formerPlace, keeper);
        return;
    }
    if (
        typeof answer !== 'string' &&
        answer.code === ProblemCode.ChangedMeanwhile
    ) {
        showMessage({
            kind: MessageType.Error,
            source: MessageSource.SavedDishes,
            text: keeper.otherCustomer,
        });
        await keeper.reload();
        return;
    }
    takeBack(input, formerPlace, keeper);
    const hasEnded =
        typeof answer !== 'string' && answer.code === ProblemCode.NotAllowed;
    showMessage({
        kind: hasEnded ? MessageType.Info : MessageType.Error,
        source: MessageSource.SavedDishes,
        stays: hasEnded,
        text: hasEnded
            ? keeper.t('signIn')
            : typeof answer === 'string'
              ? answer
              : keeper.fault,
    });
    if (hasEnded) {
        await keeper.reload();
    }
}

function wish(
    dish: SavableDish,
    saved: boolean,
    position: number | null,
    keeper: Keeper,
): void {
    const known = wishes.shown;
    const formerPlace = known.indexOf(dish.id);
    show(
        saved
            ? withDish(known, dish.id, position)
            : known.filter((id) => id !== dish.id),
        keeper,
    );
    wishes.waiting += 1;
    wishes.latest = wishes.latest.then(() =>
        send(dish, { dishId: dish.id, position, saved }, formerPlace, keeper),
    );
}

export function SaveDish({
    className,
    dish,
}: {
    readonly className?: string;
    readonly dish: SavableDish;
}) {
    const t = useTranslations('common.wishlist');
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const visitor = useVisitor();
    const { savedDishIds } = visitor;

    useEffect(() => {
        if (wishes.waiting === 0) {
            wishes.shown = savedDishIds;
        }
    }, [savedDishIds]);

    if (!visitor.isSignedIn) {
        return null;
    }

    return (
        <Toggle
            aria-label={t('save', { dish: dish.name })}
            className={cn(
                'absolute end-(--wishlist-gap,10px) top-(--wishlist-gap,10px) z-4 size-(--wishlist-size,44px) bg-white text-primary-950 after:absolute after:inset-[calc(var(--wishlist-size,44px)/2-22px)] hover:bg-primary-300 focus-visible:bg-primary-300 aria-pressed:bg-white aria-pressed:text-primary-700 aria-pressed:hover:bg-primary-300 aria-pressed:focus-visible:bg-primary-300 animate-in fade-in large-text:h-(--wishlist-size,44px) large-text:min-h-0 [&>svg]:size-1/2 [&>svg]:[stroke-width:2.2] aria-pressed:[&>svg]:fill-current',
                className,
            )}
            onPressedChange={(isPressed) => {
                wish(dish, isPressed, null, {
                    ...visitor,
                    fault: faults('general'),
                    otherCustomer: problems('otherCustomer'),
                    t,
                });
            }}
            pressed={savedDishIds.includes(dish.id)}
            size="none"
            variant="ghost"
        >
            <Heart />
        </Toggle>
    );
}
