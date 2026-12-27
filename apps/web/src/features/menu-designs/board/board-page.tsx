'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';

import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import { Skeleton } from '~/components/ui/skeleton';

import { BoardPanel } from './board-panel';
import type { WholeBoardProps } from './whole-board';

const WAITING_CARDS = [1, 2] as const;

function WaitingBoard() {
    const waiting = useTranslations('common')('wait');
    const t = useTranslations('menuBoard');

    return (
        <BoardPanel aria-busy>
            <span className="sr-only noscript:hidden" role="status">
                {waiting}
            </span>
            <p className="not-noscript:hidden">
                {t('withoutScripts')}
            </p>
            <div
                aria-hidden
                className="grid gap-space-14-16 desktop:grid-cols-2 desktop:pt-13 noscript:hidden"
            >
                {WAITING_CARDS.map((card) => (
                    <div
                        className="grid gap-space-12-14 rounded-corner-23-26 bg-primary-100 p-space-14-16"
                        key={card}
                    >
                        <Skeleton className="h-11 w-[55%] rounded-corner-10-12" />
                        <Skeleton className="aspect-video rounded-corner-10-12" />
                        <Skeleton className="h-size-44-48 w-size-146-170 rounded-pill" />
                    </div>
                ))}
            </div>
        </BoardPanel>
    );
}

const WholeBoard = dynamic(
    async () => (await import('./whole-board')).WholeBoard,
    { loading: WaitingBoard, ssr: false },
);

function BoardNotice({ children }: { readonly children: string }) {
    return (
        <EmptyHeader>
            <EmptyTitle>
                <h2>{children}</h2>
            </EmptyTitle>
        </EmptyHeader>
    );
}

export function BoardFault() {
    const t = useTranslations('menuBoard');

    return (
        <BoardPanel>
            <Empty className="bg-primary-200" role="alert">
                <BoardNotice>{t('failed')}</BoardNotice>
                <EmptyContent>
                    <Button
                        onClick={() => window.location.reload()}
                        variant="dark"
                    >
                        {t('download.retry')}
                    </Button>
                </EmptyContent>
            </Empty>
        </BoardPanel>
    );
}

export function NoDesigns() {
    const t = useTranslations('menuBoard');

    return (
        <BoardPanel>
            <Empty className="bg-primary-200">
                <BoardNotice>{t('empty')}</BoardNotice>
            </Empty>
        </BoardPanel>
    );
}

export function BoardPage(props: WholeBoardProps) {
    return <WholeBoard {...props} />;
}
