<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Forms\FormSubmission;

final readonly class NewsletterSignup
{
    public function __construct(private SignupQueue $queue = new SignupQueue())
    {
    }

    public function subscribe(FormSubmission $submission): SignupStatus
    {
        $request = SignupRequest::fromSubmission($submission);
        if ($request === null) {
            return SignupStatus::Failed;
        }

        try {
            $this->queue->enqueue($request);

            return $this->queue->process($request->entryId) ?? SignupStatus::Pending;
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino Newsletter] Entry %d submission failed: %s.', $request->entryId, $error::class));

            return SignupStatus::Failed;
        }
    }
}
