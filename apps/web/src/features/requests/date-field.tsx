'use client';

import { Popover } from '@base-ui/react/popover';
import { dayOfTyped, firstRequestDay } from '@minomarkt/shared/request-days';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { format, parseISO } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { type ComponentProps, useRef, useState } from 'react';

import { Input } from '~/components/ui/input';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { cn } from '~/lib/utils';

import { isQuietFocus } from './quiet-focus';

const calendar = onDemand(() => import('~/components/ui/calendar'));

const popoverStyle =
    'origin-(--transform-origin) rounded-corner-24-28 bg-popover text-16-17 font-medium text-popover-foreground shadow-popover outline-none transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0';

const GAP = 8;
const EDGE = 12;

export interface DateFieldProps extends Omit<
    ComponentProps<typeof Input>,
    'onChange' | 'value'
> {
    readonly label: string;
    readonly onChange: (typed: string) => void;
    readonly value: string;
}

function dateOf(day: Day): Date {
    return parseISO(day);
}

function shownDay(typed: string, first: Day): Day {
    const day = dayOfTyped(typed);
    return day !== null && day >= first ? day : first;
}

export function DateField({
    label,
    onChange,
    value,
    ...input
}: DateFieldProps) {
    const field = useRef<HTMLInputElement>(null);
    const popup = useRef<HTMLDivElement>(null);
    const isReturning = useRef(false);
    const [first, setFirst] = useState<Day | null>(null);
    const [month, setMonth] = useState<Date>();
    const [isOpen, setIsOpen] = useState(false);
    const typedDay = dayOfTyped(value);
    const late = useLatePart(calendar, true);

    function open(): void {
        const firstDay = firstRequestDay();
        setFirst(firstDay);
        if (!isOpen) {
            setMonth(dateOf(shownDay(value, firstDay)));
            setIsOpen(true);
        }
    }

    function type(typed: string): void {
        onChange(typed);
        if (first !== null && dayOfTyped(typed) !== null) {
            setMonth(dateOf(shownDay(typed, first)));
        }
    }

    function closeToField(): void {
        isReturning.current = true;
        field.current?.focus({ preventScroll: true });
        isReturning.current = false;
        setIsOpen(false);
    }

    function choose(date: Date): void {
        onChange(format(date, 'dd/MM/yyyy'));
        closeToField();
    }

    function enterCalendar(): void {
        open();
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                popup.current
                    ?.querySelector<HTMLElement>(
                        ':scope td button[tabindex="0"]',
                    )
                    ?.focus({ preventScroll: true });
            });
        });
    }

    function holds(target: EventTarget | null): boolean {
        return (
            target instanceof Node &&
            (field.current?.contains(target) === true ||
                popup.current?.contains(target) === true)
        );
    }

    return (
        <Popover.Root
            onOpenChange={(next, { event, reason }) => {
                if (next) {
                    return;
                }
                if (reason === 'escape-key') {
                    closeToField();
                } else if (!holds(event.target)) {
                    setIsOpen(false);
                }
            }}
            open={isOpen && late !== null}
        >
            <div className="relative">
                <Input
                    {...input}
                    aria-haspopup="dialog"
                    autoComplete="off"
                    className="cursor-pointer pe-space-43-52 max-desktop:pe-10!"
                    onBlur={(event) => {
                        input.onBlur?.(event);
                        if (
                            event.relatedTarget !== null &&
                            !holds(event.relatedTarget)
                        ) {
                            setIsOpen(false);
                        }
                    }}
                    onChange={(event) => {
                        type(event.target.value);
                    }}
                    onClick={open}
                    onFocus={(event) => {
                        if (
                            !isReturning.current &&
                            !isQuietFocus(event.currentTarget)
                        ) {
                            open();
                        }
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowDown') {
                            event.preventDefault();
                            enterCalendar();
                        } else if (event.key === 'Tab') {
                            setIsOpen(false);
                        }
                    }}
                    ref={(element: HTMLInputElement | null) => {
                        field.current = element;
                        if (element) {
                            element.inputMode = 'none';
                        }
                        if (typeof input.ref === 'function') {
                            input.ref(element);
                        }
                    }}
                    type="text"
                    value={value}
                />
                <CalendarIcon className="pointer-events-none absolute end-3 top-[calc((var(--field-height,var(--spacing-size-52-60))-var(--spacing-size-20-22))/2)] size-size-20-22 desktop:end-space-16-18" />
            </div>
            <Popover.Portal>
                <Popover.Positioner
                    align="start"
                    anchor={field}
                    className="isolate z-50"
                    collisionPadding={EDGE}
                    side="bottom"
                    sideOffset={({ side }) => {
                        const box = field.current;
                        const labelTop =
                            box?.labels?.[0]?.getBoundingClientRect().top;
                        return side === 'top' && box && labelTop !== undefined
                            ? box.getBoundingClientRect().top - labelTop + GAP
                            : GAP;
                    }}
                >
                    <Popover.Popup
                        aria-label={label}
                        className={cn(
                            popoverStyle,
                            'overflow-hidden overscroll-contain',
                        )}
                        finalFocus={false}
                        initialFocus={false}
                        ref={popup}
                    >
                        {first !== null && late && (
                            <late.Calendar
                                {...(month && { month })}
                                disabled={{ before: dateOf(first) }}
                                mode="single"
                                onDayClick={(date, { disabled }) => {
                                    if (!disabled) {
                                        choose(date);
                                    }
                                }}
                                onMonthChange={setMonth}
                                selected={
                                    typedDay === null
                                        ? undefined
                                        : dateOf(typedDay)
                                }
                                startMonth={dateOf(first)}
                            />
                        )}
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
