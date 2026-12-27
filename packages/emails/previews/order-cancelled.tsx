import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { previewOf } from './_preview.ts';

const Preview = previewOf(MessageKind.OrderCancelled);

export default Preview;
