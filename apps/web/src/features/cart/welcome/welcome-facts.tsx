import { DeliveryPlace } from '@minomarkt/shared/shapes/measuring';

import {
    DELIVERY_SERVICE,
    type OrderingFact,
} from '~/blocks/ordering-facts/facts-from-settings';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { PlainLink } from '~/components/page/plain-link';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { DELIVERY_PLACE_MARK } from '~/features/measuring';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { PanelTitle } from '~/views/parts/panel-title';

import { OrderAction } from './order-action';

const PHOTO_SIZES =
    '(max-width: 50em) 100vw, (max-width: 73.75em) 47.5vw, 716px';

const WITH_PHOTO =
    'max-desktop:pt-0 desktop:grid desktop:min-h-[760px] desktop:items-center desktop:pr-[calc(42vw+64px)] narrow:pr-[calc(38vw+40px)]';

const PHOTO =
    '-mx-gutter mb-6.5 h-[clamp(260px,65.4vw,447px)] overflow-clip rounded-b-[28px] desktop:absolute desktop:top-[calc(var(--spacing-panel)+var(--radius-panel))] desktop:right-0 desktop:mx-0 desktop:mb-0 desktop:h-[calc(100%-2*var(--spacing-panel)-var(--radius-panel))] desktop:w-[42vw] desktop:rounded-l-[44px] desktop:rounded-r-none narrow:inset-y-0 narrow:my-auto narrow:h-[47.5vw] narrow:w-[38vw]';

interface WelcomeFactsProps {
    readonly deliveryUrl: string;
    readonly facts: readonly OrderingFact[];
    readonly order: PageLink;
    readonly photo: PhotoView | null;
    readonly title: string;
}

function WithDeliveryLink({
    text,
    url,
}: {
    readonly text: string;
    readonly url: string;
}) {
    const [before = '', ...after] = text.split(DELIVERY_SERVICE);

    return (
        <span {...{ [DELIVERY_PLACE_MARK]: DeliveryPlace.Welcome }}>
            {before}
            <a className="font-bold" href={url} rel="noopener" target="_blank">
                <span className="link-line-always">{DELIVERY_SERVICE}</span>
            </a>
            {after.join(DELIVERY_SERVICE)}
        </span>
    );
}

function FactValue({
    deliveryUrl,
    fact: { link, text },
}: {
    readonly deliveryUrl: string;
    readonly fact: OrderingFact;
}) {
    if (link) {
        return (
            <PlainLink className="font-bold" href={link.url}>
                <span className="link-line">{link.title}</span>
            </PlainLink>
        );
    }
    return deliveryUrl !== '' && text.includes(DELIVERY_SERVICE) ? (
        <WithDeliveryLink text={text} url={deliveryUrl} />
    ) : (
        unbroken(text)
    );
}

export function WelcomeFacts({
    deliveryUrl,
    facts,
    order,
    photo,
    title,
}: WelcomeFactsProps) {
    return (
        <Panel className={cn(photo && WITH_PHOTO)} tone={PanelTone.Light}>
            {photo && (
                <Enter className={PHOTO} effect={EntranceEffect.Rise}>
                    <div className="relative h-full">
                        <Photo
                            boxShape={1}
                            photo={{
                                ...photo,
                                focus: { x: 46, y: 50 },
                            }}
                            sizes={PHOTO_SIZES}
                        />
                    </div>
                </Enter>
            )}
            <div>
                <PanelTitle>{title}</PanelTitle>
                <dl className="mt-space-12-14 desktop:mt-7">
                    {facts.map((fact) => (
                        <Enter
                            className="grid grid-cols-[5.375rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-b-2 border-primary-200 py-space-12-14 last:border-b-0 last:pb-0 max-desktop:text-[16px] max-desktop:leading-[1.4] desktop:grid-cols-[8rem_minmax(0,1fr)] desktop:gap-x-6 narrow:grid-cols-[minmax(0,1fr)] large-text:grid-cols-[minmax(0,1fr)]"
                            effect={EntranceEffect.Slide}
                            key={fact.label}
                        >
                            <dt className="font-extrabold">{fact.label}</dt>
                            <dd className="text-pretty">
                                <FactValue
                                    deliveryUrl={deliveryUrl}
                                    fact={fact}
                                />
                            </dd>
                        </Enter>
                    ))}
                </dl>
                <OrderAction
                    className="mt-space-20-24 w-full desktop:hidden"
                    link={order}
                />
            </div>
        </Panel>
    );
}
