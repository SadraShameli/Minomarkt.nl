import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { cn } from '~/lib/utils';

const pageStyle =
    'flex h-11 min-w-11 items-center justify-center rounded-pill px-2 text-[16px] font-bold tabular-nums transition-colors focus-visible:rounded-pill [&[href]:hover]:bg-(--pager-hover,var(--color-primary-200)) max-[349px]:min-w-10 desktop:h-12 desktop:min-w-12 desktop:px-3 desktop:text-[18px]';

const stepStyle =
    'gap-space-9-10 aria-disabled:invisible desktop:px-[18px] [&>svg]:size-5 [&>svg]:flex-none [&>svg]:transition-[translate] [&>svg]:duration-450 [&>svg]:ease-soft rtl:[&>svg]:-scale-x-100';

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
    const t = useTranslations('common');

    return (
        <nav
            aria-label={t('pager.pages')}
            data-slot="pagination"
            className={cn('w-full', className)}
            {...props}
        />
    );
}

function PaginationContent({
    children,
    className,
    ...props
}: React.ComponentProps<'ol'>) {
    return (
        <ol
            data-slot="pagination-content"
            className={cn(
                'relative isolate flex items-center justify-center gap-0.5 [anchor-scope:--page] max-[349px]:-mx-3 max-[349px]:gap-0 desktop:gap-1.5 large-text:mx-0 large-text:flex-wrap',
                className,
            )}
            {...props}
        >
            {children}
            <li
                aria-hidden="true"
                className="absolute top-[anchor(top)] left-[anchor(left)] -z-1 hidden h-[anchor-size(height)] w-[anchor-size(width)] rounded-pill bg-primary-950 transition-[left] duration-450 ease-soft [position-anchor:--page] [position-visibility:anchors-valid] supports-[anchor-scope:--page]:block"
            />
        </ol>
    );
}

function PaginationItem({ ...props }: React.ComponentProps<'li'>) {
    return <li data-slot="pagination-item" {...props} />;
}

function PaginationLink({
    className,
    isActive,
    render,
    ...props
}: useRender.ComponentProps<'a'> & { isActive?: boolean }) {
    return useRender({
        defaultTagName: 'a',
        props: mergeProps<'a'>(
            {
                'aria-current': isActive ? 'page' : undefined,
                className: cn(
                    pageStyle,
                    isActive &&
                        'bg-primary-950 text-white supports-[anchor-scope:--page]:bg-transparent supports-[anchor-scope:--page]:[anchor-name:--page] [&[href]:hover]:bg-primary-950 supports-[anchor-scope:--page]:[&[href]:hover]:bg-transparent',
                    className,
                ),
            },
            props,
        ),
        render,
        state: {
            slot: 'pagination-link',
        },
    });
}

function PaginationPrevious({
    className,
    ...props
}: Omit<React.ComponentProps<typeof PaginationLink>, 'isActive'>) {
    const t = useTranslations('common');

    return (
        <PaginationLink
            aria-label={t('pager.previousPage')}
            rel="prev"
            className={cn(
                stepStyle,
                'motion-safe:hover:[&>svg]:translate-x-[-0.25em] motion-safe:rtl:hover:[&>svg]:translate-x-[0.25em]',
                className,
            )}
            {...props}
        >
            <ArrowLeftIcon />
            <span className="max-desktop:hidden">{t('pager.previous')}</span>
        </PaginationLink>
    );
}

function PaginationNext({
    className,
    ...props
}: Omit<React.ComponentProps<typeof PaginationLink>, 'isActive'>) {
    const t = useTranslations('common');

    return (
        <PaginationLink
            aria-label={t('pager.nextPage')}
            rel="next"
            className={cn(
                stepStyle,
                'motion-safe:hover:[&>svg]:translate-x-[0.25em] motion-safe:rtl:hover:[&>svg]:translate-x-[-0.25em]',
                className,
            )}
            {...props}
        >
            <span className="max-desktop:hidden">{t('pager.next')}</span>
            <ArrowRightIcon />
        </PaginationLink>
    );
}

function PaginationEllipsis({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            aria-hidden="true"
            data-slot="pagination-ellipsis"
            className={cn(
                'flex h-11 min-w-[18px] items-center justify-center text-[16px] font-bold desktop:h-12 desktop:min-w-7 desktop:text-[18px]',
                className,
            )}
            {...props}
        >
            …
        </span>
    );
}

export {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
};
