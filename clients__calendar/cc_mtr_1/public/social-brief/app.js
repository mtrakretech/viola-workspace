const STORAGE_KEY = 'viola-client-brief-state';
const LANG_KEY = 'viola-client-brief-lang';
const stateKey = (token) => (token ? `${STORAGE_KEY}-${token}` : null);

const COPY = {
    en: {
        dir: 'ltr',
        name: 'English',
        short: 'EN',
        ui: {
            agency: 'Viola Agency',
            title: 'Client Creative Brief',
            savedNow: 'Saved just now',
            localReady: 'Local draft ready',
            creating: 'Creating draft...',
            draftCreated: 'Draft created',
            unsaved: 'Unsaved changes',
            saving: 'Saving...',
            saved: 'Saved',
            offlineOnly: 'Offline - local draft only',
            offlineSaved: 'Offline - local draft saved',
            uploadSaved: 'Upload saved',
            uploadFailed: 'Upload failed',
            removeFailed: 'Remove failed',
            removing: 'Removing file...',
            removed: 'File removed',
            copied: 'Resume link copied',
            submitting: 'Submitting...',
            submitted: 'Submitted',
            needsAttention: 'Submission needs attention',
            allChangesSaved: 'All changes saved',
            resumeButton: 'Resume link',
            resumeTitle: 'Private resume link',
            copy: 'Copy',
            requiredNote: 'Essentials required only',
            complete: 'complete',
            step: 'Step',
            of: 'of',
            previous: 'Previous',
            next: 'Next section',
            submit: 'Submit brief',
            addAnother: 'Add another',
            addAccount: 'Add another account',
            remove: 'Remove',
            uploadButton: 'Choose files',
            noFiles: 'No files uploaded yet.',
            uploadHelp: 'Accepted: JPG, PNG, WebP, PDF, DOC, DOCX, ZIP. Max 10 MB each.',
            contactNote: 'Please provide at least one contact method: Phone, Email, or Social Media.',
            submittedTitle: 'Brief submitted',
            submittedText: 'Thank you. Viola Agency has received your client brief.',
            submittedSubtext: 'You may submit another brief for a different business at any time.',
            newBriefButton: 'Submit another brief',
            footer: 'Client brief information is used only to prepare your strategy and creative work.',
            language: 'Language',
            rankDown: 'Decrease rank',
            rankUp: 'Increase rank',
            ratingPlaceholder: 'Rate',
            priority: 'Priority',
            file: 'File',
        },
        sections: {
            business_foundation: ['Business Foundation', 'Let us start with the essentials about your business.'],
            understanding_business: ['Understanding Your Business', 'Give us the core context behind what you do and why it matters.'],
            business_goals: ['Business Goals', 'Define the business outcomes Viola should help move forward.'],
            audience: ['Knowing Your Audience', 'Describe the people we need to understand before we create.'],
            competitive_landscape: ['Competitive Landscape', 'Share the brands, competitors, and references shaping your taste.'],
            brand_identity: ['Brand Identity', 'Tell us what already exists and what should never be used.'],
            content_direction: ['Content Direction', 'Set the content priorities and voice for the work.'],
            video_strategy: ['Video Strategy', 'Shape the visual rhythm, people, and topics for video.'],
            photography_direction: ['Photography Direction', 'Guide the image style and references for shoots.'],
            design_direction: ['Design Direction', 'Define how the feed, posts, and visuals should feel.'],
            social_media_strategy: ['Social Media Strategy', 'Rank the platforms and share what has worked before.'],
            approval_process: ['Approval Process', 'Clarify communication and approval timing.'],
            red_flags: ['Red Flags & Non-Negotiables', 'Name the limits, risks, and sensitive areas.'],
            creative_freedom: ['Creative Freedom & Final Review', 'Set the creative lane and confirm the brief is ready.'],
        },
        fields: {
            business_name: ['Business Name', 'e.g. Trading Co.'],
            industry: ['Industry', 'e.g. Real estate, education, beauty'],
            website: ['Website', 'https://yourwebsite.com'],
            phone: ['Phone Number', 'e.g. +964 770 123 4567'],
            email: ['Email Address', 'you@example.com'],
            social_media_accounts: ['Social Media Accounts', 'Add any social profiles that represent your business.'],
            business_one_liner: ['In one sentence, what does your business do?', 'We help...'],
            customer_problem: ['What problem do you solve for customers?', 'Describe the customer pain point.'],
            business_differentiator: ['What makes your business different from competitors?', 'Tell us the practical difference.'],
            top_priorities: ['What are your top 3 priorities over the next 6 months?', ''],
            success_definition: ['What would make you say this partnership was a success?', 'Define what success should look like.'],
            ideal_customer: ['Describe your ideal customer.', 'Age, lifestyle, role, buying behavior...'],
            age_groups: ['What age group do they belong to?', ''],
            target_genders: ['What gender(s) do you target?', ''],
            audience_locations: ['Where are they located?', 'Cities, regions, or countries.'],
            audience_interests: ['What are their interests?', 'Lifestyle, hobbies, communities, values...'],
            audience_frustrations: ['What frustrations or problems do they face?', 'What makes buying difficult for them?'],
            why_customers_choose_you: ['Why do customers choose you?', 'Quality, speed, service, trust, price...'],
            purchase_objections: ['What objections prevent people from buying from you?', 'Price, confidence, timing, comparison...'],
            direct_competitors: ['Who are your direct competitors?', 'Competitor name or link'],
            admired_competitors: ['Which competitors do you admire?', 'Competitor name or link'],
            why_admire_competitors: ['Why do you admire them?', 'What exactly works in their brand or content?'],
            attention_brands: ['Which brands, even outside your industry, catch your attention?', 'Share brands and what you notice.'],
            social_pages_loved: ['Share links to social media pages you love.', 'https://instagram.com/example'],
            liked_reference_traits: ['What specifically do you like about them?', ''],
            disliked_brand_styles: ['Are there any brands or styles you absolutely dislike, and why?', 'Describe what to avoid.'],
            existing_brand_assets: ['Do you currently have these brand assets?', ''],
            brand_files: ['Please provide all available files.', ''],
            colors_never_use: ['Are there any colors that should never be used?', 'List colors and the reason.'],
            design_styles_avoid: ['Are there any design styles you want to avoid?', 'Describe styles, patterns, or moods.'],
            content_priorities: ['What type of content do you want us to prioritize?', ''],
            content_tone: ['Which tone should your content have?', ''],
            video_style: ['Which style best represents your brand?', ''],
            preferred_video_length: ['Average preferred video length', ''],
            staff_on_camera: ['Can your employees/staff appear on camera?', ''],
            actors_models: ['Are you open to using actors/models if needed?', ''],
            people_not_appear: ['Are there any people who should not appear?', 'Names, roles, or situations to avoid.'],
            video_topics_avoid: ['Are there any topics, jokes, references, or trends we should avoid?', 'Sensitive topics, humor boundaries, trends...'],
            video_examples: ['Share examples of videos you love.', 'https://...'],
            photography_types: ['Which type of photography best fits your brand?', ''],
            photography_reference_links: ['Share references for photography styles you like.', 'https://...'],
            photography_references: ['Upload photography references.', ''],
            design_styles: ['Which style should our designers prioritize?', ''],
            feed_feel: ['Should your feed feel:', ''],
            post_preference: ['Which do you prefer?', ''],
            always_appear_elements: ['Are there any design elements that should always appear?', 'Logo placement, product angles, colors, patterns...'],
            design_example_links: ['Share examples of designs you admire.', 'https://...'],
            design_examples: ['Upload design examples.', ''],
            platform_rankings: ['Which platforms matter most?', ''],
            content_worked_best: ['What content has worked best in the past?', 'Campaigns, posts, reels, stories, ads...'],
            content_performed_poorly: ['What content performed poorly?', 'Tell us what did not connect.'],
            paid_ads_before: ['Have you run paid ads before?', ''],
            monthly_ad_budget: ['Monthly advertising budget', 'e.g. $500, 750,000 IQD'],
            final_approval: ['Who has final approval?', 'Name or role'],
            other_stakeholders: ['Who else is involved?', 'Names, roles, or departments.'],
            communication_methods: ['Preferred communication method', ''],
            approval_turnaround: ['Expected approval turnaround', ''],
            never_do: ['What should we never do with your brand?', 'Non-negotiable boundaries.'],
            avoid_words_visuals_concepts: ['Are there words, visuals, colors, or concepts we should avoid?', 'List anything sensitive or off-brand.'],
            restrictions: ['Are there any cultural, legal, or industry restrictions?', 'Regulations, cultural requirements, disclaimers...'],
            creative_freedom_level: ['How much creative freedom would you like Viola Agency to have?', ''],
            open_to_experimenting: ['Are you open to experimenting with new ideas and trends?', ''],
            additional_notes: ['Is there anything else our team should know to represent your brand successfully?', 'Final notes, context, or requests.'],
            final_attachments: ['Optional final attachments', ''],
            final_review_confirmed: ['I reviewed the brief and confirm it is ready to submit.', ''],
        },
        options: {},
    },
    ar: {
        dir: 'rtl',
        name: 'العربية',
        short: 'AR',
        ui: {
            agency: 'فيولا أجنسي',
            title: 'موجز العميل الإبداعي',
            savedNow: 'تم الحفظ الآن',
            localReady: 'المسودة المحلية جاهزة',
            creating: 'جار إنشاء المسودة...',
            draftCreated: 'تم إنشاء المسودة',
            unsaved: 'تغييرات غير محفوظة',
            saving: 'جار الحفظ...',
            saved: 'تم الحفظ',
            offlineOnly: 'غير متصل - المسودة محلية فقط',
            offlineSaved: 'غير متصل - تم حفظ المسودة محليا',
            uploadSaved: 'تم حفظ الملف',
            uploadFailed: 'فشل رفع الملف',
            removeFailed: 'فشل الحذف',
            removing: 'جار حذف الملف...',
            removed: 'تم حذف الملف',
            copied: 'تم نسخ رابط المتابعة',
            submitting: 'جار الإرسال...',
            submitted: 'تم الإرسال',
            needsAttention: 'الإرسال يحتاج مراجعة',
            allChangesSaved: 'كل التغييرات محفوظة',
            resumeButton: 'رابط المتابعة',
            resumeTitle: 'رابط متابعة خاص',
            copy: 'نسخ',
            requiredNote: 'المطلوب الأساسي فقط',
            complete: 'مكتمل',
            step: 'الخطوة',
            of: 'من',
            previous: 'السابق',
            next: 'القسم التالي',
            submit: 'إرسال الموجز',
            addAnother: 'إضافة آخر',
            addAccount: 'إضافة حساب آخر',
            remove: 'حذف',
            uploadButton: 'اختيار الملفات',
            noFiles: 'لم يتم رفع ملفات بعد.',
            uploadHelp: 'المسموح: JPG، PNG، WebP، PDF، DOC، DOCX، ZIP. الحد الأقصى 10 MB لكل ملف.',
            contactNote: 'يرجى توفير وسيلة تواصل واحدة على الأقل: الهاتف أو البريد الإلكتروني أو حساب اجتماعي.',
            submittedTitle: 'تم إرسال الموجز',
            submittedText: 'شكرا لك. استلمت فيولا أجنسي موجز العميل.',
            submittedSubtext: 'يمكنك إرسال موجز آخر لنشاط تجاري مختلف في أي وقت.',
            newBriefButton: 'إرسال موجز آخر',
            footer: 'تستخدم معلومات الموجز فقط لتحضير الاستراتيجية والعمل الإبداعي.',
            language: 'اللغة',
            rankDown: 'إنقاص الترتيب',
            rankUp: 'زيادة الترتيب',
            ratingPlaceholder: 'قيّم',
            priority: 'الأولوية',
            file: 'ملف',
        },
        sections: {
            business_foundation: ['أساسيات العمل', 'لنبدأ بالمعلومات الأساسية عن نشاطك التجاري.'],
            understanding_business: ['فهم نشاطك التجاري', 'امنحنا السياق الأساسي لما تقدمه ولماذا هو مهم.'],
            business_goals: ['أهداف العمل', 'حدد النتائج التي تريد أن تساعد فيولا على تحقيقها.'],
            audience: ['معرفة جمهورك', 'صف الأشخاص الذين نحتاج إلى فهمهم قبل صناعة المحتوى.'],
            competitive_landscape: ['المشهد التنافسي', 'شارك العلامات والمنافسين والمراجع التي تشكل ذوقك.'],
            brand_identity: ['هوية العلامة', 'أخبرنا بما هو موجود وما يجب تجنبه تماما.'],
            content_direction: ['اتجاه المحتوى', 'حدد أولويات المحتوى ونبرة العلامة.'],
            video_strategy: ['استراتيجية الفيديو', 'حدد إيقاع الفيديو والأشخاص والموضوعات المناسبة.'],
            photography_direction: ['اتجاه التصوير', 'وجّه أسلوب الصور والمراجع الخاصة بالتصوير.'],
            design_direction: ['اتجاه التصميم', 'حدد إحساس المنشورات والهوية البصرية.'],
            social_media_strategy: ['استراتيجية السوشيال ميديا', 'رتب المنصات وشارك ما نجح سابقا.'],
            approval_process: ['عملية الموافقة', 'وضح طرق التواصل ووقت الموافقة.'],
            red_flags: ['المحاذير والثوابت', 'اذكر الحدود والمخاطر والنقاط الحساسة.'],
            creative_freedom: ['الحرية الإبداعية والمراجعة النهائية', 'حدد مساحة الإبداع وأكد جاهزية الموجز.'],
        },
        fields: {
            business_name: ['اسم النشاط التجاري', 'مثال: شركة التجارة'],
            industry: ['المجال', 'مثال: عقارات، تعليم، تجميل'],
            website: ['الموقع الإلكتروني', 'https://yourwebsite.com'],
            phone: ['رقم الهاتف', 'مثال: +964 770 123 4567'],
            email: ['البريد الإلكتروني', 'you@example.com'],
            social_media_accounts: ['حسابات السوشيال ميديا', 'أضف الحسابات التي تمثل نشاطك.'],
            business_one_liner: ['بجملة واحدة، ماذا يفعل نشاطك؟', 'نحن نساعد...'],
            customer_problem: ['ما المشكلة التي تحلها للعملاء؟', 'صف ألم العميل أو احتياجه.'],
            business_differentiator: ['ما الذي يميزك عن المنافسين؟', 'اذكر الفرق العملي والواضح.'],
            top_priorities: ['ما أهم 3 أولويات خلال الأشهر الستة القادمة؟', ''],
            success_definition: ['ما الذي سيجعلك تعتبر الشراكة ناجحة؟', 'صف شكل النجاح المطلوب.'],
            ideal_customer: ['صف عميلك المثالي.', 'العمر، نمط الحياة، السلوك الشرائي...'],
            age_groups: ['ما الفئة العمرية؟', ''],
            target_genders: ['أي جنس تستهدف؟', ''],
            audience_locations: ['أين يوجد جمهورك؟', 'المدن أو المناطق أو الدول.'],
            audience_interests: ['ما اهتماماتهم؟', 'نمط الحياة، الهوايات، القيم...'],
            audience_frustrations: ['ما المشكلات أو الإحباطات التي يواجهونها؟', 'ما الذي يجعل الشراء صعبا؟'],
            why_customers_choose_you: ['لماذا يختارك العملاء؟', 'الجودة، السرعة، الخدمة، الثقة، السعر...'],
            purchase_objections: ['ما الاعتراضات التي تمنع الشراء؟', 'السعر، الثقة، التوقيت، المقارنة...'],
            direct_competitors: ['من منافسوك المباشرون؟', 'اسم المنافس أو الرابط'],
            admired_competitors: ['أي منافسين تعجب بهم؟', 'اسم المنافس أو الرابط'],
            why_admire_competitors: ['لماذا تعجب بهم؟', 'ما الذي يعمل في هويتهم أو محتواهم؟'],
            attention_brands: ['ما العلامات التي تجذب انتباهك حتى خارج مجالك؟', 'اذكر العلامات وما الذي لاحظته.'],
            social_pages_loved: ['شارك روابط صفحات اجتماعية تعجبك.', 'https://instagram.com/example'],
            liked_reference_traits: ['ما الذي يعجبك تحديدا؟', ''],
            disliked_brand_styles: ['هل توجد علامات أو أساليب تكرهها ولماذا؟', 'صف ما يجب تجنبه.'],
            existing_brand_assets: ['هل لديك هذه أصول العلامة؟', ''],
            brand_files: ['يرجى تزويدنا بكل الملفات المتوفرة.', ''],
            colors_never_use: ['هل هناك ألوان يجب عدم استخدامها؟', 'اذكر الألوان والسبب.'],
            design_styles_avoid: ['هل هناك أساليب تصميم تريد تجنبها؟', 'صف الأساليب أو الأجواء.'],
            content_priorities: ['ما أنواع المحتوى التي تريد إعطاءها الأولوية؟', ''],
            content_tone: ['ما نبرة المحتوى المطلوبة؟', ''],
            video_style: ['أي أسلوب فيديو يمثل علامتك؟', ''],
            preferred_video_length: ['متوسط طول الفيديو المفضل', ''],
            staff_on_camera: ['هل يمكن ظهور الموظفين أمام الكاميرا؟', ''],
            actors_models: ['هل تقبل استخدام ممثلين أو مودلز عند الحاجة؟', ''],
            people_not_appear: ['هل هناك أشخاص لا يجب أن يظهروا؟', 'أسماء أو أدوار أو حالات يجب تجنبها.'],
            video_topics_avoid: ['هل هناك مواضيع أو نكات أو ترندات يجب تجنبها؟', 'مواضيع حساسة أو حدود المزاح أو الترندات...'],
            video_examples: ['شارك أمثلة فيديو تحبها.', 'https://...'],
            photography_types: ['أي نوع تصوير يناسب علامتك؟', ''],
            photography_reference_links: ['شارك مراجع لأساليب تصوير تعجبك.', 'https://...'],
            photography_references: ['ارفع مراجع التصوير.', ''],
            design_styles: ['أي أسلوب تصميم يجب أن يركز عليه الفريق؟', ''],
            feed_feel: ['كيف يجب أن يبدو الفيد؟', ''],
            post_preference: ['أي نوع منشورات تفضل؟', ''],
            always_appear_elements: ['هل هناك عناصر تصميم يجب أن تظهر دائما؟', 'مكان الشعار، زوايا المنتج، ألوان، أنماط...'],
            design_example_links: ['شارك أمثلة تصاميم تعجبك.', 'https://...'],
            design_examples: ['ارفع أمثلة التصميم.', ''],
            platform_rankings: ['أي المنصات أهم؟', ''],
            content_worked_best: ['ما المحتوى الذي نجح سابقا؟', 'حملات، منشورات، ريلز، ستوري، إعلانات...'],
            content_performed_poorly: ['ما المحتوى الذي كان أداؤه ضعيفا؟', 'أخبرنا ما الذي لم يتفاعل معه الجمهور.'],
            paid_ads_before: ['هل استخدمت إعلانات مدفوعة سابقا؟', ''],
            monthly_ad_budget: ['ميزانية الإعلانات الشهرية', 'مثال: 500$ أو 750,000 دينار'],
            final_approval: ['من صاحب الموافقة النهائية؟', 'الاسم أو المنصب'],
            other_stakeholders: ['من أيضا مشارك؟', 'أسماء أو أدوار أو أقسام.'],
            communication_methods: ['طريقة التواصل المفضلة', ''],
            approval_turnaround: ['مدة الموافقة المتوقعة', ''],
            never_do: ['ما الذي يجب ألا نفعله أبدا مع علامتك؟', 'حدود غير قابلة للتفاوض.'],
            avoid_words_visuals_concepts: ['هل هناك كلمات أو صور أو ألوان أو مفاهيم يجب تجنبها؟', 'اذكر أي شيء حساس أو غير مناسب.'],
            restrictions: ['هل توجد قيود ثقافية أو قانونية أو خاصة بالمجال؟', 'لوائح، متطلبات ثقافية، تنبيهات...'],
            creative_freedom_level: ['ما مقدار الحرية الإبداعية التي تمنحها لفيولا أجنسي؟', ''],
            open_to_experimenting: ['هل أنت منفتح على تجربة أفكار وترندات جديدة؟', ''],
            additional_notes: ['هل هناك أي شيء آخر يجب أن نعرفه لتمثيل علامتك بنجاح؟', 'ملاحظات أو سياق أو طلبات نهائية.'],
            final_attachments: ['مرفقات نهائية اختيارية', ''],
            final_review_confirmed: ['راجعت الموجز وأؤكد أنه جاهز للإرسال.', ''],
        },
        options: {
            'Under 18': 'أقل من 18', Other: 'أخرى',
            Male: 'ذكر', Female: 'أنثى', Both: 'كلاهما',
            'Editing style': 'أسلوب المونتاج', Photography: 'التصوير', Branding: 'الهوية', Colors: 'الألوان', Storytelling: 'السرد', Humor: 'الكوميديا', Simplicity: 'البساطة', 'Luxury feel': 'إحساس فاخر', 'Motion graphics': 'موشن جرافيك',
            Logo: 'الشعار', 'Brand Guidelines': 'إرشادات الهوية', 'Color Palette': 'لوحة الألوان', 'Typography/Fonts': 'الخطوط', 'Brand Manual': 'دليل العلامة', 'Tagline/Slogan': 'الشعار النصي',
            Educational: 'تعليمي', Promotional: 'ترويجي', Entertaining: 'ترفيهي', Inspirational: 'ملهم', 'Behind-the-scenes': 'خلف الكواليس', 'Trending Content': 'محتوى ترند', 'Customer Testimonials': 'آراء العملاء', 'Product Demonstrations': 'عرض المنتجات', 'Founder Content': 'محتوى المؤسس', 'Lifestyle Content': 'محتوى لايف ستايل', 'Community Content': 'محتوى المجتمع',
            Professional: 'احترافي', Friendly: 'ودود', Luxury: 'فاخر', Conversational: 'حواري', Humorous: 'كوميدي', Bold: 'جريء', Corporate: 'شركاتي', Trendy: 'ترندي',
            'Fast-paced edits': 'مونتاج سريع', 'Cinematic storytelling': 'سرد سينمائي', 'Trend-driven': 'مدفوع بالترند', 'Luxury aesthetic': 'ستايل فاخر', 'Raw and authentic': 'طبيعي وحقيقي', Minimal: 'مينيمال',
            'Under 15 sec': 'أقل من 15 ثانية', '15-30 sec': '15-30 ثانية', '30-60 sec': '30-60 ثانية', '1-3 min': '1-3 دقائق', '3-10 min': '3-10 دقائق', '10+ min': '10+ دقائق',
            Yes: 'نعم', No: 'لا', 'Case-by-case': 'حسب الحالة',
            'Product Photography': 'تصوير منتجات', 'Lifestyle Photography': 'تصوير لايف ستايل', 'Corporate Photography': 'تصوير مؤسسي', 'Team Portraits': 'صور الفريق', 'Event Coverage': 'تغطية فعاليات', 'Editorial Style': 'أسلوب تحريري',
            'Graphic-heavy designs': 'تصاميم جرافيك قوية', 'Photography-based layouts': 'تصاميم تعتمد على الصور', 'Minimal static posts': 'منشورات ثابتة بسيطة', 'Modern clean layouts': 'تخطيطات حديثة ونظيفة', 'Luxury aesthetics': 'جماليات فاخرة', 'Bold and dynamic visuals': 'مرئيات جريئة وحيوية', 'Corporate layouts': 'تخطيطات مؤسسية', 'Illustrative designs': 'تصاميم توضيحية', 'Mixed approach': 'نهج مختلط',
            'Consistent and uniform': 'متناسق وموحد', 'Flexible and trend-based': 'مرن ومبني على الترند',
            'Static Posts': 'منشورات ثابتة', 'Carousel Posts': 'كاروسيل', 'Animated Posts': 'منشورات متحركة', 'Mixed Approach': 'نهج مختلط',
            Website: 'الموقع', Instagram: 'إنستغرام', TikTok: 'تيك توك', Facebook: 'فيسبوك', LinkedIn: 'لينكدإن', YouTube: 'يوتيوب', Snapchat: 'سناب شات', 'X/Twitter': 'إكس/تويتر',
            WhatsApp: 'واتساب', Email: 'البريد الإلكتروني', Meetings: 'اجتماعات', 'Phone Calls': 'مكالمات هاتفية',
            'Same Day': 'نفس اليوم', '24 Hours': '24 ساعة', '48 Hours': '48 ساعة', '72 Hours': '72 ساعة',
            'Strictly follow our instructions': 'اتباع تعليماتنا بدقة', 'Follow our direction with some recommendations': 'اتباع التوجيه مع تقديم توصيات', 'We trust Viola Agency to lead creatively': 'نثق بفيولا أجنسي لقيادة الجانب الإبداعي',
        },
    },
    ku: {
        dir: 'rtl',
        name: 'کوردی',
        short: 'KU',
        ui: {
            agency: 'ئاژانسی ڤیۆلا',
            title: 'پوختەی داهێنەرانەی کڕیار',
            savedNow: 'ئێستا پاشەکەوت کرا',
            localReady: 'ڕەشنووسی ناوخۆیی ئامادەیە',
            creating: 'ڕەشنووس دروست دەکرێت...',
            draftCreated: 'ڕەشنووس دروست کرا',
            unsaved: 'گۆڕانکاری پاشەکەوت نەکراو',
            saving: 'پاشەکەوت دەکرێت...',
            saved: 'پاشەکەوت کرا',
            offlineOnly: 'ئۆفلاین - تەنها ڕەشنووسی ناوخۆیی',
            offlineSaved: 'ئۆفلاین - ڕەشنووس ناوخۆیی پاشەکەوت کرا',
            uploadSaved: 'فایل پاشەکەوت کرا',
            uploadFailed: 'بارکردنی فایل سەرکەوتوو نەبوو',
            removeFailed: 'سڕینەوە سەرکەوتوو نەبوو',
            removing: 'فایل دەسڕدرێتەوە...',
            removed: 'فایل سڕایەوە',
            copied: 'لینکی گەڕانەوە کۆپی کرا',
            submitting: 'ناردن...',
            submitted: 'نێردرا',
            needsAttention: 'ناردن پێویستی بە پشکنینە',
            allChangesSaved: 'هەموو گۆڕانکارییەکان پاشەکەوت کراون',
            resumeButton: 'لینکی گەڕانەوە',
            resumeTitle: 'لینکی تایبەتی گەڕانەوە',
            copy: 'کۆپی',
            requiredNote: 'تەنها زانیاری بنەڕەتی پێویستە',
            complete: 'تەواو',
            step: 'هەنگاو',
            of: 'لە',
            previous: 'پێشوو',
            next: 'بەشی داهاتوو',
            submit: 'ناردنی پوختە',
            addAnother: 'یەکێکی تر زیاد بکە',
            addAccount: 'هەژمارێكی تر زیاد بکە',
            remove: 'سڕینەوە',
            uploadButton: 'هەڵبژاردنی فایل',
            noFiles: 'هێشتا هیچ فایلێک بار نەکراوە.',
            uploadHelp: 'ڕێگەپێدراو: JPG، PNG، WebP، PDF، DOC، DOCX، ZIP. زۆرترین 10 MB بۆ هەر فایلێک.',
            contactNote: 'تکایە لانیکەم یەک ڕێگای پەیوەندی دابنێ: تەلەفۆن، ئیمەیڵ، یان سۆشیال میدیا.',
            submittedTitle: 'پوختە نێردرا',
            submittedText: 'سوپاس. ئاژانسی ڤیۆلا پوختەی کڕیارەکەی وەرگرت.',
            submittedSubtext: 'دەتوانیت پوختەێکی تر بۆ کارێکی جیاواز بنێریت لە هەر کاتێکدا.',
            newBriefButton: 'ناردنی پوختەێکی تر',
            footer: 'زانیارییەکانی پوختە تەنها بۆ ئامادەکردنی ستراتیژی و کاری داهێنەرانە بەکاردێت.',
            language: 'زمان',
            rankDown: 'کەمکردنی ڕیزبەندی',
            rankUp: 'زیادکردنی ڕیزبەندی',
            ratingPlaceholder: 'هەڵسەنگاندن',
            priority: 'پێشینە',
            file: 'فایل',
        },
        sections: {
            business_foundation: ['بنەمای کار', 'با بە زانیاری بنەڕەتی دەربارەی کارەکەت دەست پێ بکەین.'],
            understanding_business: ['تێگەیشتن لە کارەکەت', 'ئەو کۆنتێکستە بنەڕەتییە بدە کە پێویستە بیزانین.'],
            business_goals: ['ئامانجەکانی کار', 'ئەو ئەنجامانە دیاری بکە کە ڤیۆلا دەبێ یارمەتیت بدات.'],
            audience: ['ناسینی جەماوەر', 'ئەو کەسانە وەسف بکە کە دەبێ پێش داهێنان تێیان بگەین.'],
            competitive_landscape: ['دیمەنی کێبڕکێ', 'براندەکان، ڕکابەرەکان و سەرچاوەکانەی کە سەلیقەی تۆ پێکدەهێنن هاوبەش بکە.'],
            brand_identity: ['ناسنامەی براند', 'بڵێ چی هەیە و چی نابێ بەکاربهێنرێت.'],
            content_direction: ['ئاڕاستەی ناوەڕۆک', 'پێشینە و دەنگی ناوەڕۆک دیاری بکە.'],
            video_strategy: ['ستراتیژی ڤیدیۆ', 'ڕیتم، کەسەکان، و بابەتەکانی ڤیدیۆ دیاری بکە.'],
            photography_direction: ['ئاڕاستەی وێنەگرتن', 'ستایلی وێنە و سەرچاوەکانی بۆ وێنەگرتن دیاری بکە.'],
            design_direction: ['ئاڕاستەی دیزاین', 'هەستی فید و پۆست و بینراوەکان دیاری بکە.'],
            social_media_strategy: ['ستراتیژی سۆشیال میدیا', 'پلاتفۆرمەکان ڕیز بکە و ئەوەی پێشتر سەرکەوتوو بوو بڵێ.'],
            approval_process: ['پرۆسەی پەسەندکردن', 'ڕێگای پەیوەندی و کاتی پەسەندکردن ڕوون بکە.'],
            red_flags: ['ئاگاداری و شتی نەگۆڕ', 'سنوور، مەترسی، و بابەتی هەستیار ناو بێنە.'],
            creative_freedom: ['ئازادی داهێنان و پشکنینی کۆتایی', 'ئاڕاستەی داهێنان دیاری بکە و ئامادەبوونی پوختە پشتڕاست بکە.'],
        },
        fields: {
            business_name: ['ناوی کار', 'نموونە: کۆمپانیای بازرگانی'],
            industry: ['بواری کار', 'نموونە: خانووبەرە، خوێندن، جوانکاری'],
            website: ['ماڵپەڕ', 'https://yourwebsite.com'],
            phone: ['ژمارەی تەلەفۆن', 'نموونە: +964 770 123 4567'],
            email: ['ئیمەیڵ', 'you@example.com'],
            social_media_accounts: ['هەژمارەکانی سۆشیال میدیا', 'هەر هەژمارێك کە کارەکەت نیشان دەدات زیاد بکە.'],
            business_one_liner: ['بە یەک ڕستە، کارەکەت چی دەکات؟', 'ئێمە یارمەتی دەدەین...'],
            customer_problem: ['چ کێشەیەک بۆ کڕیار چارەسەر دەکەیت؟', 'ئازار یان پێویستی کڕیار وەسف بکە.'],
            business_differentiator: ['چی کارەکەت لە کێبرکێکان جیا دەکاتەوە؟', 'جیاوازییە ڕوونەکە بنووسە.'],
            top_priorities: ['سێ پێشینەی سەرەکی لە 6 مانگی داهاتوو چین؟', ''],
            success_definition: ['چی وات لێدەکات بڵێیت ئەم هاوبەشییە سەرکەوتوو بوو؟', 'وێنەی سەرکەوتن دیاری بکە.'],
            ideal_customer: ['کڕیاری نموونەیی خۆت وەسف بکە', 'تەمەن، شێوازی ژیان، ڕەفتاری کڕین...'],
            age_groups: ['کام گروپی تەمەن؟', ''],
            target_genders: ['کام ڕەگەز ئامانجە؟', ''],
            audience_locations: ['جەماوەرەکەت لە کوێن؟', 'شار، ناوچە، یان وڵات.'],
            audience_interests: ['بەرژەوەندییان چین؟', 'شێوازی ژیان، حەز، کۆمەڵگە، بەهاکان...'],
            audience_frustrations: ['چ کێشە یان نارەحەتییەک هەیانە؟', 'چی کڕین قورس دەکات؟'],
            why_customers_choose_you: ['بۆچی کڕیارەکان تۆ هەڵدەبژێرن؟', 'کوالیتی، خێرایی، خزمەتگوزاری، متمانە، نرخ...'],
            purchase_objections: ['چی خەڵک لە کڕین ڕادەگرێت؟', 'نرخ، متمانە، کات، بەراورد...'],
            direct_competitors: ['کێ کێبرکێی ڕاستەوخۆی تۆن؟', 'ناوی کێبرکێ یان لینک'],
            admired_competitors: ['کام کێبرکێت پێ باشە؟', 'ناو یان لینک'],
            why_admire_competitors: ['بۆچی پێت باشن؟', 'چی لە براند یان ناوەڕۆکیان کاردەکات؟'],
            attention_brands: ['کام براندەکان، تەنانەت دەرەوەی بوارەکەت، سەرنجت ڕادەکێشن؟', 'ناو و ئەوەی تێبینی دەکەیت بنووسە.'],
            social_pages_loved: ['لینکی پەیجی سۆشیال کە پێت باشە بنێرە.', 'https://instagram.com/example'],
            liked_reference_traits: ['بە تایبەتی چی لەوانە بە دڵتە؟', ''],
            disliked_brand_styles: ['هیچ براند یان شێوازێک هەیە بە هیچ شێوەیەک پێت باش نەبێت؟', 'ئەوەی دەبێ خۆی لێ بپارێزین وەسف بکە.'],
            existing_brand_assets: ['ئایا ئەم ئاسەتانی براندت هەیە؟', ''],
            brand_files: ['تکایە هەموو فایلە بەردەستەکان بنێرە.', ''],
            colors_never_use: ['هیچ ڕەنگێک هەیە نابێ بەکاربهێنرێت؟', 'ڕەنگەکان و هۆکارەکە بنووسە.'],
            design_styles_avoid: ['هیچ شێوازێکی دیزاین هەیە دەتەوێت خۆی لێ بپارێزین؟', 'شێواز، مۆد، یان هەست وەسف بکە.'],
            content_priorities: ['کام جۆری ناوەڕۆک پێویستە پێشینە پێ بدرێت؟', ''],
            content_tone: ['دەنگی ناوەڕۆک چۆن بێت؟', ''],
            video_style: ['کام شێوازی ڤیدیۆ باشترین نوێنەرایەتی براندەکەت دەکات؟', ''],
            preferred_video_length: ['درێژی ناوەندی ڤیدیۆی دڵخواز', ''],
            staff_on_camera: ['ئایا ستاف دەتوانن لە کامێرا دەربکەون؟', ''],
            actors_models: ['ئایا کراوەیت بۆ بەکارهێنانی ئەکتەر یان مۆدێل؟', ''],
            people_not_appear: ['هیچ کەسێک هەیە نابێ دەربکەوێت؟', 'ناو، ڕۆڵ، یان دۆخەکان.'],
            video_topics_avoid: ['هیچ بابەت، نوکتە، ئاماژە، یان ترێندێک هەیە خۆی لێ بپارێزین؟', 'بابەتی هەستیار، سنووری نوکتە، ترێند...'],
            video_examples: ['نموونەی ئەو ڤیدیۆیانە هاوبەش بکە کە زۆر حەزت لێیانە.', 'https://...'],
            photography_types: ['کام جۆری وێنەگرتن لەگەڵ براندەکەت گونجاوە؟', ''],
            photography_reference_links: ['نموونە و سەرچاوەی ئەو ستایلانەی وێنەگرتن هاوبەش بکە کە پێت خۆشن.', 'https://...'],
            photography_references: ['سەرچاوەکانی وێنەگرتن باربکە.', ''],
            design_styles: ['کام شێوازی دیزاین دەبێ تیمەکە سەرنجی لەسەر بێت؟', ''],
            feed_feel: ['فیدەکەت چ هەستێکی هەبێت؟', ''],
            post_preference: ['کام جۆری پۆستت پێ باشە؟', ''],
            always_appear_elements: ['هیچ توخمێکی دیزاین هەیە دەبێ هەمیشە دەربکەوێت؟', 'شوێنی لۆگۆ، گۆشەی بەرهەم، ڕەنگ، نەخش...'],
            design_example_links: ['نموونەی دیزاین کە پێت باشە بنێرە.', 'https://...'],
            design_examples: ['نموونەکانی دیزاین باربکە.', ''],
            platform_rankings: ['کام پلاتفۆرم گرنگترە؟', ''],
            content_worked_best: ['کام ناوەڕۆک پێشتر باشترین ئەنجامی داوە؟', 'کەمپەین، پۆست، ڕیلز، ستۆری، ڕیکلام...'],
            content_performed_poorly: ['کام ناوەڕۆک باش نەبوو؟', 'ئەوەی پەیوەندی نەکرد بڵێ.'],
            paid_ads_before: ['پێشتر ڕیکلامی پارەدارت کردووە؟', ''],
            monthly_ad_budget: ['بودجەی مانگانەی ڕیکلام', 'نموونە: $500 یان 750,000 دینار'],
            final_approval: ['کێ پەسەندی کۆتایی دەدات؟', 'ناو یان ڕۆڵ'],
            other_stakeholders: ['کێی تر بەشدارە؟', 'ناو، ڕۆڵ، یان بەش.'],
            communication_methods: ['چ شێوازێک بۆ پەیوەندیکردن پێت باشە', ''],
            approval_turnaround: ['کاتی چاوەڕوانکراوی پەسەندکردن', ''],
            never_do: ['چی نابێ هەرگیز لەگەڵ براندەکەت بکەین؟', 'سنووری نەگۆڕ.'],
            avoid_words_visuals_concepts: ['هیچ وشە، وێنە، ڕەنگ، یان چەمکێک هەیە خۆی لێ بپارێزین؟', 'هەر شتێکی هەستیار یان نالەبار بنووسە.'],
            restrictions: ['هیچ سنووری کولتووری، یاسایی، یان تایبەتی بواری کار هەیە؟', 'ڕێسا، پێویستی کولتووری، ئاگاداری...'],
            creative_freedom_level: ['چەند ئازادی داهێنان دەدەیت بە ئاژانسی ڤیۆلا؟', ''],
            open_to_experimenting: ['ئایا کراوەیت بۆ تاقیکردنەوەی بیرۆکە و ترێندی نوێ؟', ''],
            additional_notes: ['هیچ شتێکی تر هەیە تیمەکە بیزانێت بۆ نوێنەرایەتی کردنی براندەکەت؟', 'تێبینی، کۆنتێکست، یان داواکاریی کۆتایی.'],
            final_attachments: ['هاوپێچی کۆتایی ئارەزوومەندانە', ''],
            final_review_confirmed: ['کورتییەکەم پشکنی و دڵنیام کە ئامادەیە بۆ ناردن.', ''],
        },
        options: {
            'Under 18': 'خوار 18', Other: 'هیتر',
            Male: 'نێر', Female: 'مێ', Both: 'هەردووکیان',
            'Editing style': 'شێوازی مۆنتاژ', Photography: 'وێنەگرتن', Branding: 'ناسنامەی براند', Colors: 'ڕەنگەکان', Storytelling: 'گێڕانەوە', Humor: 'نوکتە', Simplicity: 'سادەیی', 'Luxury feel': 'هەستی شاهانە', 'Motion graphics': 'مۆشن گرافیک',
            Logo: 'لۆگۆ', 'Brand Guidelines': 'ڕێنماییەکانی براند', 'Color Palette': 'پالێتی ڕەنگ', 'Typography/Fonts': 'فۆنتەکان', 'Brand Manual': 'دەفتەری براند', 'Tagline/Slogan': 'دروشمی براند',
            Educational: 'فێرکاری', Promotional: 'بانگەشەیی', Entertaining: 'خۆشگوزەرانی', Inspirational: 'هاندەر', 'Behind-the-scenes': 'پشت پەردە', 'Trending Content': 'ناوەڕۆکی ترێند', 'Customer Testimonials': 'وتەی کڕیار', 'Product Demonstrations': 'نیشاندانی بەرهەم', 'Founder Content': 'ناوەڕۆکی دامەزرێنەر', 'Lifestyle Content': 'ناوەڕۆکی شێوازی ژیان', 'Community Content': 'ناوەڕۆکی کۆمەڵگا',
            Professional: 'پڕۆفێشنەڵ', Friendly: 'دۆستانە', Luxury: 'شاهانە', Conversational: 'گفتوگۆیی', Humorous: 'نوکتەدار', Bold: 'بوێر', Corporate: 'کۆمپانیایی', Trendy: 'ترێندی',
            'Fast-paced edits': 'مۆنتاژی خێرا', 'Cinematic storytelling': 'گێڕانەوەی سینەمایی', 'Trend-driven': 'بەپێی ترێند', 'Luxury aesthetic': 'جوانکاری شاهانە', 'Raw and authentic': 'سروشتی و ڕاستەقینە', Minimal: 'مینیمال',
            'Under 15 sec': 'خوار 15 چرکە', '15-30 sec': '15-30 چرکە', '30-60 sec': '30-60 چرکە', '1-3 min': '1-3 خولەک', '3-10 min': '3-10 خولەک', '10+ min': '10+ خولەک',
            Yes: 'بەڵێ', No: 'نەخێر', 'Case-by-case': 'بەپێی دۆخ',
            'Product Photography': 'وێنەگرتنی بەرهەم', 'Lifestyle Photography': 'وێنەگرتنی شێوازی ژیان', 'Corporate Photography': 'وێنەگرتنی کۆمپانیایی', 'Team Portraits': 'پۆرترێتی تیم', 'Event Coverage': 'داپۆشینی ڕووداو', 'Editorial Style': 'شێوازی ئەدیتۆریاڵ',
            'Graphic-heavy designs': 'دیزاینی گرافیکی قورس', 'Photography-based layouts': 'لایئاوتی بنچینەکراو لەسەر وێنە', 'Minimal static posts': 'پۆستی سادەی نەجوڵاو', 'Modern clean layouts': 'لایئاوتی نوێ و پاک', 'Luxury aesthetics': 'جوانکاری شاهانە', 'Bold and dynamic visuals': 'بینراوی بوێر و زیندوو', 'Corporate layouts': 'لایئاوتی کۆمپانیایی', 'Illustrative designs': 'دیزاینی وێنەیی', 'Mixed approach': 'ڕێگای تێکەڵ',
            'Consistent and uniform': 'یەکگرتوو و هاوشێوە', 'Flexible and trend-based': 'نەرم و بەپێی ترێند',
            'Static Posts': 'پۆستی نەجوڵاو', 'Carousel Posts': 'پۆستی کارۆسێل', 'Animated Posts': 'پۆستی جوڵاو', 'Mixed Approach': 'ڕێگای تێکەڵ',
            Website: 'ماڵپەڕ', Instagram: 'ئینستاگرام', TikTok: 'تیکتۆک', Facebook: 'فەیسبووک', LinkedIn: 'لینکدئین', YouTube: 'یوتیوب', Snapchat: 'سناپ چات', 'X/Twitter': 'ئێکس/تویتەر',
            WhatsApp: 'واتساپ', Email: 'ئیمەیڵ', Meetings: 'کۆبوونەوە', 'Phone Calls': 'پەیوەندی تەلەفۆنی',
            'Same Day': 'هەمان ڕۆژ', '24 Hours': '24 کاتژمێر', '48 Hours': '48 کاتژمێر', '72 Hours': '72 کاتژمێر',
            'Strictly follow our instructions': 'بە وردی شوێن ڕێنماییەکانمان بکەوە', 'Follow our direction with some recommendations': 'ئاڕاستەمان بگرە لەگەڵ پێشنیاری پیشەیی', 'We trust Viola Agency to lead creatively': 'متمانەمان بە ئاژانسی ڤیۆلا هەیە بۆ ڕابەرایەتی داهێنان',
        },
    },
};

const SOCIAL_PLATFORMS = ['Instagram', 'TikTok', 'LinkedIn', 'Facebook', 'YouTube', 'Snapchat', 'X/Twitter', 'Website', 'Other'];

const VF = 'font-family:var(--viola-active-font)';

function toAsciiDigits(value) {
    return String(value).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => {
        const code = digit.charCodeAt(0);
        return String.fromCharCode(48 + code - (code >= 0x06f0 ? 0x06f0 : 0x0660));
    });
}

function normalizeDigitStrings(value) {
    if (typeof value === 'string') return toAsciiDigits(value);
    if (Array.isArray(value)) return value.map(normalizeDigitStrings);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeDigitStrings(item)]));
    }
    return value;
}

function normalizeTypedDigits(field) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;

    const normalized = toAsciiDigits(field.value);
    if (normalized !== field.value) {
        let start = null;
        let end = null;
        try {
            start = field.selectionStart;
            end = field.selectionEnd;
        } catch { /* Number inputs do not expose selection positions. */ }
        field.value = normalized;
        if (start !== null && end !== null) {
            try { field.setSelectionRange(start, end); } catch { /* Number inputs do not support selection ranges. */ }
        }
    }

    if (field.type === 'number' || field.type === 'tel' || ['numeric', 'decimal', 'tel'].includes(field.inputMode)) {
        field.lang = 'en';
        field.dir = 'ltr';
    }
}

function normalizeDigitEvent(event) {
    normalizeTypedDigits(event.target);
}

document.querySelectorAll('input:not([type="file"]), textarea').forEach(normalizeTypedDigits);
document.addEventListener('input', normalizeDigitEvent, true);
document.addEventListener('change', normalizeDigitEvent, true);

const app = document.getElementById('brief-app');

if (app) {
    const sections = parseJson(app.dataset.sections, []);
    const serverData = parseJson(app.dataset.initial, {});
    const serverAttachments = parseJson(app.dataset.attachments, []);
    const canonicalResumeUrl = app.dataset.resumeUrl || null;
    const savedLang = parseJson(localStorage.getItem(LANG_KEY), 'en');

    // Local state is scoped PER DRAFT TOKEN. A page without a token (home)
    // always starts a fresh brief and must never inherit another draft's state —
    // otherwise opening a second resume link mixes previous clients' data.
    const tokenFromServer = app.dataset.token || null;
    const savedForToken = tokenFromServer ? parseJson(localStorage.getItem(stateKey(tokenFromServer)), {}) : {};
    const localState = savedForToken.token === tokenFromServer ? savedForToken : {};

    const state = {
        token: tokenFromServer,
        status: tokenFromServer ? app.dataset.status || 'draft' : 'new',
        lang: COPY[localState.lang] ? localState.lang : (COPY[savedLang] ? savedLang : 'en'),
        currentIndex: Math.max(0, Number(localState.currentIndex ?? (Number(app.dataset.currentSection || 1) - 1))),
        data: normalizeDigitStrings({ ...serverData, ...(localState.data || {}) }),
        attachments: normalizeAttachments(serverAttachments),
        submitted: app.dataset.status === 'submitted',
    };

    let autosaveTimer = null;
    let isSubmitting = false;

    const els = {
        nav: document.getElementById('section-nav'),
        fields: document.getElementById('field-container'),
        title: document.getElementById('section-title'),
        subtitle: document.getElementById('section-subtitle'),
        progressLabel: document.getElementById('progress-label'),
        progressPercent: document.getElementById('progress-percent'),
        progressBar: document.getElementById('progress-bar'),
        prev: document.getElementById('prev-section'),
        next: document.getElementById('next-section'),
        submit: document.getElementById('submit-brief'),
        formError: document.getElementById('form-error'),
        saveText: document.getElementById('save-status-text'),
        saveDot: document.getElementById('save-status-dot'),
        resumeCard: document.getElementById('resume-card'),
        resumeLink: document.getElementById('resume-link-text'),
        copyResume: document.getElementById('copy-resume-link'),
        complete: document.getElementById('submission-complete'),
        topTitle: document.getElementById('brief-top-title'),
        brandName: document.getElementById('brief-brand-name'),
        resumeButtonText: document.getElementById('resume-button-text'),
        resumeTitle: document.getElementById('resume-title'),
        completeTitle: document.getElementById('complete-title'),
        completeText: document.getElementById('complete-text'),
        completeSubtext: document.getElementById('complete-subtext'),
        newBriefButton: document.getElementById('new-brief-button'),
        footerText: document.getElementById('brief-footer-text'),
        langButtons: document.querySelectorAll('[data-language-switch]'),
    };

    render();

    els.nav.addEventListener('click', (event) => {
        const button = event.target.closest('[data-section-index]');
        if (!button || state.submitted) return;
        state.currentIndex = Number(button.dataset.sectionIndex);
        saveLocal();
        render();
        scheduleAutosave();
    });

    els.prev.addEventListener('click', () => {
        state.currentIndex = Math.max(0, state.currentIndex - 1);
        saveLocal();
        render();
        scheduleAutosave();
    });

    els.next.addEventListener('click', () => {
        state.currentIndex = Math.min(sections.length - 1, state.currentIndex + 1);
        saveLocal();
        render();
        scheduleAutosave();
    });

    els.submit.addEventListener('click', submitBrief);

    els.copyResume.addEventListener('click', async () => {
        if (!state.token) return;
        const resumeUrl = canonicalResumeUrl || `${document.querySelector('meta[name=brief-base]')?.content?.replace(/\/$/, '')}/resume/${state.token}`;
        await navigator.clipboard?.writeText(resumeUrl);
        setStatus(t('copied'), 'saved');
    });

    els.langButtons.forEach((button) => {
        button.addEventListener('click', () => {
            state.lang = COPY[button.dataset.languageSwitch] ? button.dataset.languageSwitch : 'en';
            saveLocal();
            render();
        });
    });

    els.fields.addEventListener('input', handleFieldInput);
    els.fields.addEventListener('change', handleFieldInput);
    els.fields.addEventListener('click', handleFieldClick);

    els.newBriefButton.addEventListener('click', startNewBrief);

    function render() {
        state.currentIndex = Math.min(Math.max(0, state.currentIndex), sections.length - 1);
        applyLanguage();

        const section = sections[state.currentIndex];
        const [sectionTitle, sectionSubtitle] = sectionCopy(section);
        const completion = completionStats();
        const currentSectionCompletion = sectionCompletion(section);

        els.title.textContent = sectionTitle;
        els.subtitle.textContent = sectionSubtitle;
        els.progressLabel.textContent = `${completion.percent}%`;
        els.progressPercent.textContent = `${completion.percent}%`;
        els.progressBar.style.width = `${completion.percent}%`;
        els.progressLabel.lang = 'en';
        els.progressLabel.dir = 'ltr';
        els.progressPercent.lang = 'en';
        els.progressPercent.dir = 'ltr';
        els.prev.textContent = t('previous');
        els.next.textContent = t('next');
        els.submit.textContent = t('submit');

        els.nav.innerHTML = sections.map((item, index) => renderNavItem(item, index)).join('');
        els.fields.innerHTML = section.fields.map(renderField).join('');

        els.prev.disabled = state.currentIndex === 0 || state.submitted;
        els.next.hidden = state.currentIndex === sections.length - 1;
        els.next.disabled = state.submitted;
        els.submit.hidden = state.currentIndex !== sections.length - 1;
        els.submit.disabled = state.submitted;
        els.complete.hidden = !state.submitted;
        app.style.setProperty('--section-completion', `${currentSectionCompletion}%`);
        updateResumeCard();
    }

    function renderNavItem(item, index) {
        const [title] = sectionCopy(item);
        return `
            <li style="${VF}">
                <button type="button" style="${VF}" class="${index === state.currentIndex ? 'is-active' : ''}" data-section-index="${index}" ${state.submitted ? 'disabled' : ''}>
                    <span class="brief-step-number" lang="en" dir="ltr" style="${VF}">${item.number}</span>
                    <span class="brief-step-copy" style="${VF}">${escapeHtml(title)}</span>
                </button>
            </li>
        `;
    }

    function renderField(field) {
        const label = fieldLabel(field);
        const required = field.required ? '<span class="brief-required">*</span>' : '';
        const help = field.type === 'upload' ? `<p class="brief-help" style="${VF}">${escapeHtml(t('uploadHelp'))}</p>` : '';
        const filled = fieldProgress(field) > 0 ? 'is-filled' : '';
        const visibleLabel = field.type === 'confirmation'
            ? ''
            : `
                <label class="brief-field-label" style="${VF}" for="${field.key}">
                    <span style="${VF}">${escapeHtml(label)}</span>${required}
                </label>
            `;

        return `
            <div class="brief-field ${filled}" style="${VF}" data-field-wrap="${field.key}">
                ${visibleLabel}
                ${renderControl(field)}
                ${help}
            </div>
        `;
    }

    function renderControl(field) {
        const value = state.data[field.key];
        const placeholder = fieldPlaceholder(field);

        if (['text', 'url', 'tel', 'email'].includes(field.type)) {
            return renderTextControl(field, value, placeholder);
        }

        if (field.type === 'textarea') {
            return `<textarea id="${field.key}" class="brief-textarea" style="${VF}" data-field="${field.key}" placeholder="${escapeAttribute(placeholder)}" ${state.submitted ? 'disabled' : ''}>${escapeHtml(value || '')}</textarea>`;
        }

        if (field.type === 'social_links') {
            return renderSocialLinks(field, value);
        }

        if (field.type === 'repeatable') {
            return renderRepeatable(field, value, placeholder);
        }

        if (field.type === 'triple') {
            const values = normalizeList(value, 3).slice(0, 3);
            return `
                <div class="brief-repeatable">
                    ${values.map((item, index) => `
                        <div class="brief-input-shell">
                            <span class="brief-input-icon">${icon('spark')}</span>
                            <input class="brief-input" style="${VF}" data-array-field="${field.key}" data-array-index="${index}" placeholder="${escapeAttribute(`${t('priority')} ${index + 1}`)}" value="${escapeAttribute(item || '')}" ${state.submitted ? 'disabled' : ''}>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        if (field.type === 'checkboxes') {
            const values = Array.isArray(value) ? value : [];
            return `
                <div class="brief-chip-group">
                    ${field.options.map((option) => `
                        <label class="brief-chip" style="${VF}">
                            <input type="checkbox" data-checkbox-field="${field.key}" value="${escapeAttribute(option)}" ${values.includes(option) ? 'checked' : ''} ${state.submitted ? 'disabled' : ''}>
                            <span style="${VF}">${escapeHtml(optionLabel(option))}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        }

        if (field.type === 'radio') {
            return `
                <div class="brief-radio-group">
                    ${field.options.map((option) => `
                        <label class="brief-radio" style="${VF}">
                            <input type="radio" name="${field.key}" data-radio-field="${field.key}" value="${escapeAttribute(option)}" ${value === option ? 'checked' : ''} ${state.submitted ? 'disabled' : ''}>
                            <span style="${VF}">${escapeHtml(optionLabel(option))}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        }

        if (field.type === 'ratings') {
            const ratings = typeof value === 'object' && value !== null ? value : {};
            return `
                <div class="brief-rating-grid">
                    ${field.options.map((option) => `
                        <label class="brief-rating-row" style="${VF}">
                            <span style="${VF}">${escapeHtml(optionLabel(option))}</span>
                            <select class="brief-select" lang="en" dir="ltr" style="${VF}" data-rating-field="${field.key}" data-rating-option="${escapeAttribute(option)}" ${state.submitted ? 'disabled' : ''}>
                                <option value="">${escapeHtml(t('ratingPlaceholder'))}</option>
                                ${[1, 2, 3, 4, 5].map((score) => `<option value="${score}" ${Number(ratings[option]) === score ? 'selected' : ''}>${score}</option>`).join('')}
                            </select>
                        </label>
                    `).join('')}
                </div>
            `;
        }

        if (field.type === 'rankings') {
            const rankings = typeof value === 'object' && value !== null ? value : {};
            return `
                <div class="brief-ranking-grid">
                    ${field.options.map((option) => `
                        <label class="brief-ranking-row">
                            <span>${escapeHtml(optionLabel(option))}</span>
                            <span class="brief-rank-control">
                                <button type="button" data-rank-step="-1" data-ranking-field="${field.key}" data-ranking-option="${escapeAttribute(option)}" data-ranking-max="${field.options.length}" ${state.submitted ? 'disabled' : ''} aria-label="${escapeAttribute(`${t('rankDown')} ${optionLabel(option)}`)}">${icon('minus')}</button>
                                <input class="brief-input" type="number" lang="en" dir="ltr" inputmode="numeric" min="1" max="${field.options.length}" data-ranking-field="${field.key}" data-ranking-option="${escapeAttribute(option)}" value="${escapeAttribute(rankings[option] || '')}" ${state.submitted ? 'disabled' : ''}>
                                <button type="button" data-rank-step="1" data-ranking-field="${field.key}" data-ranking-option="${escapeAttribute(option)}" data-ranking-max="${field.options.length}" ${state.submitted ? 'disabled' : ''} aria-label="${escapeAttribute(`${t('rankUp')} ${optionLabel(option)}`)}">${icon('plus')}</button>
                            </span>
                        </label>
                    `).join('')}
                </div>
            `;
        }

        if (field.type === 'upload') {
            const attachments = state.attachments.filter((attachment) => attachment.field_key === field.key);
            return `
                <div class="brief-uploads">
                    <label class="brief-upload-box" style="${VF}">
                        <span>${icon('upload')}</span>
                        <strong style="${VF}">${escapeHtml(t('uploadButton'))}</strong>
                        <input type="file" data-upload-field="${field.key}" multiple ${state.submitted ? 'disabled' : ''}>
                    </label>
                    <div class="brief-upload-list">
                        ${attachments.length ? attachments.map((attachment) => `
                            <div class="brief-upload-item">
                                ${renderAttachmentPreview(attachment)}
                                <span class="brief-upload-name" style="${VF}">${escapeHtml(attachment.original_name || 'Attachment')}</span>
                                <button type="button" class="brief-icon-button" style="${VF}" data-remove-attachment="${attachment.id}" ${state.submitted ? 'disabled' : ''} aria-label="${escapeAttribute(t('remove'))}">${icon('trash')}</button>
                            </div>
                        `).join('') : `<p class="brief-help" style="${VF}">${escapeHtml(t('noFiles'))}</p>`}
                    </div>
                </div>
            `;
        }

        if (field.type === 'confirmation') {
            return `
                <label class="brief-confirmation" style="${VF}">
                    <input type="checkbox" data-confirmation-field="${field.key}" ${value ? 'checked' : ''} ${state.submitted ? 'disabled' : ''}>
                    <span style="${VF}">${escapeHtml(fieldLabel(field))}</span>
                </label>
            `;
        }

        return '';
    }

    function renderTextControl(field, value, placeholder) {
        const inputMode = field.type === 'tel' ? 'tel' : (field.type === 'email' ? 'email' : (field.type === 'url' ? 'url' : 'text'));
        return `
            <div class="brief-input-shell">
                <span class="brief-input-icon">${icon(field.key)}</span>
                <input id="${field.key}" class="brief-input" style="${VF}" type="${field.type}" inputmode="${inputMode}" ${field.type === 'tel' ? 'lang="en" dir="ltr"' : ''} data-field="${field.key}" value="${escapeAttribute(value || '')}" placeholder="${escapeAttribute(placeholder)}" ${state.submitted ? 'disabled' : ''}>
            </div>
        `;
    }

    function renderRepeatable(field, value, placeholder) {
        const values = normalizeList(value);
        const urlLike = /links|pages|examples|competitors/.test(field.key);
        return `
            <div class="brief-repeatable">
                ${values.map((item, index) => `
                    <div class="brief-row">
                        <div class="brief-input-shell">
                            <span class="brief-input-icon">${icon(urlLike ? 'website' : 'text')}</span>
                            <input class="brief-input" style="${VF}" data-array-field="${field.key}" data-array-index="${index}" placeholder="${escapeAttribute(placeholder || t('addAnother'))}" value="${escapeAttribute(item || '')}" ${state.submitted ? 'disabled' : ''}>
                        </div>
                        <button type="button" class="brief-icon-button" style="${VF}" data-remove-row="${field.key}" data-remove-index="${index}" ${state.submitted ? 'disabled' : ''} aria-label="${escapeAttribute(t('remove'))}">${icon('trash')}</button>
                    </div>
                `).join('')}
                <button type="button" class="brief-add-row" style="${VF}" data-add-row="${field.key}" ${state.submitted ? 'disabled' : ''}>${icon('plus')}${escapeHtml(t('addAnother'))}</button>
            </div>
        `;
    }

    function renderSocialLinks(field, value) {
        const rows = normalizeSocialLinks(value);
        return `
            <div class="brief-social-links">
                <p class="brief-help" style="${VF}">${escapeHtml(fieldPlaceholder(field))}</p>
                ${rows.map((row, index) => {
                    const platform = row.platform || SOCIAL_PLATFORMS[Math.min(index, SOCIAL_PLATFORMS.length - 1)];
                    return `
                        <div class="brief-social-row">
                            <label class="brief-social-platform" style="${VF}">
                                <span class="brief-social-icon">${socialIcon(platform)}</span>
                                <select style="${VF}" data-social-platform="${field.key}" data-social-index="${index}" ${state.submitted ? 'disabled' : ''}>
                                    ${SOCIAL_PLATFORMS.map((item) => `<option value="${escapeAttribute(item)}" ${platform === item ? 'selected' : ''}>${escapeHtml(optionLabel(item))}</option>`).join('')}
                                </select>
                            </label>
                            <div class="brief-input-shell">
                                <input class="brief-input" style="${VF}" data-social-url="${field.key}" data-social-index="${index}" placeholder="${escapeAttribute(socialPlaceholder(platform))}" value="${escapeAttribute(row.url || '')}" ${state.submitted ? 'disabled' : ''}>
                            </div>
                            <button type="button" class="brief-icon-button" style="${VF}" data-remove-social="${field.key}" data-remove-index="${index}" ${state.submitted ? 'disabled' : ''} aria-label="${escapeAttribute(t('remove'))}">${icon('trash')}</button>
                        </div>
                    `;
                }).join('')}
                <button type="button" class="brief-add-row" style="${VF}" data-add-social="${field.key}" ${state.submitted ? 'disabled' : ''}>${icon('plus')}${escapeHtml(t('addAccount'))}</button>
                <div class="brief-contact-note" style="${VF}">${icon('info')}${escapeHtml(t('contactNote'))}</div>
            </div>
        `;
    }

    function handleFieldInput(event) {
        const target = event.target;

        if (target.matches('[data-field]')) {
            state.data[target.dataset.field] = target.value;
        } else if (target.matches('[data-array-field]')) {
            const key = target.dataset.arrayField;
            const index = Number(target.dataset.arrayIndex);
            const values = normalizeList(state.data[key]);
            values[index] = target.value;
            state.data[key] = values;
        } else if (target.matches('[data-social-platform]')) {
            const key = target.dataset.socialPlatform;
            const index = Number(target.dataset.socialIndex);
            const rows = normalizeSocialLinks(state.data[key]);
            rows[index] = { ...(rows[index] || {}), platform: target.value };
            state.data[key] = rows;
            render();
        } else if (target.matches('[data-social-url]')) {
            const key = target.dataset.socialUrl;
            const index = Number(target.dataset.socialIndex);
            const rows = normalizeSocialLinks(state.data[key]);
            rows[index] = { ...(rows[index] || {}), url: target.value };
            state.data[key] = rows;
        } else if (target.matches('[data-checkbox-field]')) {
            const key = target.dataset.checkboxField;
            const values = new Set(Array.isArray(state.data[key]) ? state.data[key] : []);
            target.checked ? values.add(target.value) : values.delete(target.value);
            state.data[key] = Array.from(values);
        } else if (target.matches('[data-radio-field]') && target.checked) {
            state.data[target.dataset.radioField] = target.value;
        } else if (target.matches('[data-rating-field]')) {
            const key = target.dataset.ratingField;
            state.data[key] = state.data[key] || {};
            state.data[key][target.dataset.ratingOption] = target.value;
        } else if (target.matches('[data-ranking-field]')) {
            const key = target.dataset.rankingField;
            state.data[key] = state.data[key] || {};
            state.data[key][target.dataset.rankingOption] = target.value;
        } else if (target.matches('[data-confirmation-field]')) {
            state.data[target.dataset.confirmationField] = target.checked;
        } else if (target.matches('[data-upload-field]')) {
            uploadFiles(target.dataset.uploadField, Array.from(target.files || []));
            target.value = '';
            return;
        } else {
            return;
        }

        hideError();
        saveLocal();
        renderProgressOnly();
        scheduleAutosave();
    }

    function handleFieldClick(event) {
        const addButton = event.target.closest('[data-add-row]');
        const removeButton = event.target.closest('[data-remove-row]');
        const addSocialButton = event.target.closest('[data-add-social]');
        const removeSocialButton = event.target.closest('[data-remove-social]');
        const removeAttachmentButton = event.target.closest('[data-remove-attachment]');
        const rankButton = event.target.closest('[data-rank-step]');

        if (addButton) {
            const key = addButton.dataset.addRow;
            state.data[key] = normalizeList(state.data[key]);
            state.data[key].push('');
            saveLocal();
            render();
            scheduleAutosave();
        }

        if (removeButton) {
            const key = removeButton.dataset.removeRow;
            const index = Number(removeButton.dataset.removeIndex);
            state.data[key] = normalizeList(state.data[key]).filter((_, itemIndex) => itemIndex !== index);
            if (state.data[key].length === 0) state.data[key] = [''];
            saveLocal();
            render();
            scheduleAutosave();
        }

        if (addSocialButton) {
            const key = addSocialButton.dataset.addSocial;
            const rows = normalizeSocialLinks(state.data[key]);
            rows.push({ platform: nextSocialPlatform(rows), url: '' });
            state.data[key] = rows;
            saveLocal();
            render();
            scheduleAutosave();
        }

        if (removeSocialButton) {
            const key = removeSocialButton.dataset.removeSocial;
            const index = Number(removeSocialButton.dataset.removeIndex);
            state.data[key] = normalizeSocialLinks(state.data[key]).filter((_, itemIndex) => itemIndex !== index);
            if (state.data[key].length === 0) state.data[key] = defaultSocialLinks();
            saveLocal();
            render();
            scheduleAutosave();
        }

        if (removeAttachmentButton) {
            removeAttachment(Number(removeAttachmentButton.dataset.removeAttachment));
        }

        if (rankButton) {
            const key = rankButton.dataset.rankingField;
            const option = rankButton.dataset.rankingOption;
            const max = Number(rankButton.dataset.rankingMax || 1);
            const current = Number(state.data[key]?.[option] || 0);
            const next = Math.min(max, Math.max(1, current + Number(rankButton.dataset.rankStep || 0)));
            state.data[key] = state.data[key] || {};
            state.data[key][option] = String(next);
            hideError();
            saveLocal();
            render();
            scheduleAutosave();
        }
    }

    async function ensureDraft() {
        if (state.token || state.submitted) {
            updateResumeCard();
            return;
        }

        setStatus(t('creating'), 'saving');

        try {
            const response = await api('/drafts', { method: 'POST' });
            state.token = response.token;
            state.status = response.status;
            saveLocal();
            updateResumeCard();
            setStatus(t('draftCreated'), 'saved');
            scheduleAutosave();
        } catch (error) {
            setStatus(t('offlineOnly'), 'error');
        }
    }

    function scheduleAutosave() {
        if (state.submitted || isSubmitting) return;
        clearTimeout(autosaveTimer);
        setStatus(t('unsaved'), 'saving');
        autosaveTimer = setTimeout(autosave, 700);
    }

    async function autosave() {
        if (state.submitted || isSubmitting) return;

        if (!state.token) {
            await ensureDraft();
            return;
        }

        setStatus(t('saving'), 'saving');

        try {
            await api(`/drafts/${state.token}`, {
                method: 'PATCH',
                body: {
                    current_section: state.currentIndex + 1,
                    data: cleanedData(),
                },
            });
            saveLocal();
            setStatus(t('saved'), 'saved');
        } catch (error) {
            if (state.submitted || isSubmitting) return;

            if (error.status === 409) {
                state.token = null;
                saveLocal();
                await ensureDraft();
                scheduleAutosave();
                return;
            }

            if (error.payload?.clear_token) {
                state.token = null;
                saveLocal();
                await ensureDraft();
                scheduleAutosave();
                return;
            }

            setStatus(t('offlineSaved'), 'error');
        }
    }

    async function uploadFiles(fieldKey, files) {
        if (!files.length || state.submitted) return;
        await ensureDraft();
        if (!state.token) return;

        for (const file of files) {
            const formData = new FormData();
            formData.append('field_key', fieldKey);
            formData.append('file', file);
            setStatus(`${t('saving')} ${file.name}`, 'saving');

            try {
                const attachment = await api(`/drafts/${state.token}/attachments`, {
                    method: 'POST',
                    body: formData,
                });
                state.attachments.push(attachment);
                saveLocal();
                setStatus(t('uploadSaved'), 'saved');
            } catch (error) {
                if (error.payload?.clear_token) {
                    state.token = null;
                    saveLocal();
                    await ensureDraft();
                    if (state.token) {
                        const retryFormData = new FormData();
                        retryFormData.append('field_key', fieldKey);
                        retryFormData.append('file', file);
                        try {
                            const attachment = await api(`/drafts/${state.token}/attachments`, {
                                method: 'POST',
                                body: retryFormData,
                            });
                            state.attachments.push(attachment);
                            saveLocal();
                            setStatus(t('uploadSaved'), 'saved');
                            continue;
                        } catch (retryError) {
                            showError(retryError.message || `${t('uploadFailed')}: ${file.name}`);
                            setStatus(t('uploadFailed'), 'error');
                            continue;
                        }
                    }
                }
                showError(error.message || `${t('uploadFailed')}: ${file.name}`);
                setStatus(t('uploadFailed'), 'error');
            }
        }

        render();
    }

    async function removeAttachment(id) {
        if (!state.token || state.submitted) return;
        setStatus(t('removing'), 'saving');

        try {
            await api(`/drafts/${state.token}/attachments/${id}`, { method: 'DELETE' });
            state.attachments = state.attachments.filter((attachment) => Number(attachment.id) !== id);
            saveLocal();
            render();
            setStatus(t('removed'), 'saved');
        } catch (error) {
            showError(error.message || t('removeFailed'));
            setStatus(t('removeFailed'), 'error');
        }
    }

    async function submitBrief() {
        clearTimeout(autosaveTimer);

        if (!state.token) {
            await ensureDraft();
        }

        if (!state.token) return;

        hideError();
        isSubmitting = true;
        setStatus(t('submitting'), 'saving');
        els.submit.disabled = true;

        try {
            await api(`/drafts/${state.token}/submit`, {
                method: 'POST',
                body: { data: cleanedData() },
            });
            state.submitted = true;
            state.status = 'submitted';
            saveLocal();
            render();
            setStatus(t('submitted'), 'saved');
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        } catch (error) {
            if (error.payload?.clear_token) {
                state.token = null;
                saveLocal();
                await ensureDraft();
                if (state.token) {
                    hideError();
                    setStatus(t('submitting'), 'saving');
                    try {
                        await api(`/drafts/${state.token}/submit`, {
                            method: 'POST',
                            body: { data: cleanedData() },
                        });
                        state.submitted = true;
                        state.status = 'submitted';
                        saveLocal();
                        render();
                        setStatus(t('submitted'), 'saved');
                        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                    } catch (retryError) {
                        els.submit.disabled = false;
                        showError(retryError.message || t('needsAttention'));
                        setStatus(t('needsAttention'), 'error');
                    }
                } else {
                    els.submit.disabled = false;
                    showError(error.message || t('needsAttention'));
                    setStatus(t('needsAttention'), 'error');
                }
            } else {
                els.submit.disabled = false;
                showError(error.message || t('needsAttention'));
                setStatus(t('needsAttention'), 'error');
            }
        } finally {
            isSubmitting = false;
        }
    }

    function startNewBrief() {
        const previousKey = stateKey(state.token);
        if (previousKey) localStorage.removeItem(previousKey);
        state.token = null;
        state.status = 'new';
        state.currentIndex = 0;
        state.data = {};
        state.attachments = [];
        state.submitted = false;
        isSubmitting = false;
        clearTimeout(autosaveTimer);
        render();
        ensureDraft();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function csrfTokenFromMeta() {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    }

    async function api(url, options = {}) {
        const isFormData = options.body instanceof FormData;
        const requestOptions = {
            method: options.method || 'GET',
            headers: {
                Accept: 'application/json',
                'X-CSRF-TOKEN': csrfTokenFromMeta(),
                ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
            },
            body: isFormData ? options.body : (options.body ? JSON.stringify(options.body) : undefined),
        };

        const base = document.querySelector('meta[name=brief-base]')?.content?.replace(/\/$/, '') || '';
        const response = await fetch(base + url, requestOptions);
        const text = await response.text();
        const payload = text ? parseJson(text, {}) : {};

        if (!response.ok) {
            if (response.status === 423 && payload.access_code_required) {
                window.location.assign(window.location.pathname);
            }
            const error = new Error(formatError(payload, response.status));
            error.payload = payload;
            error.status = response.status;
            throw error;
        }

        return payload;
    }

    function cleanedData() {
        const output = { ...state.data };
        Object.keys(output).forEach((key) => {
            if (Array.isArray(output[key])) {
                output[key] = output[key]
                    .map((item) => {
                        if (typeof item === 'string') return item.trim();
                        if (typeof item === 'object' && item !== null) {
                            return Object.fromEntries(Object.entries(item).map(([itemKey, itemValue]) => [itemKey, typeof itemValue === 'string' ? itemValue.trim() : itemValue]));
                        }
                        return item;
                    })
                    .filter((item) => {
                        if (typeof item === 'string') return item !== '';
                        if (typeof item === 'object' && item !== null) return Object.values(item).some((value) => typeof value === 'string' ? value.trim() !== '' : Boolean(value));
                        return Boolean(item);
                    });
            }
        });
        return output;
    }

    function saveLocal() {
        const key = stateKey(state.token);
        if (!key) return;
        localStorage.setItem(key, JSON.stringify({
            token: state.token,
            status: state.status,
            lang: state.lang,
            currentIndex: state.currentIndex,
            data: state.data,
        }));
        localStorage.setItem(LANG_KEY, JSON.stringify(state.lang));
    }

    function updateResumeCard() {
        if (!state.token) {
            els.resumeCard.hidden = true;
            return;
        }

        els.resumeCard.hidden = false;
        els.resumeLink.textContent = canonicalResumeUrl || `${document.querySelector('meta[name=brief-base]')?.content?.replace(/\/$/, '')}/resume/${state.token}`;
    }

    function renderProgressOnly() {
        const completion = completionStats();
        els.progressLabel.textContent = `${completion.percent}%`;
        els.progressPercent.textContent = `${completion.percent}%`;
        els.progressBar.style.width = `${completion.percent}%`;
    }

    function setStatus(message, mode = 'saving') {
        els.saveText.textContent = message;
        els.saveDot.classList.toggle('is-saved', mode === 'saved');
        els.saveDot.classList.toggle('is-error', mode === 'error');
    }

    function showError(message) {
        els.formError.hidden = false;
        els.formError.textContent = message;
    }

    function hideError() {
        els.formError.hidden = true;
        els.formError.textContent = '';
    }

    function applyLanguage() {
        const copy = COPY[state.lang] || COPY.en;
        const currentStatusKey = statusKeyFromText(els.saveText.textContent);

        document.documentElement.lang = state.lang;
        document.documentElement.dir = copy.dir;
        app.dir = copy.dir;
        app.dataset.lang = state.lang;
        app.dataset.dir = copy.dir;
        els.brandName.textContent = t('agency');
        els.topTitle.textContent = t('title');
        els.resumeButtonText.textContent = t('resumeButton');
        els.resumeTitle.textContent = t('resumeTitle');
        els.copyResume.textContent = t('copy');
        els.completeTitle.textContent = t('submittedTitle');
        els.completeText.textContent = t('submittedText');
        els.completeSubtext.textContent = t('submittedSubtext');
        els.newBriefButton.textContent = t('newBriefButton');
        const baghdadYear = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Baghdad', year: 'numeric' }).format(new Date());
        els.footerText.textContent = `${t('agency')} - ${baghdadYear} - ${t('footer')}`;
        if (currentStatusKey) {
            els.saveText.textContent = t(currentStatusKey);
        }
        els.langButtons.forEach((button) => {
            const active = button.dataset.languageSwitch === state.lang;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    function completionStats() {
        const fields = sections.flatMap((section) => section.fields);
        const filled = fields.reduce((sum, field) => sum + fieldProgress(field), 0);
        const total = fields.length || 1;
        return {
            filled: Math.round(filled),
            total,
            percent: Math.round((filled / total) * 100),
        };
    }

    function sectionCompletion(section) {
        const fields = section.fields || [];
        if (!fields.length) return 0;
        return Math.round((fields.reduce((sum, field) => sum + fieldProgress(field), 0) / fields.length) * 100);
    }

    function fieldProgress(field) {
        const value = state.data[field.key];

        if (field.type === 'upload') {
            return state.attachments.some((attachment) => attachment.field_key === field.key) ? 1 : 0;
        }

        if (['text', 'url', 'tel', 'email', 'textarea'].includes(field.type)) {
            return filledString(value) ? 1 : 0;
        }

        if (field.type === 'social_links') {
            const rows = normalizeSocialLinks(value);
            return Math.min(1, rows.filter((row) => filledString(row.url)).length / 3);
        }

        if (field.type === 'repeatable') {
            return normalizeList(value).some(filledString) ? 1 : 0;
        }

        if (field.type === 'triple') {
            return normalizeList(value, 3).slice(0, 3).filter(filledString).length / 3;
        }

        if (field.type === 'checkboxes') {
            return Array.isArray(value) && value.length > 0 ? 1 : 0;
        }

        if (field.type === 'radio') {
            return filledString(value) ? 1 : 0;
        }

        if (field.type === 'ratings' || field.type === 'rankings') {
            const values = typeof value === 'object' && value !== null ? value : {};
            const filled = Object.values(values).filter(filledString).length;
            return Math.min(1, filled / (field.options?.length || 1));
        }

        if (field.type === 'confirmation') {
            return value ? 1 : 0;
        }

        return 0;
    }

    function t(key) {
        return COPY[state.lang]?.ui?.[key] || COPY.en.ui[key] || key;
    }

    function sectionCopy(section) {
        return COPY[state.lang]?.sections?.[section.id] || COPY.en.sections[section.id] || [section.title, ''];
    }

    function fieldLabel(field) {
        return COPY[state.lang]?.fields?.[field.key]?.[0] || COPY.en.fields[field.key]?.[0] || field.label;
    }

    function fieldPlaceholder(field) {
        return COPY[state.lang]?.fields?.[field.key]?.[1] || COPY.en.fields[field.key]?.[1] || '';
    }

    function optionLabel(option) {
        return COPY[state.lang]?.options?.[option] || COPY.en.options[option] || option;
    }

    function statusKeyFromText(text) {
        const normalized = String(text || '').trim();

        for (const languageCopy of Object.values(COPY)) {
            const match = Object.entries(languageCopy.ui).find(([, value]) => value === normalized);
            if (match) return match[0];
        }

        return null;
    }

    function socialPlaceholder(platform) {
        const lower = String(platform || '').toLowerCase().replace('/', '').replace(' ', '');
        if (platform === 'Other') return 'https://...';
        if (platform === 'Website') return 'https://yourwebsite.com';
        if (platform === 'TikTok') return 'https://tiktok.com/@yourprofile';
        if (platform === 'LinkedIn') return 'https://linkedin.com/company/yourprofile';
        if (platform === 'X/Twitter') return 'https://x.com/yourprofile';
        return `https://${lower}.com/yourprofile`;
    }
}

function normalizeList(value, minimum = 1) {
    const values = Array.isArray(value) ? [...value] : [];
    while (values.length < minimum) values.push('');
    return values.length ? values : [''];
}

function defaultSocialLinks() {
    return [
        { platform: 'Instagram', url: '' },
        { platform: 'TikTok', url: '' },
        { platform: 'LinkedIn', url: '' },
    ];
}

function normalizeSocialLinks(value) {
    if (!Array.isArray(value) || value.length === 0) return defaultSocialLinks();

    return value.map((item, index) => {
        if (typeof item === 'string') {
            return {
                platform: SOCIAL_PLATFORMS[Math.min(index, 2)] || 'Instagram',
                url: item,
            };
        }

        return {
            platform: item?.platform || SOCIAL_PLATFORMS[Math.min(index, 2)] || 'Instagram',
            url: item?.url || item?.value || '',
        };
    });
}

function nextSocialPlatform(rows) {
    const used = new Set(rows.map((row) => row.platform));
    return SOCIAL_PLATFORMS.find((platform) => !used.has(platform)) || 'Other';
}

function normalizeAttachments(value) {
    return Array.isArray(value) ? value.map((attachment) => ({
        id: attachment.id,
        field_key: attachment.field_key,
        original_name: attachment.original_name,
        mime_type: attachment.mime_type,
        size: attachment.size,
        url: attachment.url,
    })) : [];
}

function renderAttachmentPreview(attachment) {
    if (isImageAttachment(attachment) && attachment.url) {
        return `
            <a class="brief-upload-preview" href="${escapeAttribute(attachment.url)}" target="_blank" rel="noopener">
                <img src="${escapeAttribute(attachment.url)}" alt="${escapeAttribute(attachment.original_name || 'Uploaded image')} preview">
            </a>
        `;
    }

    return `<span class="brief-upload-file">${icon('file')}</span>`;
}

function isImageAttachment(attachment) {
    const mime = String(attachment.mime_type || '').toLowerCase();
    const name = String(attachment.original_name || '').toLowerCase();

    return mime.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/.test(name);
}

function filledString(value) {
    return typeof value === 'string' ? value.trim() !== '' : Boolean(value);
}

function parseJson(value, fallback) {
    if (!value) return fallback;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function escapeAttribute(value) {
    return escapeHtml(value);
}

function formatError(payload, status) {
    if (payload?.errors) {
        return Object.values(payload.errors).flat().join(' ');
    }

    return payload?.message || `Request failed with status ${status}.`;
}

function socialIcon(platform) {
    const key = String(platform || '').toLowerCase();
    if (key.includes('instagram')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5"></rect><circle cx="12" cy="12" r="3.5"></circle><circle cx="17" cy="7" r="1"></circle></svg>';
    if (key.includes('tiktok')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v10.2a4.2 4.2 0 1 1-3-4V13a1.8 1.8 0 1 0 1.8 1.8V4h1.2a5.5 5.5 0 0 0 4.8 4.8v2.7A8 8 0 0 1 14 9.9"></path></svg>';
    if (key.includes('linkedin')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect><path d="M8 11v6M8 8v.1M12 17v-6M12 13.6a2.8 2.8 0 0 1 5.6 0V17"></path></svg>';
    if (key.includes('facebook')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h2V5h-2.4C10.8 5 10 6.8 10 8.4V11H8v3h2v6h3v-6h2.5l.5-3h-3V8.6c0-.4.2-.6 1-.6Z"></path></svg>';
    if (key.includes('youtube')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="4"></rect><path d="m10 10 5 2-5 2Z"></path></svg>';
    if (key.includes('snapchat')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 0 4.5 2.2 4.5 5.4v2.1l1.8.9-1.5 1.7 1.1 1.7-2.2.4-.8 1.8-2.1-.7-2.8.7-2.1-.7-.8-1.8-2.2-.4 1.1-1.7-1.5-1.7 1.8-.9V8.4C7.5 5.2 9 3 12 3Z"></path></svg>';
    if (key.includes('x/twitter')) return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h4.2l3.1 4 3.5-4H19l-5.2 6 6.2 8h-4.2l-3.6-4.7L8.1 19H5l5.8-6.6Z"></path></svg>';
    return icon('website');
}

function icon(name) {
    const icons = {
        website: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg>',
        phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 5.5 7.5c.6 6 5 10.4 11.1 11.1L19 16l-3.1-2.1-1.7 1.7a10.5 10.5 0 0 1-5-5L10.1 8Z"></path></svg>',
        email: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="2"></rect><path d="m5 8 7 5 7-5"></path></svg>',
        business_name: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20V6l6-3 6 3v14M9 9h.1M12 9h.1M15 9h.1M9 13h.1M12 13h.1M15 13h.1"></path></svg>',
        industry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V9l5 3V8l5 3V6h6v14Z"></path></svg>',
        text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"></path></svg>',
        spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 14 9l6 2-6 2-2 6-2-6-6-2 6-2Z"></path></svg>',
        info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 10v6M12 7h.1"></path></svg>',
        plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
        minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"></path></svg>',
        trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v5M14 11v5M7 7l1 13h8l1-13M9 7V5h6v2"></path></svg>',
        upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5M8 9l4-4 4 4M5 16v3h14v-3"></path></svg>',
        file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7Z"></path><path d="M14 3v5h5"></path></svg>',
    };

    return icons[name] || icons.text;
}
