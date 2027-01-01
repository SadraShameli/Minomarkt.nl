'use client';

import { Field as FieldPrimitive } from '@base-ui/react/field';
import { ChevronDownIcon } from 'lucide-react';
import * as React from 'react';

import { fieldHeight, fieldLook } from '~/components/ui/input-look';
import { cn } from '~/lib/utils';

function NativeSelect({
    className,
    defaultValue,
    disabled,
    id,
    name,
    value,
    ...props
}: React.ComponentProps<'select'>) {
    return (
        <div data-slot="native-select-wrapper" className="relative w-full">
            <FieldPrimitive.Control
                defaultValue={defaultValue}
                disabled={disabled}
                id={id}
                name={name}
                value={value}
                render={
                    <select
                        data-slot="native-select"
                        className={cn(
                            fieldLook,
                            fieldHeight,
                            'peer flex cursor-pointer appearance-none items-center ps-space-16-20 pe-space-43-52 supports-[appearance:base-select]:[appearance:base-select] [&::picker-icon]:hidden',
                            '[&::picker(select)]:my-2 [&::picker(select)]:max-h-88 [&::picker(select)]:[appearance:base-select] [&::picker(select)]:rounded-corner-24-28 [&::picker(select)]:border-0 [&::picker(select)]:bg-white [&::picker(select)]:p-space-9-10 [&::picker(select)]:text-16-17 [&::picker(select)]:font-medium [&::picker(select)]:text-primary-950 [&::picker(select)]:shadow-popover',
                            className,
                        )}
                        {...props}
                    />
                }
            />
            <span
                data-slot="native-select-icon"
                className="pointer-events-none absolute end-space-16-18 top-1/2 -translate-y-1/2 transition-[rotate] peer-open:rotate-180 [&>svg]:size-size-20-22"
            >
                <ChevronDownIcon />
            </span>
        </div>
    );
}

function NativeSelectOption({
    className,
    ...props
}: React.ComponentProps<'option'>) {
    return (
        <option
            data-slot="native-select-option"
            className={cn(
                'flex min-h-size-44-48 cursor-pointer items-center rounded-corner-14-16 bg-white px-space-12-14 py-2 text-primary-950 transition-[background-color] not-first:mt-0.5 checked:bg-primary-950 checked:text-white not-checked:hover:bg-primary-100 focus-visible:outline-2 focus-visible:-outline-offset-2 not-checked:focus-visible:bg-primary-100 disabled:not-checked:cursor-default disabled:not-checked:text-primary-400 [&::checkmark]:hidden',
                className,
            )}
            {...props}
        />
    );
}

export { NativeSelect, NativeSelectOption };
