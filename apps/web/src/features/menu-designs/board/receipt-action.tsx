'use client';

import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { Progress } from '~/components/ui/progress';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import { DownloadPhase, ScreenProgress } from './board-state';
import { downloadTexts, faultText, useBoardWords } from './board-words';

const STATUS =
    'grid min-w-0 gap-0.5 text-15-16 min-[1001px]:mb-2 min-[1001px]:self-stretch';
const STATUS_TITLE = 'text-16-18 font-extrabold';
const BAR =
    'max-[1000px]:col-span-full max-[1000px]:row-start-2 min-[1001px]:mb-space-9-10 min-[1001px]:self-stretch [&_[data-slot=progress-indicator]]:bg-primary-700 motion-safe:[&_[data-slot=progress-indicator]]:duration-500 motion-safe:[&_[data-slot=progress-indicator]]:ease-soft [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-white';

function MainButton({ className, ...props }: ComponentProps<typeof Button>) {
    return (
        <Button
            className={cn(
                'max-[1000px]:h-size-44-52 max-[1000px]:px-space-16-20 min-[1001px]:h-size-46-54 min-[1001px]:w-full',
                className,
            )}
            size="sm"
            variant="dark"
            {...props}
        />
    );
}

function BusyAction() {
    const t = useTranslations('menuBoard.download');
    const { actions, download } = useBoard();
    const steps = [...download.progress.values()];
    const done = steps.filter(
        (step) =>
            step === ScreenProgress.Done || step === ScreenProgress.Failed,
    ).length;

    return (
        <>
            <div className={STATUS} role="status">
                <strong className={STATUS_TITLE}>
                    {t('busy', { count: steps.length, done })}
                </strong>
                <span className="truncate">{download.current?.name}</span>
            </div>
            <Progress
                aria-hidden
                className={BAR}
                max={Math.max(1, steps.length)}
                value={done}
            />
            <MainButton onClick={actions.stop}>
                {t('stop')}
            </MainButton>
        </>
    );
}

function FailedAction() {
    const words = useBoardWords();
    const { t } = words;
    const { actions, download } = useBoard();

    return (
        <>
            <div
                className={cn(STATUS, 'max-[1000px]:col-span-full')}
                role="status"
            >
                <strong className={STATUS_TITLE}>
                    {t('download.failed')}
                </strong>
                {download.faults.map((fault) => (
                    <span key={fault.screens.map(({ id }) => id).join(',')}>
                        {faultText(fault, words)}
                    </span>
                ))}
            </div>
            <MainButton
                className="max-[1000px]:order-1"
                onClick={actions.retry}
            >
                {t('download.retry')}
            </MainButton>
            <Button
                className="justify-self-start text-16-17"
                onClick={actions.clearDownload}
                size="link"
                variant="link"
            >
                <span className="link-line">{t('download.close')}</span>
            </Button>
        </>
    );
}

export function ReceiptExtra({ className }: { readonly className?: string }) {
    const t = useTranslations('menuBoard.receipt');
    const { actions, board } = useBoard();
    const isEmpty = board.chosen.length === 0;
    const run = isEmpty ? actions.repeat : actions.clear;
    if (run === null) {
        return null;
    }

    return (
        <Button
            className={cn('text-16-17', className)}
            onClick={run}
            size="link"
            variant="link"
        >
            <span className="link-line">
                {t(isEmpty ? 'again' : 'clear')}
            </span>
        </Button>
    );
}

function signInAddress({ pathname, search }: Location): string {
    const back = new URLSearchParams({ return: `${pathname}${search}` });
    return `${routes.staff.start}?${back}`;
}

function goToSignIn(): void {
    window.location.assign(signInAddress(window.location));
}

function SignInButton() {
    const t = useTranslations('menuBoard.download');

    return (
        <MainButton aria-label={t('signIn')} onClick={goToSignIn}>
            <span className="max-[1000px]:hidden">
                {t('signIn')}
            </span>
            <span className="min-[1001px]:hidden">
                {t('signInShort')}
            </span>
        </MainButton>
    );
}

function DownloadButton() {
    const { actions, board } = useBoard();
    const { long, short } = downloadTexts(board, useBoardWords());

    return (
        <MainButton
            aria-label={long}
            disabled={board.screens.length === 0}
            onClick={actions.download}
        >
            <Download className="size-size-20-22" />
            <span className="max-[1000px]:hidden">{long}</span>
            <span className="min-[1001px]:hidden">{short}</span>
        </MainButton>
    );
}

function DownloadAction() {
    const { isStaff } = useBoard();

    return (
        <>
            {isStaff ? <DownloadButton /> : <SignInButton />}
            <ReceiptExtra className="max-[1000px]:hidden" />
        </>
    );
}

export function ReceiptAction() {
    const { phase } = useBoard().download;
    const isBusy = phase === DownloadPhase.Busy;
    const isFailed = phase === DownloadPhase.Failed;

    return (
        <div
            className={cn(
                'grid items-center gap-x-space-11-12 gap-y-1 min-[1001px]:flex min-[1001px]:flex-none min-[1001px]:flex-col min-[1001px]:gap-1 min-[1001px]:border-t-2 min-[1001px]:border-primary-300 min-[1001px]:pt-space-12-14',
                (isBusy || isFailed) &&
                    'max-[1000px]:col-span-full max-[1000px]:grid-cols-[minmax(0,1fr)_auto] max-[1000px]:pb-1.5',
            )}
        >
            {isBusy && <BusyAction />}
            {isFailed && <FailedAction />}
            {!isBusy && !isFailed && <DownloadAction />}
        </div>
    );
}
