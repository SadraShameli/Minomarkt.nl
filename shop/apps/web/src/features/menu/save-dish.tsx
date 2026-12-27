'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { SaveDishInput } from '@minomarkt/shared/shapes/own-dishes';
import { useEffect } from 'react';

import { Icon, IconName } from '~/components/icons';
import {
    MessageSource,
    MessageType,
    replaceMessages,
    showMessage,
} from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Toggle } from '~/components/ui/toggle';
import {
    dishItem,
    measureAddToWishlist,
    measureRemoveFromWishlist,
} from '~/features/measuring';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { DishPhoto } from './dish-photo';
import { PHOTO_SIZES } from './photo-sizes';
import { submitSavedDish } from './save-dish-action';
import { useVisitor, type Visitor } from './visitor';

type SavableDish = Pick<
    DishCard,
    'googleId' | 'id' | 'name' | 'offer' | 'photo' | 'priceCents'
>;

type Keeper = Pick<Visitor, 'keepSavedDishes' | 'reload'>;

const LOG_IN = 'Log in om je verlanglijst te gebruiken.';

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
        text: saved
            ? 'Toegevoegd aan verlanglijst'
            : 'Verwijderd uit verlanglijst',
        ...(saved
            ? {}
            : {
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
    const answer = await answerInTime(() => submitSavedDish(input));
    wishes.waiting -= 1;
    if (typeof answer !== 'string' && !isProblem(answer)) {
        if (wishes.waiting === 0) {
            show(answer.dishIds, keeper);
        }
        confirm(dish, input.saved, formerPlace, keeper);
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
            ? LOG_IN
            : typeof answer === 'string'
              ? answer
              : GENERAL_FAULT,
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
            aria-label={`Bewaar ${dish.name} in verlanglijst`}
            className={cn(
                'absolute top-(--wishlist-gap,10px) right-(--wishlist-gap,10px) z-4 size-(--wishlist-size,44px) bg-white p-0 text-primary-950 after:absolute after:inset-[calc(var(--wishlist-size,44px)/2-22px)] hover:bg-primary-300 focus-visible:bg-primary-300 aria-pressed:bg-white aria-pressed:text-primary-700 aria-pressed:hover:bg-primary-300 aria-pressed:focus-visible:bg-primary-300 large-text:h-(--wishlist-size,44px) large-text:min-h-0 motion-safe:animate-in motion-safe:fade-in [&>svg]:size-1/2 [&>svg]:[stroke-width:2.2] aria-pressed:[&>svg]:fill-current',
                className,
            )}
            onPressedChange={(isPressed) => {
                wish(dish, isPressed, null, visitor);
            }}
            pressed={savedDishIds.includes(dish.id)}
            variant="ghost"
        >
            <Icon name={IconName.Heart} />
        </Toggle>
    );
}
