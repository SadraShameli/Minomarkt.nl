<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Actor\AdminRole;
use App\Customer\CustomerDirectory;
use App\Customer\CustomerMatch;
use App\Customer\CustomerOrderPage;
use App\Customer\CustomerProfile;
use App\Order\Order;
use App\ThirdParty\Loyalty\LoyaltyEntry;

final class CustomerLookupScreen extends AbstractMenuScreen
{
    public const PROFILE_PREFIX = 'u';

    private const string ORDER_HISTORY_PREFIX = 'h';

    private const string GUEST_ORDER_PREFIX = 'o';

    private const string POINTS_PREFIX = 'p';

    private const int RECENT_POINTS = 3;

    private const SEPARATOR = ' · ';

    private const BUTTONS_PER_ROW = 3;

    private const MAX_TITLE_TERM = 30;

    private const MAX_NAME_LENGTH = 18;

    private const MAX_ACCOUNT_NAME_LENGTH = 48;

    public function __construct(private readonly CustomerDirectory $customers)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Customer;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public static function profileArgument(int $userId): string
    {
        return self::PROFILE_PREFIX . $userId;
    }

    public static function pointsArgument(int $userId): string
    {
        return self::POINTS_PREFIX . $userId;
    }

    public static function forOrderArgument(Order $order): string
    {
        $userId = (int) $order->wc()->get_customer_id();

        return $userId > 0 ? self::profileArgument($userId) : self::guestOrderArgument($order->id());
    }

    public static function guestOrderArgument(int $orderId): string
    {
        return self::GUEST_ORDER_PREFIX . $orderId;
    }

    public function build(ScreenRequest $request): Screen
    {
        $argument = trim((string) preg_replace('/\s+/u', ' ', $request->argument));

        if ($argument === '') {
            return $this->accounts($request);
        }

        $id = (int) substr($argument, 1);
        if ($id > 0 && ctype_digit(substr($argument, 1))) {
            return match ($argument[0]) {
                self::PROFILE_PREFIX => $this->profile($request, $id),
                self::ORDER_HISTORY_PREFIX => $this->registeredHistory($request, $id),
                self::GUEST_ORDER_PREFIX => $this->guestHistory($request, $id),
                self::POINTS_PREFIX => $this->pointsHistory($request, $id),
                default => $this->results($request, $argument),
            };
        }

        return $this->results($request, $argument);
    }

    private function accounts(ScreenRequest $request): Screen
    {
        $page = $this->customers->accounts($request->page, ScreenEnvelope::MAX_ITEMS_PER_PAGE);
        $lines = [];
        $buttons = [];
        foreach ($page->accounts as $account) {
            $label = sprintf(__('Klant #%d', 'minomarkt'), $account->userId);
            $since = $account->memberSince !== null
                ? self::SEPARATOR . sprintf(__('klant sinds %s', 'minomarkt'), PlainText::date($account->memberSince))
                : '';
            $lines[] = ScreenLine::text($account->name !== ''
                ? PlainText::truncate($account->name, self::MAX_ACCOUNT_NAME_LENGTH) . self::SEPARATOR . $label . $since
                : $label . $since, Icon::Customer);
            $buttons[] = Button::navigate(
                '#' . $account->userId,
                ScreenRoute::Customer,
                self::profileArgument($account->userId),
                $page->page,
            );
        }

        $sections = [
            new ScreenSection(__('Klantaccounts', 'minomarkt'), $lines !== []
                ? $lines
                : [self::emptyLine(__('Er zijn nog geen klantaccounts.', 'minomarkt'))]),
            new ScreenSection(null, [new ScreenLine([
                new TextSpan($buttons !== [] ? __('Tik op een klantnummer om het profiel te openen. ', 'minomarkt') : ''),
                new TextSpan(__('Zoek op naam, e-mail of telefoonnummer, ook voor gastbestellingen. Stuur bijvoorbeeld ', 'minomarkt')),
                TextSpan::code('/klant jan'),
                new TextSpan('.'),
            ])]),
        ];
        $navigation = $this->homeRow();
        $pagination = $page->totalPages > 1 ? new Pagination($page->page, $page->totalPages, $this->route(), '') : null;

        return $this->menu(
            Icon::Customer,
            __('Klanten & punten', 'minomarkt'),
            $sections,
            array_map(static fn (array $chunk): ButtonRow => new ButtonRow($chunk), array_chunk($buttons, self::BUTTONS_PER_ROW)),
            $navigation,
            $pagination,
            true,
        );
    }

    private function results(ScreenRequest $request, string $term): Screen
    {
        $matches = $this->customers->search($term);
        $slice = PageSlice::of($matches, $request->page);
        $title = sprintf('“%s” · %s', PlainText::truncate($term, self::MAX_TITLE_TERM), sprintf(_n('%d klant', '%d klanten', count($matches), 'minomarkt'), count($matches)));

        if ($matches === []) {
            return $this->menu(Icon::Customer, $title, [new ScreenSection(null, [
                self::emptyLine(__('Geen klant gevonden voor deze zoekterm.', 'minomarkt'), Icon::Search),
                ScreenLine::text(__('Probeer een deel van de naam, het e-mailadres of 06-nummer.', 'minomarkt')),
            ])], [], $this->homeRow(ScreenRoute::Customer), null, true);
        }

        $lines = array_map(self::matchLine(...), $slice->items);
        $rows = [];
        foreach (array_chunk($slice->items, self::BUTTONS_PER_ROW) as $chunk) {
            $rows[] = new ButtonRow(array_map(
                static fn (CustomerMatch $match): Button => Button::navigate(
                    Icon::Customer->label(PlainText::truncate(self::matchName($match), self::MAX_NAME_LENGTH)),
                    ScreenRoute::Customer,
                    $match->guestOrderId !== null ? self::guestOrderArgument($match->guestOrderId) : self::profileArgument($match->userId),
                ),
                $chunk,
            ));
        }

        return $this->menu(
            Icon::Customer,
            $title,
            [new ScreenSection(null, $lines)],
            array_slice($rows, 0, ScreenEnvelope::MAX_ROWS - 2),
            new ButtonRow([Button::navigate(Icon::Customer->label(__('Klantaccounts', 'minomarkt')), $this->route()), self::homeButton()]),
            $slice->pagination(ScreenRoute::Customer, $term),
            true,
        );
    }

    private function profile(ScreenRequest $request, int $userId): Screen
    {
        $profile = $this->customers->profile($userId);
        $back = Button::navigate(__('‹ Klantaccounts', 'minomarkt'), $this->route(), '', $request->page);
        if ($profile === null) {
            return $this->menu(Icon::Customer, __('Klant niet gevonden', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(sprintf(__('Ik kan klant #%d niet vinden. Ga terug en zoek op naam, e-mailadres of telefoonnummer.', 'minomarkt'), $userId), Icon::Search),
            ])], [], new ButtonRow([$back, self::homeButton()]), null, true);
        }

        $sections = [new ScreenSection(null, $this->contactLines($profile))];

        $loyalty = $this->loyaltySection($profile);
        if ($loyalty !== null) {
            $sections[] = $loyalty;
        }

        $buttons = [];
        if ($profile->orderCount > 0) {
            $buttons[] = Button::navigate(Icon::Cart->label(__('Bestelgeschiedenis', 'minomarkt')), $this->route(), self::ORDER_HISTORY_PREFIX . $userId);
        }

        if ($loyalty !== null) {
            $buttons[] = Button::navigate(Icon::Points->label(__('Puntengeschiedenis', 'minomarkt')), $this->route(), self::pointsArgument($userId));
        }

        if ($request->actor->role?->atLeast(AdminRole::Owner) === true) {
            $buttons[] = Button::action(Icon::Points->label(__('Punten corrigeren…', 'minomarkt')), AdminActionKey::LoyaltyAdjust, (string) $profile->userId);
        }

        return $this->menu(
            Icon::Customer,
            $profile->name !== '' ? $profile->name : sprintf(__('Klant #%d', 'minomarkt'), $profile->userId),
            $sections,
            $buttons !== [] ? [new ButtonRow($buttons)] : [],
            new ButtonRow([
                $back,
                Button::navigate(Icon::Refresh->glyph(), $this->route(), self::profileArgument($profile->userId), $request->page),
                self::homeButton(),
            ]),
            null,
            true,
        );
    }

    private function registeredHistory(ScreenRequest $request, int $userId): Screen
    {
        return $this->orderHistory(
            $request,
            $this->customers->orderHistory($userId, $request->page, ScreenEnvelope::MAX_ITEMS_PER_PAGE),
            self::backButton($this->route(), self::profileArgument($userId)),
        );
    }

    private function guestHistory(ScreenRequest $request, int $orderId): Screen
    {
        $order = Order::find($orderId);
        if ($order !== null && (int) $order->wc()->get_customer_id() > 0) {
            return $this->profile($request, (int) $order->wc()->get_customer_id());
        }

        return $this->orderHistory(
            $request,
            $order !== null ? $this->customers->guestOrderHistory($order, $request->page, ScreenEnvelope::MAX_ITEMS_PER_PAGE) : new CustomerOrderPage([], 0, 0),
            $order !== null ? self::backButton(ScreenRoute::OrderCard, (string) $orderId) : self::backButton($this->route()),
        );
    }

    private function orderHistory(ScreenRequest $request, CustomerOrderPage $history, Button $back): Screen
    {
        $buttons = array_map(static fn (Order $order): Button => self::orderButton($order->id(), $order->number()), $history->orders);
        $totalPages = $history->totalPages(ScreenEnvelope::MAX_ITEMS_PER_PAGE);

        return $this->menu(
            Icon::Cart,
            __('Bestelgeschiedenis', 'minomarkt'),
            [new ScreenSection(StatsLines::orderCount($history->total), $history->orders !== []
                ? array_map(OrderLines::listLine(...), $history->orders)
                : [self::emptyLine(__('Geen bestellingen gevonden.', 'minomarkt'))])],
            self::buttonRows($buttons),
            new ButtonRow([$back, self::homeButton()]),
            $totalPages > 1 ? new Pagination($history->page, $totalPages, $this->route(), $request->argument) : null,
            true,
        );
    }

    private function pointsHistory(ScreenRequest $request, int $userId): Screen
    {
        $profile = $this->customers->profile($userId);
        $entries = PageSlice::of($profile->pointEntries ?? [], $request->page);
        $lines = [];
        $buttons = [];
        foreach ($entries->items as $entry) {
            $order = $entry->orderId > 0 ? Order::find($entry->orderId) : null;
            if ($order !== null) {
                $buttons[$order->id()] = self::orderButton($order->id(), $order->number());
            }
            $lines[] = self::entryLine($entry, $order?->number());
        }

        if ($lines === []) {
            $lines[] = self::emptyLine(__('Geen puntenboekingen gevonden.', 'minomarkt'));
        }
        $expiry = $profile !== null ? self::expiryLine($profile) : null;
        if ($expiry !== null) {
            $lines[] = $expiry;
        }

        return $this->menu(
            Icon::Points,
            __('Puntengeschiedenis', 'minomarkt'),
            [new ScreenSection($profile?->name, $lines)],
            self::buttonRows(array_values($buttons)),
            new ButtonRow([self::backButton($this->route(), self::profileArgument($userId)), self::homeButton()]),
            $entries->pagination($this->route(), $request->argument),
            true,
        );
    }

    private static function orderButton(int $id, string $number): Button
    {
        return Button::navigate('#' . $number, ScreenRoute::OrderCard, (string) $id);
    }

    /**
     * @param list<Button> $buttons
     * @return list<ButtonRow>
     */
    private static function buttonRows(array $buttons): array
    {
        return array_map(static fn (array $chunk): ButtonRow => new ButtonRow($chunk), array_chunk($buttons, self::BUTTONS_PER_ROW));
    }

    /**
     * @return list<ScreenLine>
     */
    private function contactLines(CustomerProfile $profile): array
    {
        $lines = [];

        $contact = array_values(array_filter([$profile->email, $profile->phone], static fn (string $part): bool => $part !== ''));
        if ($contact !== []) {
            $lines[] = ScreenLine::text(implode(self::SEPARATOR, $contact));
        }

        $since = $profile->memberSince !== null ? sprintf(__('klant sinds %s', 'minomarkt'), PlainText::date($profile->memberSince)) : '';
        $lines[] = ScreenLine::text(implode(self::SEPARATOR, array_filter([sprintf(__('Klant-ID %d', 'minomarkt'), $profile->userId), $since])));

        $lines[] = ScreenLine::text(StatsLines::orderCount($profile->orderCount), Icon::Cart);
        if ($profile->lastOrder !== null) {
            $lastOrder = sprintf(
                __('Laatste bestelling #%1$s (%2$s)', 'minomarkt'),
                $profile->lastOrder->number(),
                mb_strtolower($profile->lastOrder->statusLabel(), 'UTF-8'),
            );

            $placed = OrderLines::placedAt($profile->lastOrder);
            $lines[] = ScreenLine::text($placed !== '' ? $lastOrder . self::SEPARATOR . $placed : $lastOrder);
        }

        return $lines;
    }

    private function loyaltySection(CustomerProfile $profile): ?ScreenSection
    {
        if (!$profile->loyaltyEnabled && $profile->pointEntries === []) {
            return null;
        }

        $lines = [new ScreenLine([TextSpan::bold(sprintf(_n('%d punt', '%d punten', $profile->balance, 'minomarkt'), $profile->balance))], Icon::Points)];
        if ($profile->pendingPoints > 0) {
            $lines[] = ScreenLine::text(sprintf(__('%d punten staan nog open bij lopende bestellingen.', 'minomarkt'), $profile->pendingPoints), Icon::Open);
        }

        $expiry = self::expiryLine($profile);
        if ($expiry !== null) {
            $lines[] = $expiry;
        }

        foreach (array_slice($profile->pointEntries, 0, self::RECENT_POINTS) as $entry) {
            $lines[] = self::entryLine($entry);
        }

        return new ScreenSection(__('Mino Punten', 'minomarkt'), $lines);
    }

    private static function entryLine(LoyaltyEntry $entry, ?string $orderNumber = null): ScreenLine
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $entry->date, wp_timezone());
        $parts = [sprintf('%+d', $entry->points), $entry->type->label()];
        if ($date !== false && $date->format('Y-m-d H:i:s') === $entry->date) {
            $parts[] = PlainText::dateTime($date);
        }
        if ($entry->orderId > 0) {
            $parts[] = '#' . ($orderNumber ?? $entry->orderId);
        }

        return new ScreenLine([TextSpan::italic(implode(self::SEPARATOR, $parts))]);
    }

    private static function matchLine(CustomerMatch $match): ScreenLine
    {
        $parts = array_values(array_filter(
            [$match->name, $match->email, $match->phone, StatsLines::orderCount($match->orderCount)],
            static fn (string $part): bool => $part !== '',
        ));

        if (!$match->isRegistered()) {
            $parts[] = __('gast', 'minomarkt');
        }

        return ScreenLine::text(implode(self::SEPARATOR, $parts), Icon::Customer);
    }

    private static function expiryLine(CustomerProfile $profile): ?ScreenLine
    {
        if (!$profile->expiryAvailable) {
            return ScreenLine::text(__('Ik kon niet bepalen wanneer punten vervallen.', 'minomarkt'), Icon::Warning);
        }

        $expiry = $profile->nextExpiry;
        if ($expiry === null) {
            return null;
        }

        return ScreenLine::text(sprintf(
            _n('%1$d punt vervalt op %2$s.', '%1$d punten vervallen op %2$s.', $expiry->points, 'minomarkt'),
            $expiry->points,
            PlainText::dateTime($expiry->at),
        ), Icon::Time);
    }

    private static function matchName(CustomerMatch $match): string
    {
        return $match->name !== ''
            ? $match->name
            : ($match->email !== '' ? $match->email : sprintf(__('Gast bij #%d', 'minomarkt'), $match->guestOrderId ?? 0));
    }
}
