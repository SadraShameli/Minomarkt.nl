import type { Id } from '@minomarkt/shared/shapes/basics';
import { useLocale, useTranslations } from 'next-intl';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import {
    AccountFrame,
    AccountPicture,
} from '~/features/account/frame/account-frame';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { orderNumberText } from '~/features/account/order-number';
import { PicturesOfOrder } from '~/features/order/order-pictures';
import { STEP_PICTURES } from '~/features/order/server-pictures';

import { OwnOrder, OwnOrderOpening, OwnOrderPanel } from './own-order';

const ORDERS = accountAddress(AccountSection.Orders);

function BackLink() {
    const t = useTranslations('account.frame.titles');

    return (
        <Enter
            className="mt-[calc(-4px-var(--account-room)*0.032)] mb-0.5 w-fit desktop:mt-[calc(var(--account-room)*-0.067)] desktop:mb-[calc(4px+var(--account-room)*0.027)]"
            effect={EntranceEffect.Rise}
        >
            <ArrowLink isBack link={{ title: t('orders'), url: ORDERS }} />
        </Enter>
    );
}

interface OrderPageProps {
    readonly number: string;
    readonly owner: Id;
    readonly showsPoints: boolean;
}

export function OrderPage({ number, owner, showsPoints }: OrderPageProps) {
    const locale = useLocale();
    const t = useTranslations('account.orders');
    const asked = { number, owner };

    return (
        <PartMessages parts={['order']}>
            <PicturesOfOrder
                pictures={{
                    coin: (
                        <NamedDrawing
                            className="flex-none [&_svg]:size-11"
                            name={DrawingName.Coin}
                            shadow={DrawingShadow.Small}
                        />
                    ),
                    openings: {
                        [DrawingName.Clock]: null,
                        [DrawingName.FilledBag]: null,
                    },
                    place: null,
                    steps: STEP_PICTURES,
                }}
            >
                <AccountFrame
                    opening={
                        <OwnOrderOpening
                            {...asked}
                            back={<BackLink />}
                            numberText={t('number', {
                                number: orderNumberText(number, locale),
                            })}
                        />
                    }
                    renderPanel={(panel) => (
                        <OwnOrderPanel
                            {...asked}
                            {...panel}
                            picture={<AccountPicture name={DrawingName.Bag} />}
                        />
                    )}
                    section={AccountSection.Order}
                    showsPoints={showsPoints}
                >
                    <Panel tone={PanelTone.Light}>
                        <OwnOrder
                            {...asked}
                            texts={{
                                collector: t('details.collector'),
                                lines: t('details.lines'),
                                note: t('details.note'),
                                phone: t('details.phone'),
                                pickup: t('details.pickup'),
                                receipts: t('details.receipts'),
                                reviews: t('review.title'),
                                reviewsText: t('review.text'),
                            }}
                        />
                        <SignOutOnPhone />
                    </Panel>
                </AccountFrame>
            </PicturesOfOrder>
        </PartMessages>
    );
}

export function OrderNotFound({
    showsPoints,
}: Pick<OrderPageProps, 'showsPoints'>) {
    const t = useTranslations('account.orders');

    return (
        <AccountFrame
            drawing={DrawingName.Bag}
            opening={
                <>
                    <BackLink />
                    <PageTitle beat={0} title={t('notFound')} />
                </>
            }
            section={AccountSection.Order}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <p className="text-pretty desktop:text-[20px]">{t('text')}</p>
                <ButtonLink
                    className="mt-space-20-24"
                    href={ORDERS}
                    variant="dark"
                >
                    {t('all')}
                </ButtonLink>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
