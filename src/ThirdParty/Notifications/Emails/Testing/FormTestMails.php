<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\GravityForms\FormEntryStatus;
use App\ThirdParty\GravityForms\FormSubmission;
use App\ThirdParty\GravityForms\FormSubmissionMailer;
use App\ThirdParty\GravityForms\PrivacyPolicyMergeTag;

final readonly class FormTestMails implements TestMailSource
{
    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        if (!class_exists(\GFAPI::class)) {
            return [];
        }

        $newsletterForm = OptionsRepository::instance()->footer()->newsletterFormId();
        $mails = [];
        foreach (array_map((new PrivacyPolicyMergeTag())->replaceInForm(...), \GFAPI::get_forms()) as $form) {
            $slug = sanitize_title((string) $form['title']);
            $entry = $this->entry($form);

            foreach ($form['notifications'] ?? [] as $notification) {
                if (!($notification['isActive'] ?? true)) {
                    continue;
                }
                $mails[] = new TestMail(
                    'formulier-' . $slug . '-' . sanitize_title((string) $notification['name']),
                    sprintf('Formulier %s: %s', $form['title'], $notification['name']),
                    static fn () => \GFCommon::send_notification($notification, $form, $entry),
                );
            }

            if ((int) $form['id'] !== $newsletterForm) {
                $mails[] = new TestMail(
                    'beheer-formulier-' . $slug,
                    sprintf('Beheer: formulier %s', $form['title']),
                    static fn () => (new FormSubmissionMailer())->send(FormSubmission::fromEntry($entry, $form)),
                );
            }
        }

        return $mails;
    }

    /**
     * @param array<string, mixed> $form
     * @return array<int|string, mixed>
     */
    private function entry(array $form): array
    {
        $now = gmdate('Y-m-d H:i:s');
        $entry = [
            'id' => 0,
            'form_id' => $form['id'],
            'status' => FormEntryStatus::Active->value,
            'currency' => 'EUR',
            'date_created' => $now,
            'date_updated' => $now,
            'source_url' => home_url('/'),
            'is_read' => 0,
        ];

        foreach (is_array($form['fields'] ?? null) ? $form['fields'] : [] as $field) {
            if ($field instanceof \GF_Field) {
                $entry += $this->values($field);
            }
        }

        return $entry;
    }

    /**
     * @return array<string, string>
     */
    private function values(\GF_Field $field): array
    {
        $id = (string) $field->id;
        $billing = $this->customer->billing;

        return match ((string) $field->get_input_type()) {
            'email' => [$id => $billing['email']],
            'phone' => [$id => $billing['phone']],
            'date' => [$id => current_datetime()->modify('+14 days')->format('Y-m-d')],
            'time' => [$id => '17:30'],
            'number' => [$id => '40'],
            'textarea' => [$id => __("Graag een mix van grillschotels en salades.\nVier gasten eten vegetarisch, de rest halal.", 'minomarkt')],
            'consent' => [$id . '.1' => '1', $id . '.2' => (string) $field->checkboxLabel, $id . '.3' => '1'],
            'select', 'radio' => [$id => (string) ($field->choices[0]['value'] ?? '')],
            'text' => [$id => $this->customer->fullName()],
            default => [],
        };
    }
}
