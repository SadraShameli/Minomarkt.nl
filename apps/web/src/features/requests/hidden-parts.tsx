import type { FormKind } from '@minomarkt/shared/values/requests';
import { type Ref, useId } from 'react';

import { TrapField } from '~/components/page/trap-field';
import { apiRoutes } from '~/lib/routes';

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

export function StartWithoutScripts() {
    return (
        <noscript>
            <img
                alt=""
                className="sr-only"
                height="1"
                src={apiRoutes.requestStart}
                width="1"
            />
        </noscript>
    );
}
