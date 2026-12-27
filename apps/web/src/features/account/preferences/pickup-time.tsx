import type { ClockTime } from '@minomarkt/shared/shapes/basics';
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

function rangeFrom(start: ClockTime, slotMinutes: number): string {
    const [hours = 0, minutes = 0] = start.split(':').map(Number);
    const end = new Date(Date.UTC(2000, 0, 1, hours, minutes + slotMinutes));
    return `${start}–${end.toISOString().slice(11, 16)}`;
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
    const id = useId();

    return (
        <AccountPart>
            <div>
                <PartTitle>
                    <label htmlFor={id}>Voorkeur afhaaltijd</label>
                </PartTitle>
                <p className={PART_TEXT} id={`${id}-text`}>
                    Bij het afrekenen selecteren we deze afhaaltijd als die
                    beschikbaar is.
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
                        Geen voorkeur
                    </NativeSelectOption>
                    {times.map((time) => (
                        <NativeSelectOption key={time} value={time}>
                            {rangeFrom(time, slotMinutes)}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
            </div>
        </AccountPart>
    );
}
