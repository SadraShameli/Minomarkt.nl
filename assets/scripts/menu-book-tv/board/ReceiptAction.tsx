import type { CSSProperties } from 'react';

import { ExportPhase, ScreenProgress } from '~/scripts/menu-book-tv/export';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

import { useBoard } from './BoardContext';
import { BoardWords } from './BoardWords';
import { Icon } from './Icon';

function BusyAction() {
    const labels = useLabels();
    const { actions, job } = useBoard();
    const steps = Array.from(job.progress.values());
    const done = steps.filter(
        (step) =>
            step === ScreenProgress.Done || step === ScreenProgress.Failed,
    ).length;

    return (
        <>
            <div className="mino-menu-receipt__status" role="status">
                <strong>
                    {labels.fill(MenuLabel.DownloadBusy, done, steps.length)}
                </strong>
                <span className="mino-menu-receipt__current">
                    {job.current?.name}
                </span>
            </div>
            <span
                aria-hidden="true"
                className="mino-menu-receipt__bar"
                style={
                    {
                        '--share': done / Math.max(1, steps.length),
                    } as CSSProperties
                }
            />
            <button
                className="mino-action mino-action--compact mino-menu-receipt__button"
                onClick={actions.stop}
                type="button"
            >
                {labels.text(MenuLabel.DownloadStop)}
            </button>
        </>
    );
}

function FailedAction() {
    const labels = useLabels();
    const words = new BoardWords(labels);
    const { actions, job } = useBoard();

    return (
        <>
            <div className="mino-menu-receipt__status">
                <strong>{labels.text(MenuLabel.DownloadFailed)}</strong>
                {job.failures.map(({ cause, screen }) => (
                    <span key={screen.id}>{words.failure(screen, cause)}</span>
                ))}
            </div>
            <button
                className="mino-action mino-action--compact mino-menu-receipt__button"
                onClick={actions.retry}
                type="button"
            >
                {labels.text(MenuLabel.DownloadRetry)}
            </button>
            <button
                className="mino-action mino-action--link mino-menu-receipt__extra"
                onClick={actions.reset}
                type="button"
            >
                <span className="mino-underline">
                    {labels.text(MenuLabel.ScreenClose)}
                </span>
            </button>
        </>
    );
}

export function ReceiptExtra({ className }: { className: string }) {
    const labels = useLabels();
    const { actions, board, selection } = useBoard();
    const isEmpty = board.chosen.length === 0;
    const onClick = isEmpty ? actions.repeat : selection.clear;

    return (
        onClick !== null && (
            <button
                className={`mino-action mino-action--link ${className}`}
                onClick={onClick}
                type="button"
            >
                <span className="mino-underline">
                    {labels.text(
                        isEmpty
                            ? MenuLabel.ReceiptAgain
                            : MenuLabel.ReceiptClear,
                    )}
                </span>
            </button>
        )
    );
}

function DownloadAction() {
    const labels = useLabels();
    const words = new BoardWords(labels);
    const { actions, board } = useBoard();
    const { chosen, screens } = board;
    const isEmpty = chosen.length === 0;
    const count = isEmpty ? screens.length : chosen.length;
    const isMixed =
        new Set(chosen.map(({ format }) => format.page === null)).size > 1;
    const long = isEmpty
        ? labels.fill(MenuLabel.DownloadAll, count)
        : labels.fill(
              MenuLabel.DownloadSome,
              isMixed ? count : words.count(chosen),
          );
    const short = labels.fill(
        isEmpty ? MenuLabel.DownloadAllShort : MenuLabel.DownloadSome,
        count,
    );

    return (
        <>
            <button
                aria-label={long}
                className="mino-action mino-action--compact mino-menu-receipt__button"
                disabled={count === 0}
                onClick={actions.download}
                type="button"
            >
                <Icon name="download" />
                <span className="mino-menu-receipt__long">{long}</span>
                <span className="mino-menu-receipt__short">{short}</span>
            </button>
            <ReceiptExtra className="mino-menu-receipt__extra" />
        </>
    );
}

export function ReceiptAction() {
    const { phase } = useBoard().job;

    return (
        <div
            className={`mino-menu-receipt__action mino-menu-receipt__action--${phase}`}
        >
            {phase === ExportPhase.Busy ? (
                <BusyAction />
            ) : phase === ExportPhase.Failed ? (
                <FailedAction />
            ) : (
                <DownloadAction />
            )}
        </div>
    );
}
