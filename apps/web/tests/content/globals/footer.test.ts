import type { Field } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { footer } from '~/content/globals/footer';

vi.mock('~/environment', () => ({ environment: {} }));

function startValues(fields: readonly Field[]): Record<string, unknown> {
    return Object.fromEntries(
        fields.flatMap((field) => {
            if (field.type === 'group') {
                return Object.entries(startValues(field.fields));
            }
            return field.type === 'checkbox'
                ? [[field.name, field.defaultValue]]
                : [];
        }),
    );
}

describe('footer', () => {
    it('starts as today: no large logo, the rest on', () => {
        expect(startValues(footer.fields)).toEqual({
            newsletterForm: true,
            showLogo: false,
            showLogos: true,
            showSocials: true,
        });
    });

    it('can be looked at before publishing and goes back', () => {
        expect(footer.versions).toMatchObject({ drafts: true, max: 50 });
    });
});
