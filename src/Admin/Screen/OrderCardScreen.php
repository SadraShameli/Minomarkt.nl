<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Order\OrderDelayAction;
use App\Admin\Action\Order\OrderDelayInput;
use App\Admin\Action\Order\OrderStatusInput;
use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatus;
use App\Order\OrderTransition;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class OrderCardScreen implements ChatScreen
{
    private const MAX_ITEMS = 25;

    private const PICKER_SIZE = 8;

    private const PICKER_PER_ROW = 4;

    public function route(): ScreenRoute
    {
        return ScreenRoute::OrderCard;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $context = OrderCardContext::fromArgument($request->argument);
        $orderId = $context->orderId;
        if ($orderId <= 0) {
            return $this->picker();
        }

        $order = Order::find($orderId);
        if ($order === null) {
            return $this->notFound($orderId);
        }

        $card = $this->forOrder($order, $context);
        $activity = OrderLines::activity($order);
        $back = $context->back;
        $navigation = $back?->route !== null
            ? [Button::navigate(__('‹ Terug naar lijst', 'minomarkt'), $back->route, $back->argument, $back->page)]
            : [];
        $navigation[] = Button::navigate(Icon::Home->label(__('Menu', 'minomarkt')), ScreenRoute::Home);

        return new Screen(
            route: ScreenRoute::OrderCard,
            title: $card->title,
            sections: $activity !== [] ? [...$card->sections, new ScreenSection(__('Recente activiteit', 'minomarkt'), $activity, true)] : $card->sections,
            rows: $card->rows,
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: $card->icon,
            navigation: new ButtonRow($navigation),
        );
    }

    public function forOrder(Order $order, ?OrderCardContext $context = null): Screen
    {
        $status = $order->orderStatus();

        return new Screen(
            route: ScreenRoute::OrderCard,
            title: OrderLines::heading($order),
            sections: OrderLines::isClosed($order) ? $this->closedSections($order) : $this->activeSections($order),
            rows: $this->rows($order, $status, $context),
            delivery: new DeliveryOptions(Notify::Sound, true, ChatTopic::Orders),
            icon: Icon::forStatus($status),
        );
    }

    /**
     * @return list<ScreenSection>
     */
    private function activeSections(Order $order): array
    {
        $sections = [new ScreenSection(null, OrderLines::timing($order))];

        $items = OrderLines::items($order, self::MAX_ITEMS);
        if ($items !== []) {
            $sections[] = new ScreenSection(__('Bestelde producten', 'minomarkt'), $items);
        }

        $note = OrderLines::note($order);
        if ($note !== null) {
            $sections[] = new ScreenSection(__('Opmerking van de klant', 'minomarkt'), [$note]);
        }

        $sections[] = new ScreenSection(null, array_values(array_filter([OrderLines::customer($order), OrderLines::money($order)])));
        $sections[] = new ScreenSection(__('Meer bestelgegevens', 'minomarkt'), OrderLines::extras($order), true);

        return $sections;
    }

    /**
     * @return list<ScreenSection>
     */
    private function closedSections(Order $order): array
    {
        $lines = [ScreenLine::text(OrderLines::total($order), Icon::Money)];

        $refunded = (float) $order->wc()->get_total_refunded();
        if ($refunded > 0) {
            $lines[] = ScreenLine::text(sprintf(__('%s terugbetaald', 'minomarkt'), PlainText::price($refunded, (string) $order->wc()->get_currency())), Icon::Money);
        }

        $sections = [
            new ScreenSection(null, OrderLines::timing($order)),
            new ScreenSection(null, $lines),
        ];

        $items = OrderLines::items($order, self::MAX_ITEMS, false);
        if ($items !== []) {
            $sections[] = new ScreenSection(__('Bestelde producten', 'minomarkt'), $items, true);
        }

        return $sections;
    }

    /**
     * @return list<ButtonRow>
     */
    private function rows(Order $order, ?OrderStatus $status, ?OrderCardContext $context = null): array
    {
        if ($status === OrderStatus::CANCELLED || $status === null) {
            return [];
        }

        $more = Button::navigate(Icon::More->label(__('Meer opties', 'minomarkt')), ScreenRoute::More, $context?->argument() ?? (string) $order->id());
        $rows = [];

        $next = self::nextStepButton($order, $context);
        if ($next !== null) {
            $rows[] = new ButtonRow([$next]);
        }

        $secondary = [];

        $delay = self::delayButton($order);
        if ($delay !== null) {
            $secondary[] = $delay;
        }

        if (OrderTransition::NoShow->isAllowedFrom($status)) {
            $secondary[] = Button::action(
                $this->noShowLabel($order),
                AdminActionKey::OrderStatusTransition,
                (new OrderStatusInput($order->id(), OrderTransition::NoShow, $context))->argument(),
            );
        }

        $secondary[] = $more;
        $rows[] = new ButtonRow($secondary);

        return $rows;
    }

    public static function nextStepButton(Order $order, ?OrderCardContext $context = null): ?Button
    {
        $status = $order->orderStatus();
        $next = OrderTransition::nextStepFrom($status);
        if ($next === null || $status === null) {
            return null;
        }

        return Button::action(
            self::transitionLabel($next, $status),
            AdminActionKey::OrderStatusTransition,
            (new OrderStatusInput($order->id(), $next, $context))->argument(),
            ButtonTone::Positive,
        );
    }

    public static function delayButton(Order $order): ?Button
    {
        $delay = OrderDelayInput::forOrder($order);

        return $delay !== null
            ? Button::action(Icon::Delay->label(sprintf(__('%d min later', 'minomarkt'), OrderDelayAction::DELAY_MINUTES)), AdminActionKey::OrderDelay, $delay->argument())
            : null;
    }

    private static function transitionLabel(OrderTransition $transition, OrderStatus $from): string
    {
        $label = $transition === OrderTransition::Pickup && $from === OrderStatus::NO_SHOW
            ? __('Toch opgehaald', 'minomarkt')
            : $transition->label();

        return Icon::forStatus($transition->targetStatus())->label($label);
    }

    private function noShowLabel(Order $order): string
    {
        $label = OrderTransition::NoShow->label();
        $end = $order->slotEnd();

        if ($end !== null && $end > new \DateTimeImmutable('now', wp_timezone())) {
            $label = sprintf(__('%1$s · na %2$s', 'minomarkt'), $label, wp_date('H:i', $end->getTimestamp()));
        }

        return Icon::NoShow->label($label);
    }

    private function picker(): Screen
    {
        $open = OrderQuery::activeOpen(self::PICKER_SIZE);
        $orders = array_map(Order::from(...), $open !== [] ? $open : OrderQuery::recent(self::PICKER_SIZE));
        $buttons = array_map(
            static fn (Order $order): Button => Button::navigate(Icon::forStatus($order->orderStatus())->label($order->number()), ScreenRoute::OrderCard, (string) $order->id()),
            $orders,
        );
        $sections = [new ScreenSection(null, [new ScreenLine([
            new TextSpan(__('Stuur bijvoorbeeld ', 'minomarkt')),
            TextSpan::code('/bestelling 1652'),
            new TextSpan($buttons !== [] ? __(' of tik op een van de bestelnummers hieronder.', 'minomarkt') : '.'),
        ])])];
        $sections[] = $open !== []
            ? new ScreenSection(__('Openstaande bestellingen', 'minomarkt'), array_map(OrderLines::listLine(...), $orders))
            : OrderLines::recentSection($orders);

        return new Screen(
            route: ScreenRoute::OrderCard,
            title: __('Welke bestelling?', 'minomarkt'),
            sections: $sections,
            rows: array_map(static fn (array $chunk): ButtonRow => new ButtonRow($chunk), array_chunk($buttons, self::PICKER_PER_ROW)),
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Search,
            navigation: new ButtonRow([
                Button::navigate(Icon::Open->label(__('Openstaand', 'minomarkt')), ScreenRoute::Open),
                Button::navigate(Icon::Search->label(__('Recent', 'minomarkt')), ScreenRoute::Search),
                Button::navigate(Icon::Home->label(__('Menu', 'minomarkt')), ScreenRoute::Home),
            ]),
        );
    }

    private function notFound(int $orderId): Screen
    {
        return new Screen(
            route: ScreenRoute::OrderCard,
            title: sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $orderId),
            sections: [new ScreenSection(null, [ScreenLine::text(__('Controleer het bestelnummer of zoek op naam, telefoonnummer of product.', 'minomarkt'))])],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent),
            icon: Icon::Warning,
            navigation: new ButtonRow([
                Button::navigate(Icon::Search->label(__('Zoeken', 'minomarkt')), ScreenRoute::Search),
                Button::navigate(Icon::Home->label(__('Menu', 'minomarkt')), ScreenRoute::Home),
            ]),
        );
    }
}
