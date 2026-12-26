import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { reportSections } from '@minomarkt/emails/chat/report';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { readPreorders } from '../../workflows/reports/read/preorders.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { PAGE_SIZE, type Screen } from '../screen.ts';

async function show(
    { shop: { scope } }: ShopContext,
    pressed: Pick<Pressed, 'page'>,
): Promise<Screen> {
    const view = await readPreorders(scope);
    const { page, sections, total } = reportSections(
        view,
        pressed.page,
        PAGE_SIZE,
    );
    return {
        back: [
            toScreen(ScreenCode.PickupDay, ButtonText.Back),
            toScreen(
                ScreenCode.Preorders,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                '',
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        pages: { code: ScreenCode.Preorders, page, subject: '', total },
        sections,
        sign: Sign.Preorder,
        title: view.title,
    };
}

const part: TelegramPart = {
    command: {
        name: 'preorders',
        open: (context) => show(context, { page: 1 }),
        screen: ScreenCode.Preorders,
    },
    screens: [{ code: ScreenCode.Preorders, open: show, role: Role.Staff }],
};

export default part;
