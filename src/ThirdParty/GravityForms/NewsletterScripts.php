<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class NewsletterScripts implements Bootable
{
    private bool $newsletter = false;
    private bool $otherForm = false;

    public function boot(): void
    {
        add_action('gform_enqueue_scripts', [$this, 'trackForm']);
        add_filter('gform_get_form_filter', [$this, 'markNewsletter'], 10, 2);
        add_filter('script_loader_tag', [$this, 'defer'], 100, 2);
    }

    /** @param array<string, mixed> $form */
    public function trackForm(array $form): void
    {
        $id = (int) ($form['id'] ?? 0);
        if ($id > 0 && $id === OptionsRepository::instance()->footer()->newsletterFormId()) {
            $this->newsletter = true;
        } else {
            $this->otherForm = true;
        }
    }

    /** @param array<string, mixed> $form */
    public function markNewsletter(string $markup, array $form): string
    {
        $id = (int) ($form['id'] ?? 0);
        if ($id <= 0 || $id !== OptionsRepository::instance()->footer()->newsletterFormId()) {
            return $markup;
        }
        $html = new \WP_HTML_Tag_Processor($markup);
        if ($html->next_tag(['tag_name' => 'FORM'])) {
            $html->set_attribute('data-mino-newsletter', '');
        }

        return $html->get_updated_html();
    }

    public function defer(string $tag, string $handle): string
    {
        if (!$this->newsletter || $this->otherForm || !str_starts_with($handle, 'gform_')
            || !did_action('wp_footer') || is_admin() || is_preview() || is_customize_preview()) {
            return $tag;
        }

        $html = new \WP_HTML_Tag_Processor($tag);
        while ($html->next_tag(['tag_name' => 'SCRIPT'])) {
            $src = $html->get_attribute('src');
            if (is_string($src) && $src !== '') {
                $html->set_attribute('data-mino-newsletter-src', $src);
                $html->remove_attribute('src');
                $html->set_attribute('type', 'application/x-mino-newsletter');
            }
        }

        return $html->get_updated_html();
    }
}
