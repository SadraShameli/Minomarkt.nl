<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Newsletter\NewsletterSignup;
use Timber\Timber;

final class FormHandler implements Bootable
{
    private const string LOG_FORMAT = '[Mino Forms] form=%d error=%s';

    public function __construct(
        private readonly FormEntryStore $store = new FormEntryStore(),
        private readonly FormSubmissionNotifier $notifier = new FormSubmissionNotifier(),
        private readonly NewsletterSignup $signup = new NewsletterSignup(),
    ) {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 1);
    }

    public function handle(): void
    {
        $request = FormRequest::current();
        if ($request === null) {
            return;
        }

        nocache_headers();
        $outcome = $this->outcome($request);
        SubmittedForm::remember($request, $outcome);

        if ($request->wantsJson) {
            wp_send_json([
                'status' => $outcome->status->value,
                'html' => Timber::compile('components/site-form.twig', ['form' => new SiteForm($request->kind)]),
            ]);
        }
    }

    private function outcome(FormRequest $request): FormOutcome
    {
        if (!$request->isProven && !$request->isTrapped) {
            return FormOutcome::rejected(__('Versturen kan alleen met JavaScript aan. Zet het aan of bel ons.', 'minomarkt'));
        }

        $fields = $request->kind->definition()->fields();
        $errors = [];
        $answers = [];
        foreach ($fields as $field) {
            $value = $request->values[$field->id] ?? '';
            $errors[$field->id] = $field->error($value);
            $answers[$field->id] = $errors[$field->id] === '' ? $field->answer($value) : '';
        }
        $errors = array_filter($errors, static fn (string $error): bool => $error !== '');
        if ($errors !== []) {
            return FormOutcome::rejected('', $errors);
        }

        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::SiteForm, ClientAddress::forRateLimiting() . '_' . $request->kind->value)) {
            return FormOutcome::rejected(RateLimitScope::SiteForm->message());
        }

        try {
            $submission = $this->store->add(new FormSubmission(
                kind: $request->kind,
                answers: array_filter($answers, static fn (string $answer): bool => $answer !== ''),
                sourceUrl: self::sourceUrl(),
                submittedAt: current_datetime(),
                updatedAt: current_datetime(),
                status: $request->isTrapped ? FormEntryStatus::Spam : FormEntryStatus::Active,
            ));
        } catch (FormEntryStorageUnavailable $error) {
            error_log(sprintf(self::LOG_FORMAT, $request->kind->value, $error->getMessage()));

            return FormOutcome::rejected(__('Versturen is niet gelukt. Probeer het opnieuw of bel ons.', 'minomarkt'));
        }

        return $this->completed($submission);
    }

    private function completed(FormSubmission $submission): FormOutcome
    {
        if ($submission->status !== FormEntryStatus::Active) {
            return FormOutcome::sent($submission->kind->definition()->confirmation());
        }

        $this->notifier->notify($submission);

        return $submission->kind === FormKind::Newsletter
            ? $this->signup->subscribe($submission)->outcome()
            : FormOutcome::sent($submission->kind->definition()->confirmation());
    }

    private static function sourceUrl(): string
    {
        return home_url((string) wp_parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH));
    }
}
