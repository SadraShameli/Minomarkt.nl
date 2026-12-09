<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use Timber\Timber;

final readonly class SignupConfirmation
{
    public function __construct(public int $formId, private SignupStatus $status)
    {
    }

    public function message(): string
    {
        return $this->status->confirmation();
    }

    public function render(): string
    {
        return (string) Timber::compile('components/newsletter-confirmation.twig', ['confirmation' => $this]);
    }
}
