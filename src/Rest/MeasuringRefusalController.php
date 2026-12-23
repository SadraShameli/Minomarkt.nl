<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Analytics\GaCookies;
use App\ThirdParty\Analytics\MeasuredOrders;

final class MeasuringRefusalController extends BaseController
{
    public const string ROUTE = 'measuring/refusal';

    public function registerRoutes(): void
    {
        $this->route(self::ROUTE, [
            'methods' => 'POST',
            'permission_callback' => [$this, 'authorize'],
            'callback' => [$this, 'refuse'],
            'args' => [
                'visitor' => ['type' => 'string', 'required' => true, 'pattern' => GaCookies::VISITOR_PATTERN],
            ],
        ]);
    }

    public function authorize(): bool|\WP_Error
    {
        return $this->ensureWithinRate(RateLimitScope::MeasuringRefusal) ?? true;
    }

    public function refuse(\WP_REST_Request $request): \WP_REST_Response
    {
        $clientId = GaCookies::clientIdIn((string) $request->get_param('visitor'));
        if ($clientId !== '') {
            MeasuredOrders::forget($clientId);
        }

        return new \WP_REST_Response(null, 204);
    }
}
