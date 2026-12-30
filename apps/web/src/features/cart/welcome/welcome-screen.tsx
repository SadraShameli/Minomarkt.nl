import { ListName } from '@minomarkt/shared/values/measuring';
import { getLocale, getTranslations } from 'next-intl/server';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { StepList } from '~/components/page/step-list';
import { PartMessages } from '~/components/part-messages';
import { LateDishRow } from '~/features/menu';
import { PanelTitle } from '~/views/parts/panel-title';
import { RestPanel } from '~/views/parts/rest-panel';
import type { OuterBlockProps } from '~/views/types';

import { readWelcome } from './read-welcome';
import { RememberOffer } from './remember-offer';
import { WelcomeBenefits } from './welcome-benefits';
import { WelcomeFacts } from './welcome-facts';
import { WelcomeGift } from './welcome-gift';
import { WelcomeOpening } from './welcome-opening';
import { offerAmount } from './welcome-state';

const STEPS =
    'mb-0 desktop:mt-[calc(48px+var(--step-drawing)*0.36)] desktop:mb-0 low:mt-[calc(48px+var(--step-drawing)*0.36)] low:mb-0 lowest:mt-[calc(48px+var(--step-drawing)*0.36)] lowest:mb-0 [&>li]:bg-primary-100 [&_h3]:text-balance';

const FAVOURITES = {
    link: 'mt-3.5 smallest:mt-2 desktop:mt-8 max-desktop:[&_a]:text-[16px] smallest:[&_a]:text-[14px]',
    text: 'mt-[11px] max-w-[44ch] short:mt-1.5 short:leading-[1.35]',
    track: 'mt-space-12-14 short:mt-space-12-14 desktop:mt-10',
} as const;

export async function WelcomeScreen({
    Blocks,
    block,
    page,
    searchParams,
}: Pick<OuterBlockProps, 'Blocks' | 'block' | 'page' | 'searchParams'>) {
    const [locale, t, welcome] = await Promise.all([
        getLocale(),
        getTranslations('cart.welcome'),
        readWelcome(block, page),
    ]);
    if (welcome === null) {
        return null;
    }
    const { benefits, facts, favourites, offer, opening, order, steps } =
        welcome;
    const amount = offer && offerAmount(offer, locale);

    return (
        <Panels>
            <WelcomeOpening
                amount={amount}
                opening={opening}
                order={order}
                trail={welcome.trail}
            />
            {offer && amount !== null && (
                <Panel
                    aria-label={t('label', { amount })}
                    tone={PanelTone.Sand}
                >
                    <PartMessages parts={['cart', 'offers']}>
                        <WelcomeGift
                            amount={amount}
                            offer={offer}
                            order={order}
                        />
                    </PartMessages>
                    {welcome.remembers && <RememberOffer days={welcome.days} />}
                </Panel>
            )}
            {favourites && favourites.dishes.length > 0 && (
                <Panel tone={PanelTone.Sand}>
                    <LateDishRow
                        depositMode={welcome.depositMode}
                        dishes={favourites.dishes}
                        link={favourites.link}
                        linkClassName={FAVOURITES.link}
                        listName={ListName.ProductSelection}
                        text={favourites.text}
                        textClassName={FAVOURITES.text}
                        title={favourites.title}
                        trackClassName={FAVOURITES.track}
                    />
                </Panel>
            )}
            {steps.items.length > 0 && (
                <Panel>
                    <PanelTitle>{steps.title}</PanelTitle>
                    <StepList
                        className={STEPS}
                        item={
                            <Enter
                                effect={EntranceEffect.Pop}
                                render={<li />}
                            />
                        }
                        steps={steps.items}
                    />
                </Panel>
            )}
            <WelcomeBenefits
                benefits={benefits.items}
                order={order}
                text={benefits.text}
                title={benefits.title}
            />
            {facts && (
                <WelcomeFacts
                    deliveryUrl={welcome.deliveryUrl}
                    facts={facts.items}
                    order={order}
                    photo={opening.photo}
                    title={facts.title}
                />
            )}
            <RestPanel
                Blocks={Blocks}
                blocks={welcome.rest}
                page={page}
                searchParams={searchParams}
            />
        </Panels>
    );
}
