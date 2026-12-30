import { percentText } from '@minomarkt/shared/format';
import { useLocale, useTranslations } from 'next-intl';

import { Digits } from '~/components/motion/digits';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Trail, type TrailLink } from '~/components/page/trail';
import { WelcomeTag } from '~/features/cart/welcome/welcome-tag';
import { unbroken } from '~/lib/unbroken';
import { PanelTitle } from '~/views/parts/panel-title';

import { OfferDrawing } from './offer-drawing';
import { OfferPanel } from './offer-panel';
import { OfferRail } from './offer-rail';
import { OfferTable, type TableOffer } from './offer-table';
import { whenText } from './offer-texts';
import type { Offers } from './read-offers';
import { type ShownOffer, welcomeDrawing } from './shown-offer';
import { WelcomePanel } from './welcome-panel';

const SEATS = 4;

type NamedSeat = TableOffer & { readonly name: string };

const [TRAIL_BEAT = 0, TITLE_BEAT = 0, TEXT_BEAT = 0] = beatsOf([
    EntranceEffect.Rise,
    EntranceEffect.Title,
    EntranceEffect.Rise,
]);

function Hub({ amount }: { readonly amount: string | null }) {
    const t = useTranslations('offers');

    return amount === null ? (
        t('deal')
    ) : (
        <>
            <Enter
                beat={0}
                className="text-[2.6em] font-extrabold"
                dir="ltr"
                effect={EntranceEffect.Pop}
                render={<b />}
            >
                <Digits>{amount}</Digits>
            </Enter>
            <span>{t('discount')}</span>
        </>
    );
}

function useSeats({ coming, orderUrl, running, welcome }: Offers) {
    const t = useTranslations('offers');
    const order = useTranslations('cart.welcome')('order');
    const locale = useLocale();
    const seatOf = (offer: ShownOffer, place: number): NamedSeat => ({
        content: <OfferPanel isFirst={place === 0} offer={offer} />,
        drawing: <OfferDrawing name={offer.drawing} />,
        hub: (
            <Hub
                amount={
                    offer.percentHundredths === null
                        ? null
                        : percentText(offer.percentHundredths, locale)
                }
                key={offer.key}
            />
        ),
        key: offer.key,
        label: unbroken(whenText(offer, t, locale)),
        name: offer.dish.name,
    });
    const seated = [...running, ...coming].slice(0, SEATS - (welcome ? 1 : 0));
    const now = [
        ...running.map(seatOf),
        ...(welcome
            ? [
                  {
                      content: (
                          <WelcomePanel
                              {...welcome}
                              order={{ title: order, url: orderUrl }}
                          />
                      ),
                      drawing: <OfferDrawing name={welcomeDrawing(seated)} />,
                      hub: <Hub amount={welcome.amount} key="welcome" />,
                      key: 'welcome',
                      label: t('welcome.tab'),
                      name: t('welcome.tab'),
                  },
              ]
            : []),
    ];
    const seats = [
        ...now,
        ...coming
            .slice(0, Math.max(0, SEATS - now.length))
            .map((offer, place) => seatOf(offer, now.length + place)),
    ];
    return seats.map(({ name, ...seat }) => ({
        ...seat,
        label: seats.some(
            (other) => other.key !== seat.key && other.label === seat.label,
        )
            ? name
            : seat.label,
    }));
}

export function OffersScreen({
    offers,
    text,
    title,
    trail,
}: {
    readonly offers: Offers;
    readonly text: string;
    readonly title: string;
    readonly trail: readonly TrailLink[];
}) {
    const t = useTranslations('offers');
    const order = useTranslations('cart.welcome')('order');
    const seats = useSeats(offers);
    const { coming, orderUrl, welcome } = offers;
    const opening = (
        <>
            <Trail beat={TRAIL_BEAT} links={trail} />
            <div className="@container">
                <PageTitle
                    beat={TITLE_BEAT}
                    className="[--title-inset:0px] desktop:[--fit-size:min(7.2vw,112px)]"
                    title={title}
                />
            </div>
            <Enter
                beat={TEXT_BEAT}
                className="mt-2.5 max-w-[34em] text-pretty desktop:mt-5 desktop:text-[20px]"
                effect={EntranceEffect.Rise}
                render={<p />}
            >
                {unbroken(seats.length === 0 ? t('none') : text)}
            </Enter>
        </>
    );

    return (
        <Panels>
            <Panel className="overflow-clip" tone={PanelTone.Sand}>
                {seats.length === 0 ? (
                    opening
                ) : (
                    <OfferTable offers={seats}>{opening}</OfferTable>
                )}
            </Panel>
            {coming.length > 0 && (
                <Panel className="overflow-x-clip [--rail-dark:var(--color-primary-400)] [--rail-light:var(--color-primary-200)] [--rail-middle:var(--color-primary-300)] [--rail-room:var(--spacing-gutter)] [--ticket:var(--color-primary-100)]">
                    <PanelTitle className="mb-6 desktop:mb-11 desktop:text-[clamp(44px,5.6vw,88px)]">
                        {t('coming')}
                    </PanelTitle>
                    <OfferRail offers={coming} />
                </Panel>
            )}
            {welcome && (
                <Panel tone={PanelTone.Dark}>
                    <WelcomeTag
                        {...welcome}
                        order={{ title: order, url: orderUrl }}
                    />
                </Panel>
            )}
        </Panels>
    );
}
