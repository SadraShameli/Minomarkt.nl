import { Input, Label, RadioGroup, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type {
    OrderForStaff,
    OrderLine,
} from '@minomarkt/shared/shapes/order';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';

import { CALM_WHEN_WRONG } from '~/admin/components/settings/field-frame';

import { type Choice, piecesLeft } from './target';

const What = z.enum(RefundWhat);

interface ChooseProps extends Pick<OrderForStaff, 'lines' | 'nextPieceCents'> {
    readonly choice: Choice;
    readonly leftCents: number;
    readonly onChange: (choice: Choice) => void;
}

function LineField({
    line,
    nextPieceCents,
    onChange,
    value,
}: {
    readonly line: OrderLine;
    readonly nextPieceCents: number;
    readonly onChange: (pieces: number) => void;
    readonly value: number;
}) {
    const id = useId();
    const { t } = useTranslation('orders');
    const left = piecesLeft(line);
    const choices = line.choices.map(choiceText).join(', ');
    return (
        <li className="flex items-center justify-between gap-x-4">
            <div className="flex flex-col">
                <Label htmlFor={id} size="small" weight="plus">
                    {line.name}
                </Label>
                <Text
                    className="text-ui-fg-subtle"
                    id={`${id}-hint`}
                    size="small"
                >
                    {[
                        choices,
                        left === 0
                            ? t('refund.nothingLeft')
                            : t('refund.perPiece', {
                                  amount: amountText(nextPieceCents),
                                  count: left,
                              }),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
            </div>
            <div className="w-20 shrink-0">
                <Input
                    aria-describedby={`${id}-hint`}
                    className={CALM_WHEN_WRONG}
                    disabled={left === 0}
                    id={id}
                    max={left}
                    min={0}
                    onChange={({ target }) =>
                        onChange(
                            Math.min(
                                left,
                                Math.max(
                                    0,
                                    Math.trunc(Number(target.value) || 0),
                                ),
                            ),
                        )
                    }
                    step={1}
                    type="number"
                    value={value}
                />
            </div>
        </li>
    );
}

export function Choose({
    choice,
    leftCents,
    lines,
    nextPieceCents,
    onChange,
}: ChooseProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-6">
            <RadioGroup
                aria-label={t('refund.what')}
                onValueChange={(what) =>
                    onChange({ ...choice, what: What.parse(what) })
                }
                value={choice.what}
            >
                {Object.values(RefundWhat).map((what) => (
                    <div className="flex items-center gap-x-3" key={what}>
                        <RadioGroup.Item id={`${id}-${what}`} value={what} />
                        <Label htmlFor={`${id}-${what}`} size="small">
                            {t(`refund.whats.${what}`)}
                        </Label>
                    </div>
                ))}
            </RadioGroup>
            {choice.what === RefundWhat.Lines && (
                <ul className="flex flex-col gap-y-4">
                    {lines.map((line) => (
                        <LineField
                            key={line.id}
                            line={line}
                            nextPieceCents={nextPieceCents[line.id] ?? 0}
                            onChange={(pieces) =>
                                onChange({
                                    ...choice,
                                    pieces: {
                                        ...choice.pieces,
                                        [line.id]: pieces,
                                    },
                                })
                            }
                            value={choice.pieces[line.id] ?? 0}
                        />
                    ))}
                </ul>
            )}
            {choice.what === RefundWhat.Amount && (
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${id}-cents`} size="small" weight="plus">
                        {t('refund.amount')}
                    </Label>
                    <Input
                        aria-describedby={`${id}-most`}
                        id={`${id}-cents`}
                        inputMode="decimal"
                        onChange={({ target }) =>
                            onChange({ ...choice, amount: target.value })
                        }
                        placeholder="7,50"
                        value={choice.amount}
                    />
                    <Text
                        className="text-ui-fg-subtle"
                        id={`${id}-most`}
                        size="small"
                    >
                        {t('refund.most', { amount: amountText(leftCents) })}
                    </Text>
                </div>
            )}
        </div>
    );
}
