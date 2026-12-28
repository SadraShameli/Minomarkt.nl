'use client';

import { priceOfPiece } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartLine } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { useTranslations } from 'next-intl';
import {
    type ReactNode,
    type RefObject,
    type SubmitEvent,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';

import {
    canBeOrdered,
    LEAST_PIECES,
    MOST_PIECES,
    priceNow,
    seenDish,
    useIsPriceOfNow,
    useVisitor,
} from '~/features/menu';
import { useOrderActions } from '~/features/menu/order-actions';
import { holdPress } from '~/lib/press-guard';

import { ChoiceGroups, firstControl, goToGroup } from './choice-group';
import {
    avoidAllergens,
    checkState,
    type ChoiceState,
    chosenAnswers,
    fillChoices,
    firstLostGroup,
    loseChoice,
    seeLostChoices,
    startChoices,
    withoutChoices,
} from './choice-state';
import { ClosedFoot, WindowFoot } from './window-foot';
import { OrderWindowLayout, WindowSide } from './window-layout';
import { askWindowAgain, dishWindow } from './window-queries';
import type { WindowDish } from './window-shapes';

interface DishStart {
    readonly lostGroupId: Id | null;
    readonly state: ChoiceState;
}

export interface RefusedDish extends DishStart {
    readonly offIds: readonly Id[];
    readonly pieces: number;
}

export interface DishFormProps {
    readonly again?: RefusedDish | undefined;
    readonly change?: CartLine | undefined;
    readonly children: ReactNode;
    readonly dish: WindowDish;
    readonly onDone: () => void;
    readonly onRefused: (refused: RefusedDish) => void;
    readonly side: ReactNode;
    readonly startAt: RefObject<HTMLElement | null>;
    readonly startChoiceId?: Id | undefined;
}

function startOf(
    { again, change, dish, startChoiceId }: DishFormProps,
    avoidedIds: readonly Id[],
): DishStart {
    if (again !== undefined) {
        return again;
    }
    if (change === undefined) {
        return {
            lostGroupId: null,
            state: startChoices(dish, avoidedIds, startChoiceId),
        };
    }
    const filled = fillChoices(dish, change.choices, avoidedIds);
    return {
        lostGroupId: firstLostGroup(dish, filled),
        state: seeLostChoices(filled),
    };
}

export function DishForm(props: DishFormProps) {
    const t = useTranslations('common');
    const {
        again,
        change,
        children,
        onDone,
        onRefused,
        side,
        startAt: startAtRef,
    } = props;
    const { addDish, changeDish } = useOrderActions();
    const { allergens, conflictsOf, mayOrder, reload } = useVisitor();
    const avoidedIds = allergens.map(({ id }) => id);
    const [start] = useState(() => startOf(props, avoidedIds));
    const [kept, setKept] = useState(start.state);
    const [offIds] = useState(again?.offIds ?? []);
    const [pieces, setPieces] = useState(
        (again ?? change)?.pieces ?? LEAST_PIECES,
    );
    const isSent = useRef(false);
    const form = useRef<HTMLFormElement>(null);
    const dish = withoutChoices(props.dish, offIds);
    const state = avoidAllergens(dish, kept, avoidedIds);
    const dishCents = priceNow(dish);
    const chosen = chosenAnswers(dish, state);
    const pieceCents =
        dishCents === null
            ? null
            : priceOfPiece({ choices: chosen, dishCents });
    const { lostGroupId } = start;
    const isPriceOfNow = useIsPriceOfNow(dish.id);

    useLayoutEffect(() => {
        startAtRef.current =
            lostGroupId === null
                ? null
                : firstControl(form.current, lostGroupId);
    }, [lostGroupId, startAtRef]);

    useEffect(() => {
        if (lostGroupId !== null) {
            goToGroup(form.current, lostGroupId);
        }
    }, [lostGroupId]);

    function showGroup(next: ChoiceState, groupId: Id): void {
        flushSync(() => {
            setKept(next);
        });
        goToGroup(form.current, groupId);
    }

    function refusedBy(problem: ShopProblem): RefusedDish {
        const refused = { lostGroupId: null, offIds, pieces, state };
        if (problem.code !== ProblemCode.ChoiceOff) {
            return refused;
        }
        const choiceId = problem.values.choice.id;
        const groupId = problem.values.group.id;
        return {
            ...refused,
            lostGroupId: groupId,
            offIds: [...offIds, choiceId],
            state: loseChoice(
                withoutChoices(dish, [choiceId]),
                state,
                { choiceId, groupId },
                avoidedIds,
            ),
        };
    }

    async function send(): Promise<void> {
        const checked = checkState(dish, state, avoidedIds);
        if (checked.wrongGroupId !== null) {
            showGroup(checked.state, checked.wrongGroupId);
            return;
        }
        const release = holdPress();
        const { answers: choices } = state;
        isSent.current = true;
        const answering = change
            ? changeDish(
                  { choices, lineId: change.id, pieces },
                  {
                      choices: chosen,
                      pieceCents: pieceCents ?? change.pieceCents,
                  },
              )
            : addDish(
                  { choices, dishId: dish.id, pieces },
                  seenDish(dish, chosen, isPriceOfNow),
              );
        onDone();
        release();
        const answer = await answering;
        askWindowAgain(dishWindow(dish.address));
        if (!isProblem(answer)) {
            return;
        }
        if (answer.code === ProblemCode.HasYourAllergen) {
            void reload();
        }
        if (answer.code !== ProblemCode.CartAlreadyOrdered) {
            onRefused(refusedBy(answer));
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isSent.current) {
            void send();
        }
    }

    const isOpen =
        (mayOrder || change !== undefined) &&
        canBeOrdered(dish) &&
        conflictsOf(dish).length === 0;
    const most = dish.onePerOrder
        ? LEAST_PIECES
        : (change?.maximumPieces ?? MOST_PIECES);

    const contents = (
        <OrderWindowLayout
            foot={
                isOpen && pieceCents !== null ? (
                    <WindowFoot
                        amountLabel={t('amount.ofDish', { dish: dish.name })}
                        most={most}
                        onPieces={setPieces}
                        pieceCents={pieceCents}
                        pieces={pieces}
                        submitText={t(change ? 'window.save' : 'order.action')}
                    />
                ) : (
                    <ClosedFoot
                        reason={
                            dish.availability === DishAvailability.SoldOut
                                ? t('dish.outOfStock')
                                : null
                        }
                        totalCents={pieceCents}
                    />
                )
            }
            side={side}
            sideKind={WindowSide.Photo}
        >
            {children}
            <ChoiceGroups
                avoidedIds={avoidedIds}
                dish={dish}
                onChange={setKept}
                state={state}
            />
        </OrderWindowLayout>
    );

    return canBeOrdered(dish) ? (
        <form method="post" noValidate onSubmit={submit} ref={form}>
            {contents}
        </form>
    ) : (
        <div className="flex min-h-0 flex-auto flex-col">{contents}</div>
    );
}
