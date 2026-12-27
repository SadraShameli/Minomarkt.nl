import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { cn } from '~/lib/utils';

function Breadcrumb({ className, ...props }: React.ComponentProps<'nav'>) {
    const t = useTranslations('common');

    return (
        <nav
            aria-label={t('trail')}
            data-slot="breadcrumb"
            className={cn(
                'text-[14px] font-bold desktop:text-[16px]',
                className,
            )}
            {...props}
        />
    );
}

function BreadcrumbList({ className, ...props }: React.ComponentProps<'ol'>) {
    return (
        <ol
            data-slot="breadcrumb-list"
            className={cn(
                'flex flex-wrap gap-x-space-9-10 wrap-break-word',
                className,
            )}
            {...props}
        />
    );
}

function BreadcrumbItem({ className, ...props }: React.ComponentProps<'li'>) {
    return (
        <li
            data-slot="breadcrumb-item"
            className={cn(
                "flex items-center gap-space-9-10 not-last:after:content-['/'_/_'']",
                className,
            )}
            {...props}
        />
    );
}

function BreadcrumbLink({
    children,
    className,
    render,
    ...props
}: useRender.ComponentProps<'a'>) {
    return useRender({
        defaultTagName: 'a',
        props: mergeProps<'a'>(
            {
                className: cn(
                    'tap-target flex min-h-8 items-center',
                    className,
                ),
                children: <span className="link-line">{children}</span>,
            },
            props,
        ),
        render,
        state: {
            slot: 'breadcrumb-link',
        },
    });
}

function BreadcrumbPage({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="breadcrumb-page"
            aria-current="page"
            className={cn('flex min-h-8 items-center', className)}
            {...props}
        />
    );
}

export {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbPage,
};
