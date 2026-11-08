<?php

return [
    'upload_fields' => [
        'brand_files' => 'Brand files',
        'photography_references' => 'Photography reference uploads',
        'design_examples' => 'Design example uploads',
        'final_attachments' => 'Final attachments',
    ],

    'sections' => [
        [
            'id' => 'business_foundation',
            'number' => 1,
            'title' => 'Business Foundation',
            'fields' => [
                ['key' => 'business_name', 'label' => 'Business Name', 'type' => 'text', 'required' => true],
                ['key' => 'industry', 'label' => 'Industry', 'type' => 'text', 'required' => true],
                ['key' => 'website', 'label' => 'Website', 'type' => 'url'],
                ['key' => 'phone', 'label' => 'Phone Number', 'type' => 'tel'],
                ['key' => 'email', 'label' => 'Email Address', 'type' => 'email'],
                ['key' => 'social_media_accounts', 'label' => 'Social Media Accounts', 'type' => 'social_links'],
            ],
        ],
        [
            'id' => 'understanding_business',
            'number' => 2,
            'title' => 'Understanding Your Business',
            'fields' => [
                ['key' => 'business_one_liner', 'label' => 'In one sentence, what does your business do?', 'type' => 'textarea'],
                ['key' => 'customer_problem', 'label' => 'What problem do you solve for customers?', 'type' => 'textarea'],
                ['key' => 'business_differentiator', 'label' => 'What makes your business different from competitors?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'business_goals',
            'number' => 3,
            'title' => 'Business Goals',
            'fields' => [
                ['key' => 'top_priorities', 'label' => 'What are your top 3 priorities over the next 6 months?', 'type' => 'triple'],
                ['key' => 'success_definition', 'label' => 'What would make you say this partnership was a success?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'audience',
            'number' => 4,
            'title' => 'Knowing Your Audience',
            'fields' => [
                ['key' => 'ideal_customer', 'label' => 'Describe your ideal customer.', 'type' => 'textarea'],
                ['key' => 'age_groups', 'label' => 'What age group do they belong to?', 'type' => 'checkboxes', 'options' => ['Under 18', '18-24', '25-34', '35-44', '45-54', '55+', 'Other']],
                ['key' => 'target_genders', 'label' => 'What gender(s) do you target?', 'type' => 'checkboxes', 'options' => ['Male', 'Female', 'Both']],
                ['key' => 'audience_locations', 'label' => 'Where are they located?', 'type' => 'textarea'],
                ['key' => 'audience_interests', 'label' => 'What are their interests?', 'type' => 'textarea'],
                ['key' => 'audience_frustrations', 'label' => 'What frustrations or problems do they face?', 'type' => 'textarea'],
                ['key' => 'why_customers_choose_you', 'label' => 'Why do customers choose you?', 'type' => 'textarea'],
                ['key' => 'purchase_objections', 'label' => 'What objections prevent people from buying from you?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'competitive_landscape',
            'number' => 5,
            'title' => 'Competitive Landscape',
            'fields' => [
                ['key' => 'direct_competitors', 'label' => 'Who are your direct competitors?', 'type' => 'repeatable'],
                ['key' => 'admired_competitors', 'label' => 'Which competitors do you admire?', 'type' => 'repeatable'],
                ['key' => 'why_admire_competitors', 'label' => 'Why do you admire them?', 'type' => 'textarea'],
                ['key' => 'attention_brands', 'label' => 'Which brands, even outside your industry, catch your attention?', 'type' => 'textarea'],
                ['key' => 'social_pages_loved', 'label' => 'Share links to social media pages you love.', 'type' => 'repeatable'],
                ['key' => 'liked_reference_traits', 'label' => 'What specifically do you like about them?', 'type' => 'checkboxes', 'options' => ['Editing style', 'Photography', 'Branding', 'Colors', 'Storytelling', 'Humor', 'Simplicity', 'Luxury feel', 'Motion graphics', 'Other']],
                ['key' => 'disliked_brand_styles', 'label' => 'Are there any brands or styles you absolutely dislike, and why?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'brand_identity',
            'number' => 6,
            'title' => 'Brand Identity',
            'fields' => [
                ['key' => 'existing_brand_assets', 'label' => 'Do you currently have these brand assets?', 'type' => 'checkboxes', 'options' => ['Logo', 'Brand Guidelines', 'Color Palette', 'Typography/Fonts', 'Brand Manual', 'Tagline/Slogan']],
                ['key' => 'brand_files', 'label' => 'Please provide all available files.', 'type' => 'upload'],
                ['key' => 'colors_never_use', 'label' => 'Are there any colors that should never be used?', 'type' => 'textarea'],
                ['key' => 'design_styles_avoid', 'label' => 'Are there any design styles you want to avoid?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'content_direction',
            'number' => 7,
            'title' => 'Content Direction',
            'fields' => [
                ['key' => 'content_priorities', 'label' => 'What type of content do you want us to prioritize?', 'type' => 'ratings', 'options' => ['Educational', 'Promotional', 'Entertaining', 'Inspirational', 'Behind-the-scenes', 'Trending Content', 'Customer Testimonials', 'Product Demonstrations', 'Founder Content', 'Lifestyle Content', 'Community Content']],
                ['key' => 'content_tone', 'label' => 'Which tone should your content have?', 'type' => 'checkboxes', 'options' => ['Professional', 'Friendly', 'Luxury', 'Conversational', 'Humorous', 'Inspirational', 'Bold', 'Educational', 'Corporate', 'Trendy']],
            ],
        ],
        [
            'id' => 'video_strategy',
            'number' => 8,
            'title' => 'Video Strategy',
            'fields' => [
                ['key' => 'video_style', 'label' => 'Which style best represents your brand?', 'type' => 'checkboxes', 'options' => ['Fast-paced edits', 'Cinematic storytelling', 'Trend-driven', 'Educational', 'Luxury aesthetic', 'Raw and authentic', 'Corporate', 'Minimal', 'Humorous']],
                ['key' => 'preferred_video_length', 'label' => 'Average preferred video length', 'type' => 'radio', 'options' => ['Under 15 sec', '15-30 sec', '30-60 sec', '1-3 min', '3-10 min', '10+ min']],
                ['key' => 'staff_on_camera', 'label' => 'Can your employees/staff appear on camera?', 'type' => 'radio', 'options' => ['Yes', 'No', 'Case-by-case']],
                ['key' => 'actors_models', 'label' => 'Are you open to using actors/models if needed?', 'type' => 'radio', 'options' => ['Yes', 'No']],
                ['key' => 'people_not_appear', 'label' => 'Are there any people who should not appear?', 'type' => 'textarea'],
                ['key' => 'video_topics_avoid', 'label' => 'Are there any topics, jokes, references, or trends we should avoid?', 'type' => 'textarea'],
                ['key' => 'video_examples', 'label' => 'Share examples of videos you love.', 'type' => 'repeatable'],
            ],
        ],
        [
            'id' => 'photography_direction',
            'number' => 9,
            'title' => 'Photography Direction',
            'fields' => [
                ['key' => 'photography_types', 'label' => 'Which type of photography best fits your brand?', 'type' => 'checkboxes', 'options' => ['Product Photography', 'Lifestyle Photography', 'Corporate Photography', 'Team Portraits', 'Event Coverage', 'Editorial Style', 'Behind-the-scenes']],
                ['key' => 'photography_reference_links', 'label' => 'Share references for photography styles you like.', 'type' => 'repeatable'],
                ['key' => 'photography_references', 'label' => 'Upload photography references.', 'type' => 'upload'],
            ],
        ],
        [
            'id' => 'design_direction',
            'number' => 10,
            'title' => 'Design Direction',
            'fields' => [
                ['key' => 'design_styles', 'label' => 'Which style should our designers prioritize?', 'type' => 'checkboxes', 'options' => ['Graphic-heavy designs', 'Photography-based layouts', 'Minimal static posts', 'Motion graphics', 'Modern clean layouts', 'Luxury aesthetics', 'Bold and dynamic visuals', 'Corporate layouts', 'Illustrative designs', 'Mixed approach']],
                ['key' => 'feed_feel', 'label' => 'Should your feed feel:', 'type' => 'radio', 'options' => ['Consistent and uniform', 'Flexible and trend-based']],
                ['key' => 'post_preference', 'label' => 'Which do you prefer?', 'type' => 'radio', 'options' => ['Static Posts', 'Carousel Posts', 'Animated Posts', 'Mixed Approach']],
                ['key' => 'always_appear_elements', 'label' => 'Are there any design elements that should always appear?', 'type' => 'textarea'],
                ['key' => 'design_example_links', 'label' => 'Share examples of designs you admire.', 'type' => 'repeatable'],
                ['key' => 'design_examples', 'label' => 'Upload design examples.', 'type' => 'upload'],
            ],
        ],
        [
            'id' => 'social_media_strategy',
            'number' => 11,
            'title' => 'Social Media Strategy',
            'fields' => [
                ['key' => 'platform_rankings', 'label' => 'Which platforms matter most?', 'type' => 'rankings', 'options' => ['Instagram', 'TikTok', 'Facebook', 'LinkedIn', 'YouTube', 'Snapchat', 'X/Twitter', 'Other']],
                ['key' => 'content_worked_best', 'label' => 'What content has worked best in the past?', 'type' => 'textarea'],
                ['key' => 'content_performed_poorly', 'label' => 'What content performed poorly?', 'type' => 'textarea'],
                ['key' => 'paid_ads_before', 'label' => 'Have you run paid ads before?', 'type' => 'radio', 'options' => ['Yes', 'No']],
                ['key' => 'monthly_ad_budget', 'label' => 'Monthly advertising budget', 'type' => 'text'],
            ],
        ],
        [
            'id' => 'approval_process',
            'number' => 12,
            'title' => 'Approval Process',
            'fields' => [
                ['key' => 'final_approval', 'label' => 'Who has final approval?', 'type' => 'text'],
                ['key' => 'other_stakeholders', 'label' => 'Who else is involved?', 'type' => 'textarea'],
                ['key' => 'communication_methods', 'label' => 'Preferred communication method', 'type' => 'checkboxes', 'options' => ['WhatsApp', 'Email', 'Meetings', 'Phone Calls']],
                ['key' => 'approval_turnaround', 'label' => 'Expected approval turnaround', 'type' => 'radio', 'options' => ['Same Day', '24 Hours', '48 Hours', '72 Hours']],
            ],
        ],
        [
            'id' => 'red_flags',
            'number' => 13,
            'title' => 'Red Flags and Non-Negotiables',
            'fields' => [
                ['key' => 'never_do', 'label' => 'What should we never do with your brand?', 'type' => 'textarea'],
                ['key' => 'avoid_words_visuals_concepts', 'label' => 'Are there words, visuals, colors, or concepts we should avoid?', 'type' => 'textarea'],
                ['key' => 'restrictions', 'label' => 'Are there any cultural, legal, or industry restrictions?', 'type' => 'textarea'],
            ],
        ],
        [
            'id' => 'creative_freedom',
            'number' => 14,
            'title' => 'Creative Freedom',
            'fields' => [
                ['key' => 'creative_freedom_level', 'label' => 'How much creative freedom would you like Viola Agency to have?', 'type' => 'radio', 'options' => ['Strictly follow our instructions', 'Follow our direction with some recommendations', 'We trust Viola Agency to lead creatively']],
                ['key' => 'open_to_experimenting', 'label' => 'Are you open to experimenting with new ideas and trends?', 'type' => 'radio', 'options' => ['Yes', 'No']],
                ['key' => 'additional_notes', 'label' => 'Is there anything else our team should know to represent your brand successfully?', 'type' => 'textarea'],
                ['key' => 'final_attachments', 'label' => 'Optional final attachments', 'type' => 'upload'],
                ['key' => 'final_review_confirmed', 'label' => 'I reviewed the brief and confirm it is ready to submit.', 'type' => 'confirmation'],
            ],
        ],
    ],
];
