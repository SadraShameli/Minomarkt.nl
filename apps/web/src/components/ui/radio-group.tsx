'use client';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';

import { cn } from '~/lib/utils';

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
    return (
        <RadioGroupPrimitive
            data-slot="radio-group"
            className={cn('grid w-full gap-space-9-10', className)}
            {...props}
        />
    );
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
    return (
        <RadioPrimitive.Root
            data-slot="radio-group-item"
            className={cn(
                'relative grid size-size-24-26 shrink-0 cursor-pointer place-items-center rounded-pill border-2 border-primary-700 bg-white transition-[border-color] group-hover/field-choice:border-primary-800 after:absolute after:-inset-2.5 not-in-data-[slot=field-choice]:focus-visible:field-focus in-data-[slot=field-choice]:outline-none aria-invalid:border-3 aria-invalid:border-primary-700 data-disabled:cursor-default data-disabled:opacity-45',
                className,
            )}
            {...props}
        >
            <RadioPrimitive.Indicator
                data-slot="radio-group-indicator"
                keepMounted
                className="size-3.5 rounded-pill bg-primary-950 duration-200 ease-soft motion-safe:transition-[scale] data-unchecked:scale-0"
            />
        </RadioPrimitive.Root>
    );
}

export { RadioGroup, RadioGroupItem };
