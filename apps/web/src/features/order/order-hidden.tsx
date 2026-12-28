import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';

import { contactLink, OrderButtonLink, shoppingLink } from './order-links';
import { OPENING_ACTIONS, OPENING_TEXT } from './order-opening';
import { OrderAction } from './order-state';
import { OrderOnward, OrderTile, OrderTiles, TileGround } from './order-tile';
import type { ShopPages } from './shop-pages';

export const Unseen = {
    Hidden: 'hidden',
    OutOfReach: 'out_of_reach',
} as const;

export type Unseen = (typeof Unseen)[keyof typeof Unseen];

const NOT_TO_BE_SEEN: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
]);

const TEXTS = {
    [Unseen.Hidden]: 'hidden.noAccess',
    [Unseen.OutOfReach]: 'hidden.outOfReach',
} as const satisfies Readonly<Record<Unseen, string>>;

export function unseenAfter({ code }: ShopProblem): Unseen {
    return NOT_TO_BE_SEEN.has(code) ? Unseen.Hidden : Unseen.OutOfReach;
}

export function OrderHidden({
    address,
    pages,
    reason,
}: {
    readonly address: string;
    readonly pages: ShopPages;
    readonly reason: Unseen;
}) {
    const t = useTranslations('order');
    const [first, second] =
        reason === Unseen.Hidden
            ? [
                  { link: contactLink(pages, t), sign: OrderAction.Contact },
                  {
                      link: shoppingLink(pages, t),
                      sign: OrderOnward.KeepShopping,
                  },
              ]
            : [
                  {
                      link: { title: t('actions.tryAgain'), url: address },
                      sign: OrderAction.Refresh,
                  },
                  { link: contactLink(pages, t), sign: OrderAction.Contact },
              ];
    return (
        <Panels>
            <Panel tone={PanelTone.Sand}>
                <PageTitle beat={0} title={t('hidden.title')} />
                <Enter
                    beat={2}
                    className={OPENING_TEXT}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {t(TEXTS[reason])}
                </Enter>
                <Enter
                    beat={4}
                    className={OPENING_ACTIONS}
                    effect={EntranceEffect.Rise}
                >
                    <OrderTiles>
                        <OrderButtonLink {...first} variant="dark" />
                        <OrderTile {...second} ground={TileGround.Panel} />
                    </OrderTiles>
                </Enter>
            </Panel>
        </Panels>
    );
}
