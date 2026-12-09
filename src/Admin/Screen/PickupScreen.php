<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\DateArgument;
use App\Admin\Action\Pickup\PickupCloseInput;
use App\Admin\Actor\AdminRole;
use App\Core\Config\OptionsRepository;
use App\Order\PickupClosure;
use App\Order\PickupClosureRepository;
use App\ThirdParty\Pickup\BookablePickupSlot;
use App\ThirdParty\Pickup\SlotEngine;

final class PickupScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    private const MAX_CLOSURES = 8;

    public function __construct(
        private readonly SlotEngine $slots,
        private readonly PickupClosureRepository $closures,
    ) {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Pickup;
    }

    public function build(ScreenRequest $request): Screen
    {
        $today = self::today();
        $lastDay = $today->modify(sprintf('+%d days', SlotEngine::DAYS_AHEAD - 1));
        $requested = DateArgument::date($request->argument, $today);
        $day = $requested !== null && $requested >= $today && $requested <= $lastDay ? $requested : $today;
        $dateKey = $day->format(PickupClosure::DATE_FORMAT);
        $page = PageSlice::of($this->slots->bookableSlotsFor($day), $request->page);
        $closure = $this->closures->find($day);
        $isOwner = $request->actor->role?->atLeast(AdminRole::Owner) === true;
        $upcoming = $this->closures->upcoming($today, self::MAX_CLOSURES);

        $sections = [
            $this->daySection($day, $page, $closure),
            $this->closureSection($today, $isOwner, $upcoming),
            $this->settingsSection(),
        ];

        $rows = [new ButtonRow($this->dayButtons($today, $day, $lastDay))];
        $tools = [Button::navigate(Icon::Preorder->label(__('Voorbestellingen', 'minomarkt')), ScreenRoute::Preorders)];
        if ($closure === null && $isOwner && $this->slots->pickupWindow($day) !== null) {
            $tools[] = Button::action(
                Icon::Calendar->label(__('Deze dag sluiten…', 'minomarkt')),
                AdminActionKey::PickupClose,
                (new PickupCloseInput($day))->argument(),
            );
        }
        $rows[] = new ButtonRow($tools);
        $options = array_map(static fn (PickupClosure $closed): SelectOption => new SelectOption(
            sprintf(__('Betrokken bestellingen · %s', 'minomarkt'), PlainText::date($closed->date)),
            ButtonTarget::navigate(ScreenRoute::PickupAffectedOrders, $closed->dateKey()),
        ), $upcoming);
        if ($closure !== null && !in_array($closure, $upcoming, true)) {
            $options[] = new SelectOption(__('Betrokken bestellingen op deze dag', 'minomarkt'), ButtonTarget::navigate(ScreenRoute::PickupAffectedOrders, $dateKey));
        }

        return $this->menu(
            Icon::Time,
            __('Afhaaltijden en sluitingen', 'minomarkt'),
            $sections,
            $rows,
            new ButtonRow([
                self::backButton(),
                Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $dateKey, $page->page),
            ]),
            $page->pagination($this->route(), $dateKey),
            protectContent: true,
            select: $options !== [] ? new ScreenSelect(__('Kies een sluiting', 'minomarkt'), $options) : null,
        );
    }

    /** @param PageSlice<BookablePickupSlot> $page */
    private function daySection(\DateTimeImmutable $day, PageSlice $page, ?PickupClosure $closure): ScreenSection
    {
        $title = PlainText::date($day);
        if ($closure !== null) {
            return new ScreenSection($title, [self::closureLine($closure)]);
        }

        $window = $this->slots->pickupWindow($day);
        if ($window === null) {
            return new ScreenSection($title, [ScreenLine::text(__('Afhalen is op deze dag gesloten.', 'minomarkt'), Icon::Locked)]);
        }

        $lines = [new ScreenLine([new TextSpan(__('Afhalen ', 'minomarkt')), TextSpan::bold($window->label())], Icon::Time)];

        foreach ($page->items as $slot) {
            $lines[] = ScreenLine::text(sprintf(
                '%s–%s%s%s',
                $slot->start->format('H:i'),
                $slot->end->format('H:i'),
                self::SEPARATOR,
                $slot->remaining > 0 ? sprintf(__('%1$d van de %2$d plaatsen vrij', 'minomarkt'), $slot->remaining, $slot->capacity) : __('vol', 'minomarkt'),
            ));
        }

        if ($page->items === []) {
            $lines[] = ScreenLine::text(__('Er zijn geen boekbare afhaalmomenten meer voor deze dag.', 'minomarkt'));
        }

        return new ScreenSection($title, $lines);
    }

    /** @return list<Button> */
    private function dayButtons(\DateTimeImmutable $today, \DateTimeImmutable $day, \DateTimeImmutable $lastDay): array
    {
        $buttons = [];
        if ($day > $today) {
            $buttons[] = Button::navigate(__('‹ Vorige dag', 'minomarkt'), $this->route(), $day->modify('-1 day')->format(PickupClosure::DATE_FORMAT));
        }
        if ($day < $lastDay) {
            $buttons[] = Button::navigate(__('Volgende dag ›', 'minomarkt'), $this->route(), $day->modify('+1 day')->format(PickupClosure::DATE_FORMAT));
        }

        return $buttons;
    }

    /** @param list<PickupClosure> $upcoming */
    private function closureSection(\DateTimeImmutable $today, bool $isOwner, array $upcoming): ScreenSection
    {
        $lines = array_map(self::closureLine(...), $upcoming);

        foreach (OptionsRepository::instance()->pickup()->configuredExceptions() as $row) {
            $date = \DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($row['date'] ?? ''), wp_timezone());
            if (!$date instanceof \DateTimeImmutable || $date < $today || $this->closures->isClosed($date) || count($lines) >= self::MAX_CLOSURES) {
                continue;
            }

            $hours = !empty($row['closed'])
                ? __('gesloten', 'minomarkt')
                : sprintf('%s–%s', (string) ($row['custom_open'] ?? ''), (string) ($row['custom_close'] ?? ''));
            $lines[] = ScreenLine::text(sprintf('%s · %s · %s', PlainText::date($date), $hours, __('wp-admin', 'minomarkt')), Icon::Calendar);
        }

        if ($lines === []) {
            $lines[] = ScreenLine::text(__('Er staan geen extra sluitingen gepland.', 'minomarkt'));
        }

        if ($isOwner) {
            $lines[] = new ScreenLine([new TextSpan(__('Wil je afhalen op een andere datum sluiten? Stuur bijvoorbeeld ', 'minomarkt')), TextSpan::code('/sluiten 2026-12-24 reden')]);
        }

        return new ScreenSection(__('Sluitingen', 'minomarkt'), $lines);
    }

    private function settingsSection(): ScreenSection
    {
        $options = OptionsRepository::instance();
        $pickup = $options->pickup();
        $loyalty = $options->loyalty();

        $lines = [
            ScreenLine::text(sprintf(__('Een afhaalmoment duurt %1$d minuten. Er passen maximaal %2$d bestellingen in.', 'minomarkt'), $pickup->slotDurationMinutes(), $pickup->maxOrdersPerSlot())),
            ScreenLine::text(sprintf(__('Klanten moeten minstens %d minuten voor het afhaalmoment bestellen.', 'minomarkt'), $pickup->leadTimeMinutes())),
            ScreenLine::text(sprintf(__('De website toont afhaalmomenten tot %d dagen vooruit.', 'minomarkt'), $pickup->advanceDaysVisible())),
        ];

        if ($loyalty->isEnabled()) {
            $lines[] = ScreenLine::text(sprintf(
                __('Spaarregels: %1$s punt per €1 · 1 punt = %2$s · inwisselen vanaf %3$d punten', 'minomarkt'),
                rtrim(rtrim(number_format($loyalty->earnRate(), 2, ',', ''), '0'), ','),
                PlainText::price($loyalty->pointValue()),
                $loyalty->minRedeemPoints(),
            ));
        }

        $lines[] = new ScreenLine([TextSpan::italic(__('Deze instellingen wijzig je alleen in wp-admin.', 'minomarkt'))]);

        return new ScreenSection(__('Hoe afhalen op de website werkt', 'minomarkt'), $lines, true);
    }

    private static function closureLine(PickupClosure $closure): ScreenLine
    {
        $parts = [PlainText::date($closure->date), __('gesloten', 'minomarkt')];
        if ($closure->reason !== '') {
            $parts[] = $closure->reason;
        }
        if ($closure->closedBy !== '') {
            $parts[] = sprintf(__('door %s', 'minomarkt'), $closure->closedBy);
        }

        return ScreenLine::text(implode(self::SEPARATOR, $parts), Icon::Calendar);
    }
}
