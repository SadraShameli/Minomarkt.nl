<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Cli\DigestEveningCommand;
use App\Cli\DigestMorningCommand;
use App\Cli\PickupReminderCommand;
use App\Cli\Schedule\ScheduleState;
use App\Cli\Schedule\ScheduleStateUnavailable;
use App\Cli\StaffPrepCommand;
use App\ThirdParty\Notifications\Chat\ChatHealth;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;
use App\ThirdParty\Printing\Jobs\PrintStation;
use App\ThirdParty\Printing\Jobs\PrintStationStore;
use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;

final class SystemHealthScreen extends AbstractMenuScreen
{
    /** @param list<ChatWebhookRegistrar> $registrars */
    public function __construct(
        private readonly array $registrars,
        private readonly ScheduleState $schedule = new ScheduleState(),
        private readonly PrintStationStore $printers = new PrintStationStore(),
    ) {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::SystemHealth;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function build(ScreenRequest $request): Screen
    {
        $section = [ScreenLine::text(sprintf(__('Laatste Telegram-bezorging: %s', 'minomarkt'), self::time($this->delivery())))];
        foreach ($this->registrars as $registrar) {
            foreach ($registrar->status() as $endpoint) {
                $section[] = ScreenLine::text(sprintf(
                    __('%1$s · %2$s · wachtende updates: %3$s', 'minomarkt'),
                    $endpoint->endpoint,
                    $endpoint->registered ? __('gekoppeld', 'minomarkt') : __('controle nodig', 'minomarkt'),
                    $endpoint->pendingUpdates !== null ? (string) $endpoint->pendingUpdates : '?',
                ));
            }
        }

        $scheduled = [];
        foreach ([
            StaffPrepCommand::COMMAND => __('Keuken- en afhaalmeldingen', 'minomarkt'),
            PickupReminderCommand::COMMAND => __('Afhaalherinneringen', 'minomarkt'),
            DigestMorningCommand::COMMAND => __('Ochtendrapport', 'minomarkt'),
            DigestEveningCommand::COMMAND => __('Dagrapport', 'minomarkt'),
        ] as $command => $label) {
            try {
                $time = self::time($this->schedule->lastSuccess($command));
            } catch (ScheduleStateUnavailable) {
                $time = __('status onbeschikbaar', 'minomarkt');
            }
            $scheduled[] = ScreenLine::text(sprintf(
                __('%1$s · uitgevoerd %2$s · verstuurd %3$s', 'minomarkt'),
                $label,
                $time,
                self::time($this->schedule->lastDelivery($command)),
            ));
        }

        try {
            $printers = array_map(PrintScreen::stationLine(...), array_values(array_filter(
                $this->printers->all(),
                static fn (PrintStation $station): bool => $station->enabled,
            )));
        } catch (PrintStorageUnavailable) {
            $printers = [ScreenLine::text(__('Printerstatus onbeschikbaar.', 'minomarkt'), Icon::Warning)];
        }

        return $this->menu(Icon::Settings, __('Systeemstatus', 'minomarkt'), [
            new ScreenSection(__('Telegram', 'minomarkt'), $section),
            new ScreenSection(__('Laatste geslaagde geplande taken', 'minomarkt'), $scheduled),
            new ScreenSection(__('Bonprinter', 'minomarkt'), $printers !== [] ? $printers : [self::emptyLine(__('Geen printer gekoppeld.', 'minomarkt'))]),
        ], [new ButtonRow([
            Button::navigate(__('Bonprinter', 'minomarkt'), ScreenRoute::Print),
            Button::navigate(__('Beheerlog', 'minomarkt'), ScreenRoute::AuditLog),
        ])], $this->refreshRow($request, ScreenRoute::Admin), null, true);
    }

    private function delivery(): ?\DateTimeImmutable
    {
        return ChatHealth::lastDelivery(ChatPlatform::Telegram);
    }

    private static function time(?\DateTimeImmutable $date): string
    {
        return $date !== null ? PlainText::dateTime($date) : __('nog niet vastgelegd', 'minomarkt');
    }
}
