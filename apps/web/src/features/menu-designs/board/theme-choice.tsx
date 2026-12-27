'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import { DownloadPhase } from './board-state';

const THEMES = [
    {
        icon: Sun,
        theme: ScreenTheme.Light,
    },
    {
        icon: Moon,
        theme: ScreenTheme.Dark,
    },
] as const;

export function ThemeChoice({ className }: { readonly className?: string }) {
    const t = useTranslations('menuBoard.theme');
    const { actions, download, theme } = useBoard();

    return (
        <ToggleGroup
            aria-label={t('title')}
            className={cn(
                'relative isolate grid w-max flex-none grid-cols-2 gap-0 rounded-pill bg-white p-1 before:absolute before:inset-y-1 before:start-1 before:-z-1 before:w-[calc(50%-4px)] before:rounded-pill before:bg-primary-950 data-[theme=dark]:before:translate-x-full rtl:data-[theme=dark]:before:-translate-x-full motion-safe:before:transition-[translate] motion-safe:before:duration-400 motion-safe:before:ease-soft desktop:gap-0',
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
            {THEMES.map(({ icon: Icon, theme: one }) => (
                <ToggleGroupItem
                    className="ps-space-12-14 pe-space-16-18 transition-[background-color,color] duration-200 hover:bg-primary-100 disabled:opacity-100 aria-pressed:bg-transparent aria-pressed:text-white [&>svg]:size-size-18-20"
                    key={one}
                    value={one}
                >
                    <Icon />
                    {t(one)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
