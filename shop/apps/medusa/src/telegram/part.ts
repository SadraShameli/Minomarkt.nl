import type {
    ActionCode,
    ScreenCode,
} from '@minomarkt/emails/chat/buttons';
import type { Role } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';

import type { CommandName } from './command-list.ts';
import type { ShopContext } from './context.ts';
import type { Form } from './forms/base.ts';
import type { Screen } from './screen.ts';

export interface Pressed {
    readonly page: number;
    readonly subject: string;
}

export interface Command {
    readonly name: CommandName;
    readonly open: (context: ShopContext) => Promise<Screen | null>;
    readonly preview?: (context: ShopContext) => Promise<Screen | null>;
    readonly screen?: ScreenCode;
}

export interface ScreenHandler {
    readonly code: ScreenCode;
    readonly open: (context: ShopContext, pressed: Pressed) => Promise<Screen>;
    readonly role: Role;
}

export interface ConfirmedWork {
    readonly action: StaffAction;
    readonly carryOut: (
        context: ShopContext,
        content: unknown,
    ) => Promise<Screen>;
}

export interface SelfConfirmingWork {
    readonly confirm: (
        context: ShopContext,
        secret: string,
        subject: string | null,
    ) => Promise<Screen>;
}

export interface ActionHandler {
    readonly action?: StaffAction;
    readonly afterConfirming?: ConfirmedWork | SelfConfirmingWork;
    readonly code: ActionCode;
    readonly start: (
        context: ShopContext,
        pressed: Pressed,
    ) => Promise<Screen | null>;
}

export interface TelegramPart {
    readonly actions?: readonly ActionHandler[];
    readonly command?: Command;
    readonly forms?: readonly Form[];
    readonly screens?: readonly ScreenHandler[];
}
