'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';

const Answer = { On: 'on', Off: 'off' } as const;

type Props = {
    readonly answer: boolean;
    readonly labelledBy: string;
    readonly onAnswer: (answer: boolean) => void;
};

export function KindChoice({ answer, labelledBy, onAnswer }: Props) {
    const t = useTranslations('consent');

    return (
        <ToggleGroup
            aria-labelledby={labelledBy}
            className="grid grid-cols-2 desktop:gap-2 large-text:grid-cols-1"
            onValueChange={([value]) => {
                onAnswer(value === undefined ? answer : value === Answer.On);
            }}
            value={[answer ? Answer.On : Answer.Off]}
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
    );
}
