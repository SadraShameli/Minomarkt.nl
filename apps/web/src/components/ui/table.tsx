import * as React from 'react';

import { cn } from '~/lib/utils';

function Table({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'table'> & { variant?: 'default' | 'white' }) {
    return (
        <div
            data-slot="table-container"
            className={cn(
                'w-full overflow-x-auto rounded-corner-24-28 text-primary-950',
                variant === 'white' ? 'bg-white' : 'bg-primary-100',
            )}
        >
            <table
                data-slot="table"
                className={cn(
                    'w-full border-separate border-spacing-0 text-[clamp(14px,3.95vw,15.5px)] tabular-nums max-desktop:table-fixed desktop:max-[1340px]:text-[16.5px] min-[1341px]:text-[18px] narrow:text-[16px] tablet:table-fixed tablet:text-[15px] large-text:block',
                    className,
                )}
                {...props}
            />
        </div>
    );
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
    return (
        <thead
            data-slot="table-header"
            className={cn(
                'bg-primary-700 text-white large-text:sr-only',
                className,
            )}
            {...props}
        />
    );
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
    return (
        <tbody
            data-slot="table-body"
            className={cn('large-text:block', className)}
            {...props}
        />
    );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
    return (
        <tfoot
            data-slot="table-footer"
            className={cn(
                'bg-primary-200 *:*:font-bold large-text:block',
                className,
            )}
            {...props}
        />
    );
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
    return (
        <tr
            data-slot="table-row"
            className={cn(
                'aria-[current=date]:bg-primary-200 aria-[current=date]:*:font-bold large-text:block large-text:py-2.5',
                className,
            )}
            {...props}
        />
    );
}

const cellLook =
    'h-13 p-1.5 text-left align-middle leading-[1.2] first:pl-4 last:pr-[11px] last:pl-3.5 max-desktop:first:w-[34%] max-desktop:first:pr-0 desktop:h-14.5 desktop:px-2.5 desktop:py-0 desktop:first:pl-6.5 desktop:last:pr-5.5 narrow:first:pl-4.5 narrow:last:pr-3 tablet:px-1.5 tablet:first:w-[36%] tablet:first:pr-0 low:h-11 lowest:h-10 lowest:narrow:h-11.5 large-text:block large-text:h-auto large-text:w-auto large-text:px-4 large-text:py-1';

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
    return (
        <th
            data-slot="table-head"
            className={cn(cellLook, 'font-bold', className)}
            {...props}
        />
    );
}

function TableCell({
    className,
    label,
    children,
    ...props
}: React.ComponentProps<'td'> & { label?: string }) {
    return (
        <td
            data-slot="table-cell"
            className={cn(cellLook, 'font-medium whitespace-nowrap', className)}
            {...props}
        >
            {label && (
                <span className="hidden font-medium large-text:block">
                    {label}
                </span>
            )}
            {children}
        </td>
    );
}

function TableCaption({
    className,
    ...props
}: React.ComponentProps<'caption'>) {
    return (
        <caption
            data-slot="table-caption"
            className={cn(
                'caption-top px-4 py-space-12-14 text-left text-16-18 font-bold desktop:px-6.5',
                className,
            )}
            {...props}
        />
    );
}

export {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
};
