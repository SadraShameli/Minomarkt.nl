import type { DishCard as DishCardShape } from '@minomarkt/shared/shapes/catalogue';
import type { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';

import { useTranslations } from 'next-intl';

import type { PageLink } from '~/components/page/arrow-link';
import { MovingRow, type MovingRowProps } from '~/components/page/moving-row';
import { cn } from '~/lib/utils';

import { DishCard } from './dish-card';
import { RowTitle } from './row-title';

interface DishRowProps extends Pick<
    MovingRowProps,
    'linkClassName' | 'textClassName' | 'trackClassName'
> {
    readonly depositMode: DepositMode;
    readonly dishes: readonly DishCardShape[];
    readonly link?: PageLink;
    readonly listName: ListName;
    readonly text?: string;
    readonly title: string;
}

const CARD_WIDTH =
    'w-[calc((100vw-var(--spacing-gutter))/1.05-12px)] min-[480px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.5-12px)] min-[640px]:max-desktop:w-[calc((100vw-var(--spacing-gutter))/1.8-12px)] desktop:w-[calc((100%-32px)/3)] min-[1001px]:w-[calc((100%-48px)/4)] min-[1241px]:w-[calc((100%-64px)/5)]';

const WITHOUT_NEXT_CARD =
    'desktop:[&_[data-slot=carousel-content]]:-mx-2 desktop:[&_[data-slot=carousel-content]]:px-2';

const ONLY_WHOLE_CARDS =
    'desktop:max-[1001px]:nth-[n+4]:hidden min-[1001px]:max-[1241px]:nth-[n+5]:hidden min-[1241px]:nth-[n+6]:hidden';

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
        <MovingRow
            buttonsClassName="desktop:hidden"
            cardClassName={cn(CARD_WIDTH, ONLY_WHOLE_CARDS)}
            className={WITHOUT_NEXT_CARD}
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
    );
}
