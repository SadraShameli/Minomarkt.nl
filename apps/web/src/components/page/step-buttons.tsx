import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

export interface StepNames {
    readonly next: string;
    readonly previous: string;
}

export interface StepButtonsProps extends ComponentProps<'div'> {
    readonly hasNext: boolean;
    readonly hasPrevious: boolean;
    readonly isVertical?: boolean;
    readonly names: StepNames;
    readonly onNext: () => void;
    readonly onPrevious: () => void;
}

const MIRRORED = 'rtl:-scale-x-100';
const MIRRORED_ON_A_PHONE = 'phone-upright:rtl:-scale-x-100';
const BUTTON =
    'touch-manipulation aria-disabled:bg-(--step-disabled,var(--color-primary-100))';

export function StepButtons({
    children,
    className,
    hasNext,
    hasPrevious,
    isVertical = false,
    names,
    onNext,
    onPrevious,
    ...props
}: StepButtonsProps) {
    const arrow = isVertical ? MIRRORED_ON_A_PHONE : MIRRORED;
    const look = cn(BUTTON, isVertical && 'rotate-90 phone-upright:rotate-0');

    return (
        <div
            className={cn(
                'flex flex-none gap-space-9-10 noscript:hidden',
                className,
            )}
            {...props}
        >
            <Button
                aria-busy={false}
                aria-disabled={!hasPrevious}
                aria-label={names.previous}
                className={look}
                onClick={hasPrevious ? onPrevious : undefined}
                size="icon"
                variant="step"
            >
                <ArrowLeft className={arrow} />
            </Button>
            {children}
            <Button
                aria-busy={false}
                aria-disabled={!hasNext}
                aria-label={names.next}
                className={look}
                onClick={hasNext ? onNext : undefined}
                size="icon"
                variant="step"
            >
                <ArrowRight
                    className={cn('[stroke-width:2.2]', arrow)}
                />
            </Button>
        </div>
    );
}
