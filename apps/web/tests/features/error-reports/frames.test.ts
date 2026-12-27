import { expect, it } from 'vitest';

import { withAbsoluteFilename } from '~/features/error-reports/frames';

it.each([
    ['./.next/server/chunks/a.js', 'app:///.next/server/chunks/a.js'],
    ['/app/server.js', '/app/server.js'],
    ['native', 'native'],
])('turns %s into a path Sentry finds the source map for', (from, to) => {
    expect(withAbsoluteFilename({ filename: from, lineno: 9 })).toEqual({
        filename: to,
        lineno: 9,
    });
});

it('leaves a place without a file as it is', () => {
    expect(withAbsoluteFilename({ lineno: 9 })).toEqual({ lineno: 9 });
});
