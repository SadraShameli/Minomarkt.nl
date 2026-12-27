import { CaptionPlace, DishPhoto } from '~/features/menu-designs/kit/photos';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

interface PhotoPairProps {
    readonly isStaggered?: boolean;
    readonly items: readonly MenuItem[];
}

export function PhotoPair({ isStaggered = false, items }: PhotoPairProps) {
    const [first = null, second = null] = items;

    return (
        <div
            className={cn(
                'relative min-h-0 flex-[1_1_0%]',
                !isStaggered && 'mt-[24px]',
            )}
        >
            <DishPhoto
                className={cn(
                    'absolute left-0',
                    isStaggered
                        ? 'top-[6px] size-[290px]'
                        : 'top-0 size-[240px]',
                )}
                hasName
                isRound
                item={first}
            />
            <DishPhoto
                captionPlace={CaptionPlace.End}
                className={cn(
                    'absolute right-0 [--kit-photo-shift:-10px]',
                    isStaggered
                        ? 'top-[116px] size-[230px]'
                        : 'top-0 size-[240px]',
                )}
                hasName
                isRound
                item={second}
            />
        </div>
    );
}
