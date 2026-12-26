import Link from 'next/link';
import type { ComponentProps } from 'react';

import { buttonVariants } from '~/components/ui/button';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { ArrowLink, linkTarget, type PageLink } from './arrow-link';

export interface PageAction extends PageLink {
    readonly isText?: boolean;
}

export const ACTIONS_ROW =
    'flex flex-wrap items-center gap-x-5 gap-y-[11px] desktop:gap-x-7 desktop:gap-y-3';

export function ActionButton({
    className,
    link,
}: {
    readonly className?: string;
    readonly link: PageLink;
}) {
    return (
        <Link
            className={cn(buttonVariants({ variant: 'dark' }), className)}
            data-slot="page-action"
            {...linkTarget(link)}
        >
            {unbroken(link.title)}
        </Link>
    );
}

export interface PageActionsProps extends Omit<
    ComponentProps<'div'>,
    'children'
> {
    readonly actions: readonly PageAction[];
}

export function PageActions({
    actions,
    className,
    ...props
}: PageActionsProps) {
    return (
        actions.length > 0 && (
            <div className={cn(ACTIONS_ROW, className)} {...props}>
                {actions.map((action) =>
                    action.isText ? (
                        <ArrowLink key={action.title} link={action} />
                    ) : (
                        <ActionButton key={action.title} link={action} />
                    ),
                )}
            </div>
        )
    );
}
