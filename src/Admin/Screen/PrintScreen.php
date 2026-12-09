<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Print\ReceiptExportInput;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Report\DocumentFormat;
use App\Order\Order;
use App\ThirdParty\Printing\Jobs\PrintJob;
use App\ThirdParty\Printing\Jobs\PrintJobStatus;
use App\ThirdParty\Printing\Jobs\PrintJobStore;
use App\ThirdParty\Printing\Jobs\PrintStation;
use App\ThirdParty\Printing\Jobs\PrintStationStore;
use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;
use App\ThirdParty\Printing\PrintAdminPage;

final class PrintScreen extends AbstractMenuScreen
{
    private const RECENT_LISTED = 4;

    private const NUMBER_PREFIX = '#';

    public function __construct(
        private readonly PrintJobStore $jobs = new PrintJobStore(),
        private readonly PrintStationStore $stations = new PrintStationStore(),
    ) {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Print;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $argument = ltrim(trim($request->argument), self::NUMBER_PREFIX);

        try {
            return ctype_digit($argument) ? $this->order((int) $argument, $request->actor) : $this->queue($request);
        } catch (PrintStorageUnavailable) {
            return $this->menu(Icon::Printer, __('Bonprinter', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(__('Printgegevens zijn niet beschikbaar.', 'minomarkt'), Icon::Warning),
            ])], [], $this->refreshRow($request), null, true);
        }
    }

    private function queue(ScreenRequest $request): Screen
    {
        $jobs = $this->jobs->forBoard(self::RECENT_LISTED);
        $active = count(array_filter($jobs, static fn (PrintJob $job): bool => $job->status->active()));
        $slice = PageSlice::of($jobs, $request->page);
        $stations = array_values(array_filter($this->stations->all(), static fn (PrintStation $station): bool => $station->enabled));
        $sections = [
            new ScreenSection(__('Printers', 'minomarkt'), $stations !== []
                ? array_map(self::stationLine(...), $stations)
                : [self::emptyLine(__('Geen printer gekoppeld.', 'minomarkt'))]),
            new ScreenSection(sprintf(__('Printtaken · %d open', 'minomarkt'), $active), $slice->items !== []
                ? array_map(self::jobLine(...), $slice->items)
                : [self::emptyLine(__('Er zijn geen printtaken.', 'minomarkt'))]),
        ];
        $ids = array_unique(array_map(static fn (PrintJob $job): int => $job->orderId, $slice->items));
        $buttons = array_map(fn (int $id): Button => Button::navigate('#' . $id, $this->route(), (string) $id), $ids);
        $rows = array_map(static fn (array $row): ButtonRow => new ButtonRow(array_values($row)), array_chunk($buttons, 4));

        return $this->menu(Icon::Printer, __('Bonprinter', 'minomarkt'), $sections, $rows, $this->refreshRow($request), $slice->pagination($this->route(), ''), true);
    }

    private function order(int $orderId, ActorIdentity $actor): Screen
    {
        $order = Order::find($orderId);
        $navigation = new ButtonRow([self::backButton(ScreenRoute::Print), self::homeButton()]);

        if ($order === null) {
            return $this->menu(Icon::Printer, sprintf(__('Bestelling #%d', 'minomarkt'), $orderId), [new ScreenSection(null, [
                self::emptyLine(__('Ik kan deze bestelling niet vinden. Controleer het bestelnummer en probeer het opnieuw.', 'minomarkt'), Icon::Search),
            ])], [], $navigation);
        }

        $rows = [];
        try {
            $jobs = $this->jobs->forOrder($orderId);
            $status = $jobs === []
                ? [ScreenLine::text(__('Er is nog geen printtaak voor deze bestelling.', 'minomarkt'), Icon::Empty)]
                : array_map(self::jobLine(...), array_slice($jobs, 0, self::RECENT_LISTED));
            $rows[] = $this->printRow($jobs, $order);
        } catch (PrintStorageUnavailable) {
            $status = [ScreenLine::text(__('De printstatus is tijdelijk niet beschikbaar.', 'minomarkt'), Icon::Warning)];
        }

        if ($actor->platform !== null && ctype_digit($actor->externalId)) {
            $rows[] = new ButtonRow(array_map(
                static fn (DocumentFormat $format): Button => Button::action(
                    $format->label(),
                    AdminActionKey::ReceiptExport,
                    (new ReceiptExportInput($format, $order->id(), $actor->externalId))->argument(),
                ),
                DocumentFormat::cases(),
            ));
        }

        return $this->menu(
            Icon::Printer,
            sprintf(__('Bon #%s', 'minomarkt'), $order->number()),
            [new ScreenSection(null, [OrderLines::listLine($order), ...$status])],
            $rows,
            $navigation,
            null,
            true,
        );
    }

    /** @param list<PrintJob> $jobs */
    private function printRow(array $jobs, Order $order): ButtonRow
    {
        foreach ($jobs as $job) {
            if ($job->status === PrintJobStatus::Uncertain) {
                return new ButtonRow([Button::url(__('Controleer de taak in wp-admin', 'minomarkt'), admin_url('admin.php?page=' . PrintAdminPage::PAGE_SLUG))]);
            }
        }

        return new ButtonRow([Button::action(Icon::Printer->label(__('Opnieuw afdrukken', 'minomarkt')), AdminActionKey::PrintRequeue, (string) $order->id())]);
    }

    public static function stationLine(PrintStation $station): ScreenLine
    {
        $lastSeen = $station->lastSeen > 0
            ? sprintf(__('laatst gezien %s', 'minomarkt'), wp_date('j M Y H:i', $station->lastSeen))
            : __('nog geen verbinding gezien', 'minomarkt');

        return ScreenLine::text(sprintf('%s · %s', $station->name, $lastSeen), Icon::Printer);
    }

    private static function jobLine(PrintJob $job): ScreenLine
    {
        $order = Order::find($job->orderId);
        $number = $order !== null ? $order->number() : (string) $job->orderId;
        $when = wp_date('j M Y H:i', $job->updatedAt);

        return ScreenLine::text(sprintf('#%s · %s · %s', $number, $job->status->label(), $when), Icon::Printer);
    }
}
