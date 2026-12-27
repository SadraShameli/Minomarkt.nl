import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '~/lib/utils';

const alertVariants = cva(
    'group/alert flex w-fit max-w-[min(100%,72ch)] items-center gap-3 rounded-[22px] py-3.5 pr-4 pl-3.5 text-[17px] leading-[1.35] font-medium text-primary-950 desktop:gap-4 desktop:rounded-[24px] desktop:py-4 desktop:pr-5.5 desktop:pl-4 desktop:text-[18px] [&>svg]:size-10 [&>svg]:shrink-0 [&>svg]:self-start [&>svg]:rounded-pill [&>svg]:p-[9px] [&_a:not([data-slot=button])]:font-bold [&_a:not([data-slot=button])]:link-line-always',
    {
        variants: {
            variant: {
                default:
                    'bg-primary-100 [&>svg]:bg-primary-950 [&>svg]:text-white',
                destructive:
                    'bg-primary-200 inset-ring-2 inset-ring-primary-700 [&>svg]:bg-primary-700 [&>svg]:text-white',
                info: 'bg-white inset-ring-2 inset-ring-primary-300 [&>svg]:bg-primary-200 [&>svg]:text-primary-950',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
);

function Alert({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
    return (
        <div
            data-slot="alert"
            role={variant === 'destructive' ? 'alert' : 'status'}
            className={cn(alertVariants({ variant }), className)}
            {...props}
        />
    );
}

function AlertContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-content"
            className={cn(
                'flex min-w-0 flex-1 flex-col gap-1.5 wrap-anywhere',
                className,
            )}
            {...props}
        />
    );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <p
            data-slot="alert-title"
            className={cn('font-bold', className)}
            {...props}
        />
    );
}

function AlertDescription({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-description"
            className={cn('flex flex-col gap-1.5 text-pretty', className)}
            {...props}
        />
    );
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-action"
            className={cn('shrink-0', className)}
            {...props}
        />
    );
}

export { Alert, AlertAction, AlertContent, AlertDescription, AlertTitle };
