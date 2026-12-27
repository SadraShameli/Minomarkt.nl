import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { Separator } from '~/components/ui/separator';
import { cn } from '~/lib/utils';

function ItemGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            role="list"
            data-slot="item-group"
            className={cn('flex w-full flex-col gap-space-9-10', className)}
            {...props}
        />
    );
}

function ItemSeparator({
    className,
    ...props
}: React.ComponentProps<typeof Separator>) {
    return (
        <Separator
            data-slot="item-separator"
            orientation="horizontal"
            className={className}
            {...props}
        />
    );
}

const itemVariants = cva(
    'group/item flex w-full flex-wrap items-center gap-space-12-14 rounded-corner-19-22 text-primary-950 transition-[background-color]',
    {
        variants: {
            variant: {
                default: '[a]:hover:bg-primary-100',
                outline: 'border-2 border-primary-200 [a]:hover:bg-primary-100',
                muted: 'bg-primary-100 [a]:hover:bg-primary-200',
                white: 'bg-white [a]:hover:bg-primary-200',
            },
            size: {
                default: 'px-space-16-18 py-space-12-14',
                sm: 'min-h-touch px-space-12-14 py-2',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Item({
    className,
    variant = 'default',
    size = 'default',
    render,
    ...props
}: useRender.ComponentProps<'div'> & VariantProps<typeof itemVariants>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(itemVariants({ variant, size, className })),
            },
            props,
        ),
        render,
        state: {
            slot: 'item',
            variant,
            size,
        },
    });
}

const itemMediaVariants = cva(
    'flex shrink-0 items-center justify-center [&_svg]:pointer-events-none',
    {
        variants: {
            variant: {
                default: '',
                icon: 'size-10 rounded-pill bg-primary-950 text-white [&_svg]:size-size-20-22',
                image: 'size-size-58-68 overflow-clip rounded-corner-14-16 group-data-[size=sm]/item:size-size-44-52 group-data-[size=sm]/item:rounded-corner-12-14 [&_img]:size-full [&_img]:object-cover',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
);

function ItemMedia({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof itemMediaVariants>) {
    return (
        <div
            data-slot="item-media"
            data-variant={variant}
            className={cn(itemMediaVariants({ variant, className }))}
            {...props}
        />
    );
}

function ItemContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-content"
            className={cn(
                'flex min-w-0 flex-1 flex-col gap-0.5 [&+[data-slot=item-content]]:flex-none',
                className,
            )}
            {...props}
        />
    );
}

function ItemTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-title"
            className={cn(
                'w-fit text-16-18 leading-[1.25] font-bold wrap-anywhere',
                className,
            )}
            {...props}
        />
    );
}

function ItemDescription({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <p
            data-slot="item-description"
            className={cn(
                'text-15-16 leading-[1.35] [&_a:not([data-slot=button])]:link-line-always [&_a:not([data-slot=button])]:font-bold',
                className,
            )}
            {...props}
        />
    );
}

function ItemActions({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-actions"
            className={cn('flex items-center gap-space-9-10', className)}
            {...props}
        />
    );
}

function ItemHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-header"
            className={cn(
                'flex basis-full items-center justify-between gap-2',
                className,
            )}
            {...props}
        />
    );
}

function ItemFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-footer"
            className={cn(
                'flex basis-full items-center justify-between gap-2',
                className,
            )}
            {...props}
        />
    );
}

export {
    Item,
    ItemMedia,
    ItemContent,
    ItemActions,
    ItemGroup,
    ItemSeparator,
    ItemTitle,
    ItemDescription,
    ItemHeader,
    ItemFooter,
};
