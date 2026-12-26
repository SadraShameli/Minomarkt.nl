import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';

import {
    contactLink,
    OrderButtonLink,
    OrderLink,
    shoppingLink,
} from './order-links';
import { OPENING_ACTIONS, OPENING_TEXT } from './order-opening';
import type { ShopPages } from './shop-pages';

export const Unseen = {
    Hidden: 'hidden',
    OutOfReach: 'out_of_reach',
} as const;

export type Unseen = (typeof Unseen)[keyof typeof Unseen];

const NOT_TO_BE_SEEN: readonly ProblemCode[] = [
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
];

const TEXTS: Readonly<Record<Unseen, string>> = {
    [Unseen.Hidden]:
        'Gebruik de originele bevestigingslink van je bestelling. Heb je die niet? Neem contact met ons op en houd je bestelnummer bij de hand.',
    [Unseen.OutOfReach]:
        'We kunnen je bestelling nu niet laten zien. Probeer het over een paar minuten opnieuw. Je bestelling blijft gewoon staan.',
};

export function unseenAfter({ code }: ShopProblem): Unseen {
    return NOT_TO_BE_SEEN.includes(code) ? Unseen.Hidden : Unseen.OutOfReach;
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
    const [first, second] =
        reason === Unseen.Hidden
            ? [contactLink(pages), shoppingLink(pages)]
            : [
                  { title: 'Probeer opnieuw', url: address },
                  contactLink(pages),
              ];
    return (
        <Panels>
            <Panel tone={PanelTone.Sand}>
                <PageTitle beat={0} title="Bestelling niet te zien" />
                <Enter
                    beat={2}
                    className={OPENING_TEXT}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {TEXTS[reason]}
                </Enter>
                <Enter
                    beat={4}
                    className={OPENING_ACTIONS}
                    effect={EntranceEffect.Rise}
                >
                    <OrderButtonLink link={first} variant="dark" />
                    <OrderLink link={second} />
                </Enter>
            </Panel>
        </Panels>
    );
}
