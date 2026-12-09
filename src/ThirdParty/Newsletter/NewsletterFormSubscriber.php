<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class NewsletterFormSubscriber implements Bootable
{
    /** @var array<int, SignupStatus> */
    private array $outcomes = [];

    public function __construct(private readonly SignupQueue $queue = new SignupQueue())
    {
    }

    public function boot(): void
    {
        add_filter('gform_entry_post_save', [$this, 'subscribe'], 10, 2);
        add_filter('gform_confirmation', [$this, 'confirmation'], 10, 4);
    }

    /**
     * @param array<string, mixed> $entry
     * @param array<string, mixed> $form
     * @return array<string, mixed>
     */
    public function subscribe(array $entry, array $form): array
    {
        $formId = OptionsRepository::instance()->footer()->newsletterFormId();
        if ($formId === 0 || (int) ($form['id'] ?? 0) !== $formId) {
            return $entry;
        }

        $request = $this->request($entry, $form);
        if ($request === null) {
            return $entry;
        }

        try {
            $this->queue->enqueue($request);
            $this->outcomes[$request->entryId] = $this->queue->process($request->entryId) ?? SignupStatus::Pending;
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino Newsletter] Entry %d submission failed: %s.', $request->entryId, $error::class));
            $this->outcomes[$request->entryId] = SignupStatus::Failed;
        }

        return $entry;
    }

    /**
     * @param string|array<string, string> $confirmation
     * @param array<string, mixed> $form
     * @param array<string, mixed> $entry
     * @return string|array<string, string>
     */
    public function confirmation(string|array $confirmation, array $form, array $entry, bool $ajax): string|array
    {
        if ((int) ($form['id'] ?? 0) !== OptionsRepository::instance()->footer()->newsletterFormId()) {
            return $confirmation;
        }
        $entryId = (int) ($entry['id'] ?? 0);
        try {
            $status = ($this->outcomes[$entryId] ?? null) === SignupStatus::Failed
                ? SignupStatus::Failed
                : $this->queue->status($entryId) ?? SignupStatus::Failed;
        } catch (SignupStorageUnavailable) {
            $status = SignupStatus::Failed;
        }

        return (new SignupConfirmation((int) $form['id'], $status))->render();
    }

    /**
     * @param array<string, mixed> $entry
     * @param array<string, mixed> $form
     */
    private function request(array $entry, array $form): ?SignupRequest
    {
        $fields = $form['fields'] ?? [];
        if (!is_array($fields)) {
            return null;
        }

        foreach ($fields as $field) {
            if (!$field instanceof \GF_Field || $field->type !== 'email') {
                continue;
            }

            $request = SignupRequest::fromEntry($entry, (int) $form['id'], (int) $field->id);
            if ($request !== null) {
                return $request;
            }
        }

        return null;
    }
}
