import { toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { FileButton } from '~/admin/components/file-button';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string | string[]) => [key].flat().at(-1),
    }),
}));

const ask = vi.fn();
const names: string[] = [];

async function press(): Promise<HTMLElement> {
    render(
        <FileButton address="/admin/shop/log/file" name="logboek.csv">
            Downloaden
        </FileButton>,
    );
    const button = screen.getByRole('button');
    await act(async () => {
        fireEvent.click(button);
    });
    return button;
}

beforeEach(() => {
    vi.restoreAllMocks();
    ask.mockReset();
    names.length = 0;
    vi.stubGlobal('fetch', ask);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invented');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function save(this: HTMLAnchorElement) {
            names.push(this.download);
        },
    );
});

it('waits while the file is made, and saves it under its name', async () => {
    const { promise, resolve } = Promise.withResolvers<Response>();
    ask.mockReturnValue(promise);
    const button = await press();
    expect(button.hasAttribute('disabled')).toBe(true);
    await act(async () => {
        resolve(
            new Response('a;b', {
                headers: {
                    'content-disposition':
                        'attachment; filename="logboek-2027-01-09.csv"',
                },
            }),
        );
    });
    expect(names).toEqual(['logboek-2027-01-09.csv']);
    expect(button.hasAttribute('disabled')).toBe(false);
});

it.each([
    [
        'the shop refuses',
        async () =>
            Response.json(
                { code: ProblemCode.NotAllowed, values: {} },
                { status: 403 },
            ),
        'problems.not_allowed',
    ],
    [
        'there is no answer',
        async () => {
            throw new TypeError('Failed to fetch');
        },
        'problems.no_answer',
    ],
])('says so when %s', async (_name, answer, text) => {
    const warn = vi.spyOn(toast, 'warning').mockReturnValue('');
    ask.mockImplementation(answer);
    await press();
    expect(names).toEqual([]);
    expect(warn).toHaveBeenLastCalledWith(text);
});
