import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';
import { hasText } from '@payloadcms/richtext-lexical/shared';

import type { TextView } from '~/server/content-view';

export type FilledText = SerializedEditorState & TextView;

function hasParts(text: TextView | null): text is FilledText {
    return Array.isArray(text?.root.children);
}

export function isFilled(text: TextView | null): text is FilledText {
    return hasParts(text) && hasText(text);
}
