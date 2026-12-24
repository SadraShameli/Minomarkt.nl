<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Customer\MarketingChannel;
use App\Forms\Definition\NewsletterForm;
use App\Forms\FormEntryStatus;
use App\Forms\FormKind;
use App\Forms\FormSubmission;

final readonly class SignupRequest
{
    private function __construct(
        public int $entryId,
        public int $formId,
        public int $emailFieldId,
        public string $email,
    ) {
    }

    public static function fromSubmission(FormSubmission $submission): ?self
    {
        $email = sanitize_email($submission->replyTo ?? '');
        if ($submission->entryId <= 0 || $submission->kind !== FormKind::Newsletter || $submission->status !== FormEntryStatus::Active || is_email($email) === false) {
            return null;
        }

        return new self($submission->entryId, $submission->kind->value, NewsletterForm::EMAIL_FIELD, MarketingChannel::Email->normalise($email));
    }

    public function contactHash(): string
    {
        return self::hashEmail($this->email);
    }

    public static function hashEmail(string $email): string
    {
        return hash_hmac('sha256', MarketingChannel::Email->normalise($email), wp_salt('nonce'));
    }
}
