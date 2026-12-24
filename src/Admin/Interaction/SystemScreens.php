<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminAction;
use App\Admin\Action\ConfirmationClaim;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Command\CommandDescriptor;
use App\Admin\Screen\Button;
use App\Admin\Screen\ButtonRow;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\DeliveryOptions;
use App\Admin\Screen\Icon;
use App\Admin\Screen\Notify;
use App\Admin\Screen\OrderCardScreen;
use App\Admin\Screen\OrderLines;
use App\Admin\Screen\PlainText;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenLine;
use App\Admin\Screen\ScreenRoute;
use App\Admin\Screen\ScreenSection;
use App\Admin\Screen\TextSpan;
use App\Admin\Screen\Visibility;
use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final class SystemScreens
{
    public static function registration(ChatPlatform $platform, string $externalId): Screen
    {
        return new Screen(
            route: ScreenRoute::Registration,
            title: __('Toegang tot de Mino-bot', 'minomarkt'),
            sections: [new ScreenSection(null, [
                new ScreenLine([
                    new TextSpan(sprintf(__('Jouw %s-ID: ', 'minomarkt'), $platform->label())),
                    TextSpan::code($externalId),
                ]),
                ScreenLine::text(__('Werk je bij Mino? Kopieer je ID en stuur het naar de eigenaar. Die kan je toegang geven tot het teammenu.', 'minomarkt')),
            ])],
            rows: [new ButtonRow([Button::copyText(__('Kopieer ID', 'minomarkt'), $externalId)])],
            visibility: Visibility::InvokerOnly,
        );
    }

    public static function outcome(string $text): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: '',
            sections: [new ScreenSection(null, [ScreenLine::text($text)])],
        );
    }

    public static function result(ChatSummary $summary, ?ButtonTarget $back = null): Screen
    {
        $buttons = $back?->route !== null
            ? [Button::navigate(self::returnLabel($back->route), $back->route, $back->argument, $back->page)]
            : [];
        $buttons[] = Button::dismiss(__('Sluiten', 'minomarkt'));

        return new Screen(
            route: ScreenRoute::Confirm,
            title: '',
            sections: [new ScreenSection(null, [new ScreenLine($summary->spans)])],
            rows: [new ButtonRow($buttons)],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
        );
    }

    private static function returnLabel(ScreenRoute $route): string
    {
        return match ($route) {
            ScreenRoute::OrderCard => __('‹ Naar bestelling', 'minomarkt'),
            ScreenRoute::Customer => __('‹ Naar klant', 'minomarkt'),
            ScreenRoute::Notes => __('‹ Naar notities', 'minomarkt'),
            ScreenRoute::Forms => __('‹ Naar formulieren', 'minomarkt'),
            ScreenRoute::Home => __('‹ Naar het menu', 'minomarkt'),
            default => __('‹ Terug naar overzicht', 'minomarkt'),
        };
    }

    public static function confirmation(AdminAction $action, ConfirmationClaim $claim, string $token): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: __('Wil je deze actie uitvoeren?', 'minomarkt'),
            sections: [
                new ScreenSection(null, [new ScreenLine($action->describe($claim->input)->spans, Icon::Warning)]),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
                    __('Deze bevestiging verloopt om %s.', 'minomarkt'),
                    wp_date('H:i', $claim->expiresAt->getTimestamp()),
                ))])]),
            ],
            rows: [new ButtonRow([
                Button::cancel(__('Annuleren', 'minomarkt'), $token),
                Button::confirm(__('Ja, uitvoeren', 'minomarkt'), $token),
            ])],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(protectContent: true),
        );
    }

    public static function staffLog(ChatSummary $line, ActorIdentity $actor, \DateTimeImmutable $at): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: '',
            sections: [new ScreenSection(null, [new ScreenLine([
                ...$line->spans,
                TextSpan::italic(sprintf(' · %s · %s', $actor->displayName, PlainText::dateTime($at))),
            ])])],
            delivery: new DeliveryOptions(Notify::Silent, false, ChatTopic::Log),
        );
    }

    public static function unknownCommand(string $name, ?CommandDescriptor $suggestion): Screen
    {
        $spans = [new TextSpan(sprintf(__('Ik herken de opdracht /%s niet.', 'minomarkt'), ltrim($name, '/')))];
        $buttons = [];

        if ($suggestion !== null) {
            $spans[] = new TextSpan(sprintf(__(' Bedoel je /%s?', 'minomarkt'), $suggestion->name));
            $route = $suggestion->target->route;
            if ($route !== null && $suggestion->parameters === []) {
                $buttons[] = Button::navigate('/' . $suggestion->name, $route);
            }
        }

        $spans[] = new TextSpan(__(' Via het menu kun je verder met de knoppen.', 'minomarkt'));
        $buttons[] = Button::navigate(Icon::Home->label(__('Menu', 'minomarkt')), ScreenRoute::Home);

        return new Screen(
            route: ScreenRoute::Help,
            title: '',
            sections: [new ScreenSection(null, [new ScreenLine($spans, Icon::Warning)])],
            rows: [new ButtonRow($buttons)],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent),
        );
    }

    public static function systemNotice(ChatSystemNotice $notice): Screen
    {
        $conversation = $notice->conversation;

        $text = match ($notice->kind) {
            ChatSystemNoticeKind::ConversationMigrated => sprintf(
                __('De %1$s-groep %2$s heeft na omzetting naar een supergroep het nieuwe chat-ID %3$s. Pas de ontvangers aan in wp-admin onder Notificaties. Bestelkaarten die al in de groep staan, worden niet bijgewerkt.', 'minomarkt'),
                $conversation->platform->label(),
                $conversation->conversationId,
                $notice->replacementConversationId ?? '?',
            ),
            ChatSystemNoticeKind::BotRemoved => sprintf(
                $conversation->isGroup
                    ? __('De bot is uit de %1$s-groep %2$s verwijderd. Bestellingen komen daar niet binnen.', 'minomarkt')
                    : __('Ontvanger %2$s heeft de %1$s-bot geblokkeerd en krijgt geen meldingen.', 'minomarkt'),
                $conversation->platform->label(),
                $conversation->conversationId,
            ),
            ChatSystemNoticeKind::BotPromoted => sprintf(
                __('De bot is beheerder geworden in %1$s-chat %2$s.', 'minomarkt'),
                $conversation->platform->label(),
                $conversation->conversationId,
            ),
        };

        return new Screen(
            route: ScreenRoute::Confirm,
            title: __('Chatmelding', 'minomarkt'),
            sections: [new ScreenSection(null, [ScreenLine::text($text)])],
            delivery: new DeliveryOptions(Notify::Sound, false, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }

    public static function smsFailed(Order $order, string $purpose, string $reason, string $phone): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Sms over %1$s voor bestelling #%2$s is niet verstuurd. Bel de klant.', 'minomarkt'), $purpose, $order->number()),
            sections: [new ScreenSection(null, [ScreenLine::text(implode(' · ', array_filter([$reason, $phone], static fn (string $part): bool => $part !== '')))])],
            rows: self::orderLinkRows($order),
            delivery: new DeliveryOptions(Notify::Sound, true, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }

    public static function stockOut(string $productName, int $stock, string $editUrl): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('%s is uitverkocht op de website', 'minomarkt'), $productName),
            sections: [new ScreenSection(null, [
                ScreenLine::text(sprintf(__('Voorraad: %d. Zet het product ook uit op Thuisbezorgd.', 'minomarkt'), $stock)),
            ])],
            rows: $editUrl !== '' ? [new ButtonRow([Button::url(Icon::Link->label(__('Open in wp-admin', 'minomarkt')), $editUrl)])] : [],
            delivery: new DeliveryOptions(Notify::Sound, false, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }

    public static function prepDue(Order $order, int $minutes): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Maak bestelling #%1$s klaar. De klant kan over %2$d minuten afhalen.', 'minomarkt'), $order->number(), $minutes),
            sections: [new ScreenSection(null, [OrderLines::listLine($order)])],
            rows: self::nextStepRows($order, false),
            delivery: new DeliveryOptions(Notify::Sound, true, ChatTopic::Orders),
            icon: Icon::Busy,
        );
    }

    public static function overdue(Order $order, int $minutes): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: $order->orderStatus() === OrderStatus::READY_PICKUP
                ? sprintf(__('Bestelling #%1$s staat klaar en wacht op de klant. De afhaaltijd is %2$d minuten voorbij.', 'minomarkt'), $order->number(), $minutes)
                : sprintf(__('Bestelling #%1$s is nog niet klaar. De afhaaltijd is %2$d minuten voorbij.', 'minomarkt'), $order->number(), $minutes),
            sections: [new ScreenSection(null, [OrderLines::listLine($order)])],
            rows: self::nextStepRows($order, true),
            delivery: new DeliveryOptions(Notify::Sound, true, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }

    /**
     * @return list<ButtonRow>
     */
    private static function nextStepRows(Order $order, bool $withDelay): array
    {
        $buttons = array_values(array_filter([
            OrderCardScreen::nextStepButton($order),
            $withDelay ? OrderCardScreen::delayButton($order) : null,
        ]));

        return $buttons !== [] ? [new ButtonRow($buttons)] : [];
    }

    /**
     * @return list<ButtonRow>
     */
    private static function orderLinkRows(Order $order): array
    {
        $editUrl = $order->wc()->get_edit_order_url();

        return $editUrl !== '' ? [new ButtonRow([Button::url(Icon::Link->label(__('Bekijk bestelling', 'minomarkt')), $editUrl)])] : [];
    }

    public static function loyaltyFailure(Order $order, string $title, string $detail): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: '',
            sections: [new ScreenSection(null, [new ScreenLine([
                TextSpan::bold($title),
                new TextSpan(sprintf(' · #%1$s · %2$s', $order->number(), $detail)),
            ])])],
            rows: self::orderLinkRows($order),
            delivery: new DeliveryOptions(Notify::Sound, false, ChatTopic::Alerts),
        );
    }

    public static function orderAlert(Order $order, string $title, string $text): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: $title,
            sections: [new ScreenSection(null, [ScreenLine::text(sprintf('#%1$s · %2$s', $order->number(), $text))])],
            rows: self::orderLinkRows($order),
            delivery: new DeliveryOptions(Notify::Sound, false, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }

    public static function refundFailed(Order $order, float $amount, string $error): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: __('Terugbetaling mislukt', 'minomarkt'),
            sections: [new ScreenSection(null, [ScreenLine::text(sprintf(
                '#%1$s · %2$s · %3$s',
                $order->number(),
                PlainText::price($amount, (string) $order->wc()->get_currency()),
                $error,
            ))])],
            rows: self::orderLinkRows($order),
            delivery: new DeliveryOptions(Notify::Sound, false, ChatTopic::Alerts),
            icon: Icon::Warning,
        );
    }
}
