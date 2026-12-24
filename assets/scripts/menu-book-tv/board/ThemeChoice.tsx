import { ExportPhase } from '~/scripts/menu-book-tv/export';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

import { useBoard } from './BoardContext';
import { BoardTheme } from './BoardTheme';
import { Icon } from './Icon';

const THEMES = [
    { icon: 'sun', label: MenuLabel.BoardThemeLight, theme: BoardTheme.Light },
    { icon: 'moon', label: MenuLabel.BoardThemeDark, theme: BoardTheme.Dark },
] as const;

export function ThemeChoice({ className = '' }: { className?: string }) {
    const labels = useLabels();
    const { actions, job, theme: chosen } = useBoard();

    return (
        <div
            aria-label={labels.text(MenuLabel.BoardTheme)}
            className={`mino-theme-choice ${className}`.trim()}
            data-theme={chosen}
            role="group"
        >
            {THEMES.map(({ icon, label, theme }) => (
                <button
                    aria-pressed={theme === chosen}
                    className="mino-theme-choice__option"
                    disabled={job.phase === ExportPhase.Busy}
                    key={theme}
                    onClick={() => actions.setTheme(theme)}
                    type="button"
                >
                    <Icon name={icon} />
                    {labels.text(label)}
                </button>
            ))}
        </div>
    );
}
