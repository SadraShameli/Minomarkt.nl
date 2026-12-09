<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\ThirdParty\Newsletter\AbstractNewsletterProvider;
use App\ThirdParty\Newsletter\NewsletterContact;
use App\ThirdParty\Newsletter\NewsletterProviderType;
use App\ThirdParty\Newsletter\NewsletterWebhookEvent;
use App\ThirdParty\Newsletter\SubscriptionResult;

final class BrevoNewsletterProvider extends AbstractNewsletterProvider
{
    private const BASE = 'https://api.brevo.com/v3';

    private const UPDATE_TIMEOUT_SECONDS = 3;

    public function __construct(
        NewsletterProviderType $type,
        private readonly BrevoSettings $settings,
        JsonHttpClient $http = new JsonHttpClient(),
    ) {
        parent::__construct($type, $http);
    }

    public function destinationKey(): string
    {
        return $this->type()->value . ':' . $this->settings->listId;
    }

    public function subscribe(NewsletterContact $contact): SubscriptionResult
    {
        $body = ['email' => $contact->email, 'updateEnabled' => true];
        if ($this->settings->listId > 0) {
            $body['listIds'] = [$this->settings->listId];
        }

        $attributes = $this->attributes($contact);
        if ($attributes !== []) {
            $body['attributes'] = $attributes;
        }

        return $this->subscriptionResult($this->http->send(new JsonHttpRequest(
            method: 'POST',
            url: self::BASE . '/contacts',
            headers: $this->headers(),
            body: $body,
        )));
    }

    public function updateContact(NewsletterContact $contact): bool
    {
        $attributes = $this->attributes($contact);
        if ($attributes === []) {
            return true;
        }

        return $this->okOrMissing($this->http->send(new JsonHttpRequest(
            method: 'PUT',
            url: $this->contactUrl($contact->email),
            headers: $this->headers(),
            body: ['attributes' => $attributes],
            timeoutSeconds: self::UPDATE_TIMEOUT_SECONDS,
        )));
    }

    public function unsubscribe(string $email): bool
    {
        if ($this->settings->listId <= 0) {
            return false;
        }

        return $this->ok($this->http->send(new JsonHttpRequest(
            method: 'POST',
            url: self::BASE . '/contacts/lists/' . $this->settings->listId . '/contacts/remove',
            headers: $this->headers(),
            body: ['emails' => [$email]],
        )));
    }

    public function forget(string $email): bool
    {
        return $this->okOrMissing($this->http->send(new JsonHttpRequest(
            method: 'DELETE',
            url: $this->contactUrl($email),
            headers: $this->headers(),
        )));
    }

    public function parseWebhook(\WP_REST_Request $request): array
    {
        $events = [];
        foreach ($this->decodeWebhookItems($request) as $item) {
            $event = $this->eventFrom($item);
            if ($event !== null) {
                $events[] = $event;
            }
        }

        return $events;
    }

    /**
     * @return array<string, string|int>
     */
    private function attributes(NewsletterContact $contact): array
    {
        $attributes = [];
        foreach (BrevoAttribute::cases() as $attribute) {
            $value = $attribute->valueFrom($contact);
            if ($value !== null) {
                $attributes[$attribute->value] = $value;
            }
        }

        return $attributes;
    }

    private function contactUrl(string $email): string
    {
        return self::BASE . '/contacts/' . rawurlencode($email) . '?identifierType=email_id';
    }

    /**
     * @return array<string, string>
     */
    private function headers(): array
    {
        return ['api-key' => $this->settings->apiKey];
    }

    /**
     * @param array<int|string, mixed> $item
     */
    private function eventFrom(array $item): ?NewsletterWebhookEvent
    {
        $wire = $item['event'] ?? null;
        $email = $item['email'] ?? null;
        if (!is_string($wire) || !is_string($email)) {
            return null;
        }

        $type = BrevoWireEvent::tryFrom($wire)?->toGeneric();
        $email = sanitize_email($email);
        if ($type === null || $email === '') {
            return null;
        }

        return new NewsletterWebhookEvent($type, $email);
    }
}
