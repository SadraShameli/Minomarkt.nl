import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RefuseLargeFiles } from '~/content/admin/refuse-large-files';
import { LARGEST_FILE_BYTES } from '~/content/utilities/upload-size';

const { error } = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock('@payloadcms/ui', () => ({ toast: { error } }));

function choose(size: number) {
    const seen = vi.fn();
    const { container } = render(
        <RefuseLargeFiles>
            <input onChange={seen} type="file" />
        </RefuseLargeFiles>,
    );
    const input = container.querySelector('input');
    if (input === null) {
        throw new Error('The field is not there');
    }
    const file = new File([''], 'film.mp4');
    Object.defineProperty(file, 'size', { value: size });
    Object.defineProperty(input, 'files', { value: [file] });
    fireEvent.change(input);
    return seen;
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('a file that is chosen in the editor', () => {
    it('goes on when it is not over 95 MB', () => {
        expect(choose(LARGEST_FILE_BYTES)).toHaveBeenCalledOnce();
        expect(error).not.toHaveBeenCalled();
    });

    it('is stopped when it is dropped, too', () => {
        const seen = vi.fn();
        const { container } = render(
            <RefuseLargeFiles>
                <div onDrop={seen} />
            </RefuseLargeFiles>,
        );
        const place = container.querySelector('div');
        const dataTransfer = new DataTransfer();
        const file = new File([''], 'film.mp4');
        Object.defineProperty(file, 'size', {
            value: LARGEST_FILE_BYTES + 1,
        });
        dataTransfer.items.add(file);
        const drop = new Event('drop', { bubbles: true, cancelable: true });
        Object.defineProperty(drop, 'dataTransfer', { value: dataTransfer });
        place?.dispatchEvent(drop);
        expect(seen).not.toHaveBeenCalled();
        expect(drop.defaultPrevented).toBe(true);
    });

    it('stops before the field sees it, with a message', () => {
        expect(choose(LARGEST_FILE_BYTES + 1)).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledExactlyOnceWith(
            'Dit bestand is te groot. Een bestand mag hoogstens 95 MB zijn. film.mp4',
        );
    });
});
