<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class SiteAlertTestMails implements TestMailSource
{
    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        return [
            new TestMail('beheer-wordpress-mislukt', 'Beheer: WordPress-update mislukt', static fn () => WordPressTestMails::coreUpdate('fail')),
            new TestMail('beheer-genoemd-in-notitie', 'Beheer: genoemd in een notitie', fn () => $this->mentioned()),
        ];
    }

    private function mentioned(): void
    {
        $page = get_post((int) get_option('page_on_front'));
        if (!$page instanceof \WP_Post) {
            throw new \RuntimeException('The site has no front page.');
        }

        $note = new \WP_Comment((object) [
            'comment_author' => $this->customer->fullName(),
            'comment_content' => __('Kun jij de openingstijden op deze pagina nakijken?', 'minomarkt'),
        ]);

        wp_send_note_notification($this->customer->user, $note, $page);
    }
}
