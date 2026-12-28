'use client';

import { useTranslations } from 'next-intl';

import { Streets } from '~/components/drawings/streets';
import { Button } from '~/components/ui/button';

import { Pin } from './pin';

type Props = {
    readonly canShow: boolean;
    readonly isLoading: boolean;
    readonly name: string;
    readonly onShow: () => void;
};

export function MapWaiting({ canShow, isLoading, name, onShow }: Props) {
    const t = useTranslations('common.map');

    return (
        <div className="relative grid h-full content-center justify-items-center overflow-hidden bg-primary-200 px-space-14-16 pt-space-14-16 pb-[calc(var(--spacing-size-44-48)+40px)] text-primary-950">
            <Streets className="absolute inset-0 size-full" />
            <Pin className="mb-space-28-34" name={name} />
            {canShow && (
                <div className="relative grid max-w-75 justify-items-center gap-2 rounded-corner-21-24 bg-white p-space-11-12 pb-space-12-14 text-center shadow-float noscript:hidden">
                    <Button
                        aria-busy={isLoading}
                        onClick={() => {
                            if (!isLoading) {
                                onShow();
                            }
                        }}
                        size="sm"
                        variant="dark"
                    >
                        {t('show')}
                    </Button>
                    <p className="text-[15px] leading-[1.3] text-balance">
                        {t('cookies')}
                    </p>
                </div>
            )}
        </div>
    );
}
