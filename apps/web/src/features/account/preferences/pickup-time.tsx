import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import {
    Direction,
    directionOf,
    type Locale,
} from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import {
    NativeSelect,
    NativeSelectOption,
} from '~/components/ui/native-select';
import {
    AccountPart,
    PART_TEXT,
    PartTitle,
} from '~/features/account/account-part';

const NO_PREFERENCE = '';
const KEPT_TOGETHER_START = '\u2066';
const KEPT_TOGETHER_END = '\u2069';

function rangeFrom(
    start: ClockTime,
    slotMinutes: number,
    locale: Locale,
): string {
    const [hours = 0, minutes = 0] = start.split(':').map(Number);
    const end = new Date(Date.UTC(2000, 0, 1, hours, minutes + slotMinutes));
    const range = `${start}–${end.toISOString().slice(11, 16)}`;
    return directionOf(locale) === Direction.RightToLeft
        ? `${KEPT_TOGETHER_START}${range}${KEPT_TOGETHER_END}`
        : range;
}

interface PickupTimeProps {
    readonly chosen: ClockTime | null;
    readonly onChoose: (time: ClockTime | null) => void;
    readonly slotMinutes: number;
    readonly times: readonly ClockTime[];
}

export function PickupTime({
    chosen,
    onChoose,
    slotMinutes,
    times,
}: PickupTimeProps) {
    const locale = useLocale();
    const t = useTranslations('account.preferences.pickupTime');
    const id = useId();

    return (
        <AccountPart>
            <div>
                <PartTitle>
                    <label htmlFor={id}>{t('title')}</label>
                </PartTitle>
                <p className={PART_TEXT} id={`${id}-text`}>
                    {t('text')}
                </p>
            </div>
            <div className="desktop:max-w-[360px]">
                <NativeSelect
                    aria-describedby={`${id}-text`}
                    id={id}
                    name="pickupTime"
                    onChange={({ currentTarget: { value } }) =>
                        onChoose(value === NO_PREFERENCE ? null : value)
                    }
                    value={chosen ?? NO_PREFERENCE}
                >
                    <NativeSelectOption value={NO_PREFERENCE}>
                        {t('none')}
                    </NativeSelectOption>
                    {times.map((time) => (
                        <NativeSelectOption key={time} value={time}>
                            {rangeFrom(time, slotMinutes, locale)}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
            </div>
        </AccountPart>
    );
}
