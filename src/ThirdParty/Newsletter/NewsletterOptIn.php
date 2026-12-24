<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final readonly class NewsletterOptIn
{
    private const string EVERYBODY = 'all';

    public function __construct(private NewsletterProviderInterface $provider)
    {
    }

    public function isFull(): bool
    {
        return FixedWindowLimiter::isLimited(RateLimitScope::NewsletterInviteTotal, self::EVERYBODY);
    }

    public function complete(NewsletterContact $contact): bool
    {
        return $this->provider->subscribe($contact)->isAccepted()
            || $this->provider->standing($contact->email) === ContactStanding::Subscribed;
    }

    public function request(NewsletterContact $contact, NewsletterReference $reference, bool $isConfirmed = false): SubscriptionResult
    {
        $standing = $this->provider->standing($contact->email);
        if ($standing === ContactStanding::Subscribed) {
            return new SubscriptionResult(SubscriptionDisposition::Accepted);
        }
        if ($standing === ContactStanding::Unknown && $isConfirmed) {
            return $this->provider->subscribe($contact);
        }
        if ($standing === null || !$this->provider->isReadyToInvite()) {
            return new SubscriptionResult(SubscriptionDisposition::Retryable);
        }
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::NewsletterInvite, strtolower($contact->email))) {
            return new SubscriptionResult(SubscriptionDisposition::Invited);
        }

        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::NewsletterInviteTotal, self::EVERYBODY)) {
            return new SubscriptionResult(SubscriptionDisposition::Busy);
        }

        return $this->provider->invite($contact, $reference->url());
    }
}
