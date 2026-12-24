<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

interface NewsletterProviderInterface
{
    public function type(): NewsletterProviderType;

    public function label(): string;

    public function subscribe(NewsletterContact $contact): SubscriptionResult;

    public function standing(string $email): ?ContactStanding;

    public function isReadyToInvite(): bool;

    public function invite(NewsletterContact $contact, string $confirmedUrl): SubscriptionResult;

    public function prepareInvitation(): int;

    public function destinationKey(): string;

    public function updateContact(NewsletterContact $contact): bool;

    public function unsubscribe(string $email): bool;

    public function forget(string $email): bool;

    /**
     * @return list<NewsletterWebhookEvent>
     */
    public function parseWebhook(\WP_REST_Request $request): array;
}
