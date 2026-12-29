import type { FormKind } from '@minomarkt/shared/values/requests';
import { type Ref, useId } from 'react';

import { TrapField } from '~/components/page/trap-field';

import { FORM_FIELD, TRAP_FIELD } from './form-names';

export function HiddenFields({
    form,
    trap,
}: {
    readonly form: FormKind;
    readonly trap: Ref<HTMLInputElement>;
}) {
    const id = useId();

    return (
        <>
            <input name={FORM_FIELD} type="hidden" value={form} />
            <TrapField id={id} name={TRAP_FIELD} ref={trap} />
        </>
    );
}
