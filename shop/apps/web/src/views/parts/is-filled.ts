import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';
import { hasText } from '@payloadcms/richtext-lexical/shared';

import type { TextView } from '~/server/content';

export function isFilled(text: TextView | null): text is TextView {
    return hasText(text as unknown as SerializedEditorState | null);
}
