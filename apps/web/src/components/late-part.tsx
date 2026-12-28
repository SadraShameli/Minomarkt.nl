'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, useTransition } from 'react';

import { Button } from '~/components/ui/button';
import { type OnDemand, onDemand, usePart } from '~/lib/on-demand';

import { showMissingPart } from './messages';

export function MissingPart({ load }: Pick<OnDemand<unknown>, 'load'>) {
    const t = useTranslations('faults');
    const [isLoading, startLoading] = useTransition();

    const tryAgain = () => {
        startLoading(async () => {
            try {
                await load();
            } catch (error) {
                reportError(error);
                showMissingPart();
            }
        });
    };

    return (
        <div className="grid justify-items-start gap-4" role="alert">
            <p>{t('missingPart')}</p>
            <Button
                aria-busy={isLoading}
                aria-disabled={isLoading}
                onClick={tryAgain}
                size="sm"
            >
                {t('retry')}
            </Button>
        </div>
    );
}

export function askedAgain<Props extends object>(
    ask: () => Promise<ComponentType<Props>>,
): () => Promise<ComponentType<Props>> {
    const part = onDemand(async () => ({ Part: await ask() }));

    function AskedAgain(props: Props) {
        const loaded = usePart(part);
        return loaded === null ? (
            <MissingPart load={part.load} />
        ) : (
            <loaded.Part {...props} />
        );
    }

    return async () => {
        try {
            return (await part.load()).Part;
        } catch (error) {
            reportError(error);
            return AskedAgain;
        }
    };
}
