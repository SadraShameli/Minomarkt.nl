<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use App\ThirdParty\Checkout\CheckoutReload;
use App\ThirdParty\Checkout\CheckoutRejection;

final class SlotValidator implements Bootable
{
    public function __construct(
        private readonly SlotEngine $engine,
    ) {
    }

    public function boot(): void
    {
        add_action('woocommerce_checkout_process', [$this, 'validate']);
    }

    public function validate(): void
    {
        $slot = PostRequest::text('mino_pickup_slot');
        if ($slot === '' || !str_contains($slot, '|')) {
            $message = $this->engine->getAvailableDaysForCart() === []
                ? __('Er zijn nu geen afhaaltijden. Neem contact met ons op.', 'minomarkt')
                : __('Kies een afhaalmoment om af te ronden.', 'minomarkt');
            wc_add_notice($message, 'error', CheckoutRejection::PickupSlotMissing->noticeData(self::field(PostRequest::text('mino_pickup_day'))));

            return;
        }

        [$start, $end] = array_pad(explode('|', $slot, 2), 2, '');
        if (!$this->isValidDateTime($start) || !$this->isValidDateTime($end)) {
            wc_add_notice(__('Het gekozen afhaalmoment is ongeldig.', 'minomarkt'), 'error', CheckoutRejection::PickupSlotInvalid->noticeData(self::field(PostRequest::text('mino_pickup_day'))));

            return;
        }

        $availability = $this->engine->availabilityOf($start, $end);
        $notice = $availability->notice();
        if ($notice !== null) {
            wc_add_notice($notice, 'error', ($availability->rejection() ?? CheckoutRejection::PickupSlotNotOffered)->noticeData(self::field(substr($start, 0, 10))));
            CheckoutReload::request('slot no longer available');
        }
    }

    /**
     * @return array<string, string>
     */
    private static function field(string $date): array
    {
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) === 1 ? ['id' => PickupDay::fieldIdFor($date)] : [];
    }

    private function isValidDateTime(string $candidate): bool
    {
        if ($candidate === '') {
            return false;
        }

        $dt = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $candidate, wp_timezone());

        return $dt !== false;
    }
}
