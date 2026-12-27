'use client';

import { priceOfPiece } from '@minomarkt/money';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartLine } from '@minomarkt/shared/shapes/cart';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import {
    type SubmitEvent,
    type ReactNode,
    type RefObject,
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
import { dishWindows } from './window-data';
import { ClosedFoot, WindowFoot } from './window-foot';
import { OrderWindowLayout, WindowSide } from './window-layout';
import type { WindowDish } from './window-shapes';

export interface DishFormProps {
    readonly change?: CartLine | undefined;
    readonly children: ReactNode;
    readonly dish: WindowDish;
    readonly onDone: () => void;
    readonly side: ReactNode;
    readonly startAt: RefObject<HTMLElement | null>;
    readonly startChoiceId?: Id | undefined;
}

interface Start {
    readonly lostGroupId: Id | null;
    readonly state: ChoiceState;
}

function startOf(
    { change, dish, startChoiceId }: DishFormProps,
    avoidedIds: readonly Id[],
): Start {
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
    const { change, children, onDone, side, startAt } = props;
    const { addDish, changeDish } = useOrderActions();
    const { allergens, conflictsOf, mayOrder, reload } = useVisitor();
    const avoidedIds = allergens.map(({ id }) => id);
    const [start] = useState(() => startOf(props, avoidedIds));
    const [kept, setKept] = useState(start.state);
    const [offIds, setOffIds] = useState<readonly Id[]>([]);
    const [pieces, setPieces] = useState(change?.pieces ?? LEAST_PIECES);
    const [isSending, setIsSending] = useState(false);
    const isWaiting = useRef(false);
    const form = useRef<HTMLFormElement>(null);
    const dish = withoutChoices(props.dish, offIds);
    const state = avoidAllergens(dish, kept, avoidedIds);
    const dishCents = priceNow(dish);
    const { lostGroupId } = start;

    useLayoutEffect(() => {
        startAt.current =
            lostGroupId === null
                ? null
                : firstControl(form.current, lostGroupId);
    }, [lostGroupId, startAt]);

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

    function follow(problem: ShopProblem): void {
        dishWindows.forget(dish.address);
        if (problem.code === ProblemCode.HasYourAllergen) {
            void reload();
        }
        if (problem.code === ProblemCode.ChoiceOff) {
            const choiceId = problem.values.choice.id;
            const groupId = problem.values.group.id;
            setOffIds((before) => [...before, choiceId]);
            showGroup(
                loseChoice(
                    withoutChoices(dish, [choiceId]),
                    state,
                    { choiceId, groupId },
                    avoidedIds,
                ),
                groupId,
            );
        }
    }

    async function send(): Promise<void> {
        const checked = checkState(dish, state, avoidedIds);
        if (checked.wrongGroupId !== null) {
            showGroup(checked.state, checked.wrongGroupId);
            return;
        }
        const release = holdPress();
        const choices = state.answers;
        isWaiting.current = true;
        setIsSending(true);
        try {
            const answer = await (change
                ? changeDish({ choices, lineId: change.id, pieces })
                : addDish({ choices, dishId: dish.id, pieces }));
            if (isProblem(answer)) {
                follow(answer);
            } else {
                dishWindows.forget(dish.address);
                onDone();
            }
        } finally {
            isWaiting.current = false;
            setIsSending(false);
            release();
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isWaiting.current) {
            void send();
        }
    }

    const pieceCents =
        dishCents === null
            ? null
            : priceOfPiece({
                  choices: chosenAnswers(dish, state),
                  dishCents,
              });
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
                        amountLabel={`Aantal ${dish.name}`}
                        isSending={isSending}
                        most={most}
                        onPieces={setPieces}
                        pieceCents={pieceCents}
                        pieces={pieces}
                        submitText={change ? 'Opslaan' : 'Bestellen'}
                    />
                ) : (
                    <ClosedFoot
                        reason={
                            dish.availability === DishAvailability.SoldOut
                                ? 'Niet op voorraad'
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
