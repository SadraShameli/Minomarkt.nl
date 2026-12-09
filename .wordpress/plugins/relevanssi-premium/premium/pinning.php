<?php
/**
 * /premium/pinning.php
 *
 * Pinning feature.
 *
 * @package Relevanssi_Premium
 * @author  Mikko Saari
 * @license https://wordpress.org/about/gpl/ GNU General Public License
 * @see     https://www.relevanssi.com/
 */

add_filter( 'relevanssi_content_to_index', 'relevanssi_add_pinned_words_to_post_content', 10, 2 );
add_filter( 'relevanssi_post_title_before_tokenize', 'relevanssi_pinning_backup', 10, 2 );
add_filter( 'relevanssi_hits_filter', 'relevanssi_pinning' );

/**
 * Adds the pinned posts to searches.
 *
 * Finds the posts that are pinned to the search terms and adds them to the search
 * results if necessary. This function is triggered from the 'relevanssi_hits_filter'
 * filter hook.
 *
 * @global $wpdb      The WordPress database interface.
 * @global $wp_filter The global filter array.
 *
 * @param array $hits The hits found.
 *
 * @return array $hits The hits, with pinned posts.
 */
function relevanssi_pinning( $hits ) {
	global $wpdb, $wp_filter;

	// Is pinning used?
	$results = $wpdb->get_results( "SELECT * FROM $wpdb->postmeta WHERE ( meta_key = '_relevanssi_pin' OR meta_key = '_relevanssi_unpin' OR meta_key = '_relevanssi_pin_for_all' ) AND meta_value != '' LIMIT 1" );
	if ( ! is_multisite() && empty( $results ) ) {
		// No, nothing is pinned.
		return $hits;
	}

	// Disable all filter functions on 'relevanssi_stemmer'.
	if ( isset( $wp_filter['relevanssi_stemmer'] ) ) {
		$callbacks                                  = $wp_filter['relevanssi_stemmer']->callbacks;
		$wp_filter['relevanssi_stemmer']->callbacks = null;
	}

	$terms = relevanssi_tokenize( $hits[1], false, -1, 'search_query' );

	// Re-enable the removed filters.
	if ( isset( $wp_filter['relevanssi_stemmer'] ) ) {
		$wp_filter['relevanssi_stemmer']->callbacks = $callbacks;
	}

	$escaped_terms = array();
	foreach ( array_keys( $terms ) as $term ) {
		$escaped_terms[] = esc_sql( trim( $term ) );
	}

	$term_list           = array();
	$count_escaped_terms = count( $escaped_terms );
	for ( $length = 1; $length <= $count_escaped_terms; $length++ ) {
		for ( $offset = 0; $offset <= $count_escaped_terms - $length; $offset++ ) {
			$slice       = array_slice( $escaped_terms, $offset, $length );
			$term_list[] = implode( ' ', $slice );
		}
	}

	$full_search_phrase = esc_sql( trim( $hits[1] ) );
	if ( ! in_array( $full_search_phrase, $term_list, true ) ) {
		$term_list[] = $full_search_phrase;
	}

	/**
	 * Doing this instead of individual get_post_meta() calls can cut hundreds
	 * of database queries!
	 */
	$posts_pinned_for_all = array_flip(
		$wpdb->get_col(
			"SELECT post_id FROM $wpdb->postmeta
			WHERE meta_key = '_relevanssi_pin_for_all'
			AND meta_value = 'on'"
		)
	);

	$pin_weights_sql = $wpdb->get_results(
		"SELECT post_id, meta_value FROM $wpdb->postmeta
		WHERE meta_key = '_relevanssi_pin_weights'"
	);

	$pin_weights = array();
	foreach ( $pin_weights_sql as $row ) {
		$pin_weights[ $row->post_id ] = strtolower( $row->meta_value );
	}
	unset( $pin_weights_sql );

	/**
	 * If the search query is "foo bar baz", $term_list now contains "foo", "bar",
	 *"baz", "foo bar", "bar baz", and "foo bar baz".
	*/
	if ( is_array( $term_list ) ) {
		$term_list_array = $term_list;
		$term_lenghts    = array_map( 'relevanssi_strlen', $term_list_array );
		array_multisort( $term_lenghts, SORT_DESC, $term_list_array );

		$matches_by_blog = array();
		$pinned_posts    = array();
		$other_posts     = array();
		foreach ( $hits[0] as $hit ) {
			$object_array = relevanssi_get_an_object( $hit );
			$hit          = $object_array['object'];
			$return_value = $object_array['format'];

			$blog_id = 0;
			if ( isset( $hit->blog_id ) && function_exists( 'switch_to_blog' ) ) {
				// Multisite, so switch_to_blog() to correct blog and process
				// the pinned hits per blog.
				$blog_id = $hit->blog_id;
				switch_to_blog( $blog_id );
				try {
					if ( ! isset( $matches_by_blog[ $blog_id ] ) ) {
						$matches_by_blog[ $blog_id ] = relevanssi_fetch_pinning_matches( $term_list );
					}
				} finally {
					restore_current_blog();
				}
			} elseif ( ! isset( $matches_by_blog[0] ) ) {
				$matches_by_blog[0] = relevanssi_fetch_pinning_matches( $term_list );
			}
			$hit_id = strval( $hit->ID ); // The IDs from the database are strings, the one from the post is an integer in some contexts.

			$positive_match = in_array( $hit_id, $matches_by_blog[ $blog_id ]['positive'], true );
			$negative_match = in_array( $hit_id, $matches_by_blog[ $blog_id ]['negative'], true );
			$pinned_for_all = isset( $hit->ID ) && isset( $posts_pinned_for_all[ $hit->ID ] );

			$pin_weight = 0;
			$weights    = unserialize( $pin_weights[ $hit->ID ] ?? '' ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.serialize_unserialize
			$term       = '';
			foreach ( $term_list_array as $term ) {
				if ( isset( $weights[ $term ] ) ) {
					$pin_weight = $weights[ $term ];
					break;
				}
			}

			if ( 0 === $pin_weight ) {
				$term       = $term_list_array[0];
				$pin_weight = 1;
			}

			if ( $hit_id && $positive_match && ! $negative_match ) {
				$hit->relevanssi_pinned                 = 1;
				$pinned_posts[ $term ][ $pin_weight ][] = relevanssi_return_value( $hit, $return_value );
			} elseif ( $pinned_for_all && ! $negative_match ) {
				$hit->relevanssi_pinned = 1;
				$pinned_posts[0][0][]   = relevanssi_return_value( $hit, $return_value );
			} elseif ( ! $negative_match ) {
				$other_posts[] = relevanssi_return_value( $hit, $return_value );
			}
		}
		$pinned_posts_keys = array_map( 'relevanssi_strlen', array_keys( $pinned_posts ) );
		array_multisort( $pinned_posts_keys, SORT_DESC, $pinned_posts );

		$all_pinned_posts = array();
		foreach ( $pinned_posts as $term => $posts_for_term ) {
			krsort( $posts_for_term, SORT_NUMERIC );
			$posts_for_term   = call_user_func_array( 'array_merge', $posts_for_term );
			$all_pinned_posts = array_merge( $all_pinned_posts, $posts_for_term );
		}

		$hits[0] = array_merge( $all_pinned_posts, $other_posts );
	}
	return $hits;
}

/**
 * Resolves complete-query byte budgets for pinning lookups.
 *
 * @return array Batch budget and absolute maximum in bytes.
 */
function relevanssi_get_pinning_query_limits(): array {
	/**
	 * Filters the normal budget for a complete pinning or unpinning query.
	 *
	 * @param int $query_size Query budget in bytes, at least 1024. Default 16384.
	 */
	$batch = apply_filters( 'relevanssi_pinning_query_size', 16 * 1024 );
	/**
	 * Filters the absolute ceiling for a complete query containing one phrase.
	 *
	 * @param int $maximum_size Maximum query bytes, at least 1024. Default 32768.
	 */
	$maximum = apply_filters( 'relevanssi_pinning_max_query_size', 32 * 1024 );
	$batch   = is_int( $batch ) && $batch >= 1024 ? $batch : 16 * 1024;
	$maximum = is_int( $maximum ) && $maximum >= 1024 ? $maximum : 32 * 1024;

	return array(
		'batch'   => min( $batch, $maximum ),
		'maximum' => $maximum,
	);
}

/**
 * Builds a lookup from a trusted table, metadata key and escaped SQL literals.
 *
 * @param string $table     Current blog's postmeta table.
 * @param string $meta_key  Pinning metadata key.
 * @param string $term_list Quoted, escaped phrases separated by commas.
 * @return string Complete SQL statement.
 */
function relevanssi_build_pinning_query( string $table, string $meta_key, string $term_list ): string {
	return "SELECT post_id FROM $table WHERE meta_key = '$meta_key' AND meta_value IN ( $term_list )";
}

/**
 * Groups escaped phrases within complete-query byte budgets.
 *
 * @param string[] $terms  Escaped candidate phrases in matching order.
 * @param string   $table  Current blog's postmeta table.
 * @param array    $limits Batch budget and absolute maximum in bytes.
 * @return string[] Quoted SQL literal lists for each batch.
 */
function relevanssi_get_pinning_term_lists( array $terms, string $table, array $limits ): array {
	// Both lookups share batches, so reserve the longer unpin statement's overhead.
	$overhead   = strlen( relevanssi_build_pinning_query( $table, '_relevanssi_unpin', '' ) );
	$term_lists = array();
	$batch      = array();
	$batch_size = $overhead;

	foreach ( $terms as $term ) {
		$literal       = "'$term'";
		$phrase_size   = strlen( $literal );
		$separator     = empty( $batch ) ? 0 : 2;
		$proposed_size = $batch_size + $separator + $phrase_size;
		if ( $proposed_size > $limits['batch'] && ! empty( $batch ) ) {
			$term_lists[] = implode( ', ', $batch );
			$batch        = array();
			$batch_size   = $overhead;
		}

		$required_size = $overhead + $phrase_size;
		if ( $required_size > $limits['maximum'] ) {
			relevanssi_report_pinning_query_limit( $required_size, $limits['maximum'] );
			continue;
		}
		if ( $required_size > $limits['batch'] ) {
			$term_lists[] = $literal;
			continue;
		}

		$batch_size += ( empty( $batch ) ? 0 : 2 ) + $phrase_size;
		$batch[]     = $literal;
	}
	if ( ! empty( $batch ) ) {
		$term_lists[] = implode( ', ', $batch );
	}
	return $term_lists;
}

/**
 * Reports an unsupported phrase without exposing the search text.
 *
 * @param int $required_size Complete unpin statement size in bytes.
 * @param int $maximum_size  Absolute query ceiling in bytes.
 */
function relevanssi_report_pinning_query_limit( int $required_size, int $maximum_size ) {
	/**
	 * Fires when a candidate phrase cannot fit in a pinning query.
	 *
	 * That phrase cannot pin or exclude results; other candidates still apply.
	 *
	 * @param int $required_size Required complete-query bytes.
	 * @param int $maximum_size  Absolute query ceiling in bytes.
	 * @param int $blog_id       Blog whose lookup omitted the candidate.
	 */
	do_action( 'relevanssi_pinning_query_limit_exceeded', $required_size, $maximum_size, get_current_blog_id() );
	_doing_it_wrong(
		'relevanssi_pinning',
		esc_html(
			sprintf(
			/* translators: %1$d: required query bytes, %2$d: query ceiling in bytes. */
				__( 'A pinning phrase requires a %1$d-byte query, exceeding the %2$d-byte ceiling. That phrase cannot pin or exclude results; other phrases are still processed.', 'relevanssi' ),
				$required_size,
				$maximum_size
			)
		),
		null
	);
}

/**
 * Fetches pin and unpin matches using the current blog's table and limits.
 *
 * @global wpdb $wpdb The WordPress database interface.
 *
 * @param string[] $terms Escaped candidate phrases.
 * @return array Positive and negative post IDs.
 */
function relevanssi_fetch_pinning_matches( array $terms ): array {
	global $wpdb;
	$matches    = array(
		'positive' => array(),
		'negative' => array(),
	);
	$term_lists = relevanssi_get_pinning_term_lists( $terms, $wpdb->postmeta, relevanssi_get_pinning_query_limits() );
	foreach ( $term_lists as $term_list ) {
		foreach ( array(
			'positive' => '_relevanssi_pin',
			'negative' => '_relevanssi_unpin',
		) as $type => $meta_key ) {
			$query            = relevanssi_build_pinning_query( $wpdb->postmeta, $meta_key, $term_list );
			$matches[ $type ] = array_merge( $matches[ $type ], $wpdb->get_col( $query ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		}
	}
	return $matches;
}

/**
 * Adds pinned words to post content.
 *
 * Adds pinned terms to post content to make sure posts are found with the
 * pinned terms.
 *
 * @param string $content Post content.
 * @param object $post    The post object.
 */
function relevanssi_add_pinned_words_to_post_content( $content, $post ) {
	$pin_words = get_post_meta( $post->ID, '_relevanssi_pin', false );
	foreach ( $pin_words as $word ) {
		$content .= " $word";
	}
	return $content;
}

/**
 * Adds pinned words to post title.
 *
 * If the `relevanssi_index_content` filter hook returns `false`, ie. post
 * content is not indexed, this function will add the pinned words to the post
 * title instead to guarantee they are found in the search.
 *
 * @param string $content Titlecontent.
 * @param object $post    The post object.
 */
function relevanssi_pinning_backup( $content, $post ) {
	/**
	 * Documented in /lib/indexing.php.
	 */
	if ( false === apply_filters( 'relevanssi_index_content', true, $post ) ) {
		$content = relevanssi_add_pinned_words_to_post_content( $content, $post );
	}
	return $content;
}

/**
 * Provides the pinning functionality for the admin search.
 *
 * @param object $post  The post object.
 * @param string $query The search query.
 *
 * @return array First item is a string containing the pinning buttons, the second
 *               item is a string containing the "pinned" notice if the post is
 *               pinned.
 */
function relevanssi_admin_search_pinning( $post, $query ) {
	$pinned          = '';
	$pinning_buttons = array();

	$pinned_words = array();
	if ( isset( $post->relevanssi_pinned ) ) {
		$pinned_words = get_post_meta( $post->ID, '_relevanssi_pin', false );
		$pinned       = '<span class="relevanssi-badge" style="font-size: 11px; font-weight: 600; background: #fcf9e8; color: #dba617; border: 1px solid rgba(219, 166, 23, 0.4); padding: 4px 8px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-flex; align-items: center; gap: 4px;"><span class="dashicons dashicons-admin-links" style="font-size: 14px; width: 14px; height: 14px; line-height: 1; margin: 0 !important; padding: 0 !important; display: inline-block;"></span>' . esc_html__( 'Pinned', 'relevanssi' ) . '</span>';
	}

	if ( ! current_user_can( 'edit_post', $post->ID ) ) {
		return array( '', $pinned );
	}

	$tokens = relevanssi_tokenize( $query, true, -1, 'search_query' );
	foreach ( array_keys( $tokens ) as $token ) {
		if ( ! in_array( $token, $pinned_words, true ) ) {
			$pinning_button = sprintf(
				'<button type="button" class="pin button button-small button-outline" data-postid="%1$d" data-keyword="%2$s" style="padding: 4px 8px; font-size: 11px; height: auto; min-height: auto; line-height: 1.2; border-radius: 4px; display: inline-flex; align-items: center; gap: 4px;"><span class="dashicons dashicons-sticky" style="font-size: 14px; width: 14px; height: 14px; line-height: 1; margin: 0 !important; padding: 0 !important; display: inline-block;"></span>%3$s</button>',
				intval( $post->ID ),
				esc_attr( $token ),
				sprintf(
					/* Translators: %s is the search term. */
					esc_html__( "Pin for '%s'", 'relevanssi' ),
					esc_html( $token )
				)
			);
			$pinning_buttons[] = $pinning_button;
		} else {
			$pinning_button = sprintf(
				'<button type="button" class="unpin button button-small" data-postid="%1$d" data-keyword="%2$s" style="padding: 4px 8px; font-size: 11px; height: auto; min-height: auto; line-height: 1.2; border-radius: 4px; color: #b32d2e; border-color: #dcdcde; display: inline-flex; align-items: center; gap: 4px;"><span class="dashicons dashicons-sticky" style="font-size: 14px; width: 14px; height: 14px; line-height: 1; margin: 0 !important; padding: 0 !important; display: inline-block; transform: rotate(45deg);"></span>%3$s</button>',
				intval( $post->ID ),
				esc_attr( $token ),
				sprintf(
					/* Translators: %s is the search term. */
					esc_html__( "Unpin for '%s'", 'relevanssi' ),
					esc_html( $token )
				)
			);
			$pinning_buttons[] = $pinning_button;
		}
	}
	$pinning_buttons = implode( ' ', $pinning_buttons );

	return array( $pinning_buttons, $pinned );
}
