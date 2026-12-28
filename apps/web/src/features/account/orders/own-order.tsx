'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { Arrived } from '~/components/motion/enter';
import { Panel, PanelTone } from '~/components/page/panels';
import { ACCOUNT_PICTURED } from '~/features/account/frame/account-looks';
import { OrderTone } from '~/features/order/order-kinds';
import type { StepPictures } from '~/features/order/order-pictures';
import { shownOrder } from '~/features/order/order-query';
import { onDemand } from '~/lib/on-demand';
import { useAskedAgain, useLiveView } from '~/lib/query/handed-over';
import { cn } from '~/lib/utils';

import type { OrderTexts } from './order-parts';

const lateOrder = onDemand(() => import('./late-order'));

interface OwnOrderProps {
    readonly children: ReactNode;
    readonly number: string;
    readonly owner: Id;
}

function useOwnOrder({ number, owner }: Omit<OwnOrderProps, 'children'>) {
    const asked = shownOrder(
        lateOrder,
        { key: null, number },
        owner,
        useLocale(),
    );
    const { data } = useQuery({ ...asked, ...useAskedAgain() });
    return { data, live: useLiveView(asked.queryKey, data, lateOrder) };
}

export function OwnOrderPanel({
    children,
    className,
    number,
    owner,
    picture,
}: OwnOrderProps & {
    readonly className: string;
    readonly picture: ReactNode;
}) {
    const { data } = useOwnOrder({ number, owner });
    const hasPicture = data?.steps.length === 0;

    return (
        <Panel
            className={cn(className, hasPicture && ACCOUNT_PICTURED)}
            tone={
                data?.tone === OrderTone.Dark ? PanelTone.Dark : PanelTone.Sand
            }
        >
            {children}
            {hasPicture && picture}
        </Panel>
    );
}

export function LiveIntroduction({
    around,
    children,
    number,
    owner,
}: OwnOrderProps & {
    readonly around: {
        readonly back: ReactNode;
        readonly numberText: string;
        readonly pictures: StepPictures;
    };
}) {
    const { live } = useOwnOrder({ number, owner });

    return live ? (
        <Arrived>
            <live.view.OrderIntroduction {...around} shown={live.answer} />
        </Arrived>
    ) : (
        children
    );
}

export function LiveOrder({
    children,
    coin,
    number,
    owner,
    texts,
}: OwnOrderProps & {
    readonly coin: ReactNode;
    readonly texts: OrderTexts;
}) {
    const { live } = useOwnOrder({ number, owner });

    return live ? (
        <Arrived>
            <live.view.OrderBody
                coin={coin}
                shown={live.answer}
                texts={texts}
            />
        </Arrived>
    ) : (
        children
    );
}
