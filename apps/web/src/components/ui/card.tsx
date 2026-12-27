import * as React from 'react';

import { cn } from '~/lib/utils';

function Card({
    className,
    size = 'default',
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & {
    size?: 'default' | 'sm';
    variant?: 'default' | 'tint';
}) {
    return (
        <div
            data-slot="card"
            data-size={size}
            data-variant={variant}
            className={cn(
                'group/card flex flex-col gap-space-16-20 rounded-[28px] bg-white px-4 py-5 text-primary-950 data-[size=sm]:gap-space-12-14 data-[size=sm]:rounded-corner-24-28 data-[size=sm]:p-space-16-20 data-[variant=tint]:bg-primary-100 desktop:data-[size=default]:rounded-[36px] desktop:data-[size=default]:p-9',
                className,
            )}
            {...props}
        />
    );
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-header"
            className={cn(
                'grid auto-rows-min items-start gap-x-space-12-14 gap-y-1.5 has-data-[slot=card-action]:grid-cols-[1fr_auto]',
                className,
            )}
            {...props}
        />
    );
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-title"
            className={cn(
                'text-23-26 leading-[1.1] font-extrabold tracking-[-0.02em] text-balance group-data-[size=sm]/card:text-20-22',
                className,
            )}
            {...props}
        />
    );
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-description"
            className={cn('text-pretty', className)}
            {...props}
        />
    );
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-action"
            className={cn(
                'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
                className,
            )}
            {...props}
        />
    );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="card-content" className={className} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-footer"
            className={cn(
                'flex flex-wrap items-center gap-space-12-14',
                className,
            )}
            {...props}
        />
    );
}

export {
    Card,
    CardHeader,
    CardFooter,
    CardTitle,
    CardAction,
    CardDescription,
    CardContent,
};
