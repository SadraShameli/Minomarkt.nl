'use client';

import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group';
import { type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { toggleVariants } from '~/components/ui/toggle';
import { cn } from '~/lib/utils';

const ToggleGroupContext = React.createContext<
    VariantProps<typeof toggleVariants>
>({
    size: 'default',
    variant: 'default',
});

function ToggleGroup({
    className,
    variant,
    size,
    children,
    ...props
}: ToggleGroupPrimitive.Props & VariantProps<typeof toggleVariants>) {
    return (
        <ToggleGroupPrimitive
            data-slot="toggle-group"
            className={cn(
                'flex flex-wrap gap-2 data-vertical:flex-col data-vertical:items-start desktop:gap-2.5',
                className,
            )}
            {...props}
        >
            <ToggleGroupContext.Provider value={{ variant, size }}>
                {children}
            </ToggleGroupContext.Provider>
        </ToggleGroupPrimitive>
    );
}

function ToggleGroupItem({ className, ...props }: TogglePrimitive.Props) {
    const { size, variant } = React.useContext(ToggleGroupContext);

    return (
        <TogglePrimitive
            data-slot="toggle-group-item"
            className={cn(toggleVariants({ variant, size }), className)}
            {...props}
        />
    );
}

export { ToggleGroup, ToggleGroupItem };
