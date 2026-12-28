import { Input, Label, RadioGroup } from '@medusajs/ui';
import { WayToPay } from '@minomarkt/shared/values/order';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

export interface PaymentDraft {
    readonly couponCode: string;
    readonly points: string;
    readonly way: WayToPay;
}

interface PaymentProps {
    readonly balance: number;
    readonly onChange: (payment: PaymentDraft) => void;
    readonly payment: PaymentDraft;
}

export function WayChoice({
    label,
    onChange,
    way,
}: {
    readonly label: string;
    readonly onChange: (way: WayToPay) => void;
    readonly way: WayToPay;
}) {
    const id = useId();
    const { t } = useTranslation('orders');
    const ways = Object.values(WayToPay);
    return (
        <RadioGroup
            aria-label={label}
            onValueChange={(wanted) => {
                const found = ways.find((one) => one === wanted);
                if (found !== undefined) {
                    onChange(found);
                }
            }}
            value={way}
        >
            {ways.map((one) => (
                <div className="flex items-center gap-x-3" key={one}>
                    <RadioGroup.Item id={`${id}-${one}`} value={one} />
                    <Label htmlFor={`${id}-${one}`} size="small">
                        {t(`entry.ways.${one}`)}
                    </Label>
                </div>
            ))}
        </RadioGroup>
    );
}

export function Payment({ balance, onChange, payment }: PaymentProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-4">
            <WayChoice
                label={t('entry.parts.payment')}
                onChange={(way) => onChange({ ...payment, way })}
                way={payment.way}
            />
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={`${id}-coupon`} size="small" weight="plus">
                    {t('entry.coupon')}
                </Label>
                <Input
                    autoComplete="off"
                    id={`${id}-coupon`}
                    onChange={({ target }) =>
                        onChange({ ...payment, couponCode: target.value })
                    }
                    value={payment.couponCode}
                />
            </div>
            {balance > 0 && (
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${id}-points`} size="small" weight="plus">
                        {t('entry.points', { balance })}
                    </Label>
                    <Input
                        id={`${id}-points`}
                        max={balance}
                        min={0}
                        onChange={({ target }) =>
                            onChange({ ...payment, points: target.value })
                        }
                        type="number"
                        value={payment.points}
                    />
                </div>
            )}
        </div>
    );
}
