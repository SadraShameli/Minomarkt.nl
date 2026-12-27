'use client';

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
const TRAIL = [
    { title: 'Home', url: routes.home },
    { title: 'Er ging iets mis' },
];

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
    const phone = useShopPhone();

    useEffect(() => {
        if (!isReportedByServer(error)) {
            reportError(error);
        }
    }, [error]);

    return (
        <main>
            <NoticePage trail={TRAIL}>
                <NoticeSign
                    face={{
                        action: (
                            <NoticeActions>
                                <Button onClick={retry}>
                                    Opnieuw proberen
                                </Button>
                                {phone && (
                                    <ArrowLink
                                        link={{
                                            title: `Bel ${phone.shown}`,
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
                        text: 'Deze pagina kon niet worden geladen. Probeer het opnieuw of bel ons.',
                        title: 'Er ging iets mis',
                    }}
                />
            </NoticePage>
        </main>
    );
}
