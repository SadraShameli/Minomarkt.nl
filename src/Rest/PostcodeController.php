<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Checkout\PostcodeLookup;

final class PostcodeController extends BaseController
{
    public function __construct(private readonly PostcodeLookup $lookup = new PostcodeLookup())
    {
    }

    public function registerRoutes(): void
    {
        $this->route('postcode/lookup', [
            'methods' => 'GET',
            'permission_callback' => [$this, 'authorize'],
            'callback' => [$this, 'handleLookup'],
            'args' => [
                'postcode' => ['type' => 'string', 'required' => true, 'sanitize_callback' => 'sanitize_text_field'],
                'number' => ['type' => 'string', 'required' => true, 'sanitize_callback' => 'sanitize_text_field'],
            ],
        ]);
    }

    public function authorize(\WP_REST_Request $request): bool|\WP_Error
    {
        return $this->ensureNonce($request)
            ?? $this->ensureWithinRate(RateLimitScope::Postcode)
            ?? true;
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function handleLookup(\WP_REST_Request $request): array|\WP_Error
    {
        return $this->lookup->lookup(
            (string) $request->get_param('postcode'),
            (string) $request->get_param('number'),
            '',
        );
    }
}
