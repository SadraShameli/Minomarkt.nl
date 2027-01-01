import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { PressScript } from '~/components/frame/press-script';
import { PhotoScripts } from '~/components/photo/photo-scripts';

it.each([
    ['keeps early presses', PressScript, 'keepPresses'],
    ['brings photos in softly', PhotoScripts, 'fadePhotos'],
])('the server writes the script that %s in the page', (_, Script, name) => {
    const page = renderToStaticMarkup(
        createElement(Script, { nonce: 'invented' }),
    );
    expect(page).toMatch(/^<script nonce="invented">\(function /);
    expect(page).toContain(name);
    expect(page).toMatch(/\)<\/script>$/);
});
