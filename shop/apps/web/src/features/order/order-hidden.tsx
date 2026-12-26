import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { FOOD_ADDRESS } from '~/features/account/frame/sections';

import { CONTACT_LINK, OrderButtonLink, OrderLink } from './order-links';
import { OPENING_ACTIONS, OPENING_TEXT } from './order-opening';

export const Unseen = {
    Hidden: 'hidden',
    OutOfReach: 'out_of_reach',
} as const;

export type Unseen = (typeof Unseen)[keyof typeof Unseen];

const NOT_TO_BE_SEEN: readonly ProblemCode[] = [
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
];

const SHOPPING: PageLink = { title: 'Verder winkelen', url: FOOD_ADDRESS };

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
    reason,
}: {
    readonly address: string;
    readonly reason: Unseen;
}) {
    const [first, second] =
        reason === Unseen.Hidden
            ? [CONTACT_LINK, SHOPPING]
            : [{ title: 'Probeer opnieuw', url: address }, CONTACT_LINK];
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
