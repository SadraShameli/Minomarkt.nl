<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\Administrator;
use App\Admin\Actor\AdministratorRegistry;
use App\Admin\Actor\AdminRole;

final class WhoScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    public function __construct(private readonly AdministratorRegistry $administrators)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Who;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $all = $this->administrators->all();
        $sections = [];

        foreach (AdminRole::cases() as $role) {
            $members = array_values(array_filter($all, static fn (Administrator $administrator): bool => $administrator->role === $role));
            $lines = array_map(fn (Administrator $administrator): ScreenLine => $this->line($administrator, $request), $members);

            $sections[] = new ScreenSection(
                sprintf('%s · %d', $role->pluralLabel(), count($members)),
                $lines !== [] ? $lines : [ScreenLine::text(__('Niemand heeft deze rol.', 'minomarkt'), Icon::Empty)],
            );
        }

        $sections[] = new ScreenSection(null, [new ScreenLine([TextSpan::italic(__('Hier zie je wie opdrachten kan uitvoeren met de bot. Pas rollen aan in wp-admin onder Notificaties › Beheerders.', 'minomarkt'))])]);

        return $this->menu(
            Icon::People,
            sprintf(__('Toegang tot de bot (%d)', 'minomarkt'), count($all)),
            $sections,
            [],
            $this->refreshRow($request, ScreenRoute::Admin),
            null,
            true,
        );
    }

    private function line(Administrator $administrator, ScreenRequest $request): ScreenLine
    {
        $spans = [
            TextSpan::bold($administrator->displayName !== '' ? $administrator->displayName : __('Naamloos', 'minomarkt')),
            new TextSpan(self::SEPARATOR . $administrator->accountsLabel()),
        ];

        $platform = $request->actor->platform;
        if ($platform !== null && $administrator->hasAccount($platform, $request->actor->externalId)) {
            $spans[] = TextSpan::italic(__(' (jij)', 'minomarkt'));
        }

        return new ScreenLine($spans, $administrator->role === AdminRole::Owner ? Icon::Settings : Icon::Customer);
    }
}
