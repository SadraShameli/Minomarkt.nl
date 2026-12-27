'use client';

import { Check } from 'lucide-react';

import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';

import { NOTICE_TEXTS } from './notice/texts';

const Answer = { On: 'on', Off: 'off' } as const;

type Props = {
    readonly answer: boolean;
    readonly labelledBy: string;
    readonly onAnswer: (answer: boolean) => void;
};

export function KindChoice({ answer, labelledBy, onAnswer }: Props) {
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
                {NOTICE_TEXTS.on}
            </ToggleGroupItem>
            <ToggleGroupItem
                className="h-touch desktop:h-13.5"
                value={Answer.Off}
            >
                <Check />
                {NOTICE_TEXTS.off}
            </ToggleGroupItem>
        </ToggleGroup>
    );
}
