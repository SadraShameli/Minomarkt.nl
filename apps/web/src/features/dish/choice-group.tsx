'use client';

import type { DishWithChoices } from '@minomarkt/shared/choices/check-choices';
import {
    answersOf,
    visibleGroups,
} from '@minomarkt/shared/choices/visible-groups';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    Choice,
    ChoiceGroup as Group,
} from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { cartProblemText } from '~/components/problem-text/cart';
import {
    type ShopWords,
    useShopWords,
} from '~/components/problem-text/shop-words';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import {
    Field,
    FieldError,
    FieldLegend,
    FieldSet,
} from '~/components/ui/field';
import { Label } from '~/components/ui/label';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { conflictTitle } from '~/features/menu';
import { extraAmountText } from '~/lib/extra-amount';
import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

import {
    type ChoiceState,
    conflictsOfChoice,
    pressChoice,
} from './choice-state';

const GROUP_MARK = 'data-choice-group';
const POSSIBLE_CHOICE =
    ':is([role="radio"], [role="checkbox"]):not([data-disabled])';
const SHOWN_AT_FIRST = 8;
const THREE = 3;

const COVERS_TILE =
    'absolute inset-0 my-0 size-full cursor-pointer rounded-[inherit] opacity-0 after:hidden data-disabled:cursor-not-allowed data-disabled:opacity-0';
const TILE =
    'group/choice relative mb-0 flex cursor-pointer bg-primary-100 text-16-18 leading-[1.2] font-bold transition-colors hover:bg-primary-300 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-primary-700 has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950 has-data-disabled:cursor-not-allowed has-data-disabled:bg-transparent has-data-disabled:inset-ring-2 has-data-disabled:inset-ring-primary-300';
const PILL =
    'min-h-size-44-48 items-center gap-2 rounded-corner-21-24 py-1.5 pe-space-16-18 ps-space-11-12';
const BLOCK =
    'min-h-[52px] flex-col justify-center gap-0.5 rounded-[17px] px-3 py-[9px] desktop:min-h-size-58-68 desktop:rounded-corner-19-22 desktop:px-space-16-18 desktop:py-space-11-12';
const BLOCK_IN_ROW =
    'max-navigation:flex-row max-navigation:items-center max-navigation:justify-between';
const SIGN =
    'col-start-1 row-start-1 size-size-18-20 transition-[opacity,scale] duration-250 ease-soft [stroke-width:2.8] motion-reduce:transition-none';

interface ChoiceGroupProps {
    readonly avoidedIds: readonly Id[];
    readonly group: Group;
    readonly onPress: (choiceId: Id) => void;
    readonly state: ChoiceState;
}

interface ChoiceGroupsProps {
    readonly avoidedIds: readonly Id[];
    readonly className?: string;
    readonly dish: DishWithChoices;
    readonly onChange: (state: ChoiceState) => void;
    readonly state: ChoiceState;
}

interface ChoiceTileProps {
    readonly avoidedIds: readonly Id[];
    readonly children: ReactNode;
    readonly choice: Choice;
    readonly isDescribed: boolean;
    readonly isPill: boolean;
}

interface ChoicesProps {
    readonly choices: readonly Choice[];
    readonly chosenIds: readonly Id[];
    readonly className: string;
    readonly renderChoice: (choice: Choice) => ReactNode;
}

function groupIn(within: Element | null, groupId: Id): Element | null {
    return (
        within?.querySelector(
            `[${CSS.escape(GROUP_MARK)}="${CSS.escape(groupId)}"]`,
        ) ?? null
    );
}

export function firstControl(
    within: Element | null,
    groupId: Id,
): HTMLElement | null {
    return (
        groupIn(within, groupId)?.querySelector<HTMLElement>(POSSIBLE_CHOICE) ??
        null
    );
}

export function goToGroup(within: Element | null, groupId: Id): void {
    groupIn(within, groupId)?.scrollIntoView({
        behavior: hasReducedMotion() ? 'instant' : 'smooth',
        block: 'center',
    });
    firstControl(within, groupId)?.focus({ preventScroll: true });
}

function notesOf(
    choice: Choice,
    avoidedIds: readonly Id[],
    t: Translator<'common'>,
    locale: Locale,
): string[] {
    const conflicts = conflictsOfChoice(choice, avoidedIds);
    return [
        choice.text,
        conflicts.length > 0
            ? conflictTitle(
                  conflicts.map(({ name }) => name),
                  t,
                  locale,
              )
            : '',
    ].filter((note) => note !== '');
}

function textOfGroup(
    { id, required, title }: Group,
    { lostGroupIds, problems }: ChoiceState,
    words: ShopWords,
): string | null {
    if (lostGroupIds.includes(id)) {
        return words.common(required ? 'window.lost' : 'window.lostOptional', {
            group: title,
        });
    }
    const wrong = problems.find(({ groupId }) => groupId === id);
    return wrong ? cartProblemText(wrong.problem, words) : null;
}

function ruleOf(
    { kind, maximum, required }: Group,
    choices: readonly Choice[],
    t: Translator<'common'>,
): string {
    const hasLimit =
        kind === ChoiceKind.Multiple && maximum > 0 && maximum < choices.length;
    if (hasLimit) {
        return t(required ? 'window.requiredMost' : 'window.optionalMost', {
            maximum: String(maximum),
        });
    }
    return t(required ? 'window.required' : 'window.optional');
}

function ChoiceTile({
    avoidedIds,
    children,
    choice,
    isDescribed,
    isPill,
}: ChoiceTileProps) {
    const t = useTranslations('common');
    const locale = useLocale();
    const notes = notesOf(choice, avoidedIds, t, locale);

    return (
        <Label
            className={cn(
                TILE,
                isPill ? PILL : BLOCK,
                !isPill && isDescribed && BLOCK_IN_ROW,
                !isPill && notes.length > 0 && 'navigation:justify-start',
            )}
        >
            {isPill && (
                <span aria-hidden className="grid flex-none">
                    <Plus
                        className={cn(
                            SIGN,
                            'group-has-data-checked/choice:scale-40 group-has-data-checked/choice:opacity-0',
                        )}
                    />
                    <Check
                        className={cn(
                            SIGN,
                            'scale-40 opacity-0 group-has-data-checked/choice:scale-100 group-has-data-checked/choice:opacity-100',
                        )}
                    />
                </span>
            )}
            <span className="min-w-0 wrap-break-word">
                {choice.label}
                {notes.map((note) => (
                    <span
                        className="mt-[3px] block text-14-15 leading-[1.25] font-medium"
                        key={note}
                    >
                        {note}
                    </span>
                ))}
            </span>
            {choice.priceCents > 0 && (
                <span className="flex-none text-15-16 font-semibold tabular-nums">
                    {extraAmountText(choice.priceCents, locale)}
                </span>
            )}
            {children}
        </Label>
    );
}

function Choices({
    choices,
    chosenIds,
    className,
    renderChoice,
}: ChoicesProps) {
    const t = useTranslations('common.window');
    const firstIds = choices.slice(0, SHOWN_AT_FIRST).map(({ id }) => id);
    const [openIds, setOpenIds] = useState<readonly Id[]>(firstIds);
    const [isOpen, setIsOpen] = useState(() =>
        chosenIds.some((id) => !firstIds.includes(id)),
    );

    function fold(opens: boolean): void {
        setIsOpen(opens);
        setOpenIds(opens ? openIds : [...firstIds, ...chosenIds]);
    }

    if (choices.length <= SHOWN_AT_FIRST) {
        return <div className={className}>{choices.map(renderChoice)}</div>;
    }

    return (
        <Collapsible onOpenChange={fold} open={isOpen}>
            <div className={className}>
                {choices
                    .filter(({ id }) => openIds.includes(id))
                    .map(renderChoice)}
            </div>
            <CollapsibleContent>
                <div className={cn(className, 'pt-2 desktop:pt-space-9-10')}>
                    {choices
                        .filter(({ id }) => !openIds.includes(id))
                        .map(renderChoice)}
                </div>
            </CollapsibleContent>
            <CollapsibleTrigger className="group/more mt-2 inline-flex min-h-size-44-48 items-center gap-2 font-bold">
                <span className="link-line">
                    {isOpen
                        ? t('fewerChoices')
                        : t('allChoices', { count: choices.length })}
                </span>
                <ChevronDown className="size-size-16-18 [stroke-width:2.8] transition-[rotate] duration-300 ease-soft group-aria-expanded/more:rotate-180 motion-reduce:transition-none" />
            </CollapsibleTrigger>
        </Collapsible>
    );
}

function layoutOf(
    choices: readonly Choice[],
    isPill: boolean,
    isDescribed: boolean,
): string {
    if (isPill) {
        return 'flex flex-wrap gap-2 desktop:gap-space-9-10';
    }
    return cn(
        'grid grid-cols-2 gap-2 desktop:gap-space-9-10 large-text:grid-cols-1',
        isDescribed && 'max-navigation:grid-cols-1',
        choices.length === THREE &&
            (isDescribed
                ? 'navigation:grid-cols-3'
                : 'min-[350px]:grid-cols-3'),
    );
}

function ChoiceGroup({ avoidedIds, group, onPress, state }: ChoiceGroupProps) {
    const words = useShopWords();
    const { common: t, locale } = words;
    const id = useId();
    const choices = group.choices.filter(({ available }) => available);
    const chosenIds = answersOf(state.answers, group.id);
    const isSingle = group.kind === ChoiceKind.Single;
    const isPill = !isSingle || (choices.length === 1 && !group.required);
    const isDescribed =
        isSingle &&
        choices.some(
            (choice) => notesOf(choice, avoidedIds, t, locale).length > 0,
        );
    const text = textOfGroup(group, state, words);
    const layout = layoutOf(choices, isPill, isDescribed);

    const tileOf = (choice: Choice, control: ReactNode): ReactNode => (
        <ChoiceTile
            avoidedIds={avoidedIds}
            choice={choice}
            isDescribed={isDescribed}
            isPill={isPill}
            key={choice.id}
        >
            {control}
        </ChoiceTile>
    );
    const isOff = (choice: Choice): boolean =>
        conflictsOfChoice(choice, avoidedIds).length > 0;

    function releaseOn(
        choiceId: Id,
    ): ComponentProps<typeof RadioGroupItem>['onClick'] {
        return (event) => {
            if (!group.required && chosenIds.includes(choiceId)) {
                event.preventDefault();
                event.preventBaseUIHandler();
                onPress(choiceId);
            }
        };
    }

    const renderCheckbox = (choice: Choice): ReactNode =>
        tileOf(
            choice,
            <Checkbox
                checked={chosenIds.includes(choice.id)}
                className={COVERS_TILE}
                disabled={isOff(choice)}
                onCheckedChange={() => {
                    onPress(choice.id);
                }}
            />,
        );

    return (
        <FieldSet
            aria-describedby={text === null ? undefined : `${id}-error`}
            {...{ [GROUP_MARK]: group.id }}
        >
            <FieldLegend
                className="data-[variant=legend]:mb-[11px] data-[variant=legend]:w-full data-[variant=legend]:text-[21px] data-[variant=legend]:leading-[1.1] data-[variant=legend]:tracking-[-0.02em] desktop:data-[variant=legend]:mb-space-12-14 desktop:data-[variant=legend]:text-23-26"
                id={`${id}-title`}
            >
                <span className="flex items-baseline justify-between gap-space-11-12 large-text:flex-wrap large-text:gap-y-0">
                    <span className="min-w-0 wrap-break-word">
                        {group.title}
                    </span>{' '}
                    <span className="flex-none text-15-16 font-semibold tracking-normal">
                        {ruleOf(group, choices, t)}
                    </span>
                </span>
            </FieldLegend>
            {group.helpText !== '' && (
                <p className="mb-space-12-14">{group.helpText}</p>
            )}
            {isSingle ? (
                <RadioGroup
                    aria-labelledby={`${id}-title`}
                    aria-required={group.required}
                    className={layout}
                    onValueChange={onPress}
                    value={chosenIds[0] ?? null}
                >
                    {choices.map((choice) =>
                        tileOf(
                            choice,
                            <RadioGroupItem
                                className={COVERS_TILE}
                                disabled={isOff(choice)}
                                onClick={releaseOn(choice.id)}
                                value={choice.id}
                            />,
                        ),
                    )}
                </RadioGroup>
            ) : (
                <Choices
                    choices={choices}
                    chosenIds={chosenIds}
                    className={layout}
                    renderChoice={renderCheckbox}
                />
            )}
            <Field>
                <FieldError
                    className="mt-space-11-12 w-fit items-center gap-space-9-10 rounded-corner-19-22 bg-primary-700 py-space-9-10 ps-space-11-12 pe-space-16-18 leading-[1.25] text-white [&>span]:first:border-2 [&>span]:first:border-current"
                    id={`${id}-error`}
                >
                    {text}
                </FieldError>
            </Field>
        </FieldSet>
    );
}

export function ChoiceGroups({
    avoidedIds,
    className,
    dish,
    onChange,
    state,
}: ChoiceGroupsProps) {
    const groups = visibleGroups(dish.choiceGroups, state.answers);
    if (groups.length === 0) {
        return null;
    }

    return (
        <div
            className={cn(
                'mt-4 grid grid-cols-1 gap-[23px] desktop:mt-space-23-28 desktop:gap-space-30-36',
                className,
            )}
        >
            {groups.map((group) => (
                <ChoiceGroup
                    avoidedIds={avoidedIds}
                    group={group}
                    key={group.id}
                    onPress={(choiceId) => {
                        onChange(
                            pressChoice(
                                dish,
                                state,
                                group,
                                choiceId,
                                avoidedIds,
                            ),
                        );
                    }}
                    state={state}
                />
            ))}
        </div>
    );
}
