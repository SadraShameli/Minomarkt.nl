import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import Link from 'next/link';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { buttonVariants } from '~/components/ui/button';
import { DishCard } from '~/features/menu';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { ArticleInvitation } from './article-invitation';

interface ArticleOrderProps {
    readonly depositMode: DepositMode;
    readonly dishes: readonly Dish[];
    readonly invitation: ArticleInvitation;
}

export function ArticleOrder({
    depositMode,
    dishes,
    invitation: { action, isOrder, text, title },
}: ArticleOrderProps) {
    return (
        <Panel tone={PanelTone.Sand}>
            <div className="grid gap-x-space-20 gap-y-space-12 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-end">
                <div>
                    <SplitTitle className="text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance large-text:text-[min(32px,14vw)] desktop:text-[clamp(40px,5vw,72px)]">
                        {title}
                    </SplitTitle>
                    <Enter
                        className="mt-[11px] text-pretty desktop:mt-[18px] desktop:max-w-[34em] desktop:text-[22px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {unbroken(text)}
                    </Enter>
                </div>
                <Enter
                    className={cn(
                        buttonVariants({
                            variant: isOrder ? 'default' : 'dark',
                        }),
                        'justify-self-start',
                    )}
                    data-bar-rival=""
                    effect={EntranceEffect.Rise}
                    render={<Link href={action.url} />}
                >
                    {action.title}
                </Enter>
            </div>
            {dishes.length > 0 && (
                <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-[11px] desktop:mt-11 desktop:grid-cols-2 desktop:gap-4 min-[1001px]:grid-cols-4">
                    {dishes.map((dish) => (
                        <li className="min-w-0" key={dish.id}>
                            <DishCard
                                depositMode={depositMode}
                                dish={dish}
                                listName={ListName.RelatedProducts}
                                photoPlace="dishInRowOfFour"
                            />
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}
