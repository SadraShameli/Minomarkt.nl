'use client';

import { IconName } from '~/components/icons';
import { cn } from '~/lib/utils';

import { word } from '~/features/menu-designs/words';
import { useBoard } from './board-context';
import { progressOf } from './board-state';
import { filesText, shareText } from './board-words';
import { RoundButton } from './round-button';
import { ProgressMark, ScreenPreview } from './screen-preview';
import { type ChosenDesign, isWide } from './screens';

export function ReceiptLine({ line }: { readonly line: ChosenDesign }) {
    const { actions, board, download, printKinds } = useBoard();
    const { design, screens } = line;
    const progress = progressOf(screens, download);

    return (
        <li className="grid grid-cols-[minmax(0,1fr)_44px] items-center justify-items-center gap-x-2 gap-y-space-9 border-b-2 border-primary-300 py-space-12 last:border-b-0 motion-safe:animate-in motion-safe:duration-420 motion-safe:ease-soft motion-safe:fade-in motion-safe:slide-in-from-top-5">
            <div
                className={cn(
                    'col-span-full grid grid-cols-5 gap-1.25 justify-self-stretch',
                    isWide(design.format) && 'grid-cols-3',
                )}
            >
                {screens.map((screen) => (
                    <button
                        aria-label={word('screen_view', screen.name)}
                        className="overflow-hidden rounded-[5px] shadow-[0_1px_5px_color-mix(in_srgb,var(--color-primary-950)_22%,transparent)] focus-visible:rounded-[5px]"
                        key={screen.id}
                        onClick={({ currentTarget }) =>
                            actions.view({
                                first: screen,
                                opener: currentTarget,
                                screens: board.chosen,
                            })
                        }
                        type="button"
                    >
                        <ScreenPreview screen={screen} />
                    </button>
                ))}
            </div>
            <div className="grid justify-self-stretch">
                <strong className="text-18 font-extrabold">
                    {design.name}
                </strong>
                <span>{shareText(line)}</span>
                <span className="text-16 font-bold">
                    {filesText(line, printKinds)}
                </span>
            </div>
            {progress === null ? (
                <RoundButton
                    className="bg-transparent hover:bg-primary-300"
                    icon={IconName.Close}
                    label={word('receipt_remove', design.name)}
                    onClick={() => actions.remove(screens, design.name)}
                />
            ) : (
                <ProgressMark progress={progress} />
            )}
        </li>
    );
}
