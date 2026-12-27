'use client';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';

import { Icon, IconName } from '~/components/icons';
import { cn } from '~/lib/utils';

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
    return (
        <CheckboxPrimitive.Root
            data-slot="checkbox"
            className={cn(
                'peer relative -my-px grid size-size-26-28 shrink-0 cursor-pointer place-items-center rounded-[9px] border-2 border-primary-700 bg-white text-white transition-[background-color,border-color] group-hover/field:border-primary-800 after:absolute after:-inset-2.5 focus-visible:field-focus aria-invalid:border-3 aria-invalid:border-primary-700 data-checked:bg-primary-950 data-disabled:cursor-default data-disabled:opacity-45',
                className,
            )}
            {...props}
        >
            <CheckboxPrimitive.Indicator
                data-slot="checkbox-indicator"
                keepMounted
                className="transition-opacity data-unchecked:opacity-0 [&>svg]:size-size-14-16"
            >
                <Icon name={IconName.Check} />
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    );
}

export { Checkbox };
