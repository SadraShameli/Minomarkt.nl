import { describe, expect, it } from 'vitest';

import { withDots } from '~/features/menu-designs/words';

describe('the parts of one line', () => {
    it('have a dot between those that are filled', () => {
        expect(withDots(['a', '', 'b'])).toBe('a · b');
        expect(withDots(['', ''])).toBe('');
    });
});
