<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatus;

abstract class AbstractMenuScreen implements ChatScreen
{
    private const ORDER_BUTTONS_PER_ROW = 4;

    public function minRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function touchesPersonalData(): bool
    {
        return false;
    }

    /**
     * @param list<ScreenSection> $sections
     * @param list<ButtonRow>     $rows
     */
    protected function menu(Icon $icon, string $title, array $sections, array $rows, ButtonRow $navigation, ?Pagination $pagination = null, bool $protectContent = false, ?ScreenSelect $select = null): Screen
    {
        return $this->invokerOnly(self::breadcrumb($icon, $title), null, $sections, $rows, $navigation, $pagination, $protectContent, $select);
    }

    /**
     * @param list<ScreenSection> $sections
     * @param list<ButtonRow>     $rows
     */
    protected function invokerOnly(string $title, ?Icon $icon, array $sections, array $rows, ButtonRow $navigation, ?Pagination $pagination = null, bool $protectContent = false, ?ScreenSelect $select = null): Screen
    {
        return new Screen(
            route: $this->route(),
            title: $title,
            sections: $sections,
            rows: $rows,
            select: $select,
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, $protectContent),
            pagination: $pagination,
            icon: $icon,
            navigation: $navigation,
        );
    }

    protected static function breadcrumb(Icon $icon, string $title): string
    {
        return sprintf('%s › %s', Icon::Home->glyph(), $icon->label($title));
    }

    protected function refreshRow(ScreenRequest $request, ScreenRoute $back = ScreenRoute::Home, string $argument = ''): ButtonRow
    {
        return new ButtonRow([
            self::backButton($back),
            Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $argument, $request->page),
        ]);
    }

    protected function homeRow(ScreenRoute $back = ScreenRoute::Home): ButtonRow
    {
        return new ButtonRow($back === ScreenRoute::Home
            ? [self::homeButton()]
            : [self::backButton($back), self::homeButton()]);
    }

    protected static function backButton(ScreenRoute $route = ScreenRoute::Home, string $argument = ''): Button
    {
        return Button::navigate(__('‹ Terug', 'minomarkt'), $route, $argument);
    }

    protected static function homeButton(): Button
    {
        return Button::navigate(Icon::Home->label(__('Hoofdmenu', 'minomarkt')), ScreenRoute::Home);
    }

    /**
     * @param list<Order> $orders
     * @return list<ButtonRow>
     */
    protected static function orderRows(array $orders, ScreenRoute $route = ScreenRoute::OrderCard, ?ButtonTarget $back = null): array
    {
        $rows = [];
        foreach (array_chunk($orders, self::ORDER_BUTTONS_PER_ROW) as $chunk) {
            $rows[] = new ButtonRow(array_map(
                static fn (Order $order): Button => Button::navigate(
                    Icon::forStatus($order->orderStatus())->label($order->number()),
                    $route,
                    $route === ScreenRoute::OrderCard
                        ? (new OrderCardContext($order->id(), $back))->argument()
                        : (string) $order->id(),
                ),
                $chunk,
            ));
        }

        return $rows;
    }

    /**
     * @param array<int, \WC_Order> $orders
     * @return list<Order>
     */
    protected static function wrap(array $orders): array
    {
        return array_values(array_map(Order::from(...), $orders));
    }

    /** @return PageSlice<Order> */
    protected static function recentOrderPage(int $page): PageSlice
    {
        return PageSlice::of(self::wrap(OrderQuery::recent()), $page);
    }

    protected static function emptyLine(string $text, Icon $icon = Icon::Empty): ScreenLine
    {
        return new ScreenLine([TextSpan::bold($text)], $icon);
    }

    protected static function today(): \DateTimeImmutable
    {
        return self::now()->setTime(0, 0);
    }

    protected static function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', wp_timezone());
    }

    protected static function isLate(Order $order, \DateTimeImmutable $now): bool
    {
        $end = $order->slotEnd();

        return $end !== null && $end < $now && in_array($order->status(), OrderStatus::activeValues(), true);
    }
}
