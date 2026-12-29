'use client';

import { Popover } from '@base-ui/react/popover';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { format, parseISO } from 'date-fns';
import type { RefObject } from 'react';

import { Calendar } from '~/components/ui/calendar';

const GAP = 8;
const EDGE = 12;

interface DateWindowProps {
    readonly field: RefObject<HTMLInputElement | null>;
    readonly first: Day;
    readonly isOpen: boolean;
    readonly label: string;
    readonly month: Day;
    readonly onChoose: (typed: string) => void;
    readonly onClose: () => void;
    readonly onLeave: (target: EventTarget | null) => void;
    readonly onMonth: (month: Day) => void;
    readonly popup: RefObject<HTMLDivElement | null>;
    readonly selected: Day | null;
}

export function DateWindow({
    field,
    first,
    isOpen,
    label,
    month,
    onChoose,
    onClose,
    onLeave,
    onMonth,
    popup,
    selected,
}: DateWindowProps) {
    return (
        <Popover.Root
            onOpenChange={(next, { event, reason }) => {
                if (next) {
                    return;
                }
                if (reason === 'escape-key') {
                    onClose();
                } else {
                    onLeave(event.target);
                }
            }}
            open={isOpen}
        >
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
                        className="origin-(--transform-origin) overflow-hidden overscroll-contain rounded-corner-24-28 bg-popover text-16-17 font-medium text-popover-foreground shadow-popover transition-opacity duration-200 ease-out outline-none data-ending-style:opacity-0 data-starting-style:opacity-0"
                        finalFocus={false}
                        initialFocus={false}
                        ref={popup}
                    >
                        <Calendar
                            disabled={{ before: parseISO(first) }}
                            mode="single"
                            month={parseISO(month)}
                            onDayClick={(date, { disabled }) => {
                                if (!disabled) {
                                    onChoose(format(date, 'dd/MM/yyyy'));
                                }
                            }}
                            onMonthChange={(shown) => {
                                onMonth(format(shown, 'yyyy-MM-dd'));
                            }}
                            selected={
                                selected === null
                                    ? undefined
                                    : parseISO(selected)
                            }
                            startMonth={parseISO(first)}
                        />
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
