import type { ReactNode } from 'react';

import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';

import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';

it.each<[string, ReactNode]>([
    ['a text field', <Input id="own-id" key="input" />],
    ['a large text field', <Textarea id="own-id" key="textarea" />],
    ['a box', <Checkbox id="own-id" key="checkbox" />],
])('ties the label to %s before any script runs', (_, control) => {
    const page = document.createElement('div');
    page.innerHTML = renderToString(
        <Field>
            <FieldLabel>Naam</FieldLabel>
            {control}
        </Field>,
    );
    const target = page.querySelector('label')?.htmlFor ?? '';

    expect(target).not.toBe('');
    expect(page.querySelector(`[id="${target}"]`)).not.toBeNull();
});
