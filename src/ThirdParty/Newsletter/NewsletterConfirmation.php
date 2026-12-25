<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Bootable;
use App\Customer\Customer;
use App\Pages\PageLink;
use Timber\Timber;

final class NewsletterConfirmation implements Bootable
{
    public function __construct(private readonly SignupQueue $queue = new SignupQueue())
    {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 1);
    }

    public function handle(): void
    {
        if (!NewsletterReference::isRequested()) {
            return;
        }

        nocache_headers();
        do_action('litespeed_control_set_nocache', 'mino newsletter confirmation');
        header('Referrer-Policy: no-referrer');
        header('X-Robots-Tag: noindex, nofollow');

        $reference = NewsletterReference::fromRequest();
        $state = $reference !== null ? $this->complete($reference) : NewsletterConfirmationState::Failed;
        if ($state === NewsletterConfirmationState::Unavailable) {
            error_log(sprintf('[Mino Newsletter] Confirmation %s %d waits: the provider did not accept it.', $reference?->kind->value, $reference?->id));
        }
        $title = static fn (): string => $state->face()->title;
        add_filter('smartcrawl_get_meta_title', $title, 20);
        add_filter('document_title_parts', static fn (array $parts): array => [...$parts, 'title' => $title()], 20);

        Timber::render('newsletter-confirmed.twig', [...Timber::context(), 'face' => $state->face(), 'signsUpAgain' => $state === NewsletterConfirmationState::Failed, 'trail' => [
            new PageLink(__('Home', 'minomarkt'), home_url('/')),
            new PageLink(__('Nieuwsbrief', 'minomarkt'), ''),
        ]]);
        exit;
    }

    private function complete(NewsletterReference $reference): NewsletterConfirmationState
    {
        try {
            return match ($reference->kind) {
                NewsletterReferenceKind::Entry => $this->queue->confirm($reference),
                NewsletterReferenceKind::Account => $this->completeAccount($reference),
            };
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino Newsletter] Confirmation %s %d failed: %s.', $reference->kind->value, $reference->id, $error::class));

            return NewsletterConfirmationState::Unavailable;
        }
    }

    private function completeAccount(NewsletterReference $reference): NewsletterConfirmationState
    {
        $customer = Customer::for($reference->id);
        if ($customer === null || !$reference->belongsTo($customer->email())) {
            return NewsletterConfirmationState::Failed;
        }

        $account = new AccountSubscription($customer);
        if (!$account->isInvited()) {
            return $account->isActive() ? NewsletterConfirmationState::Done : NewsletterConfirmationState::Failed;
        }

        $provider = NewsletterProviderResolver::make();
        if ($provider === null || !(new NewsletterOptIn($provider))->complete(new NewsletterContact($customer->email(), $customer->firstName()))) {
            return NewsletterConfirmationState::Unavailable;
        }
        $account->activate();

        return NewsletterConfirmationState::Done;
    }
}
