<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use App\Customer\Preferences;
use App\Helpers\ContactChannels;
use App\Helpers\WcNoticeError;
use App\Helpers\WcNotices;
use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Checkout\CheckoutReload;
use App\ThirdParty\Account\Sections\PreferencesSection;
use Timber\Timber;

final class SlotPicker implements Bootable
{
    public function __construct(private readonly SlotEngine $engine)
    {
    }

    public function boot(): void
    {
        add_action('woocommerce_before_order_notes', [$this, 'render']);
        add_action('woocommerce_checkout_create_order', [$this, 'persist'], 10, 1);
        add_action('woocommerce_checkout_order_exception', [$this, 'releaseFailedCheckout']);
    }

    public function render(): void
    {
        $userId = get_current_user_id();
        $prefs  = $userId > 0 ? PreferencesSection::getPreferences($userId) : PreferencesSection::defaults();
        $preferenceTime = $prefs['pickupWindow'] !== Preferences::PICKUP_WINDOW_ANY ? $prefs['pickupWindow'] : null;
        $rejections = WcNotices::takeFieldErrors(static fn (WcNoticeError $error): string => str_starts_with($error->field, PickupDay::fieldIdFor('')) ? $error->field : '');
        $rejectedField = (string) array_key_first($rejections);

        echo (string) Timber::compile('components/slot-picker.twig', [
            'days' => PickupDay::listOf($this->engine->getAvailableDaysForCart(), $preferenceTime, $rejectedField, $rejections[$rejectedField] ?? ''),
            'contactUrl' => ContactChannels::contactUrl(),
            'preorderNote' => self::preorderNote(PreorderCart::current()),
        ]);
    }

    public function persist(\WC_Order $order): void
    {
        $slot = PostRequest::text('mino_pickup_slot');
        if ($slot === '' || !str_contains($slot, '|')) {
            return;
        }

        [$startRaw, $endRaw] = array_pad(explode('|', $slot, 2), 2, '');
        if ($startRaw === '' || $endRaw === '') {
            return;
        }

        $tz = wp_timezone();
        $start = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $startRaw, $tz);
        $end = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $endRaw, $tz);
        if ($start === false || $end === false) {
            return;
        }

        PickupBookingLock::forSlot(
            $start,
            function () use ($order, $start, $end): void {
                $this->engine->refreshAvailability();
                $notice = $this->engine->availabilityOf($start->format('Y-m-d H:i:s'), $end->format('Y-m-d H:i:s'), $order)->notice();
                if ($notice !== null) {
                    CheckoutReload::request('slot no longer available at order creation');

                    throw new \RuntimeException($notice);
                }

                $order->update_meta_data(OrderMeta::PICKUP_HOLD_UNTIL->value, $this->engine->newHoldUntil());
                Order::from($order)->setSlot($start, $end);
                $this->engine->clearCapacityCache();
            },
            fn (): never => $this->abortLockBusy(),
        );
    }

    public function releaseFailedCheckout(\WC_Order $order): void
    {
        try {
            $order->update_meta_data(OrderMeta::PICKUP_HOLD_UNTIL->value, gmdate('Y-m-d H:i:s'));
            $order->save_meta_data();
            $this->engine->clearCapacityCache();
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino SlotPicker] Order %d hold cleanup failed: %s.', $order->get_id(), $error::class));
        }
    }

    private function abortLockBusy(): never
    {
        CheckoutReload::request('slot lock busy');

        throw new \RuntimeException(__('Het is erg druk. Probeer het over een paar seconden opnieuw.', 'minomarkt'));
    }

    private static function preorderNote(PreorderCart $cart): string
    {
        $issue = $cart->issue();
        if ($issue !== null) {
            return $issue->message();
        }

        $preorder = $cart->preorder();

        return $preorder === null
            ? ''
            : sprintf(__('Je bestelling bevat een voorbestelling. Afhalen kan alleen op %s.', 'minomarkt'), $preorder->pickupLabel());
    }
}
