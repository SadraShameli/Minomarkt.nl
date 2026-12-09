<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

abstract class BaseController implements Bootable
{
    protected const NAMESPACE = 'mino/v1';

    public function boot(): void
    {
        add_action('rest_api_init', [$this, 'registerRoutes']);
    }

    abstract public function registerRoutes(): void;

    /**
     * @param array<int|string, mixed> $args
     */
    protected function route(string $route, array $args): void
    {
        register_rest_route(self::NAMESPACE, '/' . ltrim($route, '/'), $args);
    }

    public function allowPublic(): bool
    {
        return true;
    }

    public function requireLoggedIn(): bool
    {
        return is_user_logged_in();
    }

    public function requireManager(): bool
    {
        return current_user_can('manage_woocommerce') || current_user_can('manage_options');
    }

    protected function error(string $code, string $message, int $status = 400): \WP_Error
    {
        return new \WP_Error($code, $message, ['status' => $status]);
    }

    protected function ensureNonce(\WP_REST_Request $request): ?\WP_Error
    {
        $nonce = (string) $request->get_header('X-WP-Nonce');

        if (wp_verify_nonce($nonce, 'wp_rest') === false) {
            return $this->error('invalid_nonce', __('Ongeldige aanvraag.', 'minomarkt'), 403);
        }

        return null;
    }

    protected function ensureWithinRate(RateLimitScope $scope): ?\WP_Error
    {
        if (FixedWindowLimiter::tooManyRequests($scope, ClientAddress::forRateLimiting())) {
            return $this->error('rate_limited', $scope->message(), 429);
        }

        return null;
    }
}
