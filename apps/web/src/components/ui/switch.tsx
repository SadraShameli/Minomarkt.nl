'use client';

import { Switch as SwitchPrimitive } from '@base-ui/react/switch';

import { cn } from '~/lib/utils';

function Switch({
    className,
    variant = 'default',
    ...props
}: SwitchPrimitive.Root.Props & {
    variant?: 'default' | 'outline';
}) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            data-variant={variant}
            className={cn(
                'peer group/switch relative inline-flex shrink-0 cursor-pointer items-center rounded-pill p-1 transition-[background-color,box-shadow] after:absolute after:inset-x-0 after:-inset-y-1.5 data-[variant=default]:h-[calc(var(--spacing-size-28-30)+8px)] data-[variant=default]:w-size-56-64 data-[variant=outline]:h-size-28-32 data-[variant=outline]:w-size-48-56 data-checked:bg-primary-950 data-[variant=default]:data-unchecked:bg-primary-500 data-[variant=outline]:data-unchecked:bg-white data-[variant=outline]:data-unchecked:inset-ring-2 data-[variant=outline]:data-unchecked:inset-ring-primary-700 data-disabled:cursor-default data-disabled:opacity-45',
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className="pointer-events-none block rounded-pill bg-white ease-soft group-data-[variant=default]/switch:size-size-28-30 group-data-[variant=outline]/switch:size-[calc(var(--spacing-size-28-32)-8px)] motion-safe:transition-[translate,scale,background-color] motion-safe:duration-250 group-data-[variant=default]/switch:data-checked:translate-x-[calc((var(--spacing-size-56-64)-var(--spacing-size-28-30)-8px)*var(--forward))] group-data-[variant=outline]/switch:data-checked:translate-x-[calc((var(--spacing-size-48-56)-var(--spacing-size-28-32))*var(--forward))] group-data-[variant=outline]/switch:data-unchecked:scale-75 group-data-[variant=outline]/switch:data-unchecked:bg-primary-700"
            />
        </SwitchPrimitive.Root>
    );
}

export { Switch };
