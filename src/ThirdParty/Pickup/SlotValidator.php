<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use App\ThirdParty\Checkout\CheckoutReload;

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
            wc_add_notice(__('Kies een afhaalmoment om af te ronden.', 'minomarkt'), 'error');

            return;
        }

        [$start, $end] = array_pad(explode('|', $slot, 2), 2, '');
        if (!$this->isValidDateTime($start) || !$this->isValidDateTime($end)) {
            wc_add_notice(__('Het gekozen afhaalmoment is ongeldig.', 'minomarkt'), 'error');

            return;
        }

        $notice = $this->engine->availabilityOf($start, $end)->notice();
        if ($notice !== null) {
            wc_add_notice($notice, 'error');
            CheckoutReload::request('slot no longer available');
        }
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
