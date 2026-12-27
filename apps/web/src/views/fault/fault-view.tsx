'use client';

import { useTranslations } from 'next-intl';
import type { ErrorInfo } from 'next/error';
import { useSyncExternalStore } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Phone } from '~/components/drawings/phone';
import { ArrowLink } from '~/components/page/arrow-link';
import { ErrorNumber } from '~/components/page/error-number';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeActions, NoticeSign } from '~/components/page/notice-sign';
import { Button } from '~/components/ui/button';
import { neverChanges } from '~/lib/never-changes';
import { routes } from '~/lib/routes';
import { useRetry } from '~/lib/use-retry';

const PHONE_IN_FOOTER = '[data-site-footer] a[href^="tel:"]';

interface ShopPhone {
    readonly address: string;
    readonly shown: string;
}

function phoneInFooter(): HTMLAnchorElement | null {
    return document.querySelector<HTMLAnchorElement>(PHONE_IN_FOOTER);
}

function useShopPhone(): ShopPhone | null {
    const link = useSyncExternalStore(neverChanges, phoneInFooter, () => null);
    const shown = link?.textContent.trim() ?? '';

    return link && shown !== '' ? { address: link.href, shown } : null;
}

interface FaultViewProps extends Pick<ErrorInfo, 'retry'> {
    readonly number: string | null;
}

export function FaultView({ number, retry }: FaultViewProps) {
    const common = useTranslations('common');
    const t = useTranslations('faults');
    const phone = useShopPhone();
    const { isRetrying, isWaiting, tryAgain } = useRetry(retry);

    return (
        <NoticePage
            trail={[
                { title: common('home'), url: routes.home },
                { title: t('title') },
            ]}
        >
            <NoticeSign
                face={{
                    action: (
                        <>
                            <NoticeActions>
                                <Button
                                    aria-busy={isRetrying}
                                    aria-disabled={isRetrying}
                                    onClick={tryAgain}
                                >
                                    {t('retry')}
                                </Button>
                                {phone && (
                                    <ArrowLink
                                        link={{
                                            title: t('call', {
                                                phone: phone.shown,
                                            }),
                                            url: phone.address,
                                        }}
                                    />
                                )}
                            </NoticeActions>
                            <p
                                className="text-16-18 font-medium text-primary-700 not-empty:mt-3"
                                role="status"
                            >
                                {isWaiting && t('noInternet')}
                            </p>
                            {number !== null && (
                                <ErrorNumber
                                    label={t('number')}
                                    number={number}
                                />
                            )}
                        </>
                    ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Phone}>
                            <Phone />
                        </MovingDrawing>
                    ),
                    text: t('page'),
                    title: t('title'),
                }}
            />
        </NoticePage>
    );
}
