import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import GlobalError from '~/app/global-error';

it.each([
    ['tells an error of the browser', new Error('private words'), 1],
    [
        'does not tell an error of the server twice',
        Object.assign(new Error('private words'), { digest: 'invented' }),
        0,
    ],
])('%s', (_, error, times) => {
    const tell = vi.fn();
    vi.stubGlobal('reportError', tell);
    vi.spyOn(console, 'error').mockReturnValue(undefined);
    render(<GlobalError error={error} />);
    expect(tell).toHaveBeenCalledTimes(times);
    expect(screen.getByRole('button').textContent).toBe('Opnieuw proberen');
    expect(document.body.textContent).toContain('Er ging iets mis');
    expect(document.body.textContent).not.toContain('private words');
    vi.unstubAllGlobals();
});
