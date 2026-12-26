import { Badge, Heading, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { LineChange, type OrderState } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

import {
    changeMoneyText,
    lostPackageTexts,
} from '../../../workflows/staff-orders/change-text.ts';
import { AmountFacts } from './order-form/amounts.tsx';
import { Fact } from './order-section.tsx';

type ChangedLine = ChangePreview['lines'][number];

function Side({
    cents,
    choices,
    label,
    pieces,
}: {
    readonly cents: number;
    readonly choices: ChangedLine['oldChoices'];
    readonly label: string;
    readonly pieces: number;
}) {
    return (
        <div>
            <Text className="text-ui-fg-subtle" size="small">
                {label}
            </Text>
            <Text size="small">
                {pieces === 0 ? '–' : `${pieces}× · ${amountText(cents)}`}
            </Text>
            {pieces > 0 && choices.length > 0 && (
                <Text size="small">{choices.map(choiceText).join(', ')}</Text>
            )}
        </div>
    );
}

function Line({ line }: { readonly line: ChangedLine }) {
    const { t } = useTranslation('orders');
    return (
        <li className="flex flex-col gap-y-2 border-b pb-3">
            <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">
                    {line.name}
                </Text>
                <Badge
                    color={line.change === LineChange.Same ? 'grey' : 'blue'}
                    size="2xsmall"
                >
                    {t(`entry.change.${line.change}`)}
                </Badge>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <Side
                    cents={line.oldCents}
                    choices={line.oldChoices}
                    label={t('entry.before')}
                    pieces={line.oldPieces}
                />
                <Side
                    cents={line.newCents}
                    choices={line.newChoices}
                    label={t('entry.after')}
                    pieces={line.newPieces}
                />
            </div>
        </li>
    );
}

export function ChangeCompare({
    preview,
    state,
}: {
    readonly preview: ChangePreview;
    readonly state: OrderState;
}) {
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-4">
            <ul className="flex flex-col gap-y-3">
                {preview.lines.map((line, place) => (
                    <Line key={line.lineId ?? `new-${place}`} line={line} />
                ))}
            </ul>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <Heading level="h3">{t('entry.before')}</Heading>
                    <AmountFacts amounts={preview.old} />
                </div>
                <div>
                    <Heading level="h3">{t('entry.after')}</Heading>
                    <AmountFacts amounts={preview.new} />
                </div>
            </div>
            <dl>
                <Fact label={t('entry.paid')}>
                    {amountText(preview.paidCents)}
                </Fact>
            </dl>
            <Text size="small" weight="plus">
                {changeMoneyText(preview, state)}
            </Text>
            {lostPackageTexts(preview).map((text) => (
                <Text key={text} size="small" weight="plus">
                    {text}
                </Text>
            ))}
        </div>
    );
}
