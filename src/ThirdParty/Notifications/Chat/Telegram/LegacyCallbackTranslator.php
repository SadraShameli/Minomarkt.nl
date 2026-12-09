<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Availability\AvailabilityToggleInput;
use App\Admin\Action\Order\OrderCancelInput;
use App\Admin\Action\Order\OrderDelayInput;
use App\Admin\Action\Order\OrderStatusInput;
use App\Admin\Interaction\ActionRef;
use App\Admin\Screen\StockView;
use App\Order\Order;
use App\Order\OrderTransition;
use App\Product\Availability\AvailabilityCatalog;

final class LegacyCallbackTranslator
{
    private const PREFIX = 'mino';

    private const DELAY_VERB = 'delay';

    public static function translate(string $data, TelegramChannelConfig $channel, AvailabilityCatalog $availability): ?ActionRef
    {
        $parts = explode(':', $data);
        if (count($parts) !== 4 || $parts[0] !== self::PREFIX) {
            return null;
        }

        [, $verb, $subject, $signature] = $parts;
        $availabilityAction = AvailabilityAction::tryFrom($verb);
        if ($availabilityAction !== null) {
            $target = $availability->findByKey($subject);
            if ($target === null || $signature === '' || !hash_equals(KeyboardBuilder::availabilitySignature($availabilityAction, $target, $channel), $signature)) {
                return null;
            }

            return ActionRef::forAction(
                AdminActionKey::AvailabilityToggle,
                AvailabilityToggleInput::forTarget($target, $availabilityAction->available(), StockView::unavailable())->argument(),
            );
        }

        if (!ctype_digit($subject) || (int) $subject <= 0 || $signature === '') {
            return null;
        }

        $orderId = (int) $subject;

        if ($verb === self::DELAY_VERB) {
            return self::delay($orderId, $signature, $channel);
        }

        $transition = OrderTransition::tryFrom($verb);
        if ($transition === null || !hash_equals(KeyboardBuilder::signature($verb, $subject, $channel), $signature)) {
            return null;
        }

        return $transition === OrderTransition::Cancel
            ? ActionRef::forAction(AdminActionKey::OrderCancel, (new OrderCancelInput($orderId))->argument())
            : ActionRef::forAction(AdminActionKey::OrderStatusTransition, (new OrderStatusInput($orderId, $transition))->argument());
    }

    private static function delay(int $orderId, string $signature, TelegramChannelConfig $channel): ?ActionRef
    {
        $order = Order::find($orderId);
        $start = $order?->slotStart();
        if ($order === null || $start === null) {
            return null;
        }

        $expected = KeyboardBuilder::signature(self::DELAY_VERB, sprintf('%d|%d', $orderId, $start->getTimestamp()), $channel);
        if (!hash_equals($expected, $signature)) {
            return null;
        }

        return ActionRef::forAction(AdminActionKey::OrderDelay, (new OrderDelayInput($orderId, $start->getTimestamp()))->argument());
    }
}
