import Link from 'next/link';
import type { ComponentProps } from 'react';

import { Icon, IconName } from '~/components/icons';
import { buttonVariants } from '~/components/ui/button';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

export interface PageLink {
    readonly opensNewTab?: boolean;
    readonly title: string;
    readonly url: string;
}

export function linkTarget({ opensNewTab = false, url }: PageLink) {
    return opensNewTab
        ? ({ href: url, rel: 'noopener', target: '_blank' } as const)
        : { href: url };
}

export interface ArrowLinkProps extends Omit<
    ComponentProps<typeof Link>,
    'children' | 'href'
> {
    readonly isBack?: boolean;
    readonly link: PageLink;
}

export function ArrowLink({
    className,
    isBack = false,
    link,
    ...props
}: ArrowLinkProps) {
    return (
        <Link
            className={cn(
                buttonVariants({ size: 'link', variant: 'link' }),
                isBack && '[--arrow-shift:-0.25em]',
                className,
            )}
            {...linkTarget(link)}
            {...props}
        >
            {isBack && <Icon name={IconName.Back} />}
            <span className="link-line">{unbroken(link.title)}</span>
            {!isBack && <Icon name={IconName.Arrow} />}
        </Link>
    );
}
