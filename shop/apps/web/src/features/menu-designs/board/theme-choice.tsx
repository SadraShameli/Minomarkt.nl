'use client';

import { Icon, IconName } from '~/components/icons';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { cn } from '~/lib/utils';

import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { word } from '~/features/menu-designs/words';
import { useBoard } from './board-context';
import { DownloadPhase } from './board-state';

const THEMES = [
    {
        icon: IconName.Sun,
        text: word('board_theme_light'),
        theme: ScreenTheme.Light,
    },
    {
        icon: IconName.Moon,
        text: word('board_theme_dark'),
        theme: ScreenTheme.Dark,
    },
] as const;

export function ThemeChoice({
    className,
    isOnDark = false,
}: {
    readonly className?: string;
    readonly isOnDark?: boolean;
}) {
    const { actions, download, theme } = useBoard();

    return (
        <ToggleGroup
            aria-label={word('board_theme')}
            className={cn(
                'relative isolate grid w-max flex-none grid-cols-2 gap-0 rounded-pill bg-white p-1 before:absolute before:inset-y-1 before:left-1 before:-z-1 before:w-[calc(50%-4px)] before:rounded-pill before:bg-primary-950 data-[theme=dark]:before:translate-x-full motion-safe:before:transition-[translate] motion-safe:before:duration-400 motion-safe:before:ease-soft desktop:gap-0',
                isOnDark && 'bg-primary-800 before:bg-white',
                className,
            )}
            data-theme={theme}
            disabled={download.phase === DownloadPhase.Busy}
            onValueChange={(pressed) => {
                const next = THEMES.find(
                    (one) => one.theme !== theme && pressed.includes(one.theme),
                );
                if (next) {
                    actions.setTheme(next.theme);
                }
            }}
            size="sm"
            value={[theme]}
            variant="ghost"
        >
            {THEMES.map(({ icon, text, theme: one }) => (
                <ToggleGroupItem
                    className={cn(
                        'pr-space-18 pl-space-14 transition-[background-color,color] duration-200 hover:bg-primary-100 disabled:opacity-100 aria-pressed:bg-transparent aria-pressed:text-white [&>svg]:size-size-20',
                        isOnDark &&
                            'hover:bg-primary-700 aria-pressed:text-primary-950',
                    )}
                    key={one}
                    value={one}
                >
                    <Icon name={icon} />
                    {text}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
