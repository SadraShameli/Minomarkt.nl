<?php

declare(strict_types=1);

namespace App\Forms;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final readonly class FormReceiptMailer
{
    public function send(FormSubmission $submission): bool
    {
        $subject = $submission->kind->definition()->receiptSubject();
        if ($subject === null || $submission->replyTo === null) {
            return false;
        }

        $brand = EmailBrand::context();
        $html = (string) Timber::compile('emails/customer-form-receipt.twig', array_merge($brand, ['heading' => $subject]));
        $headers = ['Content-Type: text/html; charset=UTF-8'];
        if (is_email($brand['brand_email']) !== false) {
            $headers[] = sprintf('From: %s <%s>', $brand['brand_name'], $brand['brand_email']);
        }

        return wp_mail($submission->replyTo, $subject, $html, $headers);
    }
}
