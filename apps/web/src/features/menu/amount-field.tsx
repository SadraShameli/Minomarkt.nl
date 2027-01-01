'use client';

import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { inputLook } from '~/components/ui/input-look';
import { cn } from '~/lib/utils';

export const LEAST_PIECES = 1;
export const MOST_PIECES = 99;

interface AmountFieldProps {
    readonly amount: number;
    readonly className?: string;
    readonly label?: string;
    readonly most?: number | undefined;
    readonly name?: string;
    readonly onChange: (amount: number) => void;
}

const STEP_BUTTON =
    'relative size-[calc(var(--stepper-size,var(--spacing-size-52-60))-8px)] rounded-pill! p-0 text-23-26 leading-none font-semibold after:absolute after:-inset-1 hover:enabled:bg-primary-200 focus-visible:bg-primary-200 focus-visible:outline-offset-0 active:enabled:bg-primary-200 disabled:cursor-not-allowed disabled:opacity-35';

function withinLimits(typed: string, most: number): number {
    const amount = Math.trunc(Number(typed));
    return Number.isFinite(amount)
        ? Math.max(LEAST_PIECES, Math.min(most, amount))
        : LEAST_PIECES;
}

export function AmountField({
    amount,
    className,
    label,
    most = MOST_PIECES,
    name,
    onChange,
}: AmountFieldProps) {
    const t = useTranslations('common.amount');
    const shownLabel = label ?? t('label');
    const [typed, setTyped] = useState<string | null>(null);
    const wanted = useRef(amount);
    const less = useRef<HTMLButtonElement>(null);
    const more = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const { activeElement } = document;
        if (activeElement === less.current && less.current?.disabled) {
            more.current?.focus({ preventScroll: true });
        } else if (activeElement === more.current && more.current?.disabled) {
            less.current?.focus({ preventScroll: true });
        }
    }, [amount, most]);

    useLayoutEffect(() => {
        wanted.current = amount;
    }, [amount]);

    function change(next: number): void {
        setTyped(null);
        if (next !== wanted.current) {
            wanted.current = next;
            onChange(next);
        }
    }

    function keepTyped(): void {
        if (typed !== null) {
            change(withinLimits(typed, most));
        }
    }

    function step(by: number): void {
        const from =
            typed === null ? wanted.current : withinLimits(typed, most);
        change(withinLimits(String(from + by), most));
    }

    function keepOnEnter({ key }: KeyboardEvent): void {
        if (key === 'Enter') {
            keepTyped();
        }
    }

    return (
        <ButtonGroup
            aria-label={shownLabel}
            className={cn(
                'h-(--stepper-size,var(--spacing-size-52-60)) flex-none items-center rounded-pill bg-primary-100 px-1 has-[input:focus-visible]:field-focus has-[input:focus-visible]:inset-ring-2 has-[input:focus-visible]:inset-ring-primary-700',
                className,
            )}
        >
            <Button
                aria-label={t('less')}
                className={STEP_BUTTON}
                disabled={amount <= LEAST_PIECES}
                onClick={() => {
                    step(-1);
                }}
                ref={less}
                variant="ghost"
            >
                −
            </Button>
            <input
                aria-label={shownLabel}
                autoComplete="off"
                className={cn(
                    inputLook,
                    'h-full w-(--stepper-number,52px) flex-none! [appearance:textfield]! rounded-none border-0 bg-transparent p-0 text-center text-18-20 font-bold tabular-nums outline-none focus-visible:border-0 focus-visible:outline-none desktop:w-[calc(var(--stepper-size,var(--spacing-size-52-60))/2+8px)] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                )}
                data-slot="input"
                dir="auto"
                inputMode="numeric"
                max={most}
                min={LEAST_PIECES}
                name={name}
                onBlur={keepTyped}
                onChange={({ currentTarget }) => {
                    if (currentTarget === document.activeElement) {
                        setTyped(currentTarget.value);
                    } else {
                        change(withinLimits(currentTarget.value, most));
                    }
                }}
                onKeyDown={keepOnEnter}
                type="number"
                value={typed ?? amount}
            />
            <Button
                aria-label={t('more')}
                className={STEP_BUTTON}
                disabled={amount >= most}
                onClick={() => {
                    step(1);
                }}
                ref={more}
                variant="ghost"
            >
                +
            </Button>
        </ButtonGroup>
    );
}
