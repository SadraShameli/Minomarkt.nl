'use client';

import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldLabel } from '~/components/ui/field';

const BOX_ID = 'afrekenen-geen-beoordeling';
const TEXT_ID = `${BOX_ID}-uitleg`;

export function ReviewNotice({
    isRefused,
    onRefuse,
}: {
    readonly isRefused: boolean;
    readonly onRefuse: (isRefused: boolean) => void;
}) {
    return (
        <div className="col-span-full grid gap-space-10">
            <p id={TEXT_ID}>
                Na het afhalen vragen we je per e-mail één keer om een
                beoordeling.
            </p>
            <Field orientation="horizontal">
                <Checkbox
                    aria-describedby={TEXT_ID}
                    checked={isRefused}
                    id={BOX_ID}
                    onCheckedChange={onRefuse}
                />
                <FieldLabel htmlFor={BOX_ID}>Liever niet</FieldLabel>
            </Field>
        </div>
    );
}
