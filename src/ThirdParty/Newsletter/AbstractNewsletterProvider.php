<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpResponse;

abstract class AbstractNewsletterProvider implements NewsletterProviderInterface
{
    protected const int MAX_EVENTS = 500;

    protected const int MAX_BODY_BYTES = 65536;

    public function __construct(
        private readonly NewsletterProviderType $type,
        protected readonly JsonHttpClient $http = new JsonHttpClient(),
    ) {
    }

    public function type(): NewsletterProviderType
    {
        return $this->type;
    }

    abstract public function subscribe(NewsletterContact $contact): SubscriptionResult;

    abstract public function standing(string $email): ?ContactStanding;

    abstract public function isReadyToInvite(): bool;

    abstract public function invite(NewsletterContact $contact, string $confirmedUrl): SubscriptionResult;

    abstract public function prepareInvitation(): int;

    abstract public function destinationKey(): string;

    abstract public function updateContact(NewsletterContact $contact): bool;

    abstract public function unsubscribe(string $email): bool;

    abstract public function forget(string $email): bool;

    /**
     * @return list<NewsletterWebhookEvent>
     */
    abstract public function parseWebhook(\WP_REST_Request $request): array;

    public function label(): string
    {
        return $this->type()->label();
    }

    /**
     * @return list<array<int|string, mixed>>
     */
    protected function decodeWebhookItems(\WP_REST_Request $request): array
    {
        $body = (string) $request->get_body();
        if (strlen($body) > static::MAX_BODY_BYTES) {
            return [];
        }

        $payload = json_decode($body, true, 8);
        if (!is_array($payload)) {
            return [];
        }

        $items = array_is_list($payload) ? array_slice($payload, 0, static::MAX_EVENTS) : [$payload];

        $decoded = [];
        foreach ($items as $item) {
            if (is_array($item)) {
                $decoded[] = $item;
            }
        }

        return $decoded;
    }

    protected function okOrMissing(JsonHttpResponse|\WP_Error $response): bool
    {
        if ($response instanceof JsonHttpResponse && $response->status === 404) {
            return true;
        }

        return $this->ok($response);
    }

    protected function subscriptionResult(JsonHttpResponse|\WP_Error $response): SubscriptionResult
    {
        if ($response instanceof \WP_Error) {
            return new SubscriptionResult(SubscriptionDisposition::Retryable);
        }
        if ($response->status < 100) {
            return new SubscriptionResult(SubscriptionDisposition::Retryable);
        }
        if ($response->isSuccess()) {
            return new SubscriptionResult(SubscriptionDisposition::Accepted, $response->status);
        }

        $retryable = in_array($response->status, [408, 429], true) || $response->status >= 500;

        return new SubscriptionResult(
            $retryable ? SubscriptionDisposition::Retryable : SubscriptionDisposition::Rejected,
            $response->status,
            $response->retryAfterSeconds,
        );
    }

    protected function ok(JsonHttpResponse|\WP_Error $response): bool
    {
        if ($response instanceof \WP_Error) {
            error_log(sprintf('[Mino Newsletter:%s] %s', $this->label(), $response->get_error_message()));

            return false;
        }

        if (!$response->isSuccess()) {
            error_log(sprintf('[Mino Newsletter:%s] HTTP %d', $this->label(), $response->status));

            return false;
        }

        return true;
    }
}
