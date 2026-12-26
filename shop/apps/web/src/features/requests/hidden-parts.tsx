import type { FormKind } from '@minomarkt/shared/values/requests';
import { type Ref, useId } from 'react';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

import { FORM_FIELD, TRAP_FIELD } from './field-names';

const START_ADDRESS = '/api/requests/start';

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
            <div
                aria-hidden
                className="absolute -left-[10000px] size-px overflow-hidden"
            >
                <Label htmlFor={id}>Laat dit veld leeg</Label>
                <Input
                    autoComplete="off"
                    data-1p-ignore
                    data-bwignore="true"
                    data-form-type="other"
                    data-lpignore="true"
                    id={id}
                    name={TRAP_FIELD}
                    ref={trap}
                    tabIndex={-1}
                />
            </div>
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
                src={START_ADDRESS}
                width="1"
            />
        </noscript>
    );
}
