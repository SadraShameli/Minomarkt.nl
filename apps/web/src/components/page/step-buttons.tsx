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
const BUTTON =
    'touch-manipulation disabled:bg-(--step-disabled,var(--color-primary-100))';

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
    const look = cn(BUTTON, isVertical && 'rotate-90');

    return (
        <div
            className={cn(
                'flex flex-none gap-space-9-10 noscript:hidden',
                className,
            )}
            {...props}
        >
            <Button
                aria-label={names.previous}
                className={look}
                disabled={!hasPrevious}
                onClick={onPrevious}
                size="icon"
                variant="step"
            >
                <ArrowLeft className={cn(!isVertical && MIRRORED)} />
            </Button>
            {children}
            <Button
                aria-label={names.next}
                className={look}
                disabled={!hasNext}
                onClick={onNext}
                size="icon"
                variant="step"
            >
                <ArrowRight
                    className={cn(
                        '[stroke-width:2.2]',
                        !isVertical && MIRRORED,
                    )}
                />
            </Button>
        </div>
    );
}
