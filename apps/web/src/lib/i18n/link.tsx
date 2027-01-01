'use client';

import {
    hasLanguage,
    localizedPath,
    splitLocale,
} from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import NextLink from 'next/link';
import { type ComponentProps, useEffect, useRef, useState } from 'react';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { askBeforeLeaving } from '~/lib/leaving';
import { useMove } from '~/lib/moving';
import { isUnder } from '~/lib/paths';
import { folders } from '~/lib/routes';

import { opensOwnDocument } from './own-document';
import { useRouter } from './use-navigation';

type NextLinkProps = ComponentProps<typeof NextLink>;

interface LinkProps extends Omit<NextLinkProps, 'locale' | 'prefetch'> {
    readonly prefetch?: NextLinkProps['prefetch'] | undefined;
}

const REST_MS = 80;

const OF_ONE_VISITOR = [
    folders.account,
    folders.cart,
    folders.checkout,
    folders.newsletter,
    folders.ownData,
    folders.shopMailbox,
    folders.stockAlert,
    folders.stopMessages,
    USUAL_ADDRESSES.welcome,
] as const;

export function mayLoadAhead({
    href,
    target = '_self',
}: Pick<LinkProps, 'href' | 'target'>): boolean {
    if (
        typeof href !== 'string' ||
        !href.startsWith('/') ||
        href.includes('?') ||
        !hasLanguage(href) ||
        target !== '_self'
    ) {
        return false;
    }
    const [path = ''] = splitLocale(href).pathname.split('#', 1);
    return OF_ONE_VISITOR.every((folder) => !isUnder(path, folder));
}

export function Link({
    href,
    onBlur,
    onClick,
    onFocus,
    onNavigate,
    onPointerEnter,
    onPointerLeave,
    prefetch,
    replace = false,
    scroll = true,
    ...props
}: LinkProps) {
    const [isRested, setIsRested] = useState(false);
    const rest = useRef<number>(undefined);
    const locale = useLocale();
    const move = useMove();
    const router = useRouter();
    const address =
        typeof href === 'string' ? localizedPath(href, locale) : href;

    const reach = (): void => {
        window.clearTimeout(rest.current);
        rest.current = window.setTimeout(() => {
            setIsRested(
                typeof address !== 'string' || !opensOwnDocument(address),
            );
        }, REST_MS);
    };
    const leave = (): void => {
        window.clearTimeout(rest.current);
        setIsRested(false);
    };
    useEffect(() => () => window.clearTimeout(rest.current), []);

    return (
        <NextLink
            {...props}
            href={address}
            onBlur={(event) => {
                leave();
                onBlur?.(event);
            }}
            onClick={(event) => {
                leave();
                onClick?.(event);
            }}
            onFocus={(event) => {
                reach();
                onFocus?.(event);
            }}
            onNavigate={(event) => {
                const asked = { isStopped: false };
                onNavigate?.({
                    preventDefault: () => {
                        asked.isStopped = true;
                    },
                });
                if (asked.isStopped) {
                    event.preventDefault();
                } else if (typeof address === 'string') {
                    event.preventDefault();
                    askBeforeLeaving(address, () => {
                        move(() => {
                            router[replace ? 'replace' : 'push'](address, {
                                scroll,
                            });
                        });
                    });
                }
            }}
            onPointerEnter={(event) => {
                reach();
                onPointerEnter?.(event);
            }}
            onPointerLeave={(event) => {
                leave();
                onPointerLeave?.(event);
            }}
            prefetch={
                prefetch ??
                (isRested &&
                    (mayLoadAhead({ href, target: props.target }) || null))
            }
            replace={replace}
            scroll={scroll}
        />
    );
}
