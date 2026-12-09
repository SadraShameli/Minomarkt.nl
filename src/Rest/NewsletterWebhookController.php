<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\Config\OptionsRepository;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\Customer;
use App\Customer\Preferences;
use App\ThirdParty\Newsletter\NewsletterEventType;
use App\ThirdParty\Newsletter\NewsletterProviderResolver;
use App\ThirdParty\Newsletter\NewsletterProviderType;
use App\ThirdParty\Newsletter\SignupQueue;
use App\ThirdParty\Newsletter\SignupStorageUnavailable;

final class NewsletterWebhookController extends BaseController
{
    private const ROUTE = 'newsletter/(?P<provider>[a-z0-9_-]+)';

    public static function url(NewsletterProviderType $provider, string $token): string
    {
        return add_query_arg('token', rawurlencode($token), rest_url(self::NAMESPACE . '/newsletter/' . $provider->value));
    }

    public function registerRoutes(): void
    {
        $this->route(self::ROUTE, [
            'methods' => 'POST',
            'permission_callback' => '__return_true',
            'callback' => [$this, 'handle'],
            'args' => [
                'provider' => [
                    'required' => true,
                    'validate_callback' => static fn (string $value): bool => NewsletterProviderType::tryFrom($value) !== null,
                ],
            ],
        ]);
    }

    public function handle(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        $rateLimited = $this->ensureWithinRate(RateLimitScope::NewsletterWebhook);
        if ($rateLimited !== null) {
            return $rateLimited;
        }

        if (!$this->isAuthorised($request)) {
            return new \WP_REST_Response(['ok' => false], 401);
        }

        $type = NewsletterProviderType::from((string) $request->get_param('provider'));
        $provider = NewsletterProviderResolver::forWebhook($type);
        try {
            foreach ($provider->parseWebhook($request) as $event) {
                match ($event->type) {
                    NewsletterEventType::Unsubscribed => $this->unsubscribe($event->email),
                };
            }
        } catch (SignupStorageUnavailable) {
            return new \WP_Error('newsletter_queue_unavailable', __('Nieuwsbrief-aanmeldingen konden niet worden ingetrokken.', 'minomarkt'), ['status' => 503]);
        }

        return new \WP_REST_Response(['ok' => true], 200);
    }

    private function isAuthorised(\WP_REST_Request $request): bool
    {
        $secret = OptionsRepository::instance()->newsletter()->webhookSecret();
        $token = $request->get_query_params()['token'] ?? null;

        return $secret !== '' && is_string($token) && hash_equals($secret, $token);
    }

    private function unsubscribe(string $email): void
    {
        (new SignupQueue())->cancelForEmail($email);
        $user = get_user_by('email', $email);
        $customer = $user instanceof \WP_User ? Customer::for($user->ID) : null;
        if ($customer === null) {
            return;
        }

        $preferences = $customer->preferences();
        if ($preferences->newsletter) {
            $customer->setPreferences($preferences->withNewsletter(false));
        }

        delete_user_meta($customer->userId(), Preferences::META_NEWSLETTER_CONSENT_AT);
    }
}
