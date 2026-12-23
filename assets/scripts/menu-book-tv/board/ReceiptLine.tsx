import {
    ExportPhase,
    type ExportSnapshot,
    ScreenProgress,
} from '~/scripts/menu-book-tv/export';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

import type { BoardScreen } from './BoardScreen';
import type { ChosenDesign } from './ScreenBoard';

import { useBoard } from './BoardContext';
import { BoardWords } from './BoardWords';
import { RoundButton } from './RoundButton';
import { ProgressMark } from './ScreenMark';
import { ScreenPreview } from './ScreenPreview';

function progressOf(
    screens: readonly BoardScreen[],
    { phase, progress }: ExportSnapshot,
): ScreenProgress | null {
    const steps = screens.map(({ id }) => progress.get(id));
    if (steps.includes(ScreenProgress.Failed)) {
        return ScreenProgress.Failed;
    }
    if (steps.every((step) => step === undefined)) {
        return null;
    }
    if (steps.every((step) => step === ScreenProgress.Done)) {
        return ScreenProgress.Done;
    }

    return phase === ExportPhase.Busy &&
        steps.some((step) => step !== ScreenProgress.Waiting)
        ? ScreenProgress.Busy
        : ScreenProgress.Waiting;
}

export function ReceiptLine({ design, screens }: ChosenDesign) {
    const labels = useLabels();
    const words = new BoardWords(labels);
    const { actions, board, job, printTypes, selection } = useBoard();
    const progress = progressOf(screens, job);

    return (
        <li className="mino-menu-receipt__line">
            <div
                className={`mino-menu-receipt__pages mino-menu-receipt__pages--${design.format.isWide ? 'wide' : 'tall'}`}
            >
                {screens.map((screen) => (
                    <button
                        aria-label={labels.fill(
                            MenuLabel.ScreenView,
                            screen.name,
                        )}
                        className="mino-menu-receipt__page"
                        key={screen.id}
                        onClick={() => actions.view(board.chosen, screen)}
                        type="button"
                    >
                        <ScreenPreview screen={screen} />
                    </button>
                ))}
            </div>
            <div className="mino-menu-receipt__words">
                <strong className="mino-menu-receipt__design">
                    {design.title}
                </strong>
                <span>{words.share(design, screens)}</span>
                <span className="mino-menu-receipt__files">
                    {words.files(screens, printTypes)}
                </span>
            </div>
            {progress === null ? (
                <RoundButton
                    className="mino-menu-receipt__remove"
                    icon="close"
                    label={labels.fill(MenuLabel.ReceiptRemove, design.title)}
                    onClick={() =>
                        selection.remove(design.screens.map(({ id }) => id))
                    }
                />
            ) : (
                <ProgressMark progress={progress} />
            )}
        </li>
    );
}
