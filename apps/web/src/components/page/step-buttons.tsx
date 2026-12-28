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
    readonly names: StepNames;
    readonly onNext: () => void;
    readonly onPrevious: () => void;
}

const MIRRORED = 'rtl:-scale-x-100';
const BUTTON =
    'touch-manipulation aria-disabled:bg-(--step-disabled,var(--color-primary-100))';

export function StepButtons({
    children,
    className,
    hasNext,
    hasPrevious,
    names,
    onNext,
    onPrevious,
    ...props
}: StepButtonsProps) {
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
                className={BUTTON}
                onClick={hasPrevious ? onPrevious : undefined}
                size="icon"
                variant="step"
            >
                <ArrowLeft className={MIRRORED} />
            </Button>
            {children}
            <Button
                aria-busy={false}
                aria-disabled={!hasNext}
                aria-label={names.next}
                className={BUTTON}
                onClick={hasNext ? onNext : undefined}
                size="icon"
                variant="step"
            >
                <ArrowRight
                    className={cn('[stroke-width:2.2]', MIRRORED)}
                />
            </Button>
        </div>
    );
}
