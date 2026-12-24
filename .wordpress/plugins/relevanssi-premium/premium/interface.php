<?php
/**
 * /premium/interface.php
 *
 * @package Relevanssi_Premium
 * @author  Mikko Saari
 * @license https://wordpress.org/about/gpl/ GNU General Public License
 * @see     https://www.relevanssi.com/
 */

add_filter( 'relevanssi_premium_indexing_config', 'relevanssi_premium_add_indexing_fields' );
add_filter( 'relevanssi_advanced_indexing_config', 'relevanssi_premium_advanced_indexing_config' );
add_action( 'relevanssi_advanced_indexing_sidebar_list', 'relevanssi_premium_advanced_sidebar' );
add_filter( 'relevanssi_form_did_you_mean', 'relevanssi_premium_basic_search_config' );
add_filter( 'relevanssi_form_recency_cutoff', 'relevanssi_premium_form_recency_cutoff' );
add_filter( 'relevanssi_weights_config', 'relevanssi_premium_weights_config' );
add_action( 'relevanssi_debugging_tab_content', 'relevanssi_form_reset_words', 10 );
add_filter( 'manage_posts_columns', 'relevanssi_manage_columns', 10, 2 );
add_filter( 'manage_pages_columns', 'relevanssi_manage_columns', 10, 2 );
add_action( 'admin_print_footer_scripts-edit.php', 'relevanssi_quick_edit_js' );
add_filter( 'default_hidden_columns', 'relevanssi_hide_columns' );
add_action( 'save_post', 'relevanssi_quick_edit_save' );
add_filter( 'quick_edit_custom_box', 'relevanssi_quick_edit_custom_box', 10 );
add_filter( 'manage_posts_custom_column', 'relevanssi_manage_custom_column', 10, 2 );
add_filter( 'manage_pages_custom_column', 'relevanssi_manage_custom_column', 10, 2 );

/**
 * Returns the API key tracking privacy notice used with API key fields.
 *
 * @return string API key tracking privacy notice with a Privacy Policy link.
 */
function relevanssi_get_api_key_tracking_privacy_notice(): string {
	return sprintf(
		/* translators: %s: Link to the Relevanssi Privacy Policy. */
		__( 'API Key Tracking sends the API key itself over HTTPS, the complete normalized site or subsite home URL (including the scheme and any subdirectory), the Relevanssi Premium and WordPress versions, the WordPress environment type, and the tracking trigger. This data is used for license administration, support, security, and abuse prevention. Disable Outside Connections on a site to prevent tracking requests from that site. See the %s for details.', 'relevanssi' ),
		sprintf(
			'<a href="%1$s" target="_blank" rel="noopener noreferrer">%2$s</a>',
			esc_url( 'https://www.relevanssi.com/privacy-policy/' ),
			esc_html__( 'Privacy Policy', 'relevanssi' )
		)
	);
}

/**
 * Adds the Premium page actions.
 *
 * Adds the Premium contextual help in the load-{page} hook and the Premium
 * admin JS to admin_footer-{page} hook.
 *
 * @param string $plugin_page The plugin page name for the hooks.
 */
function relevanssi_premium_plugin_page_actions( $plugin_page ) {
	require_once 'contextual-help.php';
	add_action( 'load-' . $plugin_page, 'relevanssi_premium_admin_help' );
	add_action( 'admin_footer-' . $plugin_page, 'relevanssi_pdf_action_javascript' );
}

/**
 * Gets the configuration settings for the API Key field.
 *
 * @param string|null $context The execution context (e.g., 'network'). Default null.
 * @return array The configuration array for the API key field.
 */
function relevanssi_get_api_key_config( $context = null ) {
	if ( defined( 'RELEVANSSI_API_KEY' ) ) {
		return array();
	}

	$api_key        = ( 'network' === $context )
		? get_network_option( null, 'relevanssi_api_key' )
		: get_option( 'relevanssi_api_key' );
	$privacy_notice = relevanssi_get_api_key_tracking_privacy_notice();

	if ( ! empty( $api_key ) ) {
		return array(
			'relevanssi_remove_api_key' => array(
				'type'          => 'checkbox',
				'label'         => __( 'API Key', 'relevanssi' ),
				'value'         => 'off',
				'description'   => __( 'Remove the active API key from this site.', 'relevanssi' ),
				'tooltip'       => __( 'Don\'t forget to save after checking the box' ),
				'notice'        => array(
					'type' => 'success',
					'text' => '<strong>' . __( 'Status: A Premium API key is saved.', 'relevanssi' ) . '</strong><br />' . $privacy_notice,
				),
				'hover_target'  => 'sb-api-key',
				'sidebar_title' => __( 'License Verification:', 'relevanssi' ),
				'sidebar_desc'  => __( 'A valid API key is required to receive automatic plugin updates and read text layers inside PDF documents.', 'relevanssi' ),
			),
		);
	}

	return array(
		'relevanssi_api_key' => array(
			'type'          => 'text',
			'label'         => __( 'API Key', 'relevanssi' ),
			'value'         => '',
			'placeholder'   => __( 'Enter your Relevanssi Premium API key...', 'relevanssi' ),
			'description'   => __( 'Enter your license key to authorize automatic updates.', 'relevanssi' ),
			'notice'        => array(
				'type' => 'info',
				'text' => $privacy_notice,
			),
			'hover_target'  => 'sb-api-key',
			'sidebar_title' => __( 'Premium Activation:', 'relevanssi' ),
			// Translators: %1$s opens the link, %2$s closes it.
			'sidebar_desc'  => sprintf( __( 'You can find your API key inside your personal %1$sRelevanssi.com account%2$s profile.', 'relevanssi' ), '<a href="https://www.relevanssi.com/account/" target="_blank">', '</a>' ),
		),
	);
}

/**
 * Legacy pass-through for backward compatibility.
 *
 * @param string|null $context The execution context (e.g., 'network'). Default null.
 */
function relevanssi_form_api_key( $context = null ) {
	Relevanssi_Settings_Renderer::render_table( relevanssi_get_api_key_config( $context ) );
}

/**
 * Gets the configuration settings for blocking outbound connections.
 *
 * @return array The configuration array for blocking outside connections.
 */
function relevanssi_get_do_not_call_home_config() {
	return array(
		'relevanssi_do_not_call_home' => array(
			'type'          => 'checkbox',
			'advanced'      => true,
			'label'         => __( 'Disable outside connections', 'relevanssi' ),
			'value'         => get_option( 'relevanssi_do_not_call_home', 'off' ),
			'description'   => __( 'Block update checks and remote file scanning dependencies.', 'relevanssi' ),
			'hover_target'  => 'sb-outbound-conn',
			'sidebar_title' => __( 'Disable Outside Connections:', 'relevanssi' ),
			'sidebar_desc'  => __( 'Checking this box completely blocks Relevanssi from connecting to external servers. This prevents update checks from Relevanssi.com, stops remote file scanning (using local file tools is still allowed), and halts translation syncs. <strong>Only enable this if you are a developer managing updates manually.</strong>', 'relevanssi' ),
		),
	);
}

/**
 * Legacy pass-through for backward compatibility.
 */
function relevanssi_form_do_not_call_home() {
	Relevanssi_Settings_Renderer::render_table( relevanssi_get_do_not_call_home_config() );
}

/**
 * Gets the configuration settings for translation updates.
 *
 * @return array The configuration array for translations.
 */
function relevanssi_get_update_translations_config() {
	$supported_locales = array( 'cs_CZ', 'de_DE', 'es_ES', 'fi', 'fr_CA', 'fr_FR', 'it_IT', 'ja', 'nl_NL', 'pl_PL', 'pt_BR', 'ro_RO', 'ru_RU', 'sv_SE' );
	$current_lang      = function_exists( 'determine_locale' ) ? determine_locale() : get_locale();
	$lang_base         = substr( $current_lang, 0, 2 );
	$show_translations = ( in_array( $current_lang, $supported_locales, true ) || in_array( $lang_base, $supported_locales, true ) );

	return array(
		'relevanssi_update_translations' => array(
			'type'          => 'checkbox',
			'label'         => __( 'Update translations', 'relevanssi' ),
			'value'         => get_option( 'relevanssi_update_translations', 'off' ),
			'description'   => __( 'Check for plugin translation updates automatically.', 'relevanssi' ),
			'hover_target'  => 'sb-update-translations',
			'sidebar_title' => __( 'Translation Updates:', 'relevanssi' ),
			'sidebar_desc'  => sprintf(
				'%s <br /><strong>Deutsch (de_DE), español (es_ES), français (fr_FR), suomi (fi), italiano (it_IT), Română (ro_RO).</strong>',
				__( 'When enabled, Relevanssi automatically downloads language updates. Currently available languages include: ', 'relevanssi' )
			),
			'visible'       => $show_translations,
		),
	);
}

/**
 * Legacy pass-through for backward compatibility.
 */
function relevanssi_form_update_translations() {
	Relevanssi_Settings_Renderer::render_table( relevanssi_get_update_translations_config() );
}

/**
 * Gets the configuration settings for hiding editor controls.
 */
function relevanssi_get_hide_post_controls_config() {
	return array(
		'relevanssi_hide_post_controls' => array(
			'type'          => 'checkbox',
			'label'         => __( 'Hide Relevanssi meta boxes', 'relevanssi' ),
			'value'         => get_option( 'relevanssi_hide_post_controls', 'off' ),
			'description'   => __( 'Hide Relevanssi options on post edit and quick edit screens.', 'relevanssi' ),
			'hover_target'  => 'sb-hide-post-controls',
			'sidebar_title' => __( 'Hide Editor Options:', 'relevanssi' ),
			'sidebar_desc'  => __( 'Enabling this hides the Relevanssi settings panel and indexing options from your post editing and quick edit windows.', 'relevanssi' ),
		),
		'relevanssi_show_post_controls' => array(
			'type'          => 'checkbox',
			'label'         => __( 'Keep visible for administrators', 'relevanssi' ),
			'value'         => get_option( 'relevanssi_show_post_controls', 'off' ),
			'description'   => __( 'Always show Relevanssi options to admins, even if hidden above.', 'relevanssi' ),
			'hover_target'  => 'sb-show-post-controls',
			'sidebar_title' => __( 'Admin Overrides:', 'relevanssi' ),
			/* translators: first placeholder has the capability used for determining admins, second has the filter hook name to change that */
			'sidebar_desc'  => sprintf( __( 'If options are hidden above, checking this ensures site admins can still see and edit them. By default, admins are users with the %1$s capability, which you can customize using the %2$s filter hook.', 'relevanssi' ), '<code>manage_options</code>', '<code>relevanssi_options_capability</code>' ),
		),
	);
}

/**
 * Legacy pass-through for backward compatibility.
 */
function relevanssi_form_hide_post_controls() {
	Relevanssi_Settings_Renderer::render_table( relevanssi_get_hide_post_controls_config() );
}

/**
 * Adds the premium recency boost options to basic search settings.
 *
 * @param array $config The basic search config array.
 * @return array The updated config array.
 */
function relevanssi_premium_form_recency_cutoff( array $config ) {
	$recency_bonus_array = get_option(
		'relevanssi_recency_bonus',
		array(
			'bonus' => 1,
			'days'  => 0,
		)
	);

	$config['relevanssi_recency_bonus'] = array(
		'type'          => 'number',
		'step'          => 0.01,
		'label'         => __( 'Recent posts bonus weight', 'relevanssi' ),
		'value'         => $recency_bonus_array['bonus'] ?? '1',
		'hover_target'  => 'sb-recency-multiplier',
		'sidebar_title' => __( 'Recency Multiplier:', 'relevanssi' ),
		'sidebar_desc'  => __( 'The multiplier used to increase the search score for newly published articles.', 'relevanssi' ),
	);

	$config['relevanssi_recency_days'] = array(
		'type'          => 'number',
		'label'         => __( 'Recent posts time limit', 'relevanssi' ),
		'min'           => 0,
		'unit'          => __( 'days', 'relevanssi' ),
		'value'         => $recency_bonus_array['days'] ?? '0',
		'hover_target'  => 'sb-recency-days-cutoff',
		'sidebar_title' => __( 'Recency Timeframe:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Articles published within this number of days will receive the score multiplier defined above.', 'relevanssi' ),
	);

	return $config;
}

/**
 * Appends Premium advanced settings to the configuration array.
 *
 * @global wpdb $wpdb The WordPress database interface.
 *
 * @param array $config The advanced indexing configuration array.
 * @return array The filtered configuration array.
 */
function relevanssi_premium_advanced_indexing_config( $config ) {
	global $wpdb;

	// 1. Thousands Separator.
	$config['relevanssi_thousand_separator'] = array(
		'type'         => 'text',
		'label'        => __( 'Thousands separator', 'relevanssi' ),
		'hover_target' => 'sb-adv-thousand',
		'value'        => get_option( 'relevanssi_thousand_separator' ),
		'advanced'     => true,
	);

	// 2. MySQL Columns.
	$column_list = wp_cache_get( 'relevanssi_column_list' );
	if ( false === $column_list ) {
		$column_list = $wpdb->get_results( "SHOW COLUMNS FROM $wpdb->posts" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		wp_cache_set( 'relevanssi_column_list', $column_list );
	}
	$columns = array();
	foreach ( $column_list as $column ) {
		array_push( $columns, $column->Field ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
	}
	$columns_str = implode( ', ', $columns );

	$config['relevanssi_mysql_columns'] = array(
		'type'         => 'text',
		'label'        => __( 'MySQL columns', 'relevanssi' ),
		'hover_target' => 'sb-adv-mysql',
		'value'        => get_option( 'relevanssi_mysql_columns' ),
		'notice'       => array(
			'type' => 'info',
			// Translators: %s is the list of available columns.
			'text' => sprintf( __( 'Available columns: %s', 'relevanssi' ), esc_html( $columns_str ) ),
		),
		'advanced'     => true,
	);

	// 3. Internal Links.
	$config['relevanssi_internal_links'] = array(
		'type'         => 'select',
		'label'        => __( 'Internal links', 'relevanssi' ),
		'hover_target' => 'sb-adv-internal-links',
		'value'        => get_option( 'relevanssi_internal_links' ),
		'options'      => array(
			'noindex' => __( 'No special processing for internal links', 'relevanssi' ),
			'strip'   => __( 'Index internal links for target documents only', 'relevanssi' ),
			'nostrip' => __( 'Index internal links for both target and source', 'relevanssi' ),
		),
		'advanced'     => true,
	);

	// 4. Post Type Archives.
	$config['relevanssi_index_post_type_archives'] = array(
		'type'         => 'checkbox',
		'label'        => __( 'Index post type archives', 'relevanssi' ),
		'description'  => __( 'Include custom post type archive landing pages in search results.', 'relevanssi' ),
		'hover_target' => 'sb-adv-archives',
		'value'        => get_option( 'relevanssi_index_post_type_archives' ),
		'advanced'     => true,
	);

	return $config;
}


/**
 * Injects Premium help text into the Advanced Indexing sidebar.
 */
function relevanssi_premium_advanced_sidebar() {
	?>
	<li id="sb-adv-thousand">
		<strong><?php esc_html_e( 'Thousands separator:', 'relevanssi' ); ?></strong>
		<?php
		printf(
			/* translators: %1$s opens the HTML code tag, %2$s closes it. */
			esc_html__( 'Keeps numbers connected so they aren\'t split into separate words. This is highly recommended if your region formats large numbers with spaces or punctuation. For example: %1$s,%2$s or %1$s.%2$s or a space (%1$s %2$s).', 'relevanssi' ),
			'<code>',
			'</code>'
		);
		?>
	</li>

	<li id="sb-adv-mysql"><strong><?php esc_html_e( 'MySQL columns:', 'relevanssi' ); ?></strong> <?php esc_html_e( 'Enter custom columns from your wp_posts table to search and index their contents alongside normal article texts.', 'relevanssi' ); ?></li>

	<li id="sb-adv-internal-links"><strong><?php esc_html_e( 'Internal links:', 'relevanssi' ); ?></strong> <?php esc_html_e( 'Choose whether anchor link texts inside your content should apply value to the target page, the source page, or both.', 'relevanssi' ); ?></li>

	<li id="sb-adv-archives"><strong><?php esc_html_e( 'Post type archives:', 'relevanssi' ); ?></strong> <?php esc_html_e( 'Indexes titles and introductory text summaries for custom post type archive loops.', 'relevanssi' ); ?></li>
	<?php
}

/**
 * Maps Premium UI fields into the index configuration array.
 *
 * @param array $config The current premium indexing configuration array.
 * @return array Updated configuration map.
 */
function relevanssi_premium_add_indexing_fields( array $config ) {
	if ( ! RELEVANSSI_PREMIUM ) {
		return $config;
	}

	$config['relevanssi_index_users'] = array(
		'type'          => 'checkbox',
		'label'         => __( 'Index user profiles', 'relevanssi' ),
		'description'   => __( 'Include user bios, names, and profile fields in the index.', 'relevanssi' ),
		'hover_target'  => 'sb-premium-users',
		'value'         => get_option( 'relevanssi_index_users', 'off' ),
		'tooltip'       => __( 'User profiles are treated as posts in search results. Your theme templates may need the_permalink() adjustments to link to author pages correctly.', 'relevanssi' ),
		'sidebar_title' => __( 'User Profiles:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Indexes first names, last names, nicknames, public display names, and biographical summaries.', 'relevanssi' ),
	);

	$config['relevanssi_index_subscribers'] = array(
		'type'        => 'checkbox',
		'label'       => __( 'Index subscribers', 'relevanssi' ),
		'description' => __( 'Include subscriber role profiles in the search index.', 'relevanssi' ),
		'value'       => get_option( 'relevanssi_index_subscribers', 'off' ),
		'visible'     => 'on' === get_option( 'relevanssi_index_users' ),
	);

	$config['relevanssi_index_user_fields'] = array(
		'type'        => 'text',
		'label'       => __( 'Extra user fields', 'relevanssi' ),
		'placeholder' => 'billing_company, user_facebook',
		'value'       => get_option( 'relevanssi_index_user_fields', '' ),
		'visible'     => 'on' === get_option( 'relevanssi_index_users' ),
	);

	$config['relevanssi_index_synonyms'] = array(
		'type'          => 'checkbox',
		'label'         => __( 'Index synonyms', 'relevanssi' ),
		'description'   => __( 'Index synonym replacements directly to allow word grouping rules inside AND searches.', 'relevanssi' ),
		'hover_target'  => 'sb-premium-synonyms',
		'value'         => get_option( 'relevanssi_index_synonyms', 'off' ),
		'sidebar_title' => __( 'Synonyms Indexing:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Allows synonyms to work in strict "all-words" (AND) searches. For example, if "dog = hound" is configured, both words are indexed together. Note: Large lists can noticeably slow down indexing.', 'relevanssi' ),
	);

	$config['relevanssi_index_pdf_parent'] = array(
		'type'          => 'checkbox',
		'label'         => __( 'Link files to parent posts', 'relevanssi' ),
		'description'   => __( 'Assign text inside files directly to the post or page they are attached to.', 'relevanssi' ),
		'hover_target'  => 'sb-premium-pdf-parent',
		'value'         => get_option( 'relevanssi_index_pdf_parent', 'off' ),
		'sidebar_title' => __( 'Parent Page Connections:', 'relevanssi' ),
		'sidebar_desc'  => __( 'When enabled, matching text inside an uploaded document points visitors directly to the article or page where the file is hosted.', 'relevanssi' ),
	);

	$config['relevanssi_standalone_taxonomies'] = array(
		'type'          => 'standalone_taxonomies',
		'label'         => __( 'Taxonomy archive pages (Index as separate results)', 'relevanssi' ),
		'hover_target'  => 'sb-premium-standalone-tax',
		'tooltip'       => __( 'This indexes actual taxonomy landing pages as standalone search results. To index terms as part of the post data instead, use the main Taxonomies table on this tab.', 'relevanssi' ),
		'sidebar_title' => __( 'Taxonomy Archives:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Enable this to include category and tag index pages in search results. Searching for a category name will return the actual category listing page.', 'relevanssi' ),
	);

	return $config;
}

/**
 * Adds the "Did you mean" search setting to basic search settings.
 *
 * @param array $config The basic search config array.
 * @return array The updated config array.
 */
function relevanssi_premium_basic_search_config( array $config ) {
	$config['relevanssi_enable_didyoumean'] = array(
		'type'          => 'checkbox',
		'label'         => __( 'Automatic "Did you mean?" search', 'relevanssi' ),
		'description'   => __( 'Automatically run alternative spellcheck suggestions when searches return zero hits.', 'relevanssi' ),
		'hover_target'  => 'sb-enable-dym',
		'value'         => get_option( 'relevanssi_enable_didyoumean' ),
		'sidebar_title' => __( 'Spelling Suggestions:', 'relevanssi' ),
		'sidebar_desc'  => __( 'If checked, Relevanssi will run a background search for corrected terms when a user query returns no matches, preventing dead-end results pages.', 'relevanssi' ),
	);

	return $config;
}

/**
 * Adds the premium weights multipliers to the basic config.
 *
 * @param array $config The basic search config array.
 * @return array The updated config array.
 */
function relevanssi_premium_weights_config( array $config ) {
	$config['post_types']  = array(
		'type'          => 'callback',
		'label'         => __( 'Post type weights', 'relevanssi' ),
		'hover_target'  => 'sb-pt-weights',
		'callback'      => 'relevanssi_premium_post_type_weights_callback',
		'sidebar_title' => __( 'Post Type Weighting:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Adjust importance weights across entire content pools (e.g., making products always rank higher than blog entries).', 'relevanssi' ),
	);
	$config['tagged_with'] = array(
		'type'          => 'callback',
		'label'         => __( 'Taxonomy weights', 'relevanssi' ),
		'hover_target'  => 'sb-tag-weights',
		'callback'      => 'relevanssi_premium_taxonomy_weights_callback',
		'sidebar_title' => __( 'Taxonomy Weighting:', 'relevanssi' ),
		'sidebar_desc'  => __( 'Applies relevance adjustments to articles tagged with specific category or taxonomy terms.', 'relevanssi' ),
	);
	if ( 'on' === get_option( 'relevanssi_index_taxonomies' ) ) {
		$config['terms'] = array(
			'type'          => 'callback',
			'label'         => __( 'Taxonomy term weights', 'relevanssi' ),
			'hover_target'  => 'sb-term-weights',
			'callback'      => 'relevanssi_premium_term_weights_callback',
			'sidebar_title' => __( 'Term Weighting:', 'relevanssi' ),
			'sidebar_desc'  => __( 'Applies weights directly to independent category or tag result pages. The items filed inside them remain unaffected.', 'relevanssi' ),
		);
	}

	return $config;
}

/**
 * The callback function for the post type weight settings.
 *
 * @param string $id    The field set ID.
 * @param array  $field The field settings.
 * @return void Outputs the configuration markup rows directly.
 */
function relevanssi_premium_post_type_weights_callback( string $id, array $field ) {
	?>
	<tr id="row_<?php echo esc_attr( $id ); ?>" data-hover-target="<?php echo esc_attr( $field['hover_target'] ?? '' ); ?>">
		<th scope="row">
			<?php
			echo esc_html( $field['label'] );

			if ( ! empty( $field['tooltip'] ) ) {
				printf(
					' <span class="relevanssi-tooltip" tabindex="0" data-tooltip="%s"><span class="dashicons dashicons-info-outline"></span></span>',
					esc_attr( $field['tooltip'] )
				);
			}
			?>
		</th>
		<td>
			<fieldset>
				<legend class="screen-reader-text" style="display: none;"><?php esc_html_e( 'Weights', 'relevanssi' ); ?></legend>
				<table class="widefat striped content-types-table" id="post_type_weights_table" style="width: 100%; max-width: 500px; border: 1px solid #c3c4c7; border-radius: 4px; box-shadow: none; table-layout: fixed;">
					<thead>
						<tr>
							<th style="font-weight: 600; padding: 8px 12px; width: 83%;"><?php esc_html_e( 'Post type', 'relevanssi' ); ?></th>
							<th style="font-weight: 600; padding: 8px 12px; width: 17%; text-align: center;"><?php esc_html_e( 'Weight', 'relevanssi' ); ?></th>
						</tr>
					</thead>
					<tbody>
					<?php
					$post_type_weights = get_option( 'relevanssi_post_type_weights', array() );
					$post_types        = get_post_types();

					foreach ( $post_types as $type ) {
						if ( in_array( $type, relevanssi_get_forbidden_post_types(), true ) ) {
							continue;
						}

						$value     = isset( $post_type_weights[ $type ] ) ? $post_type_weights[ $type ] : 1;
						$pt_object = get_post_type_object( $type );
						$label     = $pt_object->labels->name ?? $type;
						?>
						<tr>
							<td style="padding: 8px 12px; vertical-align: middle; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
								<label for="relevanssi_weight_<?php echo esc_attr( $type ); ?>">
									<strong><?php echo esc_html( $label ); ?></strong>
								</label>
								<code style="font-size: 11px; margin-left: 6px; color: #646970;">(<?php echo esc_html( $type ); ?>)</code>
							</td>
							<td style="text-align: center; vertical-align: middle; padding: 8px 12px;">
								<input type='text' id='relevanssi_weight_<?php echo esc_attr( $type ); ?>' name='relevanssi_weight_<?php echo esc_attr( $type ); ?>' size='4' value='<?php echo esc_attr( $value ); ?>' style="text-align: center;" />
							</td>
						</tr>
						<?php
					}
					?>
					</tbody>
				</table>
			</fieldset>
		</td>
	</tr>
	<?php
}

/**
 * The callback function for the taxonomy weight settings.
 *
 * @param string $id    The field set ID.
 * @param array  $field The field settings.
 * @return void Outputs the configuration markup rows directly.
 */
function relevanssi_premium_taxonomy_weights_callback( string $id, array $field ) {
	?>
	<tr id="row_<?php echo esc_attr( $id ); ?>" data-hover-target="<?php echo esc_attr( $field['hover_target'] ?? '' ); ?>">
		<th scope="row">
			<?php
			echo esc_html( $field['label'] );

			if ( ! empty( $field['tooltip'] ) ) {
				printf(
					' <span class="relevanssi-tooltip" tabindex="0" data-tooltip="%s"><span class="dashicons dashicons-info-outline"></span></span>',
					esc_attr( $field['tooltip'] )
				);
			}
			?>
		</th>
		<td>
			<fieldset>
				<legend class="screen-reader-text" style="display: none;"><?php esc_html_e( 'Weights', 'relevanssi' ); ?></legend>
				<table class="widefat striped content-types-table" id="taxonomy_weight_table" style="width: 100%; max-width: 500px; border: 1px solid #c3c4c7; border-radius: 4px; box-shadow: none; table-layout: fixed;">
					<thead>
						<tr>
							<th style="font-weight: 600; padding: 8px 12px; width: 83%;"><?php esc_html_e( 'Taxonomy', 'relevanssi' ); ?></th>
							<th style="font-weight: 600; padding: 8px 12px; width: 17%; text-align: center;"><?php esc_html_e( 'Weight', 'relevanssi' ); ?></th>
						</tr>
					</thead>
					<tbody>
					<?php
					$taxonomy_weights = get_option( 'relevanssi_post_type_weights', array() );
					$taxonomies       = get_taxonomies( '', 'objects' );

					foreach ( $taxonomies as $taxonomy ) {
						$type = $taxonomy->name;
						if ( in_array( $type, relevanssi_get_forbidden_taxonomies(), true ) ) {
							continue;
						}

						$value = isset( $taxonomy_weights[ 'post_tagged_with_' . $type ] ) ? $taxonomy_weights[ 'post_tagged_with_' . $type ] : 1;
						$label = $taxonomy->labels->name ?? $type;
						?>
						<tr>
							<td style="padding: 8px 12px; vertical-align: middle; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
								<label for="relevanssi_taxonomy_weight_<?php echo esc_attr( $type ); ?>">
									<?php /* translators: name of the taxonomy */ ?>
									<strong><?php echo esc_html( $label ); ?></strong>
								</label>
								<code style="font-size: 11px; margin-left: 6px; color: #646970;">(<?php echo esc_html( $type ); ?>)</code>
							</td>
							<td style="text-align: center; vertical-align: middle; padding: 8px 12px;">
								<input type='text' id='relevanssi_taxonomy_weight_<?php echo esc_attr( $type ); ?>' name='relevanssi_taxonomy_weight_<?php echo esc_attr( $type ); ?>' size='4' value='<?php echo esc_attr( $value ); ?>' style="text-align: center;" />
							</td>
						</tr>
						<?php
					}
					?>
					</tbody>
				</table>
			</fieldset>
		</td>
	</tr>
	<?php
}

/**
 * The callback function for the term weight settings.
 *
 * @param string $id    The field set ID.
 * @param array  $field The field settings.
 * @return void Outputs the configuration markup rows directly.
 */
function relevanssi_premium_term_weights_callback( string $id, array $field ) {
	?>
	<tr id="row_<?php echo esc_attr( $id ); ?>" data-hover-target="<?php echo esc_attr( $field['hover_target'] ?? '' ); ?>">
		<th scope="row">
			<?php
			echo esc_html( $field['label'] );

			if ( ! empty( $field['tooltip'] ) ) {
				printf(
					' <span class="relevanssi-tooltip" tabindex="0" data-tooltip="%s"><span class="dashicons dashicons-info-outline"></span></span>',
					esc_attr( $field['tooltip'] )
				);
			}
			?>
		</th>
		<td>
			<fieldset>
				<legend class="screen-reader-text" style="display: none;"><?php esc_html_e( 'Weights', 'relevanssi' ); ?></legend>
				<table class="widefat striped content-types-table" id="term_weights_table" style="width: 100%; max-width: 500px; border: 1px solid #c3c4c7; border-radius: 4px; box-shadow: none; table-layout: fixed;">
					<thead>
						<tr>
							<th style="font-weight: 600; padding: 8px 12px; width: 83%;"><?php esc_html_e( 'Taxonomy', 'relevanssi' ); ?></th>
							<th style="font-weight: 600; padding: 8px 12px; width: 17%; text-align: center;"><?php esc_html_e( 'Weight', 'relevanssi' ); ?></th>
						</tr>
					</thead>
					<tbody>
					<?php
					$taxonomies       = get_taxonomies( '', 'objects' );
					$taxonomy_weights = get_option( 'relevanssi_post_type_weights', array() );

					foreach ( $taxonomies as $taxonomy ) {
						$type = $taxonomy->name;
						if ( in_array( $type, relevanssi_get_forbidden_taxonomies(), true ) ) {
							continue;
						}

						$value = isset( $taxonomy_weights[ 'taxonomy_term_' . $type ] ) ? $taxonomy_weights[ 'taxonomy_term_' . $type ] : 1;
						$label = $taxonomy->labels->name ?? $type;
						?>
						<tr>
							<td style="padding: 8px 12px; vertical-align: middle; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
								<label for="relevanssi_term_weight_<?php echo esc_attr( $type ); ?>">
									<strong><?php echo esc_html( $label ); ?></strong>
								</label>
								<code style="font-size: 11px; margin-left: 6px; color: #646970;">(<?php echo esc_html( $type ); ?>)</code>
							</td>
							<td style="text-align: center; vertical-align: middle; padding: 8px 12px;">
								<input type='text' id='relevanssi_term_weight_<?php echo esc_attr( $type ); ?>' name='relevanssi_term_weight_<?php echo esc_attr( $type ); ?>' size='4' value='<?php echo esc_attr( $value ); ?>' style="text-align: center;" />
							</td>
						</tr>
						<?php
					}
					?>
					</tbody>
				</table>
			</fieldset>
		</td>
	</tr>
	<?php
}


/**
 * Adds admin PDF scripts for Relevanssi Premium.
 *
 * Adds the admin-side Javascript for Relevanssi Premium PDF controls and
 * includes some script localizations.
 *
 * @global Object $post The global post object.
 *
 * @param string $hook The current page hook.
 */
function relevanssi_premium_add_admin_scripts( $hook ) {
	global $relevanssi_variables;

	$plugin_dir_url = plugin_dir_url( $relevanssi_variables['file'] );

	// These are the only page hooks Relevanssi admin scripts will hook into.
	$post_hooks = array( 'post.php', 'post-new.php' );
	if ( in_array( $hook, $post_hooks, true ) ) {
		global $post;
		/**
		 * Filters whether to add the attachment scripts.
		 *
		 * By default, Relevanssi only adds the attachment scripts to the post
		 * type "attachment". With this filter hook, you can add these scripts
		 * to other post types as well.
		 *
		 * @param boolean $add_scripts Whether to add the scripts.
		 * @param string  $post_type   The post type.
		 */
		if ( apply_filters( 'relevanssi_add_attachment_scripts', 'attachment' === $post->post_type, $post->post_type ) ) {
			$api_key = get_network_option( null, 'relevanssi_api_key' );
			if ( ! $api_key ) {
				$api_key = get_option( 'relevanssi_api_key' );
			}
			wp_enqueue_script(
				'relevanssi_admin_pdf_js',
				$plugin_dir_url . 'premium/admin_pdf_scripts.js',
				array( 'jquery' ),
				$relevanssi_variables['plugin_version'],
				true
			);
			wp_localize_script(
				'relevanssi_admin_pdf_js',
				'admin_pdf_data',
				array(
					'send_pdf_nonce' => wp_create_nonce( 'relevanssi_send_pdf' ),
				)
			);
		}
		wp_enqueue_script(
			'relevanssi_metabox_js',
			$plugin_dir_url . 'premium/admin_metabox_scripts.js',
			array( 'jquery' ),
			$relevanssi_variables['plugin_version'],
			true
		);
		wp_localize_script(
			'relevanssi_metabox_js',
			'relevanssi_metabox_data',
			array(
				'metabox_nonce' => wp_create_nonce( 'relevanssi_metabox_nonce' ),
			)
		);
		wp_enqueue_style(
			'relevanssi_metabox_css',
			$plugin_dir_url . 'premium/metabox_styles.css',
			array(),
			$relevanssi_variables['plugin_version']
		);

	}

	$nonce = array(
		'taxonomy_indexing_nonce'          => wp_create_nonce( 'relevanssi_taxonomy_indexing_nonce' ),
		'user_indexing_nonce'              => wp_create_nonce( 'relevanssi_user_indexing_nonce' ),
		'indexing_nonce'                   => wp_create_nonce( 'relevanssi_indexing_nonce' ),
		'post_type_archive_indexing_nonce' => wp_create_nonce( 'relevanssi_post_type_archive_indexing_nonce' ),
		'searching_nonce'                  => wp_create_nonce( 'relevanssi_admin_search_nonce' ),
	);

	wp_localize_script( 'relevanssi_admin_js_premium', 'nonce', $nonce );
}

/**
 * Imports Relevanssi Premium options.
 *
 * Takes the options array and does the actual updating of options using
 * update_options().
 *
 * @param string $options JSON-formatted array. Key has the option name, value
 * the option value.
 */
function relevanssi_import_options( $options ) {
	$unserialized = json_decode( stripslashes( $options ) );
	foreach ( $unserialized as $key => $value ) {
		if ( in_array(
			$key,
			array(
				'relevanssi_post_type_weights',
				'relevanssi_recency_bonus',
				'relevanssi_punctuation',
				'relevanssi_related_style',
				'relevanssi_related_settings',
				'relevanssi_synonyms',
				'relevanssi_body_stopwords',
				'relevanssi_stopwords',
				'relevanssi_spamblock',
			),
			true
		) ) {
			// The options are associative arrays that are translated to
			// objects in JSON and need to be changed back to arrays.
			$value = (array) $value;
		}
		if ( 'relevanssi_redirects' === $key ) {
			$value = json_decode( wp_json_encode( $value ), true );
		}
		update_option( $key, $value );
	}

	echo "<div id='relevanssi-warning' class='updated fade'>" . esc_html__( 'Options updated!', 'relevanssi' ) . '</div>';
}

/**
 * Updates Relevanssi Premium options.
 *
 * @global array $relevanssi_variables Relevanssi global variables.
 */
function relevanssi_update_premium_options() {
	global $relevanssi_variables;
	check_admin_referer( plugin_basename( $relevanssi_variables['file'] ), 'relevanssi_options' );

	$request = $_REQUEST; // WPCS: Input var okay.
	if ( ! isset( $request['rlv_tab'] ) ) {
		$request['rlv_tab'] = '';
	}

	relevanssi_update_floatval( $request, 'relevanssi_link_boost', true, '0.75' );

	if ( empty( $request['relevanssi_api_key'] ) ) {
		unset( $request['relevanssi_api_key'] );
	}

	if ( 'indexing' === $request['rlv_tab'] ) {
		relevanssi_turn_off_options(
			$request,
			array(
				'relevanssi_index_pdf_parent',
				'relevanssi_index_post_type_archives',
				'relevanssi_index_subscribers',
				'relevanssi_index_synonyms',
				'relevanssi_index_taxonomies',
				'relevanssi_index_users',
			)
		);

		if ( RELEVANSSI_PREMIUM ) {
			try {
				$standalone_tax_field = Relevanssi_Setting_Field_Factory::create(
					'relevanssi_standalone_taxonomies',
					array( 'type' => 'standalone_taxonomies' )
				);
				$standalone_tax_field->save( $request );
			} catch ( Exception $e ) {
				if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
					error_log( sprintf( 'Relevanssi Premium Factory Save Failure for key "relevanssi_standalone_taxonomies": %s', $e->getMessage() ) );
				}
			}
		}
	}

	if ( 'attachments' === $request['rlv_tab'] ) {
		relevanssi_turn_off_options(
			$request,
			array(
				'relevanssi_link_pdf_files',
				'relevanssi_read_new_files',
				'relevanssi_send_pdf_files',
			)
		);
	}

	if ( 'searching' === $request['rlv_tab'] ) {
		relevanssi_turn_off_options( $request, array( 'relevanssi_enable_didyoumean' ) );

		if ( isset( $request['relevanssi_recency_bonus'] ) && isset( $request['relevanssi_recency_days'] ) ) {
			$relevanssi_recency_bonus          = array();
			$relevanssi_recency_bonus['bonus'] = floatval( $request['relevanssi_recency_bonus'] );
			$relevanssi_recency_bonus['days']  = intval( $request['relevanssi_recency_days'] );
			update_option( 'relevanssi_recency_bonus', $relevanssi_recency_bonus );
		}

		if ( ! isset( $request['relevanssi_searchblogs_all'] ) ) {
			$request['relevanssi_searchblogs_all'] = 'off';
		}

		if ( RELEVANSSI_PREMIUM ) {
			try {
				$redirects_field = Relevanssi_Setting_Field_Factory::create(
					'relevanssi_redirects',
					array( 'type' => 'redirects' )
				);
				$redirects_field->save( $request );
			} catch ( Exception $e ) {
				if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
					error_log( sprintf( 'Relevanssi Premium Factory Save Failure for key "relevanssi_redirects": %s', $e->getMessage() ) );
				}
			}
		}
	}

	if ( 'display-ui' === $request['rlv_tab'] ) {
		relevanssi_update_intval( $request, 'relevanssi_max_excerpts', true, 1 );

		$settings = get_option( 'relevanssi_related_settings', array() );
		if ( empty( $settings ) && function_exists( 'relevanssi_related_default_settings' ) ) {
			$settings = relevanssi_related_default_settings();
		}

		$is_enabled          = isset( $request['relevanssi_related_enabled'] );
		$settings['enabled'] = $is_enabled ? 'on' : 'off';

		if ( $is_enabled ) {
			$settings['number']           = isset( $request['relevanssi_related_number'] ) ? intval( $request['relevanssi_related_number'] ) : 6;
			$settings['months']           = isset( $request['relevanssi_related_months'] ) ? intval( $request['relevanssi_related_months'] ) : 0;
			$settings['nothing']          = sanitize_text_field( $request['relevanssi_related_nothing'] ?? 'nothing' );
			$settings['notenough']        = sanitize_text_field( $request['relevanssi_related_notenough'] ?? 'random' );
			$settings['cache_for_admins'] = isset( $request['relevanssi_related_cache_for_admins'] ) ? 'on' : 'off';
			$settings['append']           = isset( $request['relevanssi_related_append'] ) ? implode( ',', array_map( 'sanitize_text_field', $request['relevanssi_related_append'] ) ) : '';

			update_option( 'relevanssi_related_settings', $settings );

			if ( RELEVANSSI_PREMIUM ) {
				$related_factory_fields = array(
					'relevanssi_related_keyword[]'    => array( 'type' => 'related_keywords' ),
					'relevanssi_related_post_types[]' => array( 'type' => 'related_post_types' ),
				);

				foreach ( $related_factory_fields as $option_id => $field_config ) {
					try {
						$field_instance = Relevanssi_Setting_Field_Factory::create( $option_id, $field_config );
						$field_instance->save( $request );
					} catch ( Exception $e ) {
						if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
							error_log( sprintf( 'Relevanssi Premium Factory Save Failure for Related key "%s": %s', $option_id, $e->getMessage() ) );
						}
					}
				}
			}

			$style = get_option( 'relevanssi_related_style', array() );
			if ( empty( $style ) && function_exists( 'relevanssi_related_default_styles' ) ) {
				$style = relevanssi_related_default_styles();
			}

			$style['width']             = isset( $request['relevanssi_related_width'] ) ? intval( $request['relevanssi_related_width'] ) : 0;
			$style['excerpts']          = isset( $request['relevanssi_related_excerpts'] ) ? 'on' : 'off';
			$style['titles']            = isset( $request['relevanssi_related_titles'] ) ? 'on' : 'off';
			$style['thumbnails']        = isset( $request['relevanssi_related_thumbnails'] ) ? 'on' : 'off';
			$style['default_thumbnail'] = isset( $request['relevanssi_default_thumbnail'] ) ? intval( $request['relevanssi_default_thumbnail'] ) : 0;

			if ( isset( $request['relevanssi_remove_default_thumbnail'] ) ) {
				$style['default_thumbnail'] = 0;
			}

			update_option( 'relevanssi_related_style', $style );
		} else {
			update_option( 'relevanssi_related_settings', $settings );
		}

		if ( ! $is_enabled || ( isset( $request['relevanssi_flush_related_cache'] ) && 'off' !== $request['relevanssi_flush_related_cache'] ) ) {
			if ( function_exists( 'relevanssi_flush_related_cache' ) ) {
				relevanssi_flush_related_cache();
			}
		}
	}

	if ( 'admin-dev' === $request['rlv_tab'] ) {
		if ( RELEVANSSI_PREMIUM ) {
			$spamblock_settings = array(
				'keywords' => isset( $request['relevanssi_spamblock_keywords'] ) ? stripslashes( $request['relevanssi_spamblock_keywords'] ) : '',
				'regex'    => isset( $request['relevanssi_spamblock_regex'] ) ? stripslashes( $request['relevanssi_spamblock_regex'] ) : '',
				'limit'    => isset( $request['relevanssi_spamblock_limit'] ) ? absint( $request['relevanssi_spamblock_limit'] ) : 0,
				'chinese'  => isset( $request['relevanssi_spamblock_chinese'] ) ? 'on' : 'off',
				'cyrillic' => isset( $request['relevanssi_spamblock_cyrillic'] ) ? 'on' : 'off',
				'emoji'    => isset( $request['relevanssi_spamblock_emoji'] ) ? 'on' : 'off',
				'bots'     => isset( $request['relevanssi_spamblock_bots'] ) ? 'on' : 'off',
			);
			update_option( 'relevanssi_spamblock', $spamblock_settings );
		}

		$premium_admin_dev_fields = array(
			'relevanssi_do_not_call_home'    => 'checkbox',
			'relevanssi_update_translations' => 'checkbox',
			'relevanssi_hide_post_controls'  => 'checkbox',
			'relevanssi_show_post_controls'  => 'checkbox',
			'relevanssi_click_tracking'      => 'checkbox',
			'relevanssi_trim_click_logs'     => 'number',
		);

		foreach ( $premium_admin_dev_fields as $option_id => $field_type ) {
			try {
				$field_config = array( 'type' => $field_type );

				if ( 'relevanssi_trim_click_logs' === $option_id ) {
					$field_config['min'] = 0;
				}

				$field_instance = Relevanssi_Setting_Field_Factory::create( $option_id, $field_config );
				$field_instance->save( $request );
			} catch ( Exception $e ) {
				if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
					error_log( sprintf( 'Relevanssi Premium Factory Save Failure for Admin/Dev key "%s": %s', $option_id, $e->getMessage() ) );
				}
			}
		}
	}

	if ( isset( $request['relevanssi_remove_api_key'] ) ) {
		update_option( 'relevanssi_api_key', '', false );
	}

	// Pass-through global functional operations mapping logic matches standard legacy execution paths.
	relevanssi_update_off_or_on( $request, 'relevanssi_index_pdf_parent', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_index_post_type_archives', true );
	relevanssi_update_off_or_on( $request, 'relevanssi_index_subscribers', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_index_synonyms', true );
	relevanssi_update_off_or_on( $request, 'relevanssi_index_taxonomies', true );
	relevanssi_update_off_or_on( $request, 'relevanssi_index_users', true );
	relevanssi_update_off_or_on( $request, 'relevanssi_link_pdf_files', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_read_new_files', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_searchblogs_all', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_send_pdf_files', false );
	relevanssi_update_off_or_on( $request, 'relevanssi_enable_didyoumean', true );
	relevanssi_update_sanitized( $request, 'relevanssi_api_key', true );
	relevanssi_update_sanitized( $request, 'relevanssi_disable_shortcodes', false );
	relevanssi_update_sanitized( $request, 'relevanssi_index_user_fields', false );
	relevanssi_update_sanitized( $request, 'relevanssi_internal_links', false );
	relevanssi_update_sanitized( $request, 'relevanssi_mysql_columns', false );
	relevanssi_update_sanitized( $request, 'relevanssi_searchblogs', false );
	relevanssi_update_sanitized( $request, 'relevanssi_thousand_separator', false );

	relevanssi_update_legal_value( $request, 'relevanssi_server_location', array( 'us', 'eu' ), 'us', false );
}

/*
 * Adds Relevanssi Premium tabs to Relevanssi settings page.
 *
 * @global array $relevanssi_variables Used for the plugin path.
 *
 * @param array $tabs The array of tab items.
 *
 * @return array The tab array with Premium tabs added.
 *
function relevanssi_premium_add_tabs( $tabs ) {
	global $relevanssi_variables;

	$slugs          = wp_list_pluck( $tabs, 'slug' );
	$attachments_id = array_search( 'attachments', $slugs, true );

	if ( false !== $attachments_id ) {
		$tabs[ $attachments_id ] = array(
			'slug'     => 'attachments',
			'name'     => __( 'Attachments', 'relevanssi' ),
			'require'  => dirname( $relevanssi_variables['file'] ) . '/premium/tabs/attachments-tab.php',
			'callback' => 'relevanssi_attachments_tab',
			'save'     => true,
		);
	}

	return $tabs;
*/

/**
 * Handles the "Reset relevanssi_words" functionality on the admin & dev tab.
 */
function relevanssi_form_reset_words() {
	$notice_message = '';

	// --- State Logic: Processing Form Submission ---
	if ( isset( $_REQUEST['relevanssi_words'] ) ) {
		wp_verify_nonce( '_relevanssi_nonce', 'relevanssi_how_relevanssi_sees' );

		if ( delete_option( 'relevanssi_words' ) ) {
			$notice_message = sprintf(
				'<div class="notice notice-success inline" style="margin: 0 0 20px 0;"><p>%s</p></div>',
				esc_html__( 'Option successfully reset!', 'relevanssi' )
			);
		} else {
			$notice_message = sprintf(
				'<div class="notice notice-error inline" style="margin: 0 0 20px 0;"><p>%s</p></div>',
				esc_html__( "Couldn't reset the option, or it was already empty. Reload the page to try again.", 'relevanssi' )
			);
		}
	}

	// --- State Logic: Extract Cache Metadata ---
	$words = get_option( 'relevanssi_words', false );

	if ( ! $words ) {
		$word_text = sprintf(
			/* translators: %1$s is <code>relevanssi_words</code>. */
			esc_html__( 'The %1$s option does not exist. It will be regenerated automatically when a user searches for something.', 'relevanssi' ),
			'<code>relevanssi_words</code>'
		);
	} elseif ( isset( $words['words'] ) && isset( $words['expire'] ) ) {
		$word_count = count( $words['words'] );
		$word_text  = sprintf(
			/* translators: %1$s is <code>relevanssi_words</code>, %2$d is the number of words in the option, %3$s is the expiration date of the option. */
			esc_html__( 'The %1$s option contains %2$d words and the current cache expires on %3$s.', 'relevanssi' ),
			'<code>relevanssi_words</code>',
			$word_count,
			date_i18n( get_option( 'date_format' ), $words['expire'] )
		);
	} else {
		$word_text = sprintf(
			/* translators: %1$s is <code>relevanssi_words</code>. */
			esc_html__( 'The %1$s option is currently empty.', 'relevanssi' ),
			'<code>relevanssi_words</code>'
		);
	}

	// --- Configuration: Field Definitions Matrix ---
	$reset_words_config = array(
		'relevanssi_words' => array(
			'type'          => 'submit_button',
			'label'         => '',
			'button_label'  => __( 'Reset Cache Option', 'relevanssi' ),
			'button_type'   => 'primary',
			'button_name'   => 'relevanssi_words',
			'hover_target'  => 'sb-reset-cache',
			'sidebar_title' => __( 'Cache Maintenance:', 'relevanssi' ),
			'sidebar_desc'  => __( 'Relevanssi keeps a long-time cache for "Did you mean?" suggestions. If you are having problems or want recent changes to be reflected in the cache, you can flush the cache here. Relevanssi will then regenerate the cache when the suggestions are needed the next time.', 'relevanssi' ),
		),
	);

	?>
	<div class="relevanssi-settings-row" style="margin-top: 24px;">
		<div class="relevanssi-settings-content">
			<div class="relevanssi-card" id="card-reset-words">
				<h2><?php esc_html_e( 'Reset the relevanssi_words option', 'relevanssi' ); ?></h2>

				<p class="description" style="margin-bottom: 16px; font-size: 13.5px; line-height: 1.5; color: #2c3338;">
					<?php
					printf(
						/* translators: %1$s is <code>relevanssi_words</code>. */
						esc_html__( 'If you are experiencing issues or inaccuracies with the "Did you mean?" suggestions feature, clearing the %1$s cache forces Relevanssi to regenerate it with fresh content.', 'relevanssi' ),
						'<code>relevanssi_words</code>'
					);
					?>
				</p>

				<?php echo $notice_message; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>

				<div style="background: #f6f7f7; border: 1px solid #c3c4c7; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px; font-size: 13px; color: #1d2327;">
					<strong><?php esc_html_e( 'Current Status:', 'relevanssi' ); ?></strong> <?php echo $word_text; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>

				<?php Relevanssi_Settings_Renderer::render_table( $reset_words_config ); ?>
			</div>
		</div>

		<aside class="relevanssi-settings-sidebar">
			<div class="relevanssi-info-box" style="height: 100%; box-sizing: border-box; margin-bottom: 0;">
				<h3><?php esc_html_e( 'Cache Help', 'relevanssi' ); ?></h3>
				<ul class="relevanssi-sidebar-list">
					<?php Relevanssi_Settings_Renderer::render_sidebar_list( $reset_words_config ); ?>
				</ul>
			</div>
		</aside>
	</div>
	<?php
}

/**
 * Adds the license notification to the Plugins screen for unlicensed users.
 *
 * @param array $data Plugin update data.
 */
function relevanssi_premium_modify_plugin_update_message( $data ) {
	if ( isset( $data['package'] ) && ! empty( $data['package'] ) ) {
		return;
	}

	$message = relevanssi_get_api_key_notification();
	echo '<br /><br />' . $message; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

/**
 * Generates a message giving the reason for API key and license problems.
 *
 * @return string The message.
 */
function relevanssi_get_api_key_notification() {
	global $relevanssi_variables;

	$api_key = get_network_option( null, 'relevanssi_api_key' );
	if ( ! $api_key ) {
		$api_key = get_option( 'relevanssi_api_key' );
	}

	if ( ! $api_key ) {
		$url = add_query_arg(
			'page',
			'relevanssi-premium%2Frelevanssi.php',
			get_admin_url() . 'options-general.php'
		);
		if ( is_plugin_active_for_network( plugin_basename( $relevanssi_variables['file'] ) ) ) {
			$url = network_admin_url( 'admin.php?page=relevanssi-premium%2Frelevanssi.php' );
		}
		$message = sprintf(
			// Translators: %1$s opens the link to the Relevanssi Premium settings page, %3$s opens the link to the Relevanssi Premium license purchase page. %2$s closes the links.
			esc_html__( "The API key is not set. Please enter your API key in the %1\$sthe Relevanssi settings%2\$s. If you don't have one, %3\$syou can buy a new license here%2\$s.", 'relevanssi' ),
			'<a href="' . esc_url( $url ) . '">',
			'</a>',
			'<a href="https://www.relevanssi.com/buy-premium/">'
		);
	} else {
		$message = sprintf(
			// Translators: %1$s opens the link to the Relevanssi Premium license purchase page. %2$s closes the link.
			esc_html__( "Your API key is set, but it looks like you don't have a valid license. %1\$sYou can buy a new license here%2\$s.", 'relevanssi' ),
			'<a href="https://www.relevanssi.com/buy-premium/">',
			'</a>'
		);
	}
	return $message;
}

/**
 * Adds the Relevanssi columns to the post list.
 *
 * @param array  $columns   The columns.
 * @param string $post_type The post type.
 */
function relevanssi_manage_columns( $columns, $post_type = 'page' ) {
	$post_types = get_option( 'relevanssi_index_post_types', array() );
	if ( ! in_array( $post_type, $post_types, true ) ) {
		return $columns;
	}

	$columns['relevanssi']        = 'Relevanssi';
	$columns['pinned_keywords']   = __( 'Pinned keywords', 'relevanssi' );
	$columns['unpinned_keywords'] = __( 'Excluded keywords', 'relevanssi' );
	$columns['pin_for_all']       = __( 'Pin for all searches', 'relevanssi' );
	$columns['exclude_post']      = __( 'Exclude post', 'relevanssi' );
	$columns['ignore_content']    = __( 'Ignore post content', 'relevanssi' );
	return $columns;
}

/**
 * Adds the Relevanssi Premium columns to the post list.
 *
 * @param array $column  The column name.
 * @param int   $post_id The post ID.
 */
function relevanssi_manage_custom_column( $column, $post_id ) {
	if ( 'relevanssi' === $column ) {
		$pin_for_all    = get_post_meta( $post_id, '_relevanssi_pin_for_all', true );
		$hide_post      = get_post_meta( $post_id, '_relevanssi_hide_post', true );
		$hide_content   = get_post_meta( $post_id, '_relevanssi_hide_content', true );
		$pin_keywords   = get_post_meta( $post_id, '_relevanssi_pin_keywords', true );
		$unpin_keywords = get_post_meta( $post_id, '_relevanssi_unpin_keywords', true );

		// Legacy check. Earlier, _relevanssi_pin_keywords was empty for
		// classic editor post, so make sure the value gets populated.
		// Added for 2.31.11 in Nov 2026, remove eventually.
		$pin   = get_post_meta( $post_id, '_relevanssi_pin', false );
		$unpin = get_post_meta( $post_id, '_relevanssi_unpin', false );

		if ( is_array( $pin ) && empty( $pin_keywords ) ) {
			$pin_keywords = implode( ', ', $pin );
		}
		if ( is_array( $unpin ) && empty( $unpin_keywords ) ) {
			$unpin_keywords = implode( ', ', $unpin );
		}
		// End legacy check.

		if ( ! empty( $pin_keywords ) ) {
			echo esc_html( __( 'Pinned keywords', 'relevanssi' ) ) . ': <em>' . esc_html( $pin_keywords ) . '</em><br />';
		}

		if ( ! empty( $unpin_keywords ) ) {
			echo esc_html( __( 'Excluded keywords', 'relevanssi' ) ) . ': <em>' . esc_html( $unpin_keywords ) . '</em><br />';
		}

		if ( ! empty( $pin_for_all ) ) {
			echo esc_html( __( 'Pinned for all searches', 'relevanssi' ) ) . '<br />';
		}

		if ( ! empty( $hide_post ) ) {
			echo esc_html( __( 'Excluded from search', 'relevanssi' ) ) . '<br />';
		}

		if ( ! empty( $hide_content ) ) {
			echo esc_html( __( 'Post content ignored', 'relevanssi' ) );
		}
	}
	switch ( $column ) {
		case 'pinned_keywords':
			$keywords = get_post_meta( $post_id, '_relevanssi_pin_keywords', true );
			if ( ! empty( $keywords ) ) {
				echo esc_html( $keywords );
			} else {
				// Legacy check, see above.
				$pin = get_post_meta( $post_id, '_relevanssi_pin', false );
				if ( is_array( $pin ) ) {
					$keywords = implode( ', ', $pin );
				}
				echo esc_html( $keywords );
			}
			break;
		case 'unpinned_keywords':
			$keywords = get_post_meta( $post_id, '_relevanssi_unpin_keywords', true );
			if ( ! empty( $keywords ) ) {
				echo esc_html( $keywords );
			} else {
				// Legacy check, see above.
				$unpin = get_post_meta( $post_id, '_relevanssi_unpin', false );
				if ( is_array( $unpin ) ) {
					$keywords = implode( ', ', $unpin );
				}
				echo esc_html( $keywords );
			}
			break;
		case 'pin_for_all':
			$pin_for_all = get_post_meta( $post_id, '_relevanssi_pin_for_all', true );
			if ( ! empty( $pin_for_all ) ) {
				echo '✓';
			} else {
				echo '✗';
			}
			break;
		case 'exclude_post':
			$hide_post = get_post_meta( $post_id, '_relevanssi_hide_post', true );
			if ( ! empty( $hide_post ) ) {
				echo '✓';
			} else {
				echo '✗';
			}
			break;
		case 'ignore_content':
			$hide_content = get_post_meta( $post_id, '_relevanssi_hide_content', true );
			if ( ! empty( $hide_content ) ) {
				echo '✓';
			} else {
				echo '✗';
			}
			break;
	}
}

/**
 * Adds the Relevanssi custom fields to the quick edit box.
 *
 * @param string $column    The column name.
 */
function relevanssi_quick_edit_custom_box( $column ) {
	$hide_post_controls = get_option( 'relevanssi_hide_post_controls' );
	$show_post_controls = get_option( 'relevanssi_show_post_controls' );

	if ( 'on' === $hide_post_controls && 'on' !== $show_post_controls ) {
		// Don't show quick edit if Relevanssi is hidden in post edit pages.
		return;
	}

	switch ( $column ) {
		case 'pinned_keywords':
			?>
			<style>
				.relevanssi-quick-edit-columns {
					width: 100%;
					display: block;
					clear: both;
				}

				#wpbody-content fieldset.rlv-inline-edit-col-wide {
					width: 40%;
					margin-right: 1em;
				}

				.inline-edit-row fieldset label span.rlv-title, .rlv-input {
					width: 100%;
				}
			</style>
			<div class="relevanssi-quick-edit-columns">
				<legend class="inline-edit-legend"><?php esc_html_e( 'Relevanssi pinning', 'relevanssi' ); ?></legend>
				<fieldset class="rlv-inline-edit-col-wide">
					<div class="inline-edit-col">
						<label class="inline-edit-group">
							<span class="title rlv-title"><?php esc_html_e( 'Pinned keywords', 'relevanssi' ); ?></span>
							<input type="text" class="rlv-input" name="relevanssi_pin_keywords" value="" />
						</label>
			<?php
			wp_nonce_field( 'relevanssi_quick_edit_nonce', 'relevanssi_quick_edit_nonce' );
			break;
		case 'unpinned_keywords':
			?>
						<label class="inline-edit-group">
							<span class="title rlv-title"><?php esc_html_e( 'Excluded keywords', 'relevanssi' ); ?></span>
							<input type="text" class="rlv-input" name="relevanssi_unpin_keywords" value="" />
						</label>
					</div>
				</fieldset>
			<?php
			break;
		case 'pin_for_all':
			?>
				<fieldset class="rlv-inline-edit-col-wide">
					<div class="inline-edit-col">
						<label class="inline-edit-group">
							<input type="checkbox" name="relevanssi_pin_for_all" value="" />
							<span class="checkbox-title"><?php esc_html_e( 'Pin this post for all searches it appears in.', 'relevanssi' ); ?></span>
						</label>
			<?php
			break;
		case 'exclude_post':
			?>
						<label class="inline-edit-group">
							<input type="checkbox" name="relevanssi_hide_post" value="" />
							<span class="checkbox-title"><?php esc_html_e( 'Exclude this post or page from the index.', 'relevanssi' ); ?></span>
						</label>
			<?php
			break;
		case 'ignore_content':
			?>
						<label class="inline-edit-group">
							<input type="checkbox" name="relevanssi_hide_content" value="" />
							<span class="checkbox-title"><?php esc_html_e( 'Ignore post content in the indexing.', 'relevanssi' ); ?></span>
						</label>
					</div>
				</fieldset>
			</div>
			<?php
			break;
	}
}

/**
 * Updates the custom fields from the quick edit saves.
 *
 * @param int $post_id The post ID.
 */
function relevanssi_quick_edit_save( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
		return;
	}
	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}
	if ( ! wp_verify_nonce( filter_input( INPUT_POST, 'relevanssi_quick_edit_nonce', FILTER_SANITIZE_SPECIAL_CHARS ), 'relevanssi_quick_edit_nonce' ) ) {
		return;
	}
	if ( isset( $_POST['relevanssi_pin_keywords'] ) ) {
		$keywords = filter_input( INPUT_POST, 'relevanssi_pin_keywords', FILTER_SANITIZE_FULL_SPECIAL_CHARS, FILTER_FLAG_NO_ENCODE_QUOTES );
		update_post_meta( $post_id, '_relevanssi_pin_keywords', $keywords );
		relevanssi_update_pin_fields( $post_id, $keywords );
	}
	if ( isset( $_POST['relevanssi_unpin_keywords'] ) ) {
		$keywords = filter_input( INPUT_POST, 'relevanssi_unpin_keywords', FILTER_SANITIZE_FULL_SPECIAL_CHARS, FILTER_FLAG_NO_ENCODE_QUOTES );
		update_post_meta( $post_id, '_relevanssi_unpin_keywords', $keywords );
		relevanssi_update_unpin_fields( $post_id, $keywords );
	}
	if ( isset( $_POST['relevanssi_pin_for_all'] ) ) {
		update_post_meta( $post_id, '_relevanssi_pin_for_all', 'on' );
	} else {
		delete_post_meta( $post_id, '_relevanssi_pin_for_all' );
	}
	if ( isset( $_POST['relevanssi_hide_post'] ) ) {
		update_post_meta( $post_id, '_relevanssi_hide_post', 'on' );
	} else {
		delete_post_meta( $post_id, '_relevanssi_hide_post' );
	}
	if ( isset( $_POST['relevanssi_hide_content'] ) ) {
		update_post_meta( $post_id, '_relevanssi_hide_content', 'on' );
	} else {
		delete_post_meta( $post_id, '_relevanssi_hide_content' );
	}
}

/**
 * Adds the quick edit JS on admin edit.php pages.
 */
function relevanssi_quick_edit_js() {
	wp_enqueue_script( 'jquery' );
	?>
	<script type="text/javascript">
		jQuery(function($) {
			var relevanssiInlineEditor = inlineEditPost.edit;
			inlineEditPost.edit = function(id) {
				relevanssiInlineEditor.apply(this, arguments);
				var postId = 0;
				if ( typeof(id) == 'object' ) {
					postId = parseInt(this.getId(id));
				}
				if ( postId !== 0 ) {
					var editRow = $("#edit-" + postId);
					var postRow = $("#post-" + postId);
					var pinnedKeywords = $(".pinned_keywords", postRow).text();
					$("input[name='relevanssi_pin_keywords']", editRow).val(pinnedKeywords);
					var unpinnedKeywords = $(".unpinned_keywords", postRow).text();
					$("input[name='relevanssi_unpin_keywords']", editRow).val(unpinnedKeywords);
					if ($(".pin_for_all", postRow).text() == '✓') {
						$("input[name='relevanssi_pin_for_all']", editRow).prop('checked', true);
					} else {
						$("input[name='relevanssi_pin_for_all']", editRow).prop('checked', false);
					}
					if ($(".exclude_post", postRow).text() == '✓') {
						$("input[name='relevanssi_hide_post']", editRow).prop('checked', true);
					} else {
						$("input[name='relevanssi_hide_post']", editRow).prop('checked', false);
					}
					if ($(".ignore_content", postRow).text() == '✓') {
						$("input[name='relevanssi_hide_content']", editRow).prop('checked', true);
					} else {
						$("input[name='relevanssi_hide_content']", editRow).prop('checked', false);
					}
				}
			}
		})
	</script>
	<?php
}

/**
 * By default, hide the Relevanssi columns.
 *
 * @param array $columns The columns to hide.
 */
function relevanssi_hide_columns( $columns ) {
	$columns[] = 'pinned_keywords';
	$columns[] = 'unpinned_keywords';
	$columns[] = 'pin_for_all';
	$columns[] = 'exclude_post';
	$columns[] = 'ignore_content';
	$columns[] = 'relevanssi';
	return $columns;
}
