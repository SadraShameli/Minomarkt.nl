'use client';

import Link from 'next/link';

import { Icon, IconName } from '~/components/icons';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { useList, WAITING_FADE } from './list';

export interface ListStatusProps {
    readonly className?: string;
    readonly clearLabel?: string;
    readonly count: string;
    readonly isClearShown: boolean;
    readonly url: string;
}

export function ListStatus({
    className,
    clearLabel = 'Wis filters',
    count,
    isClearShown,
    url,
}: ListStatusProps) {
    const { clear, isWaiting, problem } = useList();

    return (
        <div
            className={cn(
                'mt-2 mb-[9px] flex min-h-touch flex-wrap items-center gap-x-space-20 gap-y-1 text-[16px] font-bold desktop:mt-4 desktop:mb-6 desktop:text-[18px]',
                className,
            )}
        >
            <p
                aria-busy={isWaiting && problem === null}
                className={cn(WAITING_FADE, problem !== null && 'text-primary-800')}
                role="status"
            >
                {problem ?? unbroken(count)}
            </p>
            {isClearShown && (
                <Link
                    className="inline-flex min-h-touch items-center gap-[7px] [&>svg]:size-size-18"
                    href={url}
                    onNavigate={(event) => {
                        event.preventDefault();
                        clear(url);
                    }}
                    prefetch={false}
                    scroll={false}
                >
                    <span className="link-line">{clearLabel}</span>
                    <Icon name={IconName.Close} />
                </Link>
            )}
        </div>
    );
}
