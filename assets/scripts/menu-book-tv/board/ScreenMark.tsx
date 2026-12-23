import { ScreenProgress } from '~/scripts/menu-book-tv/export';

import type { BoardScreen } from './BoardScreen';

import { useBoard } from './BoardContext';
import { Icon } from './Icon';

export function ProgressMark({ progress }: { progress: ScreenProgress }) {
    return (
        <span className={`mino-progress-mark mino-progress-mark--${progress}`}>
            {progress === ScreenProgress.Done && <Icon name="check" />}
            {progress === ScreenProgress.Failed && <Icon name="alert" />}
        </span>
    );
}

export function ScreenMark({ screen }: { screen: BoardScreen }) {
    const progress = useBoard().job.progress.get(screen.id);

    return (
        progress !== undefined && (
            <span className="mino-screen-cover">
                <ProgressMark progress={progress} />
            </span>
        )
    );
}
