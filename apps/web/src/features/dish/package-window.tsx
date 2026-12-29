'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartPackage } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { ArrowLeft } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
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

import type { MotionStyle } from '~/components/motion/timing';
import { measureTitle } from '~/components/page/title-measure';
import { Button } from '~/components/ui/button';
import {
    conflictNames,
    DishAllergens,
    DishNotices,
    DishPhoto,
    LEAST_PIECES,
    PHOTO_SIZES,
    useIsPriceOfNow,
    usePackageNow,
    useVisitor,
    useWindowDishesNow,
} from '~/features/menu';
import { useOrderActions } from '~/features/menu/order-actions';
import type { Translator } from '~/lib/i18n/translator';
import { holdPress } from '~/lib/press-guard';
import { cn } from '~/lib/utils';

import { ChoiceGroups, firstControl, goToGroup } from './choice-group';
import type { ChoiceState } from './choice-state';
import {
    type ChoiceOff,
    fillPackage,
    firstFaultyStep,
    goToStep,
    itemsToOrder,
    losePackageChoice,
    mostPackages,
    type PackagePart,
    type PackageState,
    type PackageStep,
    partsOf,
    pricePerPackage,
    seenPackage,
    settlePackage,
    startPackage,
    withDishesOf,
    withStepState,
} from './package-state';
import { nameWithPieces, PackageRest, PackageSteps } from './package-steps';
import { ClosedFoot, WindowFoot } from './window-foot';
import {
    OrderWindowHead,
    OrderWindowLayout,
    OrderWindowTitle,
    WindowSide,
} from './window-layout';
import { askWindowAgain, packageWindow } from './window-queries';
import type { PackageForWindow } from './window-shapes';

export interface RefusedPackage {
    readonly lostGroupId: Id | null;
    readonly off: readonly ChoiceOff[];
    readonly pieces: number;
    readonly state: PackageState;
}

interface PackageWindowProps extends PackageForWindow {
    readonly again?: RefusedPackage | undefined;
    readonly change?: CartPackage | undefined;
    readonly onDone: () => void;
    readonly onRefused: (refused: RefusedPackage) => void;
    readonly picture?: ReactNode | undefined;
    readonly startAt: RefObject<HTMLElement | null>;
}

interface StepPartProps {
    readonly avoidedIds: readonly Id[];
    readonly isBackward: boolean;
    readonly onChange: (state: ChoiceState) => void;
    readonly step: PackageStep;
}

const STEP_TITLE = 'h3[tabindex]';

function StepPart({ avoidedIds, isBackward, onChange, step }: StepPartProps) {
    const { dish, item, state } = step;
    const letters: MotionStyle = {
        '--longest-word': String(
            measureTitle(dish.name).longestWord + `${item.pieces}× `.length,
        ),
    };

    return (
        <section
            aria-label={dish.name}
            className={cn(
                'animate-in duration-450 ease-soft fade-in',
                isBackward
                    ? 'slide-in-from-left-9 rtl:slide-in-from-right-9'
                    : 'slide-in-from-right-9 rtl:slide-in-from-left-9',
            )}
        >
            <OrderWindowHead className="[--head-gap:14px] [--head-photo:0px] [--title-room:100cqi] max-desktop:relative max-desktop:min-h-0 max-desktop:pe-(--window-pad) max-desktop:pt-4 max-desktop:pb-3.5 max-desktop:after:content-none desktop:grid-cols-[var(--head-photo)_minmax(0,1fr)] desktop:gap-(--head-gap) desktop:[--head-gap:24px] desktop:[--head-photo:150px] desktop:[--title-room:calc(100cqi-var(--head-photo)-var(--head-gap))] low:[--head-gap:18px] low:[--head-photo:104px] narrow:[--head-gap:16px] narrow:[--head-photo:96px]">
                <DishPhoto
                    className="rounded-corner-24-28 max-desktop:hidden"
                    photo={dish.photo}
                    sizes={PHOTO_SIZES.packageWindowSmall}
                />
                <h3
                    className="fit-words leading-none font-extrabold tracking-[-0.03em] wrap-break-word outline-none [--fit-room:var(--title-room)] [--fit-size:24px] desktop:leading-[0.96] desktop:[--fit-size:var(--text-30-36)] narrow:[--fit-size:28px]"
                    style={letters}
                    tabIndex={-1}
                >
                    {nameWithPieces(step)}
                </h3>
            </OrderWindowHead>
            <div className="grid justify-items-start gap-space-12-14">
                <DishNotices dish={dish} />
                <DishAllergens dish={dish} />
            </div>
            <ChoiceGroups
                avoidedIds={avoidedIds}
                className="mt-4 desktop:mt-5"
                dish={dish}
                onChange={onChange}
                state={state}
            />
        </section>
    );
}

function taskOf(
    isChange: boolean,
    steps: number,
    t: Translator<'common'>,
): string {
    if (isChange) {
        return t('window.change');
    }
    return t(steps === 1 ? 'window.choose' : 'window.choosePerDish');
}

export function PackageWindow({
    again,
    change,
    dishes: shownDishes,
    maxItems,
    maxPerDish,
    offered: shown,
    onDone,
    onRefused,
    picture,
    startAt: startAtRef,
}: PackageWindowProps) {
    const t = useTranslations('common');
    const locale = useLocale();
    const { addPackage, changePackage, piecesPerDish } = useOrderActions();
    const { allergens, conflictsOf, mayOrder, reload } = useVisitor();
    const avoidedIds = allergens.map(({ id }) => id);
    const dishes = useWindowDishesNow(shownDishes);
    const offered = usePackageNow(shown);
    const parts = partsOf(offered, dishes);
    const [start] = useState(
        () =>
            again ??
            (change
                ? fillPackage(parts, change, avoidedIds)
                : {
                      lostGroupId: null,
                      state: startPackage(parts, avoidedIds),
                  }),
    );
    const [kept, setKept] = useState(start.state);
    const [off] = useState(again?.off ?? []);
    const [isBackward, setIsBackward] = useState(false);
    const [pieces, setPieces] = useState(
        (again ?? change)?.pieces ?? LEAST_PIECES,
    );
    const isSent = useRef(false);
    const form = useRef<HTMLFormElement>(null);
    const state = settlePackage(withDishesOf(kept, parts), off, avoidedIds);
    const { current, steps } = state;
    const step = steps[current];
    const isLast = current >= steps.length - 1;
    const { lostGroupId } = start;
    const isPriceOfNow = useIsPriceOfNow(offered.id);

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

    function show(next: PackageState, groupId: Id | null): void {
        const hasMoved = next.current !== current;
        flushSync(() => {
            setIsBackward(next.current < current);
            setKept(next);
        });
        const title =
            form.current?.querySelector<HTMLElement>(STEP_TITLE) ?? null;
        if (hasMoved) {
            for (
                let box = title?.parentElement ?? null;
                box !== null && box !== form.current;
                box = box.parentElement
            ) {
                box.scrollTop = 0;
            }
        }
        if (groupId !== null) {
            goToGroup(form.current, groupId);
        } else if (hasMoved) {
            title?.focus({ preventScroll: true });
        }
    }

    function moveTo(index: number): void {
        if (index !== current) {
            const next = goToStep(state, index, avoidedIds);
            show(next.state, next.groupId);
        }
    }

    function refusedBy(problem: ShopProblem): RefusedPackage {
        if (problem.code !== ProblemCode.ChoiceOff) {
            return { lostGroupId: null, off, pieces, state };
        }
        const { choice, dish, group } = problem.values;
        const refused = { choiceId: choice.id, dishId: dish.id };
        return {
            lostGroupId: group.id,
            off: [...off, refused],
            pieces,
            state: losePackageChoice(
                state,
                { ...refused, groupId: group.id },
                avoidedIds,
            ),
        };
    }

    async function send(): Promise<void> {
        const release = holdPress();
        const items = itemsToOrder(parts, state);
        const seen = seenPackage(offered, parts, state, isPriceOfNow);
        isSent.current = true;
        const answering = change
            ? changePackage({ items, packageKey: change.key, pieces }, seen)
            : addPackage({ items, packageId: offered.id, pieces }, seen);
        onDone();
        release();
        const answer = await answering;
        askWindowAgain(packageWindow(offered.address));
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
        if (isSent.current) {
            return;
        }
        if (!change && !isLast) {
            holdPress()();
            moveTo(current + 1);
            return;
        }
        const faulty = firstFaultyStep(state, steps.length, avoidedIds);
        if (faulty) {
            show(faulty.state, faulty.groupId);
        } else {
            void send();
        }
    }

    function reasonAgainst(): string | null {
        const off = parts.find(({ dish }) =>
            offered.unavailableDishIds.includes(dish.id),
        );
        if (off) {
            return t('window.outOfStock', { dish: off.dish.name });
        }
        const wrong = parts.find(({ dish }) => conflictsOf(dish).length > 0);
        return wrong
            ? t('window.contains', {
                  dish: wrong.dish.name,
                  names: conflictNames(conflictsOf(wrong.dish), locale),
              })
            : null;
    }

    const isDishWithoutStep = ({ item }: PackagePart): boolean =>
        steps.every((other) => other.item.id !== item.id);
    const reason = reasonAgainst();
    const packageCents =
        offered.priceCents === null
            ? null
            : pricePerPackage(offered.priceCents, steps);
    const isOpen =
        (mayOrder || change !== undefined) &&
        offered.available &&
        reason === null;
    const most =
        change?.maximumPieces ??
        mostPackages(parts, {
            maxItems,
            maxPerDish,
            piecesPerDish: piecesPerDish(),
        });
    const orderText = t(isLast ? 'order.action' : 'window.next');
    const submitText = change ? t('window.save') : orderText;

    return (
        <form method="post" noValidate onSubmit={submit} ref={form}>
            <OrderWindowLayout
                alsoFits={steps
                    .filter((other) => other !== step)
                    .map((other) => (
                        <StepPart
                            avoidedIds={avoidedIds}
                            isBackward={false}
                            key={other.item.id}
                            onChange={() => undefined}
                            step={other}
                        />
                    ))}
                foot={
                    isOpen && packageCents !== null ? (
                        <WindowFoot
                            amountLabel={t('amount.ofPackages')}
                            back={
                                current > 0 && (
                                    <Button
                                        aria-label={t('back')}
                                        className="relative size-[calc(var(--stepper-size)-8px)] after:absolute after:-inset-1 [&_svg:not([class*='size-'])]:size-size-22-24"
                                        onClick={() => {
                                            moveTo(current - 1);
                                        }}
                                        size="icon"
                                        variant="dark"
                                    >
                                        <ArrowLeft className="rtl:-scale-x-100" />
                                    </Button>
                                )
                            }
                            most={most}
                            onPieces={setPieces}
                            pieceCents={packageCents}
                            pieces={pieces}
                            submitText={submitText}
                        />
                    ) : (
                        <ClosedFoot reason={reason} totalCents={packageCents} />
                    )
                }
                side={
                    <>
                        <OrderWindowTitle className="max-desktop:sticky max-desktop:top-0 max-desktop:z-2 max-desktop:grid max-desktop:min-h-18 max-desktop:content-center max-desktop:justify-start max-desktop:bg-primary-200 max-desktop:ps-(--window-pad) max-desktop:pe-[66px] max-desktop:pt-3 max-desktop:pb-2 max-desktop:[--fit-room:calc(100vw-118px)] max-desktop:[--fit-size:clamp(20px,6vw,25px)] desktop:[--fit-size:var(--text-30-36)] narrow:[--fit-size:30px]">
                            {offered.name}
                        </OrderWindowTitle>
                        <div className="-mt-px bg-primary-200 px-(--window-pad) pt-px pb-3.5 text-[16px] leading-[1.35] desktop:mt-0 desktop:px-0 desktop:pt-space-12-14 desktop:pb-0 desktop:text-16-18">
                            <div className="flex items-center justify-between gap-3">
                                <p>
                                    {taskOf(
                                        change !== undefined,
                                        steps.length,
                                        t,
                                    )}
                                </p>
                                {picture}
                            </div>
                            <PackageSteps onStep={moveTo} state={state} />
                            <PackageRest
                                parts={parts.filter(isDishWithoutStep)}
                            />
                        </div>
                    </>
                }
                sideKind={WindowSide.Steps}
            >
                {step && (
                    <StepPart
                        avoidedIds={avoidedIds}
                        isBackward={isBackward}
                        key={step.item.id}
                        onChange={(changed) => {
                            setKept(withStepState(state, current, changed));
                        }}
                        step={step}
                    />
                )}
            </OrderWindowLayout>
        </form>
    );
}
