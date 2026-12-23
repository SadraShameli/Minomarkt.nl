<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Pickup\SlotEngine;

final class PickupSlotsController extends BaseController
{
    public function __construct(private readonly SlotEngine $engine = new SlotEngine())
    {
    }

    public function registerRoutes(): void
    {
        $this->route('pickup/slots', [
            'methods' => 'GET',
            'permission_callback' => [$this, 'authorize'],
            'callback' => [$this, 'listSlots'],
            'args' => [
                'days' => ['type' => 'integer', 'required' => false, 'default' => 7, 'sanitize_callback' => 'absint'],
            ],
        ]);
    }

    public function authorize(): bool|\WP_Error
    {
        return $this->ensureWithinRate(RateLimitScope::PickupSlots) ?? true;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function listSlots(\WP_REST_Request $request): array
    {
        do_action('litespeed_control_set_nocache', 'mino pickup times');
        $days = max(1, min(30, (int) $request->get_param('days')));

        return Cache::for(CacheGroup::PickupSlots, MINUTE_IN_SECONDS)
            ->remember((string) $days, fn () => $this->engine->getAvailableDays($days));
    }
}
