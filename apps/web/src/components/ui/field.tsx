'use client';

import { Field as FieldPrimitive } from '@base-ui/react/field';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import { Label } from '~/components/ui/label';
import { Separator } from '~/components/ui/separator';
import { cn } from '~/lib/utils';

function FieldSet({ className, ...props }: React.ComponentProps<'fieldset'>) {
    return (
        <fieldset
            data-slot="field-set"
            className={cn('min-w-0', className)}
            {...props}
        />
    );
}

function FieldLegend({
    className,
    variant = 'legend',
    ...props
}: React.ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) {
    return (
        <legend
            data-slot="field-legend"
            data-variant={variant}
            className={cn(
                'data-[variant=label]:mb-1.5 data-[variant=label]:text-16-17 data-[variant=label]:leading-[1.3] data-[variant=label]:font-bold data-[variant=legend]:mb-space-12-14 data-[variant=legend]:text-20-22 data-[variant=legend]:leading-[1.2] data-[variant=legend]:font-extrabold',
                className,
            )}
            {...props}
        />
    );
}

function FieldGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="field-group"
            className={cn(
                'grid w-full grid-cols-1 gap-space-16-20 max-desktop:min-[350px]:has-data-[width=paired]:grid-cols-2 desktop:grid-cols-2 max-desktop:min-[350px]:has-data-[width=paired]:[&>:not([data-width=paired])]:col-span-full',
                className,
            )}
            {...props}
        />
    );
}

function FieldActions({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="field-actions"
            className={cn(
                'col-span-full mt-2 flex flex-col-reverse gap-space-11-12 desktop:flex-row desktop:justify-end desktop:gap-7',
                className,
            )}
            {...props}
        />
    );
}

const fieldVariants = cva('group/field flex min-w-0 text-primary-950', {
    variants: {
        orientation: {
            vertical: 'flex-col',
            horizontal: 'flex-row items-start gap-space-12-14',
        },
        width: {
            half: '',
            paired: 'max-desktop:**:data-[slot=input]:px-3.5 max-desktop:**:data-[slot=input-group-control]:pl-3.5',
            wide: 'desktop:col-span-full',
        },
    },
    defaultVariants: {
        orientation: 'vertical',
        width: 'half',
    },
});

function Field({
    className,
    orientation = 'vertical',
    width = 'half',
    ...props
}: Omit<FieldPrimitive.Root.Props, 'className'> &
    VariantProps<typeof fieldVariants> & { className?: string }) {
    return (
        <FieldPrimitive.Root
            data-slot="field"
            data-orientation={orientation}
            data-width={width}
            className={cn(fieldVariants({ orientation, width }), className)}
            {...props}
        />
    );
}

function FieldContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="field-content"
            className={cn('flex min-w-0 flex-1 flex-col', className)}
            {...props}
        />
    );
}

function FieldLabel({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Label>, 'htmlFor'>) {
    return (
        <FieldPrimitive.Label
            render={
                <Label
                    data-slot="field-label"
                    className={cn(
                        'group-data-[orientation=horizontal]/field:mb-0 group-data-[orientation=horizontal]/field:leading-[1.45] group-data-[orientation=horizontal]/field:font-medium',
                        className,
                    )}
                    {...props}
                />
            }
        />
    );
}

function FieldChoice({
    className,
    children,
    ...props
}: React.ComponentProps<'label'>) {
    return (
        <label
            data-slot="field-choice"
            className={cn(
                'group/field-choice grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-space-12-14 rounded-corner-19-22 border-2 border-transparent bg-primary-100 px-space-16-18 py-space-12-14 leading-[1.35] transition-[background-color,border-color] hover:bg-primary-200 has-focus-visible:field-focus has-data-checked:border-primary-700 has-data-checked:bg-primary-100 has-data-checked:hover:bg-primary-100',
                className,
            )}
            {...props}
        >
            {children}
        </label>
    );
}

function FieldTitle({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="field-title"
            className={cn(
                'flex min-h-9 items-center text-[17px] font-bold wrap-anywhere desktop:text-[20px]',
                className,
            )}
            {...props}
        />
    );
}

function FieldDescription({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <FieldPrimitive.Description
            render={
                <p
                    data-slot="field-description"
                    className={cn(
                        'mt-1.5 text-15-16 leading-[1.35]',
                        className,
                    )}
                    {...props}
                />
            }
        />
    );
}

function FieldSeparator({
    children,
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="field-separator"
            className={cn(
                'col-span-full flex items-center gap-space-12-14 text-15-16 font-bold',
                className,
            )}
            {...props}
        >
            <Separator className="flex-1" />
            {children}
            <Separator className="flex-1" />
        </div>
    );
}

function FieldError({
    className,
    children,
    errors,
    ...props
}: React.ComponentProps<'div'> & {
    errors?: Array<{ message?: string } | undefined>;
}) {
    const messages = [
        ...new Set(errors?.flatMap((error) => error?.message ?? [])),
    ];

    if (!children && messages.length === 0) {
        return null;
    }

    return (
        <FieldPrimitive.Error
            match
            render={
                <div
                    role="alert"
                    data-slot="field-error"
                    className={cn(
                        'mt-1.5 flex gap-2 text-15-16 leading-[1.3] font-bold text-balance text-primary-700',
                        className,
                    )}
                    {...props}
                />
            }
        >
            <span className="grid size-[1.3em] shrink-0 place-items-center rounded-pill bg-primary-700 text-white [&>svg]:size-[0.9em] [&>svg]:[stroke-width:3.2]">
                <Icon name={IconName.Alert} />
            </span>
            {children ?? (
                <span className="grid gap-1">
                    {messages.map((message) => (
                        <span key={message}>{message}</span>
                    ))}
                </span>
            )}
        </FieldPrimitive.Error>
    );
}

export {
    Field,
    FieldActions,
    FieldChoice,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSeparator,
    FieldSet,
    FieldTitle,
};
