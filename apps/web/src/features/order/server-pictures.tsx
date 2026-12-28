import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import type { ReactNode } from 'react';

import { AccountPhone } from '~/components/drawings/account-phone';
import { Bag } from '~/components/drawings/bag';
import { Grill } from '~/components/drawings/grill';
import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { Wrap } from '~/components/drawings/wrap';

import { type Pictures, PicturesOfOrder } from './order-pictures';
import { PlaceCard } from './place-card';

const OPENING =
    '[&>svg]:h-[62px] [&>svg]:w-auto desktop:[&>svg]:h-auto desktop:[&>svg]:w-[clamp(150px,min(19vw,32svh),280px)]';

const STEP = 'h-full w-auto';

export const STEP_PICTURES: Pictures['steps'] = {
    [DrawingName.AccountPhone]: <AccountPhone className={STEP} />,
    [DrawingName.Bag]: <Bag className={STEP} />,
    [DrawingName.Grill]: <Grill className={STEP} />,
    [DrawingName.Wrap]: <Wrap className={STEP} />,
};

export function PicturesOfPage({
    address,
    children,
}: {
    readonly address: CompanyForSite['address'] | null;
    readonly children: ReactNode;
}) {
    return (
        <PicturesOfOrder
            pictures={{
                coin: (
                    <NamedDrawing
                        className="[&>svg]:size-size-44-52"
                        name={DrawingName.Coin}
                        shadow={DrawingShadow.Small}
                    />
                ),
                openings: {
                    [DrawingName.Clock]: (
                        <NamedDrawing
                            className={OPENING}
                            name={DrawingName.Clock}
                        />
                    ),
                    [DrawingName.FilledBag]: (
                        <NamedDrawing
                            className={OPENING}
                            name={DrawingName.FilledBag}
                        />
                    ),
                },
                place: address && <PlaceCard address={address} />,
                steps: STEP_PICTURES,
            }}
        >
            {children}
        </PicturesOfOrder>
    );
}
