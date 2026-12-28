import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { assert, describe, expect, it } from 'vitest';

import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { InputGroupInput } from '~/components/ui/input-group';
import { NativeSelect } from '~/components/ui/native-select';
import { Textarea } from '~/components/ui/textarea';

describe('a field before any script has run', () => {
    it.each([
        ['input', <Input id="own" key="input" name="one" />],
        ['grouped input', <InputGroupInput id="own" key="group" name="one" />],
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

    it.each([
        ['input', <Input id="own" key="input" name="one" />],
        ['grouped input', <InputGroupInput id="own" key="group" name="one" />],
        ['textarea', <Textarea id="own" key="textarea" name="one" />],
        ['select', <NativeSelect id="own" key="select" name="one" />],
    ])('leaves an %s outside a field its own id', (_, control) => {
        const page = document.createElement('div');
        page.innerHTML = renderToStaticMarkup(control);

        expect(page.querySelector('[name="one"]')?.id).toBe('own');
    });
});

describe('a field with a hint and a fault', () => {
    it.each([
        ['input', <Input aria-required key="input" />],
        ['grouped input', <InputGroupInput aria-required key="group" />],
        ['textarea', <Textarea aria-required key="textarea" />],
        ['select', <NativeSelect aria-required key="select" />],
        ['checkbox', <Checkbox aria-required key="checkbox" />],
    ])('tells both to its %s, the hint first', (_, control) => {
        const fieldWith = (fault: string | null) => (
            <Field invalid={fault !== null}>
                <FieldLabel>Naam</FieldLabel>
                {control}
                <FieldDescription>Uitleg</FieldDescription>
                <FieldError>{fault}</FieldError>
            </Field>
        );
        const { rerender } = render(fieldWith(null));
        const [field] = screen.getAllByLabelText('Naam');
        assert(field);
        const hint = screen.getByText('Uitleg');

        expect(field.getAttribute('aria-describedby')).toBe(hint.id);
        expect(field.getAttribute('aria-invalid')).not.toBe('true');
        expect(field.getAttribute('aria-required')).toBe('true');

        rerender(fieldWith('Vul je naam in.'));
        const fault = screen.getByRole('alert');
        expect(field.getAttribute('aria-describedby')).toBe(
            `${hint.id} ${fault.id}`,
        );
        expect(field.getAttribute('aria-invalid')).toBe('true');

        rerender(fieldWith(null));
        expect(field.getAttribute('aria-describedby')).toBe(hint.id);
    });
});
