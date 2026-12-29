import type { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useTranslations } from 'next-intl';

import type { PageLink } from '~/components/page/arrow-link';
import { MovingRow, type MovingRowProps } from '~/components/page/moving-row';
import { cn } from '~/lib/utils';

import { DishCard } from './dish-card';
import { MenuNowPlace } from './menu-now';
import { RowTitle } from './row-title';
import type { ShownDish } from './shown-dish';

interface DishRowProps extends Pick<
    MovingRowProps,
    'linkClassName' | 'textClassName' | 'trackClassName'
> {
    readonly depositMode: DepositMode;
    readonly dishes: readonly ShownDish[];
    readonly link?: PageLink | undefined;
    readonly listName: ListName;
    readonly text?: string | undefined;
    readonly title: string;
}

const CARD_WIDTH =
    'w-[calc((100vw-var(--spacing-gutter))/1.05-12px)] min-[480px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.5-12px)] min-[640px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.8-12px)] desktop:w-[calc((100vw-var(--spacing-gutter))/3.3-16px)] min-[1001px]:w-[calc((100vw-var(--spacing-gutter))/4.3-16px)] min-[1241px]:w-[calc((100vw-var(--spacing-gutter))/5.3-16px)]';

export function DishRow({
    depositMode,
    dishes,
    link,
    linkClassName,
    listName,
    text,
    textClassName,
    title,
    trackClassName,
}: DishRowProps) {
    const t = useTranslations('common.dish');
    if (dishes.length === 0) {
        return null;
    }

    return (
        <MenuNowPlace>
            <MovingRow
                cardClassName={CARD_WIDTH}
                heading={<RowTitle>{title}</RowTitle>}
                label={title}
                link={link}
                linkClassName={linkClassName}
                names={{ next: t('next'), previous: t('previous') }}
                text={text}
                textClassName={textClassName}
                trackClassName={cn('desktop:gap-4', trackClassName)}
            >
                {dishes.map((dish) => (
                    <DishCard
                        depositMode={depositMode}
                        dish={dish}
                        key={dish.id}
                        listName={listName}
                    />
                ))}
            </MovingRow>
        </MenuNowPlace>
    );
}
