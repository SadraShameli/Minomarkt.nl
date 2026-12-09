<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Admin\Command\CommandCatalog;
use App\Admin\Command\CommandDescriptor;

final class HelpScreen extends AbstractMenuScreen
{
    public function route(): ScreenRoute
    {
        return ScreenRoute::Help;
    }

    public function build(ScreenRequest $request): Screen
    {
        $sections = [new ScreenSection(null, [ScreenLine::text(__('Stuur een opdracht uit de lijst, of tik op Hoofdmenu om de knoppen te gebruiken. Vervang ‘nummer’ door het bestelnummer. Tussen [ ] staan extra opties die je kunt weglaten.', 'minomarkt'))])];
        foreach (CommandCatalog::grouped($request->actor->role ?? AdminRole::Staff) as $section => $descriptors) {
            $sections[] = new ScreenSection($section, array_map(
                static fn (CommandDescriptor $descriptor): ScreenLine => new ScreenLine([
                    TextSpan::code($descriptor->usage()),
                    new TextSpan(' · ' . $descriptor->description),
                ]),
                $descriptors,
            ));
        }

        return $this->invokerOnly(
            __('Hulp bij de Mino-bot', 'minomarkt'),
            Icon::Help,
            $sections,
            [],
            $this->homeRow(),
        );
    }
}
