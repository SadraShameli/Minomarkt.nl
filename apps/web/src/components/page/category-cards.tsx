import { useRender } from '@base-ui/react/use-render';
import type { ReactElement, ReactNode } from 'react';

import { Item, ItemContent, ItemMedia, ItemTitle } from '~/components/ui/item';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

export interface CategoryCard {
    readonly count: string;
    readonly photo?: ReactNode;
    readonly title: string;
    readonly url: string;
}

export interface CategoryCardsProps {
    readonly cards: readonly CategoryCard[];
    readonly item?: ReactElement;
    readonly labelledBy: string;
}

const LINK =
    'grid h-full gap-space-9-10 py-[7px] pe-2 ps-[7px] text-15-16 leading-[1.1] font-bold max-[399px]:gap-2 max-[399px]:text-[14px] min-[760px]:gap-space-14-16 min-[760px]:rounded-corner-24-28 min-[760px]:py-space-9-10 min-[760px]:pe-space-14-16 min-[760px]:ps-space-9-10 min-[760px]:text-18-20';

const WITH_PHOTO =
    'grid-cols-[var(--spacing-size-44-52)_minmax(0,1fr)] max-[399px]:grid-cols-[44px_minmax(0,1fr)] max-[349px]:grid-cols-[minmax(0,1fr)] max-[349px]:content-start large-text:grid-cols-[44px_minmax(0,1fr)] min-[760px]:grid-cols-[var(--spacing-size-66-76)_minmax(0,1fr)]';

const WITHOUT_PHOTO =
    'grid-cols-[minmax(0,1fr)] ps-space-14-16 min-[760px]:ps-space-14-16';

function Card({ count, photo, title, url }: CategoryCard) {
    return (
        <Item
            className={cn(LINK, photo ? WITH_PHOTO : WITHOUT_PHOTO)}
            render={<Link href={url} />}
            variant="muted"
        >
            {photo && (
                <ItemMedia
                    className="relative aspect-square size-auto w-full rounded-corner-13-15 max-[349px]:w-11 min-[760px]:rounded-corner-17-20"
                    variant="image"
                >
                    {photo}
                </ItemMedia>
            )}
            <ItemContent className="block">
                <ItemTitle className="inline text-[1em] leading-[inherit] wrap-break-word">
                    <span className="link-line">{unbroken(title)}</span>
                </ItemTitle>
                <span className="mt-[3px] block text-[14px] font-medium text-primary-900 min-[760px]:mt-[5px] min-[760px]:text-15-16">
                    {unbroken(count)}
                </span>
            </ItemContent>
        </Item>
    );
}

function CardItem({
    card,
    item,
}: {
    readonly card: CategoryCard;
    readonly item: ReactElement;
}) {
    return useRender({
        defaultTagName: 'li',
        props: { children: <Card {...card} /> },
        render: item,
    });
}

export function CategoryCards({
    cards,
    item = <li />,
    labelledBy,
}: CategoryCardsProps) {
    return (
        <ul
            aria-labelledby={labelledBy}
            className="grid grid-cols-2 gap-space-9-10 min-[760px]:grid-cols-3 min-[1060px]:grid-cols-4 min-[1060px]:gap-space-12-14 large-text:grid-cols-1"
        >
            {cards.map((card) => (
                <CardItem card={card} item={item} key={card.url} />
            ))}
        </ul>
    );
}
