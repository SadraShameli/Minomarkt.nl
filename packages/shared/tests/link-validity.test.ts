import { describe, expect, it } from 'vitest';

import {
    LINK_MINUTES,
    PRIVACY_FILE_MINUTES,
    validityText,
} from '../src/link-validity.ts';
import { LinkKind } from '../src/values/people.ts';

describe('how long a link lives', () => {
    it.each([
        [LINK_MINUTES[LinkKind.SignIn], '15 minuten'],
        [LINK_MINUTES[LinkKind.EmailChange], '60 minuten'],
        [LINK_MINUTES[LinkKind.SetPassword], '24 uur'],
        [LINK_MINUTES[LinkKind.EmailUndo], '7 dagen'],
        [PRIVACY_FILE_MINUTES, '7 dagen'],
    ])('%i minutes reads as %s', (minutes, text) => {
        expect(validityText(minutes)).toBe(text);
    });
});
