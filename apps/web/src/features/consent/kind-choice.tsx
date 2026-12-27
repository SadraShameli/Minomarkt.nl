'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';

import type { AskedKind } from './choice';

const Answer = { On: 'on', Off: 'off' } as const;

export type Answers = Readonly<Record<AskedKind, boolean | null>>;

type Props = {
    readonly answer: boolean | null;
    readonly isMissing?: boolean;
    readonly labelledBy: string;
    readonly onAnswer: (answer: boolean) => void;
};

function valueOf(answer: boolean | null): string[] {
    return answer === null ? [] : [answer ? Answer.On : Answer.Off];
}

export function KindChoice({
    answer,
    isMissing = false,
    labelledBy,
    onAnswer,
}: Props) {
    const t = useTranslations('consent');
    const messageId = useId();

    return (
        <>
            <ToggleGroup
                aria-describedby={isMissing ? messageId : undefined}
                aria-labelledby={labelledBy}
                className="grid grid-cols-2 desktop:gap-2 large-text:grid-cols-1"
                onValueChange={([value]) => {
                    if (value !== undefined) {
                        onAnswer(value === Answer.On);
                    }
                }}
                value={valueOf(answer)}
                variant="secondary"
            >
                <ToggleGroupItem
                    className="h-touch desktop:h-13.5"
                    value={Answer.On}
                >
                    <Check />
                    {t('on')}
                </ToggleGroupItem>
                <ToggleGroupItem
                    className="h-touch desktop:h-13.5"
                    value={Answer.Off}
                >
                    <Check />
                    {t('off')}
                </ToggleGroupItem>
            </ToggleGroup>
            {isMissing && (
                <p
                    className="mt-2 text-15-16 font-bold text-primary-700"
                    id={messageId}
                    role="alert"
                >
                    {t('chooseFirst')}
                </p>
            )}
        </>
    );
}
