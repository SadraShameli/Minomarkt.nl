'use client';

import dynamic from 'next/dynamic';

import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import { Skeleton } from '~/components/ui/skeleton';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';
import { word } from '~/features/menu-designs/words';

import { BoardPanel } from './board-panel';

const WAITING_CARDS = [1, 2] as const;

function WaitingBoard() {
    return (
        <BoardPanel aria-busy>
            <span className="sr-only noscript:hidden" role="status">
                {word('board_waiting')}
            </span>
            <p className="not-noscript:hidden">
                {word('board_without_scripts')}
            </p>
            <div
                aria-hidden
                className="grid gap-space-16 desktop:grid-cols-2 desktop:pt-13 noscript:hidden"
            >
                {WAITING_CARDS.map((card) => (
                    <div
                        className="grid gap-space-14 rounded-corner-26 bg-primary-100 p-space-16"
                        key={card}
                    >
                        <Skeleton className="h-11 w-[55%] rounded-corner-12" />
                        <Skeleton className="aspect-video rounded-corner-12" />
                        <Skeleton className="h-size-48 w-size-170 rounded-pill" />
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
    return (
        <BoardPanel>
            <Empty className="bg-primary-200" role="alert">
                <BoardNotice>{word('board_failed')}</BoardNotice>
                <EmptyContent>
                    <Button
                        onClick={() => window.location.reload()}
                        variant="dark"
                    >
                        {word('download_retry')}
                    </Button>
                </EmptyContent>
            </Empty>
        </BoardPanel>
    );
}

export function NoDesigns() {
    return (
        <BoardPanel>
            <Empty className="bg-primary-200">
                <BoardNotice>{word('board_empty')}</BoardNotice>
            </Empty>
        </BoardPanel>
    );
}

export function BoardPage({ loaded }: { readonly loaded: LoadedDesigns }) {
    return <WholeBoard loaded={loaded} />;
}
