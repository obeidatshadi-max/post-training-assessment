# Builds sql/2026-12-12-3ps-quizzes.sql from the 3Ps Selling Skills ENHANCED deck
# (3Ps_Selling_Skills_Enhanced.pptx, 130 slides). It covers what the enhanced deck
# added or reworked; the older bpc_* bank (build_bpc_quizzes.py) is not repeated.
# Each question: (topic, en, ar, correct(en, ar), [3 distractors (en, ar)]).
# The correct letter is set by a fixed shuffle so a, b, c and d are used evenly.
# Run: python sql/build_3ps_quizzes.py
import json, pathlib, random
from collections import Counter

Q = []
_rng = random.Random(3)  # fixed seed: the same file every run
_keys = []

def q(qid, topic, en, ar, right, wrong):
    assert len(wrong) == 3
    if not _keys:
        _keys.extend(_rng.sample('abcd', 4))
    key = _keys.pop()
    opts, w = [], iter(wrong)
    for k in 'abcd':
        e, a = right if k == key else next(w)
        opts.append({'key': k, 'en': e, 'ar': a})
    Q.append({'id': qid, 'topic': topic, 'en': en, 'ar': ar, 'options': opts, 'correct': key})

# ── Quiz 1: Selling Mindset & Confidence (slides 7–29) ──
T = 'Selling Mindset'
q('p3s_mc01', T, '"Empty your glass first." Which bias makes the first idea we heard become the "right" one?',
  '"أفرِغ كأسك أولاً". أيّ انحياز يجعل الفكرة الأولى التي سمعناها هي الفكرة "الصحيحة"؟',
  ('Anchoring bias', 'انحياز الارتساء (Anchoring)'),
  [('Loss aversion', 'النفور من الخسارة'), ('The framing effect', 'تأثير التأطير'), ('Reciprocity', 'المعاملة بالمثل')])
q('p3s_mc02', T, 'What is confirmation bias?',
  'ما هو انحياز التأكيد (Confirmation bias)؟',
  ('We notice what proves we are right and ignore what does not', 'نلاحظ ما يثبت أننا على حق ونتجاهل ما لا يثبت ذلك'),
  [('We trust people who look and think like us', 'نثق بمن يشبهوننا في الشكل والتفكير'), ('We prefer avoiding a loss to an equal gain', 'نفضّل تجنّب الخسارة على ربح مساوٍ لها'), ('We copy the last words the other person said', 'نكرّر آخر كلمات قالها الطرف الآخر')])
q('p3s_mc03', T, 'In the $10 sandwich example, what keeps the customer coming back?',
  'في مثال الساندويتش بـ10 دولارات، ما الذي يجعل العميل يعود مرة أخرى؟',
  ('Both sides gain fair value from the exchange', 'أن يحصل الطرفان على قيمة عادلة من التبادل'),
  [('The lowest price in the market', 'أقل سعر في السوق'), ('A bigger portion than he paid for', 'حصة أكبر مما دفع ثمنه'), ('A friendly seller, whatever the value', 'بائع ودود مهما كانت القيمة')])
q('p3s_mc04', T, 'In the IMS study of 50+ sales-force projects, which driver gave the SMALLEST revenue gain?',
  'في دراسة IMS على أكثر من 50 مشروعاً لفرق المبيعات، أيّ عامل حقّق أصغر زيادة في الإيرادات؟',
  ('Increasing detailing time (0–3%)', 'زيادة وقت العرض على الطبيب (0–3%)'),
  [('Targeting the right customers (10–15%)', 'استهداف العملاء الصحيحين (10–15%)'), ('Optimising call planning (2–15%)', 'تحسين تخطيط الزيارات (2–15%)'), ('Optimising team structure (5–20%)', 'تحسين هيكل الفريق (5–20%)')])
q('p3s_mc05', T, 'What does the sales-force study tell a rep about his own work?',
  'ماذا تقول دراسة فرق المبيعات للمندوب عن عمله؟',
  ('Who you target and how you plan matter more than extra visits or minutes', 'مَن تستهدف وكيف تخطّط أهم من زيارات أو دقائق إضافية'),
  [('More calls per day always bring more revenue', 'زيارات أكثر يومياً تجلب دائماً إيرادات أكثر'), ('Longer detailing is the key to growth', 'العرض الأطول هو مفتاح النمو'), ('Revenue depends only on the product price', 'الإيرادات تعتمد على سعر المنتج فقط')])
q('p3s_mc06', T, 'Why is the doctor–patient interaction a good model for selling?',
  'لماذا يُعد التفاعل بين الطبيب والمريض نموذجاً جيداً للبيع؟',
  ('It starts with diagnosis, not with prescription, and it builds trust', 'يبدأ بالتشخيص لا بالوصفة، ويبني الثقة'),
  [('It is short and needs no planning', 'قصير ولا يحتاج إلى تخطيط'), ('The doctor does most of the talking', 'الطبيب هو من يتكلم أغلب الوقت'), ('It ends after one visit', 'ينتهي بعد زيارة واحدة')])
q('p3s_mc07', T, 'Besides selling techniques, what is the "hidden force" of success?',
  'إلى جانب تقنيات البيع، ما هي "القوة الخفية" للنجاح؟',
  ('Confidence', 'الثقة بالنفس'),
  [('A bigger territory', 'منطقة عمل أكبر'), ('A higher budget for samples', 'ميزانية أعلى للعينات'), ('Knowing every competitor price', 'معرفة كل أسعار المنافسين')])
q('p3s_mc08', T, '"Is knowledge power?" What does the course answer?',
  '"هل المعرفة قوة؟" بماذا تجيب الدورة؟',
  ('Applying the knowledge is the power', 'تطبيق المعرفة هو القوة'),
  [('Yes, knowing more is always enough', 'نعم، معرفة المزيد تكفي دائماً'), ('No, only experience in years counts', 'لا، فقط سنوات الخبرة تُحتسب'), ('Power comes from the company name', 'القوة تأتي من اسم الشركة')])
q('p3s_mc09', T, 'Of the three worlds (thoughts, feelings, physical), which one does the doctor actually see?',
  'من بين العوالم الثلاثة (الأفكار، المشاعر، العالم المادي)، أيّها يراه الطبيب فعلاً؟',
  ('The physical world: our behaviour and actions', 'العالم المادي: سلوكنا وأفعالنا'),
  [('The world of thoughts', 'عالم الأفكار'), ('The world of feelings', 'عالم المشاعر'), ('All three equally', 'الثلاثة بالتساوي')])
q('p3s_mc10', T, '"Real experience is not counted in days." How is it counted?',
  '"الخبرة الحقيقية لا تُقاس بالأيام". فكيف تُقاس؟',
  ('In events: how many times you practise a skill', 'بالأحداث: كم مرة تمارس المهارة'),
  [('In years of service with the company', 'بسنوات الخدمة في الشركة'), ('In the number of doctors on your list', 'بعدد الأطباء في قائمتك'), ('In certificates and courses attended', 'بالشهادات والدورات التي حضرتها')])
q('p3s_mc11', T, 'In the waiting room you see mostly elderly patients. Which added benefit do you talk about?',
  'في غرفة الانتظار ترى أغلب المرضى من كبار السن. عن أي فائدة إضافية تتحدث؟',
  ('Drug–drug interactions and safety with many medicines', 'التداخلات الدوائية والأمان مع تعدد الأدوية'),
  [('Fast recovery to get back to work', 'الشفاء السريع للعودة إلى العمل'), ('The lowest price in the class', 'أقل سعر بين أدوية الفئة'), ('A new attractive package', 'عبوة جديدة جذابة')])
q('p3s_mc12', T, 'In the waiting room you see mostly young patients. Which added benefit do you talk about?',
  'في غرفة الانتظار ترى أغلب المرضى من الشباب. عن أي فائدة إضافية تتحدث؟',
  ('Fast recovery: getting back to work and daily life', 'الشفاء السريع: العودة إلى العمل والحياة اليومية'),
  [('Safety when taking many medicines', 'الأمان عند تناول أدوية كثيرة'), ('Fewer falls in older age', 'تقليل السقوط عند كبار السن'), ('The company\'s long history', 'التاريخ الطويل للشركة')])

# ── Quiz 2: Opening, Questions & Benefits (slides 49–67) ──
T = 'Opening & Insights'
q('p3s_oi01', T, 'What is the order of the 40-second opening?',
  'ما ترتيب الافتتاحية ذات الأربعين ثانية؟',
  ('Problem → patient profile → unique solution', 'المشكلة ← نوع المريض ← الحل الفريد'),
  [('Product name → price → samples', 'اسم المنتج ← السعر ← العينات'), ('Unique solution → problem → patient profile', 'الحل الفريد ← المشكلة ← نوع المريض'), ('Question → question → question', 'سؤال ← سؤال ← سؤال')])
q('p3s_oi02', T, 'Why does the opening start with a problem or a risk?',
  'لماذا تبدأ الافتتاحية بمشكلة أو خطر؟',
  ('Problems and risks make the doctor\'s eyes open wide', 'المشاكل والمخاطر تجعل الطبيب ينتبه بقوة'),
  [('It makes the competitor look bad', 'تجعل المنافس يبدو سيئاً'), ('It saves time for the price talk', 'توفّر الوقت للحديث عن السعر'), ('Doctors only like bad news', 'الأطباء يحبون الأخبار السيئة فقط')])
q('p3s_oi03', T, 'What do you do right after your 40-second opening?',
  'ماذا تفعل مباشرة بعد افتتاحيتك ذات الأربعين ثانية؟',
  ('Stop and ask: "What do you think, doctor?"', 'تتوقف وتسأل: "ما رأيك دكتور؟"'),
  [('Continue with all the product data', 'تكمل بعرض كل بيانات المنتج'), ('Ask for the prescription at once', 'تطلب الوصفة فوراً'), ('Leave the samples and say goodbye', 'تترك العينات وتودّعه')])
q('p3s_oi04', T, 'How would you guide a friend who is far away to your home? What does this teach about calls?',
  'كيف ترشد صديقاً بعيداً إلى بيتك؟ وماذا يعلّمنا ذلك عن الزيارات؟',
  ('Start from his place: his patient\'s problem, then bring him to yours', 'ابدأ من مكانه: مشكلة مريضه، ثم أحضِره إلى مكانك'),
  [('Start from your product and let him follow', 'ابدأ من منتجك ودعه يتبعك'), ('Give him the address and let him find it', 'أعطه العنوان ودعه يجده بنفسه'), ('Wait for him to ask for directions', 'انتظر حتى يطلب منك الإرشاد')])
q('p3s_oi05', T, 'Why is "Why are you prescribing drug X?" a forbidden question?',
  'لماذا يُعد سؤال "لماذا تصف الدواء X؟" سؤالاً ممنوعاً؟',
  ('He repeats his reasons and makes them stronger in his own mind', 'يكرّر أسبابه فتترسّخ أكثر في ذهنه'),
  [('It takes too long to answer', 'تستغرق الإجابة عليه وقتاً طويلاً'), ('It is a close-ended question', 'لأنه سؤال مغلق'), ('Doctors do not know why they prescribe', 'الأطباء لا يعرفون لماذا يصفون')])
q('p3s_oi06', T, 'Why is "In these cases, what do you prescribe?" a forbidden question?',
  'لماذا يُعد سؤال "في هذه الحالات، ماذا تصف؟" سؤالاً ممنوعاً؟',
  ('He may say "not your business", and proving him wrong calls his decision bad', 'قد يقول "ليس من شأنك"، وإثبات خطئه يعني أن قراره سيئ'),
  [('It gives away our marketing plan', 'يكشف خطتنا التسويقية'), ('It is too open for a busy doctor', 'مفتوح أكثر من اللازم لطبيب مشغول'), ('It is only allowed with pharmacists', 'مسموح به مع الصيادلة فقط')])
q('p3s_oi07', T, 'Which is one of the two EFFECTIVE questions from the course?',
  'أيّ مما يلي أحد السؤالين الفعّالين في الدورة؟',
  ('"For this type of patient, what criteria do you look for when you choose a medication?"', '"لهذا النوع من المرضى، ما المعايير التي تبحث عنها عند اختيار الدواء؟"'),
  [('"Why don\'t you prescribe our product?"', '"لماذا لا تصف منتجنا؟"'), ('"Which brand do you use most?"', '"أيّ علامة تجارية تستخدم أكثر؟"'), ('"Are you happy with your current choice?"', '"هل أنت راضٍ عن اختيارك الحالي؟"')])
q('p3s_oi08', T, 'What do you get when you ask "For these patients, what challenges do they face?"',
  'ماذا تحصل عليه عندما تسأل: "ما التحديات التي يواجهها هؤلاء المرضى؟"',
  ('His patients\' needs, and his own needs too', 'احتياجات مرضاه، واحتياجاته هو أيضاً'),
  [('His prescription numbers', 'أرقام وصفاته'), ('The name of his favourite competitor', 'اسم منافسه المفضّل'), ('A quick yes or no', 'إجابة سريعة بنعم أو لا')])
q('p3s_oi09', T, 'Tall or short – which is better? What does this example teach?',
  'طويل أم قصير – أيّهما أفضل؟ ماذا يعلّمنا هذا المثال؟',
  ('A feature has no value until it meets a need; then it is a benefit', 'الميزة لا قيمة لها حتى تلبّي حاجة؛ عندها تصبح فائدة'),
  [('Taller products always sell more', 'المنتجات الأكبر تُباع دائماً أكثر'), ('Every feature is a benefit', 'كل ميزة هي فائدة'), ('Benefits matter only to analytical doctors', 'الفوائد تهم الأطباء التحليليين فقط')])
q('p3s_oi10', T, 'Which of these is a BENEFIT, not a feature?',
  'أيّ مما يلي فائدة وليس ميزة؟',
  ('No burden on the family\'s budget', 'لا عبء على ميزانية الأسرة'),
  [('Mechanism of action', 'آلية العمل'), ('Dosage schedule', 'جدول الجرعات'), ('Available presentations', 'الأشكال الصيدلانية المتوفرة')])
q('p3s_oi11', T, 'Which bridge words turn a feature into a benefit?',
  'ما كلمات الربط التي تحوّل الميزة إلى فائدة؟',
  ('"…which means that for your patient…"', '"...وهذا يعني لمريضك..."'),
  [('"…but our competitor…"', '"...لكن منافسنا..."'), ('"…as I said before…"', '"...كما قلت سابقاً..."'), ('"…trust me, doctor…"', '"...ثق بي دكتور..."')])
q('p3s_oi12', T, 'You present a clinical study to a Driver doctor. What does he want to hear?',
  'تعرض دراسة سريرية على طبيب قيادي (Driver). ماذا يريد أن يسمع؟',
  ('Only the conclusion, linked to his patient', 'الخلاصة فقط، مرتبطة بمريضه'),
  [('Title, author, date and every detail', 'العنوان والمؤلف والتاريخ وكل التفاصيل'), ('The study\'s full statistics, step by step', 'كل إحصائيات الدراسة خطوة بخطوة'), ('Nothing: Drivers ignore studies', 'لا شيء: القياديون يتجاهلون الدراسات')])

# ── Quiz 3: Communication, Persuasion & Ethics (slides 68–101) ──
T = 'Communication & Persuasion'
q('p3s_cp01', T, 'Golden Rule No. 1 of impactful communication is:',
  'القاعدة الذهبية رقم 1 في التواصل المؤثر هي:',
  ('Harmony between your words, tone of voice and body language', 'الانسجام بين كلماتك ونبرة صوتك ولغة جسدك'),
  [('Speak more than the customer', 'تكلّم أكثر من العميل'), ('Always bring printed data', 'أحضِر دائماً بيانات مطبوعة'), ('Use technical words to look expert', 'استخدم كلمات تقنية لتبدو خبيراً')])
q('p3s_cp02', T, 'When do the 55% / 38% / 7% figures (body, tone, words) apply?',
  'متى تنطبق نسب 55% / 38% / 7% (الجسد، النبرة، الكلمات)؟',
  ('When words and body or tone disagree about feelings', 'عندما تتعارض الكلمات مع الجسد أو النبرة بشأن المشاعر'),
  [('In every medical discussion', 'في كل نقاش طبي'), ('Only in written messages', 'في الرسائل المكتوبة فقط'), ('Only with Expressive doctors', 'مع الأطباء المعبّرين فقط')])
q('p3s_cp03', T, 'Your words say "I am sure" but your tone and body look unsure. What does the doctor believe?',
  'كلماتك تقول "أنا متأكد" لكن نبرتك وجسدك يبدوان مترددين. ماذا يصدّق الطبيب؟',
  ('Your tone and body', 'نبرتك وجسدك'),
  [('Your words', 'كلماتك'), ('The detail aid', 'المادة الترويجية'), ('Whatever he heard first', 'ما سمعه أولاً')])
q('p3s_cp04', T, '"If you want to lead, match first." What comes right after matching?',
  '"إذا أردت أن تقود، طابِق أولاً". ماذا يأتي مباشرة بعد المطابقة؟',
  ('He feels safe, then he trusts you', 'يشعر بالأمان، ثم يثق بك'),
  [('He asks for a discount', 'يطلب خصماً'), ('He stops listening', 'يتوقف عن الاستماع'), ('He changes the topic', 'يغيّر الموضوع')])
q('p3s_cp05', T, 'What is the best common ground between the rep and the doctor?',
  'ما أفضل أرضية مشتركة بين المندوب والطبيب؟',
  ('The patient', 'المريض'),
  [('Football and hobbies', 'كرة القدم والهوايات'), ('The company\'s targets', 'أهداف الشركة'), ('Complaints about the market', 'الشكوى من السوق')])
q('p3s_cp06', T, 'Which match is the strongest pillar of trust?',
  'أيّ نوع من المطابقة هو أقوى ركائز الثقة؟',
  ('Empathy: sharing what he feels', 'التعاطف: مشاركته ما يشعر به'),
  [('Wearing similar clothes', 'ارتداء ملابس مشابهة'), ('Agreeing with every opinion', 'الموافقة على كل رأي'), ('Copying his gestures exactly', 'تقليد حركاته بالضبط')])
q('p3s_cp07', T, 'In the "600 people" framing study, why did people\'s choice flip?',
  'في دراسة التأطير "600 شخص"، لماذا انقلب اختيار الناس؟',
  ('Only the frame changed (lives saved vs deaths); the facts were the same', 'تغيّر الإطار فقط (أرواح تُنقذ مقابل وفيات)؛ والحقائق نفسها'),
  [('The second group had better numbers', 'المجموعة الثانية حصلت على أرقام أفضل'), ('The second group was given more time', 'المجموعة الثانية أُعطيت وقتاً أطول'), ('The programmes were really different', 'البرامج كانت مختلفة فعلاً')])
q('p3s_cp08', T, 'Which is one of our ethical guardrails for persuasion?',
  'أيّ مما يلي من ضوابطنا الأخلاقية في الإقناع؟',
  ('Every claim, number and study comes from approved, on-label material', 'كل ادعاء ورقم ودراسة يأتي من مواد معتمدة وضمن الاستطبابات المرخّصة'),
  [('Create urgency even when there is none', 'اخلق شعوراً بالاستعجال حتى لو لم يكن موجوداً'), ('Use fear when the doctor refuses', 'استخدم التخويف عندما يرفض الطبيب'), ('Offer gifts to speed the decision', 'قدّم الهدايا لتسريع القرار')])
q('p3s_cp09', T, 'How should loss framing be used ethically?',
  'كيف نستخدم تأطير الخسارة بطريقة أخلاقية؟',
  ('Show the real consequences of doing nothing, never invented threats', 'اعرض العواقب الحقيقية لعدم الفعل، وليس تهديدات مختلقة'),
  [('Warn of side effects the competitor might have', 'حذّر من آثار جانبية قد تكون لدى المنافس'), ('Say stock will run out even if it will not', 'قل إن المخزون سينفد حتى لو لم يكن كذلك'), ('Never mention any loss at all', 'لا تذكر أي خسارة إطلاقاً')])
q('p3s_cp10', T, '"Don\'t negotiate against yourself" means:',
  '"لا تفاوض ضد نفسك" تعني:',
  ('Never offer a discount before you understand his constraints', 'لا تعرض خصماً قبل أن تفهم قيوده'),
  [('Never accept any of his conditions', 'لا تقبل أيّاً من شروطه'), ('Always offer your best price first', 'اعرض دائماً أفضل سعر لديك أولاً'), ('Negotiate only with your manager present', 'فاوض فقط بحضور مديرك')])
q('p3s_cp11', T, 'The pharmacist pushes on price. Which is a NON-MONETARY term you could offer instead?',
  'الصيدلي يضغط على السعر. أيّ مما يلي شرط غير مالي يمكنك تقديمه بدلاً من ذلك؟',
  ('Better delivery timelines or support', 'مواعيد توصيل أفضل أو دعم إضافي'),
  [('An extra 10% discount', 'خصم إضافي 10%'), ('Free goods off the record', 'بضاعة مجانية خارج السجلات'), ('A personal gift', 'هدية شخصية')])
q('p3s_cp12', T, 'What is a "Black Swan" in negotiation?',
  'ما هي "البجعة السوداء" في التفاوض؟',
  ('Unexpected information that can change the whole conversation', 'معلومة غير متوقعة يمكن أن تغيّر الحوار كله'),
  [('A rude customer you should avoid', 'عميل فظ يجب تجنّبه'), ('A product with no competitors', 'منتج بلا منافسين'), ('A sudden price increase', 'رفع مفاجئ للسعر')])

# ── Quiz 4: Concerns, Closing & Follow-up (slides 102–127) ──
T = 'Concerns & Closing'
q('p3s_cc01', T, 'What are the three reasons people do not buy?',
  'ما الأسباب الثلاثة التي تجعل الناس لا يشترون؟',
  ('No need, no money, no trust', 'لا حاجة، لا مال، لا ثقة'),
  [('No time, no space, no samples', 'لا وقت، لا مساحة، لا عينات'), ('Bad weather, bad timing, bad mood', 'طقس سيئ، توقيت سيئ، مزاج سيئ'), ('Too many reps, too many brands, too many visits', 'مندوبون كثر، علامات كثيرة، زيارات كثيرة')])
q('p3s_cc02', T, 'An explicit (true) concern is a real limitation you cannot change. How do you respond?',
  'الاعتراض الصريح (الحقيقي) قيد حقيقي لا يمكنك تغييره. كيف تتعامل معه؟',
  ('Normalise, generalise, minimise', 'اجعله طبيعياً، عمّمه، قلّل من حجمه'),
  [('Deny it and change the topic', 'أنكره وغيّر الموضوع'), ('Offer a discount to cover it', 'اعرض خصماً لتعويضه'), ('Agree and end the call', 'وافق وأنهِ الزيارة')])
q('p3s_cc03', T, 'The doctor does not see the value of your product (indifference). What do you do?',
  'الطبيب لا يرى قيمة منتجك (عدم الاهتمام). ماذا تفعل؟',
  ('Ask to discover his need, then give benefits', 'اسأل لتكتشف حاجته، ثم قدّم الفوائد'),
  [('Repeat the key message louder', 'كرّر الرسالة الرئيسية بصوت أعلى'), ('Show him third-party evidence first', 'اعرض عليه أدلة من طرف ثالث أولاً'), ('Leave and try another doctor', 'غادر وجرّب طبيباً آخر')])
q('p3s_cc04', T, 'What is a FALSE objection?',
  'ما هو الاعتراض الزائف؟',
  ('One that hides the real concern; explore more and be patient', 'اعتراض يخفي القلق الحقيقي؛ استكشف أكثر وكن صبوراً'),
  [('A wrong fact the doctor believes', 'معلومة خاطئة يصدّقها الطبيب'), ('A doubt about your data', 'شك في بياناتك'), ('A real side effect of the product', 'أثر جانبي حقيقي للمنتج')])
q('p3s_cc05', T, 'In CLEAR\'s "Empathize" step, which phrase should you AVOID?',
  'في خطوة "التعاطف" من نموذج CLEAR، أيّ عبارة يجب أن تتجنّبها؟',
  ('"I agree with you."', '"أنا أتفق معك."'),
  [('"I understand…"', '"أنا أفهم..."'), ('"It sounds like this worries you."', '"يبدو أن هذا يقلقك."'), ('"It seems that…"', '"يبدو أن..."')])
q('p3s_cc06', T, 'Why replace "but" with "and" or "however"?',
  'لماذا نستبدل كلمة "لكن" بـ"و" أو "مع ذلك"؟',
  ('"But" erases everything said before it', '"لكن" تمحو كل ما قيل قبلها'),
  [('"And" sounds more formal', '"و" تبدو أكثر رسمية'), ('"But" is hard to translate', '"لكن" صعبة الترجمة'), ('It makes the sentence shorter', 'تجعل الجملة أقصر')])
q('p3s_cc07', T, 'When you mention your price, what should you do?',
  'عندما تذكر سعر منتجك، ماذا يجب أن تفعل؟',
  ('Speak clearly, keep eye contact, then stay silent', 'تكلّم بوضوح، حافظ على التواصل البصري، ثم اصمت'),
  [('Say it fast and move to the next topic', 'قله بسرعة وانتقل إلى الموضوع التالي'), ('Apologise for the high price', 'اعتذر عن ارتفاع السعر'), ('Compare it at once with the cheapest competitor', 'قارنه فوراً بأرخص منافس')])
q('p3s_cc08', T, '"The price is too high!" What can this objection sometimes hide?',
  '"السعر مرتفع جداً!" ماذا قد يخفي هذا الاعتراض أحياناً؟',
  ('The real objection', 'الاعتراض الحقيقي'),
  [('A request for samples', 'طلب للعينات'), ('His agreement to prescribe', 'موافقته على الوصف'), ('Nothing: price is always the real issue', 'لا شيء: السعر دائماً هو المشكلة الحقيقية')])
q('p3s_cc09', T, 'What is the order of the action close?',
  'ما ترتيب خطوات الإغلاق العملي (Action Close)؟',
  ('Summarise → ask → be silent', 'لخّص ← اسأل ← اصمت'),
  [('Ask → summarise → leave', 'اسأل ← لخّص ← غادر'), ('Be silent → ask → summarise', 'اصمت ← اسأل ← لخّص'), ('Summarise → give samples → leave', 'لخّص ← أعطِ العينات ← غادر')])
q('p3s_cc10', T, 'You asked for commitment and the doctor is thinking. What do you do?',
  'طلبت الالتزام والطبيب يفكّر. ماذا تفعل؟',
  ('Stay silent and let him reply', 'اصمت ودعه يجيب'),
  [('Add more data to help him', 'أضف بيانات أكثر لمساعدته'), ('Repeat the question', 'كرّر السؤال'), ('Offer a smaller commitment at once', 'اعرض التزاماً أصغر فوراً')])
q('p3s_cc11', T, 'The golden rule of closing is: start logically, end…',
  'القاعدة الذهبية للإغلاق: ابدأ بالمنطق، وانتهِ...',
  ('…emotionally, with the picture of the patient', '...بالعاطفة، مع صورة المريض'),
  [('…with the price', '...بالسعر'), ('…with a joke', '...بنكتة'), ('…with the competitor\'s weak points', '...بنقاط ضعف المنافس')])
q('p3s_cc12', T, 'After the call, which step sets you up for the NEXT visit?',
  'بعد الزيارة، أيّ خطوة تجهّزك للزيارة التالية؟',
  ('Set the next call\'s incremental objective', 'حدّد الهدف المرحلي للزيارة القادمة'),
  [('Wait for the manager\'s feedback', 'انتظر ملاحظات المدير'), ('Repeat the same call plan', 'كرّر خطة الزيارة نفسها'), ('Skip evaluation if the call went well', 'تجاهل التقييم إذا كانت الزيارة جيدة')])

# Reflection questions shown at the end of each quiz (max 3 per session)
OPEN = {
  'p3s_mc': [
    ('Which skill will you repeat every day this month to build your confidence?', 'ما المهارة التي ستكرّرها يومياً هذا الشهر لتبني ثقتك بنفسك؟'),
    ('Think of one target doctor. What did his waiting room tell you about his patients?', 'فكّر في طبيب مستهدف واحد. ماذا أخبرتك غرفة انتظاره عن مرضاه؟'),
    ('What "full glass" belief about selling will you set aside?', 'ما الفكرة القديمة عن البيع ("الكأس الممتلئة") التي ستتخلى عنها؟'),
  ],
  'p3s_oi': [
    ('Write your 40-second opening for one product: problem, patient profile, unique solution.', 'اكتب افتتاحيتك ذات الأربعين ثانية لمنتج واحد: المشكلة، نوع المريض، الحل الفريد.'),
    ('Write one effective question you will ask your next doctor.', 'اكتب سؤالاً فعّالاً واحداً ستطرحه على طبيبك القادم.'),
    ('Turn one feature of your product into a benefit for his patient.', 'حوّل ميزة واحدة من منتجك إلى فائدة لمريضه.'),
  ],
  'p3s_cp': [
    ('When did your words and your body say different things in a call? What will you change?', 'متى قالت كلماتك شيئاً وجسدك شيئاً آخر في زيارة؟ ماذا ستغيّر؟'),
    ('Write one empathy sentence that labels a doctor\'s feeling ("It sounds like…").', 'اكتب جملة تعاطف واحدة تسمّي شعور الطبيب ("يبدو أن...").'),
    ('Which negotiation tactic will you try first, and with whom?', 'أيّ تكتيك تفاوضي ستجرّبه أولاً، ومع مَن؟'),
  ],
  'p3s_cc': [
    ('Which objection do you hear most? Which of the five types is it?', 'ما الاعتراض الذي تسمعه أكثر؟ ومن أيّ الأنواع الخمسة هو؟'),
    ('Write your action close for one product: summary, then the question.', 'اكتب إغلاقك العملي لمنتج واحد: التلخيص، ثم السؤال.'),
    ('What will you do differently in your next call?', 'ماذا ستفعل بشكل مختلف في زيارتك القادمة؟'),
  ],
}

SESSIONS = [
  ('3ps-mindset-confidence', 'Selling Mindset & Confidence · عقلية البيع والثقة بالنفس', 'p3s_mc'),
  ('3ps-opening-insights', 'Opening, Questions & Benefits · الافتتاحية والأسئلة والفوائد', 'p3s_oi'),
  ('3ps-communication-persuasion', 'Communication, Persuasion & Ethics · التواصل والإقناع والأخلاقيات', 'p3s_cp'),
  ('3ps-concerns-closing', 'Concerns, Closing & Follow-up · الاعتراضات والإغلاق والمتابعة', 'p3s_cc'),
]

# Sanity checks
ids = [x['id'] for x in Q]
assert len(ids) == len(set(ids)) == 48, len(ids)
for x in Q:
    assert [o['key'] for o in x['options']] == list('abcd') and x['correct'] in 'abcd'
    assert all(o['en'] and o['ar'] for o in x['options']) and x['en'] and x['ar']
    assert len({o['en'] for o in x['options']}) == 4, x['id']
for slug, name, p in SESSIONS:
    assert sum(i.startswith(p) for i in ids) == 12, p
    assert len(OPEN[p]) == 3
print('correct keys:', Counter(x['correct'] for x in Q))

seed = json.dumps(Q, ensure_ascii=False)
assert '$seed$' not in seed

def sql_str(s):
    return "'" + s.replace("'", "''") + "'"

def open_json(p):
    return sql_str(json.dumps([{'en': e, 'ar': a} for e, a in OPEN[p]], ensure_ascii=False)) + '::jsonb'

sess_sql = ',\n'.join(
    "  (%s, %s, array[%s], false, false, %s)" % (
        sql_str(slug), sql_str(name), ', '.join(sql_str(i) for i in ids if i.startswith(p)), open_json(p))
    for slug, name, p in SESSIONS)

sql = f"""-- Post-Training Assessment: 4 quizzes from the 3Ps Selling Skills ENHANCED deck (48 questions)
-- Run AFTER 2026-12-07-insights-feedback.sql (it adds pta_sessions.open_questions).
-- Safe to run twice: existing ids/slugs are skipped.
-- New sessions start CLOSED. Open each one in Admin > Sessions when you want to use it.
-- The questions also go into the bank, so you can add any of them to other quizzes.
-- Generated by sql/build_3ps_quizzes.py; edit that file, not this one.

begin;

insert into public.pta_questions (id, topic, en, ar, options, correct)
select x.id, x.topic, x.en, x.ar, x.options, x.correct
from jsonb_to_recordset($seed${seed}$seed$::jsonb)
  as x(id text, topic text, en text, ar text, options jsonb, correct text)
on conflict (id) do nothing;

insert into public.pta_sessions (slug, name, question_ids, active, is_default, open_questions) values
{sess_sql}
on conflict (slug) do nothing;

commit;

-- Check: new_questions should be 48; each new quiz should show 12
select (select count(*) from public.pta_questions where id like 'p3s\\_%') as new_questions,
       (select string_agg(slug || '=' || cardinality(question_ids), ', ' order by slug)
          from public.pta_sessions where slug like '3ps-%') as new_quizzes;
"""
out = pathlib.Path(__file__).with_name('2026-12-12-3ps-quizzes.sql')
out.write_text(sql, encoding='utf-8')
print('wrote', out)

# ── Trainer copy: docs/3ps-question-bank.md (same questions, answers marked) ──
ROOM = {
  'p3s_mc': [
    'What have you "sold" today outside work: an idea, a feeling, a promise?',
    'Tell us about a deal where only one side won. What happened next time?',
    'Who is the most confident rep you know? Where does his confidence come from?',
    'You have 10 years in the field. Is that 10 years of experience, or 1 year ten times?',
    'Describe one waiting room you visited this week. Which benefit fits those patients?',
  ],
  'p3s_oi': [
    'What is the first sentence you usually say to a doctor? Does it raise his attention?',
    'Which question did a doctor once refuse to answer? Why do you think he refused?',
    'Pick one feature of your product. Who can turn it into a benefit for an elderly patient?',
    'An Analytical and a Driver doctor read the same study. How do you present it to each?',
  ],
  'p3s_cp': [
    'Say "I am sure this will help your patients" twice: once believing it, once not. What changed?',
    'What do you share with your hardest doctor? Where is the common ground?',
    'Gain frame or loss frame: which would you use for your product, and is it honest?',
    'Where is the line between persuasion and manipulation in our work?',
  ],
  'p3s_cc': [
    'What is the objection you hear most? Is it the real one, or does it hide another?',
    'Answer "It is too expensive" once with "but" and once with "and". How does it feel?',
    'Why is silence after the close question so hard? What do you usually do instead?',
    'What will you ask yourself in the car after your next call?',
  ],
}
lines = ['# 3Ps Selling Skills: Question Bank', '',
  'From the enhanced deck (3Ps_Selling_Skills_Enhanced.pptx). Generated by `sql/build_3ps_quizzes.py`; edit that file, not this one.', '',
  'Each quiz has 12 multiple-choice questions in the app (ids `p3s_*`), 3 written reflection questions shown at the end of the quiz, and "Ask the room" prompts for live discussion (not in the app).',
  'All 48 questions are also in the Admin bank, so you can mix them into any quiz.', '']
for slug, name, p in SESSIONS:
    lines += [f'## {name}', '', f'Quiz link: `?s={slug}` (starts closed: open it in Admin > Sessions)', '']
    for n, x in enumerate([x for x in Q if x['id'].startswith(p)], 1):
        lines.append(f"{n}. **{x['en']}**  ")
        lines.append(f"   {x['ar']}  ")
        for o in x['options']:
            mark = ' ✅' if o['key'] == x['correct'] else ''
            lines.append(f"   {o['key']}) {o['en']} / {o['ar']}{mark}  ")
        lines.append('')
    lines += ['**Reflection questions (in the app, end of quiz):**', '']
    lines += [f'- {e} / {a}' for e, a in OPEN[p]] + ['']
    lines += ['**Ask the room (live discussion):**', ''] + [f'- {r}' for r in ROOM[p]] + ['']
doc = pathlib.Path(__file__).parent.parent / 'docs' / '3ps-question-bank.md'
doc.write_text('\n'.join(lines), encoding='utf-8')
print('wrote', doc)
