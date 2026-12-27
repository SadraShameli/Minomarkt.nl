import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Field, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { NativeSelect } from '~/components/ui/native-select';
import { Textarea } from '~/components/ui/textarea';

describe('a field before any script has run', () => {
    it.each([
        ['input', <Input id="own" key="input" name="one" />],
        ['textarea', <Textarea id="own" key="textarea" name="one" />],
        ['select', <NativeSelect id="own" key="select" name="one" />],
    ])('has a label that belongs to its %s', (_, control) => {
        const page = document.createElement('div');
        page.innerHTML = renderToStaticMarkup(
            <Field>
                <FieldLabel>Naam</FieldLabel>
                {control}
            </Field>,
        );
        const label = page.querySelector('label');

        expect(label?.htmlFor).not.toBe('');
        expect(page.querySelector('[name="one"]')?.id).toBe(label?.htmlFor);
    });
});
