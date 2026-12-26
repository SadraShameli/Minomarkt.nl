import * as z from 'zod';

import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail } from '../../layout/link-mail.tsx';
import { onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { LinkValues } from '../../lib/values.ts';

export const emailChangeNotice = defineMessage({
    kind: MessageKind.EmailChangeNotice,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres wijzigen: melding aan het oude adres',
    startsOn: true,
    values: LinkValues.extend({
        newEmail: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_, shop) => withShopName('Je e-mailadres wordt gewijzigd', shop),
    body: ({ address, newEmail }, shop) => (
        <LinkMail
            button="Dit was ik niet"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={`Met deze knop zet je je oude e-mailadres terug, ook als het al is gewijzigd. De knop werkt ${validityText(LINK_MINUTES[LinkKind.EmailUndo])} en eenmalig.`}
            text={`Er is gevraagd om het e-mailadres van je account bij ${shop.name} te wijzigen in ${newEmail}. Was jij dit? Dan hoef je niets te doen.`}
            title="Je e-mailadres wordt gewijzigd"
        />
    ),
    isStillUseful: untilExpired,
});
