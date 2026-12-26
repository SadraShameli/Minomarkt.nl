import type { ComponentProps } from 'react';

import { Icon, IconName } from '~/components/icons';
import { ButtonLink } from '~/components/page/button-link';
import {
    Avatar,
    AvatarFallback,
    AvatarGroup,
    AvatarGroupCount,
} from '~/components/ui/avatar';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    ButtonGroup,
    ButtonGroupSeparator,
    ButtonGroupText,
} from '~/components/ui/button-group';
import { Kbd, KbdGroup } from '~/components/ui/kbd';
import { Spinner } from '~/components/ui/spinner';
import { Toggle } from '~/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';

const ROW = 'flex flex-wrap items-center gap-space-14';

const ACTIONS: readonly ComponentProps<typeof Button>[] = [
    { children: 'Bestel online', variant: 'default' },
    { children: 'Bekijk menu', variant: 'dark' },
    { children: 'Route plannen', variant: 'secondary' },
    { children: 'Thuisbezorgd', variant: 'outline' },
];

const SIZES: readonly ComponentProps<typeof Button>[] = [
    { children: 'Bestelbalk', size: 'bar' },
    { children: 'Menu', size: 'nav' },
    { children: 'Opslaan', size: 'sm' },
    { children: 'Cookies', size: 'xs' },
];

const SAUCES = ['Knoflooksaus', 'Sambal', 'Cocktailsaus'];

function StepButtons() {
    return (
        <div className="flex gap-space-10">
            <Button aria-label="Vorige" disabled size="icon" variant="step">
                <Icon name={IconName.Previous} />
            </Button>
            <Button aria-label="Volgende" size="icon" variant="step">
                <Icon name={IconName.Next} />
            </Button>
        </div>
    );
}

export function ButtonsExample() {
    return (
        <>
            <div className="flex flex-col gap-space-20 rounded-corner-28 bg-primary-100 p-space-24">
                <div className={ROW}>
                    {ACTIONS.map((action) => (
                        <Button key={action.variant} {...action} />
                    ))}
                </div>
                <div className={ROW}>
                    {ACTIONS.map((action) => (
                        <Button disabled key={action.variant} {...action} />
                    ))}
                </div>
            </div>
            <div className={ROW}>
                {SIZES.map((size) => (
                    <Button key={size.size} variant="dark" {...size} />
                ))}
                <Button disabled variant="dark">
                    <Spinner className="size-[1em] border-2" />
                    Even geduld
                </Button>
            </div>
            <div className={ROW}>
                <ButtonLink
                    as="a"
                    href="#buttons"
                    size="link"
                    variant="link"
                >
                    <span className="link-line">Bekijk alle gerechten</span>
                    <Icon name={IconName.Arrow} />
                </ButtonLink>
                <Button aria-expanded={false} size="nav" variant="ghost">
                    Pakketten
                    <Icon className="size-size-16" name={IconName.Chevron} />
                </Button>
                <Button aria-expanded size="nav" variant="ghost">
                    Menu
                    <Icon
                        className="size-size-16 rotate-180"
                        name={IconName.Chevron}
                    />
                </Button>
                <Button aria-label="Zoeken" size="icon-sm" variant="ghost">
                    <Icon name={IconName.Search} />
                </Button>
                <Button aria-label="Toevoegen" size="icon-xs">
                    <Icon name={IconName.Plus} />
                </Button>
                <Button
                    aria-label="Verwijderen"
                    size="icon-xs"
                    variant="destructive"
                >
                    <Icon name={IconName.Trash} />
                </Button>
            </div>
            <div className={ROW}>
                <StepButtons />
                <div
                    className="focus-on-dark rounded-corner-28 bg-primary-800 p-space-20"
                    data-tone="dark"
                >
                    <StepButtons />
                </div>
            </div>
            <ToggleGroup aria-label="Sauzen" defaultValue={['Sambal']} multiple>
                {SAUCES.map((sauce) => (
                    <ToggleGroupItem key={sauce} value={sauce}>
                        <Icon name={IconName.Check} />
                        {sauce}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
            <div className={ROW}>
                <Toggle defaultPressed variant="secondary">
                    <Icon name={IconName.Check} />
                    Statistieken
                </Toggle>
                <Toggle defaultPressed size="sm" variant="ghost">
                    Pizza
                </Toggle>
                <Toggle size="sm" variant="ghost">
                    Kapsalon
                </Toggle>
            </div>
            <div className={ROW}>
                <Badge>Halal</Badge>
                <Badge variant="vegetarian">
                    <Icon name={IconName.Check} />
                    Vegetarisch
                </Badge>
                <Badge variant="spicy">
                    <Icon name={IconName.Info} />
                    Pittig
                </Badge>
                <Badge size="sm">Nieuw</Badge>
                <Badge size="lg" variant="strong">
                    <Icon name={IconName.Check} />
                    Vers bereid
                </Badge>
                <Badge size="lg" variant="tint">
                    Voor 4 personen
                </Badge>
            </div>
            <div className={ROW}>
                <ButtonGroup aria-label="Bedrag">
                    <ButtonGroupText>€</ButtonGroupText>
                    <Button size="sm" variant="secondary">
                        10
                    </Button>
                    <ButtonGroupSeparator />
                    <Button size="sm" variant="secondary">
                        25
                    </Button>
                </ButtonGroup>
                <AvatarGroup>
                    <Avatar>
                        <AvatarFallback>AB</AvatarFallback>
                    </Avatar>
                    <Avatar>
                        <AvatarFallback>CD</AvatarFallback>
                    </Avatar>
                    <AvatarGroupCount>+3</AvatarGroupCount>
                </AvatarGroup>
                <KbdGroup>
                    <Kbd>F6</Kbd>
                    <Kbd>Esc</Kbd>
                </KbdGroup>
                <Spinner />
            </div>
        </>
    );
}
