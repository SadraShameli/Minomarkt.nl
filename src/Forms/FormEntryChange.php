<?php

declare(strict_types=1);

namespace App\Forms;

use App\ThirdParty\Newsletter\NewsletterSignup;
use App\ThirdParty\Newsletter\SignupQueue;

final readonly class FormEntryChange
{
    public function __construct(
        private FormEntryStore $store = new FormEntryStore(),
        private SignupQueue $signups = new SignupQueue(),
    ) {
    }

    public function apply(FormSubmission $entry, FormEntryOperation $operation): bool
    {
        if (!$this->store->apply($entry->entryId, $operation)) {
            return false;
        }

        $approved = $operation === FormEntryOperation::Restore && $entry->kind === FormKind::Newsletter && $this->signups->status($entry->entryId) === null
            ? $this->store->find($entry->entryId)
            : null;
        if ($approved !== null) {
            (new NewsletterSignup($this->signups))->subscribe($approved);
        }

        return true;
    }
}
