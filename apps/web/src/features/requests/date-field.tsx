'use client';

import { dayOfTyped, firstRequestDay } from '@minomarkt/shared/request-days';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { CalendarIcon } from 'lucide-react';
import { type ComponentProps, useRef, useState } from 'react';

import { Input } from '~/components/ui/input';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { isQuietFocus } from './quiet-focus';

const dateWindow = onDemand(() => import('./date-window'));

export interface DateFieldProps extends Omit<
    ComponentProps<typeof Input>,
    'onChange' | 'value'
> {
    readonly label: string;
    readonly onChange: (typed: string) => void;
    readonly value: string;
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
    const [month, setMonth] = useState<Day | null>(null);
    const [isOpen, setIsOpen] = useState(false);
    const late = useLatePart(dateWindow, true);

    function open(): void {
        const firstDay = firstRequestDay();
        setFirst(firstDay);
        if (!isOpen) {
            setMonth(shownDay(value, firstDay));
            setIsOpen(true);
        }
    }

    function type(typed: string): void {
        onChange(typed);
        if (first !== null && dayOfTyped(typed) !== null) {
            setMonth(shownDay(typed, first));
        }
    }

    function closeToField(): void {
        isReturning.current = true;
        field.current?.focus({ preventScroll: true });
        isReturning.current = false;
        setIsOpen(false);
    }

    function choose(typed: string): void {
        onChange(typed);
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
        <>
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
            {late && first !== null && month !== null && (
                <late.DateWindow
                    field={field}
                    first={first}
                    isOpen={isOpen}
                    label={label}
                    month={month}
                    onChoose={choose}
                    onClose={closeToField}
                    onLeave={(target) => {
                        if (!holds(target)) {
                            setIsOpen(false);
                        }
                    }}
                    onMonth={setMonth}
                    popup={popup}
                    selected={dayOfTyped(value)}
                />
            )}
        </>
    );
}
