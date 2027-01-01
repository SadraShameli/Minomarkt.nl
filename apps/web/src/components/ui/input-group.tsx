'use client';

import { Input as InputPrimitive } from '@base-ui/react/input';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { Button } from '~/components/ui/button';
import { fieldHeight, fieldLook } from '~/components/ui/input-look';
import { cn } from '~/lib/utils';

const controlLook =
    'w-full min-w-0 flex-1 appearance-none bg-transparent px-space-16-20 outline-none placeholder:text-primary-950 placeholder:opacity-100';

function InputGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="input-group"
            role="group"
            className={cn(
                'group/input-group relative flex items-center',
                fieldLook,
                fieldHeight,
                'has-[[data-slot=input-group-control]:disabled]:opacity-45 has-[[data-slot=input-group-control]:focus-visible]:field-focus has-[[data-slot=input-group-control][aria-invalid=true]]:border-3 has-[[data-slot=input-group-control][aria-invalid=true]]:border-primary-700 has-[>[data-align^=block]]:h-auto has-[>[data-align^=block]]:flex-col has-[>textarea]:h-auto has-[>[data-align=inline-end]]:[&>input]:pe-space-9-10 has-[>[data-align=inline-start]]:[&>input]:ps-space-9-10',
                className,
            )}
            {...props}
        />
    );
}

const inputGroupAddonVariants = cva(
    "flex shrink-0 cursor-text items-center gap-2 text-16-17 font-bold select-none [&>svg]:pointer-events-none [&>svg:not([class*='size-'])]:size-size-20-22",
    {
        variants: {
            align: {
                'inline-start':
                    'order-first ps-space-14-16 has-[>button]:ps-1.5',
                'inline-end':
                    'order-last pe-space-14-16 has-[>button]:pe-[calc((var(--field-height,var(--spacing-size-52-60))-var(--spacing-touch))/2-2px)]',
                'block-start':
                    'order-first w-full px-space-16-20 pt-space-11-12',
                'block-end': 'order-last w-full px-space-16-20 pb-space-11-12',
            },
        },
        defaultVariants: {
            align: 'inline-start',
        },
    },
);

function InputGroupAddon({
    className,
    align = 'inline-start',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
    return (
        <div
            role="presentation"
            data-slot="input-group-addon"
            data-align={align}
            className={cn(inputGroupAddonVariants({ align }), className)}
            onClick={({ currentTarget, target }) => {
                if (target instanceof Element && target.closest('button')) {
                    return;
                }
                currentTarget.parentElement
                    ?.querySelector<HTMLElement>('input, textarea')
                    ?.focus();
            }}
            {...props}
        />
    );
}

function InputGroupButton({
    className,
    type = 'button',
    variant = 'ghost',
    size = 'sm',
    ...props
}: Omit<React.ComponentProps<typeof Button>, 'size'> & {
    size?: 'icon-xs' | 'sm';
}) {
    return (
        <Button
            type={type}
            variant={variant}
            size={size}
            className={cn(
                size === 'sm' &&
                    'h-touch rounded-corner-11-13 px-space-12-14 text-15-16',
                className,
            )}
            {...props}
        />
    );
}

function InputGroupInput({
    className,
    ...props
}: React.ComponentProps<'input'>) {
    return (
        <InputPrimitive
            data-slot="input-group-control"
            dir="auto"
            className={cn(controlLook, 'h-full', className)}
            {...props}
        />
    );
}

export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput };
