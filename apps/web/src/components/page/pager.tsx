'use client';

import { useTranslations } from 'next-intl';

import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from '~/components/ui/pagination';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { useList } from './list';
import { pagerItems, PagerRoom } from './pager-pages';

const ROOMS: Readonly<Record<PagerRoom, string>> = {
    [PagerRoom.Always]: '',
    [PagerRoom.Narrow]: 'desktop:hidden',
    [PagerRoom.Wide]: 'max-desktop:hidden',
};

export interface PagerProps {
    readonly addresses: readonly string[];
    readonly className?: string;
    readonly current: number;
    readonly label: string;
}

function samePage(first: string, second: string): boolean {
    const base = window.location.href;
    return new URL(first, base).href === new URL(second, base).href;
}

export function Pager({ addresses, className, current, label }: PagerProps) {
    const t = useTranslations('common');
    const { asked, turnTo } = useList();
    if (addresses.length < 2) {
        return null;
    }
    const askedPlace =
        asked === null
            ? -1
            : addresses.findIndex((address) => samePage(address, asked));
    const chosen = askedPlace === -1 ? current : askedPlace + 1;

    const linkTo = (page: number) => {
        const address = addresses[page - 1];
        return address === undefined ? (
            <span aria-disabled role="link" />
        ) : (
            <Link
                href={address}
                onNavigate={(event) => {
                    event.preventDefault();
                    turnTo(address);
                }}
                prefetch={false}
                scroll={false}
            />
        );
    };

    return (
        <Pagination
            aria-label={label}
            className={cn('mt-[23px] desktop:mt-12', className)}
        >
            <PaginationContent>
                <PaginationItem>
                    <PaginationPrevious render={linkTo(chosen - 1)} />
                </PaginationItem>
                {pagerItems(current, addresses.length).map(
                    ({ page, room }, place) => (
                        <PaginationItem
                            aria-hidden={page === null || undefined}
                            className={ROOMS[room]}
                            key={page ?? `gap-${place}`}
                        >
                            {page === null ? (
                                <PaginationEllipsis />
                            ) : (
                                <PaginationLink
                                    aria-label={t('pager.page', {
                                        page: String(page),
                                    })}
                                    isActive={page === chosen}
                                    render={linkTo(page)}
                                >
                                    {page}
                                </PaginationLink>
                            )}
                        </PaginationItem>
                    ),
                )}
                <PaginationItem>
                    <PaginationNext render={linkTo(chosen + 1)} />
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
}
