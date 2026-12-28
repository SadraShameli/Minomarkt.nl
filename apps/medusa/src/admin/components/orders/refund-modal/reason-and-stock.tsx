import { Label, RadioGroup, Text, Textarea } from '@medusajs/ui';
import type {
    RefundPreview,
    StockAnswer,
} from '@minomarkt/shared/shapes/refund';
import { LONGEST_REASON } from '@minomarkt/shared/values/lengths';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

const Back = { No: 'no', Yes: 'yes' } as const;

interface ReasonAndStockProps {
    readonly onChange: (changes: {
        readonly reason?: string;
        readonly stock?: readonly StockAnswer[];
    }) => void;
    readonly questions: RefundPreview['stockQuestions'];
    readonly reason: string;
    readonly stock: readonly StockAnswer[];
}

function isAbout(
    answer: StockAnswer,
    { choiceId, lineId }: Pick<StockAnswer, 'choiceId' | 'lineId'>,
): boolean {
    return answer.lineId === lineId && answer.choiceId === choiceId;
}

export function ReasonAndStock({
    onChange,
    questions,
    reason,
    stock,
}: ReasonAndStockProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-6">
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('refund.reason')}
                </Label>
                <Textarea
                    aria-describedby={`${id}-count`}
                    id={id}
                    maxLength={LONGEST_REASON}
                    onChange={({ target }) =>
                        onChange({ reason: target.value })
                    }
                    required
                    value={reason}
                />
                <Text
                    className="text-ui-fg-subtle"
                    id={`${id}-count`}
                    size="small"
                >
                    {t('refund.reasonCount', {
                        count: reason.length,
                        maximum: LONGEST_REASON,
                    })}
                </Text>
            </div>
            {questions.map((question) => {
                const { choiceId, lineId, name, pieces } = question;
                const key = `${lineId}-${choiceId ?? 'dish'}`;
                const answer = stock.find((given) => isAbout(given, question));
                const label = t('refund.backInStock', {
                    count: pieces,
                    name,
                });
                return (
                    <div className="flex flex-col gap-y-2" key={key}>
                        <Text size="small" weight="plus">
                            {label}
                        </Text>
                        <RadioGroup
                            aria-label={label}
                            onValueChange={(value) =>
                                onChange({
                                    stock: [
                                        ...stock.filter(
                                            (given) =>
                                                !isAbout(given, question),
                                        ),
                                        {
                                            backInStock: value === Back.Yes,
                                            choiceId,
                                            lineId,
                                        },
                                    ],
                                })
                            }
                            value={
                                answer === undefined
                                    ? ''
                                    : answer.backInStock
                                      ? Back.Yes
                                      : Back.No
                            }
                        >
                            {Object.values(Back).map((value) => (
                                <div
                                    className="flex items-center gap-x-3"
                                    key={value}
                                >
                                    <RadioGroup.Item
                                        id={`${id}-${key}-${value}`}
                                        value={value}
                                    />
                                    <Label
                                        htmlFor={`${id}-${key}-${value}`}
                                        size="small"
                                    >
                                        {t(`refund.${value}`)}
                                    </Label>
                                </div>
                            ))}
                        </RadioGroup>
                    </div>
                );
            })}
        </div>
    );
}
