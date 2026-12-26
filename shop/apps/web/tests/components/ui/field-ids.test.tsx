import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Field, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { InputGroup, InputGroupInput } from '~/components/ui/input-group';
import { Textarea } from '~/components/ui/textarea';

const ID = 'own-id';

describe('a field before the scripts run', () => {
    it.each([
        ['input', <Input id={ID} key="input" />],
        [
            'input',
            <InputGroup key="group">
                <InputGroupInput id={ID} />
            </InputGroup>,
        ],
        ['textarea', <Textarea id={ID} key="textarea" />],
    ])('ties the label to the %s', (tag, control) => {
        const place = document.createElement('div');
        place.innerHTML = renderToStaticMarkup(
            <Field>
                <FieldLabel htmlFor={ID}>Naam</FieldLabel>
                {control}
            </Field>,
        );
        expect(place.querySelector('label')?.htmlFor).toBe(ID);
        expect(place.querySelector(tag)?.id).toBe(ID);
    });
});
