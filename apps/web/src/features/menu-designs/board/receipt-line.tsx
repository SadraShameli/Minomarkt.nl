'use client';

import { isolated } from '@minomarkt/shared/isolated';
import { X } from 'lucide-react';

import { designPagePath } from '~/features/menu-designs/files/design-page';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import { progressOf } from './board-state';
import { filesText, shareText, useBoardWords } from './board-words';
import { RoundButton } from './round-button';
import { ProgressMark, ScreenPreview } from './screen-preview';
import { type ChosenDesign, isWide } from './screens';

export function ReceiptLine({ line }: { readonly line: ChosenDesign }) {
    const words = useBoardWords();
    const { locale, t } = words;
    const { actions, download, printKinds, theme } = useBoard();
    const { design, screens } = line;
    const progress = progressOf(screens, download);

    return (
        <li className="grid grid-cols-[minmax(0,1fr)_44px] items-center justify-items-center gap-x-2 gap-y-space-8-9 border-b-2 border-primary-300 py-space-11-12 last:border-b-0 motion-safe:animate-in motion-safe:duration-420 motion-safe:ease-soft motion-safe:slide-in-from-top-5 motion-safe:fade-in">
            <div
                className={cn(
                    'col-span-full grid grid-cols-5 gap-1.25 justify-self-stretch',
                    isWide(design.format) && 'grid-cols-3',
                )}
            >
                {screens.map((screen) => (
                    <a
                        aria-label={t('view', { screen: screen.name })}
                        className="block overflow-hidden rounded-[5px] shadow-[0_1px_5px_color-mix(in_srgb,var(--color-primary-950)_22%,transparent)] focus-visible:rounded-[5px]"
                        href={designPagePath({
                            address: design.address,
                            locale,
                            screens: [screen.key],
                            theme,
                        })}
                        key={screen.id}
                        target="_blank"
                    >
                        <ScreenPreview screen={screen} />
                    </a>
                ))}
            </div>
            <div className="grid justify-self-stretch">
                <strong className="text-16-18 font-extrabold">
                    {design.name}
                </strong>
                <span>{shareText(line, words)}</span>
                <span className="text-15-16 font-bold">
                    {filesText(line, printKinds, words)}
                </span>
            </div>
            {progress === null ? (
                <RoundButton
                    className="bg-transparent hover:bg-primary-300"
                    icon={X}
                    label={t('receipt.remove', {
                        name: isolated(design.name, locale),
                    })}
                    onClick={() => actions.remove(screens, design.name)}
                />
            ) : (
                <ProgressMark progress={progress} />
            )}
        </li>
    );
}
