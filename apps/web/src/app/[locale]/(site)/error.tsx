'use client';

import { useTranslations } from 'next-intl';
import type { ErrorInfo } from 'next/error';
import { useEffect, useState } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Phone } from '~/components/drawings/phone';
import { ArrowLink } from '~/components/page/arrow-link';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeActions, NoticeSign } from '~/components/page/notice-sign';
import { Button } from '~/components/ui/button';
import { routes } from '~/lib/routes';

const PHONE_IN_FOOTER = '[data-site-footer] a[href^="tel:"]';

interface ShopPhone {
    readonly address: string;
    readonly shown: string;
}

function isReportedByServer(error: unknown): boolean {
    return error instanceof Error && 'digest' in error;
}

function useShopPhone(): ShopPhone | null {
    const [phone, setPhone] = useState<ShopPhone | null>(null);

    useEffect(() => {
        const link = document.querySelector<HTMLAnchorElement>(PHONE_IN_FOOTER);
        const shown = link?.textContent.trim() ?? '';
        if (link && shown !== '') {
            setPhone({ address: link.href, shown });
        }
    }, []);

    return phone;
}

export default function SiteFault({ error, retry }: ErrorInfo) {
    const common = useTranslations('common');
    const t = useTranslations('faults');
    const phone = useShopPhone();

    useEffect(() => {
        if (!isReportedByServer(error)) {
            reportError(error);
        }
    }, [error]);

    return (
        <main>
            <NoticePage
                trail={[
                    { title: common('home'), url: routes.home },
                    { title: t('title') },
                ]}
            >
                <NoticeSign
                    face={{
                        action: (
                            <NoticeActions>
                                <Button onClick={retry}>{t('retry')}</Button>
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
        </main>
    );
}
