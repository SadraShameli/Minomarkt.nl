import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import type { ComponentProps } from 'react';

interface PlainLinkProps extends ComponentProps<'a'> {
    readonly href: string;
}

export function PlainLink({ children, href, ...props }: PlainLinkProps) {
    return (
        <a {...props} href={localizedPath(href, useLocale())}>
            {children}
        </a>
    );
}
