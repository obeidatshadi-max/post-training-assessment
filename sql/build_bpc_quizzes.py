# Builds sql/2026-12-06c-bpc-quizzes.sql from the BUSINESS PSYCHOLOGY CENTER deck.
# Each question: (id, topic, en, ar, correct_key, correct(en, ar), [3 distractors (en, ar)]).
# Run: python sql/build_bpc_quizzes.py
import json, pathlib

Q = []
def q(qid, topic, en, ar, key, right, wrong):
    opts, w = [], iter(wrong)
    for k in 'abcd':
        e, a = right if k == key else next(w)
        opts.append({'key': k, 'en': e, 'ar': a})
    Q.append({'id': qid, 'topic': topic, 'en': en, 'ar': ar, 'options': opts, 'correct': key})

# ── Quiz 1: 3P Model & Planning ──
T1, T1b = '3P Model', 'Planning & Objectives'
q('bpc_pl01', T1, 'What do the "3Ps" stand for in our selling model?', 'ماذا تعني "3Ps" في نموذج البيع لدينا؟', 'a',
  ('Patient – Physician – Pharmacist', 'المريض – الطبيب – الصيدلي'),
  [('Product – Price – Promotion', 'المنتج – السعر – الترويج'), ('Plan – Perform – Persuade', 'خطط – نفّذ – أقنع'), ('People – Process – Profit', 'الأشخاص – العملية – الربح')])
q('bpc_pl02', T1, 'What is the correct order of the 3Ps cycle?', 'ما الترتيب الصحيح لدورة 3Ps؟', 'b',
  ('Collect → Plan → Execute → Evaluate', 'جمع البيانات ← التخطيط ← التنفيذ ← التقييم'),
  [('Plan → Collect → Execute → Evaluate', 'التخطيط ← جمع البيانات ← التنفيذ ← التقييم'), ('Collect → Execute → Plan → Evaluate', 'جمع البيانات ← التنفيذ ← التخطيط ← التقييم'), ('Execute → Evaluate → Plan → Collect', 'التنفيذ ← التقييم ← التخطيط ← جمع البيانات')])
q('bpc_pl03', T1, 'What happens if one phase of the 3Ps cycle is skipped?', 'ماذا يحدث إذا تم تخطي إحدى مراحل دورة 3Ps؟', 'c',
  ('The whole system breaks down', 'ينهار النظام بأكمله'),
  [('Nothing, the phases are independent', 'لا شيء، المراحل مستقلة عن بعضها'), ('The rep gains time for more calls', 'يكسب المندوب وقتاً لزيارات أكثر'), ('Only the evaluation becomes shorter', 'يصبح التقييم فقط أقصر')])
q('bpc_pl04', T1, 'Our selling model is built on which interaction?', 'على أي تفاعل بُني نموذج البيع لدينا؟', 'd',
  ('The physician–patient interaction', 'التفاعل بين الطبيب والمريض'),
  [('The pharmacist–supplier interaction', 'التفاعل بين الصيدلي والمورّد'), ('The manager–rep coaching session', 'جلسة التوجيه بين المدير والمندوب'), ('The company–distributor negotiation', 'التفاوض بين الشركة والموزّع')])
q('bpc_pl05', T1, 'Which of these is INTERNAL data?', 'أيّ مما يلي يُعد من البيانات الداخلية؟', 'a',
  ('Company priorities and customer classification', 'أولويات الشركة وتصنيف العملاء'),
  [('Physician prescribing habits', 'عادات الطبيب في الوصف'), ('Patient volume and types', 'عدد المرضى وأنواعهم'), ('The competitive landscape', 'المشهد التنافسي')])
q('bpc_pl06', T1b, 'What is a "common agenda" with a high-value customer?', 'ما المقصود بـ"الأجندة المشتركة" مع عميل ذي قيمة عالية؟', 'b',
  ('Shared priorities that meet customer needs and company objectives', 'أولويات مشتركة تلبي احتياجات العميل وأهداف الشركة'),
  [('Focusing mainly on our own sales targets', 'التركيز بشكل أساسي على أهداف مبيعاتنا'), ('Giving the customer every service he asks for', 'تقديم كل خدمة يطلبها العميل'), ('Avoiding topics where our needs differ', 'تجنّب المواضيع التي تختلف فيها احتياجاتنا')])
q('bpc_pl07', T1b, 'On what time basis is a long-term strategic objective set?', 'على أي أساس زمني يُحدَّد الهدف الاستراتيجي طويل المدى؟', 'c',
  ('Yearly', 'سنوي'),
  [('Weekly', 'أسبوعي'), ('Monthly', 'شهري'), ('Daily', 'يومي')])
q('bpc_pl08', T1b, 'What are incremental objectives?', 'ما هي الأهداف المرحلية (التدريجية)؟', 'd',
  ('Quarterly steps toward the long-term objective, each achievable in one call', 'خطوات ربع سنوية نحو الهدف طويل المدى، يمكن تحقيق كل منها في زيارة واحدة'),
  [('Yearly market-share goals for the whole territory', 'أهداف سنوية لحصة السوق في المنطقة كاملة'), ('Targets the manager sets for the whole team', 'أهداف يضعها المدير للفريق بأكمله'), ('Discounts given to the customer step by step', 'خصومات تُعطى للعميل خطوة بخطوة')])
q('bpc_pl09', T1b, 'Which is a SMART objective as taught in the course?', 'أيّ مما يلي هدف SMART كما ورد في الدورة؟', 'a',
  ('Get 2 Rx of product X in indication Y during the next week', 'الحصول على وصفتين من المنتج X في الاستطباب Y خلال الأسبوع القادم'),
  [('Increase sales as much as possible', 'زيادة المبيعات قدر الإمكان'), ('Visit the doctor more often this year', 'زيارة الطبيب أكثر هذا العام'), ('Make the doctor like our product', 'جعل الطبيب يحب منتجنا')])
q('bpc_pl10', T1b, 'For incremental objectives, in which areas should we support the physician?', 'في الأهداف المرحلية، في أي مجالات يجب أن ندعم الطبيب؟', 'b',
  ('Diagnosis, disease management, adherence and patient education', 'التشخيص وإدارة المرض والالتزام بالعلاج وتثقيف المريض'),
  [('Personal gifts and entertainment', 'الهدايا الشخصية والترفيه'), ('Extra discounts only', 'خصومات إضافية فقط'), ('Free samples only', 'عينات مجانية فقط')])

# ── Quiz 2: Social Styles ──
T2 = 'Social Styles'
q('bpc_ss01', T2, 'What are the two behavioral axes used to read a person\'s social style?', 'ما المحوران السلوكيان المستخدمان لقراءة الأسلوب الاجتماعي للشخص؟', 'c',
  ('Assertiveness and Responsiveness', 'الحزم (التوكيد) والاستجابة العاطفية'),
  [('Intelligence and Experience', 'الذكاء والخبرة'), ('Age and Seniority', 'العمر والأقدمية'), ('Speed and Accuracy', 'السرعة والدقة')])
q('bpc_ss02', T2, 'What does Assertiveness measure?', 'ماذا يقيس محور الحزم (التوكيد)؟', 'd',
  ('The drive to control or influence others', 'الرغبة في السيطرة على الآخرين أو التأثير فيهم'),
  [('The tendency to show emotions', 'الميل إلى إظهار المشاعر'), ('The level of product knowledge', 'مستوى المعرفة بالمنتج'), ('The number of years in practice', 'عدد سنوات الممارسة')])
q('bpc_ss03', T2, 'What does Responsiveness measure?', 'ماذا يقيس محور الاستجابة العاطفية؟', 'a',
  ('The tendency to express feelings', 'الميل إلى التعبير عن المشاعر'),
  [('The drive to control others', 'الرغبة في السيطرة على الآخرين'), ('The speed of prescribing', 'سرعة الوصف'), ('Openness to discounts', 'الانفتاح على الخصومات')])
q('bpc_ss04', T2, 'High assertive and low responsive describes which style?', 'الحزم العالي مع الاستجابة العاطفية المنخفضة يصف أي أسلوب؟', 'b',
  ('Driver', 'القيادي (Driver)'),
  [('Amiable', 'الودود (Amiable)'), ('Expressive', 'المعبّر (Expressive)'), ('Analytical', 'التحليلي (Analytical)')])
q('bpc_ss05', T2, 'Low assertive and high responsive describes which style?', 'الحزم المنخفض مع الاستجابة العاطفية العالية يصف أي أسلوب؟', 'c',
  ('Amiable', 'الودود (Amiable)'),
  [('Driver', 'القيادي (Driver)'), ('Analytical', 'التحليلي (Analytical)'), ('Expressive', 'المعبّر (Expressive)')])
q('bpc_ss06', T2, 'A doctor who asks for proofs and third-party data and prescribes on a "wait and see" basis is most likely:', 'الطبيب الذي يطلب الأدلة وبيانات من طرف ثالث ويصف بأسلوب "ننتظر ونرى" هو على الأرجح:', 'd',
  ('Analytical', 'التحليلي (Analytical)'),
  [('Expressive', 'المعبّر (Expressive)'), ('Driver', 'القيادي (Driver)'), ('Amiable', 'الودود (Amiable)')])
q('bpc_ss07', T2, 'A doctor who is sociable, quick to prescribe and needs recognition is most likely:', 'الطبيب الاجتماعي السريع في الوصف والذي يحتاج إلى التقدير هو على الأرجح:', 'a',
  ('Expressive', 'المعبّر (Expressive)'),
  [('Analytical', 'التحليلي (Analytical)'), ('Amiable', 'الودود (Amiable)'), ('Driver', 'القيادي (Driver)')])
q('bpc_ss08', T2, 'What is the best way to influence a Driver?', 'ما أفضل طريقة للتأثير في الشخص القيادي (Driver)؟', 'b',
  ('Be brief and direct, give options and let him decide', 'كن مختصراً ومباشراً، قدّم خيارات واتركه يقرر'),
  [('Give long detailed data step by step', 'قدّم بيانات مطوّلة ومفصّلة خطوة بخطوة'), ('Spend most of the visit on personal talk', 'اقضِ معظم الزيارة في حديث شخصي'), ('Reassure him and go very slowly', 'طمئنه وتقدّم ببطء شديد')])
q('bpc_ss09', T2, 'What is the best way to influence an Analytical customer?', 'ما أفضل طريقة للتأثير في العميل التحليلي (Analytical)؟', 'c',
  ('Be prepared, give proof and leave him time to decide', 'كن مستعداً، قدّم الأدلة واترك له وقتاً ليقرر'),
  [('Push for a decision on the spot', 'اضغط عليه لاتخاذ القرار فوراً'), ('Keep it short with no details', 'اجعل الحديث قصيراً دون تفاصيل'), ('Focus on stories and enthusiasm', 'ركّز على القصص والحماس')])
q('bpc_ss10', T2, 'What is the best way to influence an Amiable customer?', 'ما أفضل طريقة للتأثير في العميل الودود (Amiable)؟', 'd',
  ('Build the relationship, reassure on safety and go slowly', 'ابنِ العلاقة، طمئنه بشأن الأمان وتقدّم ببطء'),
  [('Be direct and leave him to decide alone', 'كن مباشراً واتركه يقرر وحده'), ('Challenge him with strong opinions', 'تحدَّه بآراء قوية'), ('Present all the statistics at once', 'اعرض كل الإحصائيات دفعة واحدة')])

# ── Quiz 3: Call Opening, Questioning & Listening ──
T3, T3b = 'Call Management', 'Communication'
q('bpc_cm01', T3, 'What is the first rule for getting information from a customer?', 'ما القاعدة الأولى للحصول على المعلومات من العميل؟', 'b',
  ('To take information, first give information', 'لكي تأخذ معلومة، أعطِ معلومة أولاً'),
  [('Ask as many questions as possible first', 'اطرح أكبر عدد ممكن من الأسئلة أولاً'), ('Wait until the customer starts talking', 'انتظر حتى يبدأ العميل بالحديث'), ('Present the product before asking anything', 'اعرض المنتج قبل أن تسأل أي شيء')])
q('bpc_cm02', T3, 'Generally, what makes a more effective call opening?', 'بشكل عام، ما الذي يجعل افتتاح الزيارة أكثر فاعلية؟', 'c',
  ('Opening with a declaration instead of a question', 'الافتتاح بعبارة تقريرية بدلاً من سؤال'),
  [('Opening with a yes/no question', 'الافتتاح بسؤال إجابته نعم أو لا'), ('Opening with the product name and price', 'الافتتاح باسم المنتج وسعره'), ('Opening with the company history', 'الافتتاح بتاريخ الشركة')])
q('bpc_cm03', T3, 'Which of these is an effective introduction?', 'أيّ مما يلي افتتاحية فعّالة؟', 'd',
  ('"Doctor, last time you mentioned a concern about…"', '"دكتور، في المرة الماضية ذكرتَ قلقاً بشأن..."'),
  [('"Today I want to talk to you about [product]"', '"اليوم أريد أن أحدثك عن [المنتج]"'), ('"I just want to remind you why you should prescribe [product]"', '"أريد فقط أن أذكّرك لماذا يجب أن تصف [المنتج]"'), ('"Do you see patients with health insurance?"', '"هل تستقبل مرضى لديهم تأمين صحي؟"')])
q('bpc_cm04', T3, 'Effective openings are guided by:', 'الافتتاحيات الفعّالة تُبنى على:', 'a',
  ('Pre-call strategic planning tied to the call objective', 'التخطيط الاستراتيجي قبل الزيارة والمرتبط بهدفها'),
  [('Improvisation in front of the doctor', 'الارتجال أمام الطبيب'), ('The product brochure only', 'النشرة الترويجية للمنتج فقط'), ('One standard script for every doctor', 'نص موحّد لكل الأطباء')])
q('bpc_cm05', T3, 'How do you transition from rapport to the business dialogue?', 'كيف تنتقل من حديث بناء العلاقة إلى الحوار المهني؟', 'b',
  ('Refer to the previous conversation and state the desired outcome of the call', 'أشِر إلى الحديث السابق ووضّح النتيجة المرجوّة من الزيارة'),
  [('Jump straight to the price', 'انتقل مباشرة إلى السعر'), ('Present all product features at once', 'اعرض كل مزايا المنتج دفعة واحدة'), ('Leave the brochure and end the visit', 'اترك النشرة وأنهِ الزيارة')])
q('bpc_cm06', T3b, 'Open-ended questions usually start with:', 'الأسئلة المفتوحة تبدأ عادةً بـ:', 'c',
  ('What, Why, How, When, Where', 'ماذا، لماذا، كيف، متى، أين'),
  [('Do, Is, Are', 'هل (Do / Is / Are)'), ('Can, Will, Should', 'هل يمكن، هل ستفعل، هل يجب'), ('Have, Has, Did', 'هل سبق، هل قمت')])
q('bpc_cm07', T3b, 'When should you use a close-ended question?', 'متى تستخدم السؤال المغلق؟', 'd',
  ('To get a precise, quick answer or decision', 'للحصول على إجابة أو قرار دقيق وسريع'),
  [('To explore the customer\'s needs in depth', 'لاستكشاف احتياجات العميل بعمق'), ('To let the customer tell his story', 'لترك العميل يروي قصته'), ('To build an emotional connection', 'لبناء رابط عاطفي')])
q('bpc_cm08', T3b, 'When paraphrasing, what should you focus on?', 'عند إعادة الصياغة، على ماذا يجب أن تركّز؟', 'a',
  ('The content of the statement, not its emotional elements', 'مضمون العبارة وليس عناصرها العاطفية'),
  [('The emotional elements only', 'العناصر العاطفية فقط'), ('Repeating the exact same words', 'تكرار الكلمات نفسها حرفياً'), ('Adding your own opinion', 'إضافة رأيك الشخصي')])
q('bpc_cm09', T3b, 'What is a good summary of what the customer said?', 'ما هو التلخيص الجيد لكلام العميل؟', 'b',
  ('A short version in order of importance, using many of his words', 'نسخة مختصرة مرتبة حسب الأهمية باستخدام كثير من كلماته'),
  [('A new argument for the product', 'حجة جديدة لصالح المنتج'), ('A list of the rep\'s key messages', 'قائمة بالرسائل الرئيسية للمندوب'), ('A polite way to change the topic', 'طريقة مهذبة لتغيير الموضوع')])
q('bpc_cm10', T3b, '"Never make a statement when you could ask a question." Why ask?', '"لا تقدّم عبارة حين يمكنك طرح سؤال". لماذا نسأل؟', 'c',
  ('To uncover needs and decision criteria and keep the customer engaged', 'لكشف الاحتياجات ومعايير القرار وإبقاء العميل متفاعلاً'),
  [('To fill time during the visit', 'لملء الوقت أثناء الزيارة'), ('To avoid presenting the product', 'لتجنّب عرض المنتج'), ('To test the customer\'s knowledge', 'لاختبار معلومات العميل')])

# ── Quiz 4: Objection Handling & Closing ──
T4, T4b = 'Objection Handling', 'Closing & Commitment'
q('bpc_oc01', T4, 'What does the CLEAR model stand for?', 'إلامَ يرمز نموذج CLEAR؟', 'd',
  ('Clarify, Listen, Empathize, Answer, Recheck', 'وضّح، استمع، تعاطف، أجب، تحقّق مجدداً'),
  [('Collect, Learn, Explain, Agree, Repeat', 'اجمع، تعلّم، اشرح، وافق، كرّر'), ('Confirm, Lead, Engage, Ask, Respond', 'أكّد، قُد، أشرِك، اسأل، استجب'), ('Clarify, Lead, Explain, Argue, Resolve', 'وضّح، قُد، اشرح، جادل، احسم')])
q('bpc_oc02', T4, 'What does the "Recheck" step mean?', 'ماذا تعني خطوة "التحقق مجدداً"؟', 'a',
  ('Make sure the doctor\'s concern has been handled', 'التأكد من أن قلق الطبيب قد عولج'),
  [('Present the product features again', 'عرض مزايا المنتج مرة أخرى'), ('Check the stock of samples', 'التحقق من مخزون العينات'), ('Repeat the price clearly', 'تكرار السعر بوضوح')])
q('bpc_oc03', T4, 'The customer does not know the true facts (misunderstanding). How do you respond?', 'العميل لا يعرف الحقائق الصحيحة (سوء فهم). كيف تتعامل؟', 'b',
  ('Explain and clarify', 'اشرح ووضّح'),
  [('Offer a discount', 'قدّم خصماً'), ('Ignore it and move on', 'تجاهله وانتقل لموضوع آخر'), ('End the visit politely', 'أنهِ الزيارة بلباقة')])
q('bpc_oc04', T4, 'The customer doubts your claims (skepticism). How do you respond?', 'العميل يشكّك في ادعاءاتك. كيف تتعامل؟', 'c',
  ('Provide proof and third-party support', 'قدّم الدليل ودعماً من طرف ثالث'),
  [('Repeat the claim more firmly', 'كرّر الادعاء بحزم أكبر'), ('Change the topic', 'غيّر الموضوع'), ('Agree with him and move on', 'وافقه وانتقل')])
q('bpc_oc05', T4, 'In the "Answer" step, what should you use?', 'في خطوة "الإجابة"، ماذا يجب أن تستخدم؟', 'd',
  ('Feature-benefit, clinical studies, guidelines and third-party references', 'الميزة والفائدة والدراسات السريرية والإرشادات ومراجع الطرف الثالث'),
  [('Your personal opinion', 'رأيك الشخصي'), ('Criticism of the competitor', 'انتقاد المنافس'), ('Promises of gifts', 'وعود بالهدايا')])
q('bpc_oc06', T4, 'The doctor says "It is too expensive!" What do you do first?', 'يقول الطبيب: "إنه غالٍ جداً!" ماذا تفعل أولاً؟', 'a',
  ('Ask what he is comparing it with', 'اسأله: مع ماذا تقارنه؟'),
  [('Offer a discount immediately', 'قدّم خصماً فوراً'), ('Defend the price strongly', 'دافع عن السعر بقوة'), ('Agree and move to another product', 'وافقه وانتقل إلى منتج آخر')])
q('bpc_oc07', T4, 'What does "slicing" the price mean?', 'ماذا يعني "تجزئة" السعر؟', 'b',
  ('Showing the cost per day, e.g. "only $1 a day"', 'عرض التكلفة اليومية، مثل "دولار واحد فقط في اليوم"'),
  [('Cutting the price in half', 'تخفيض السعر إلى النصف'), ('Splitting the order into two', 'تقسيم الطلبية إلى قسمين'), ('Removing a feature to lower the cost', 'إزالة ميزة لخفض التكلفة')])
q('bpc_oc08', T4b, 'Which of these is a question for gaining AGREEMENT (not commitment)?', 'أيّ مما يلي سؤال لكسب الموافقة (وليس الالتزام)؟', 'c',
  ('"Do you have any questions or concerns about the data we discussed?"', '"هل لديك أي أسئلة أو مخاوف حول البيانات التي ناقشناها؟"'),
  [('"Will you start your next patient on 20 mg?"', '"هل ستبدأ مريضك القادم بجرعة 20 ملغ؟"'), ('"Which dose will you use for the next patient?"', '"ما الجرعة التي ستستخدمها للمريض القادم؟"'), ('"Will you prescribe it for your first two cases?"', '"هل ستصفه لأول حالتين لديك؟"')])
q('bpc_oc09', T4b, 'When is the best moment to ask for commitment?', 'ما أفضل لحظة لطلب الالتزام؟', 'd',
  ('After covering the needs with benefits and resolving the concerns', 'بعد تغطية الاحتياجات بالفوائد وحل المخاوف'),
  [('At the very start of the call', 'في بداية الزيارة مباشرة'), ('Before asking any question', 'قبل طرح أي سؤال'), ('Only when the doctor asks for it', 'فقط عندما يطلب الطبيب ذلك')])
q('bpc_oc10', T4b, 'Doctor: "Is it available in the pharmacy?" Which answer uses a linked-question close?', 'الطبيب: "هل هو متوفر في الصيدلية؟" أي إجابة تستخدم أسلوب الإغلاق بالسؤال المرتبط؟', 'a',
  ('"Yes doctor, do you prefer to prescribe 10 or 20 mg?"', '"نعم دكتور، هل تفضّل وصف 10 أم 20 ملغ؟"'),
  [('"Yes, it is available everywhere."', '"نعم، إنه متوفر في كل مكان."'), ('"Yes. Shall I leave you some samples?"', '"نعم. هل أترك لك بعض العينات؟"'), ('"Let me check and come back next week."', '"دعني أتحقق وأعود الأسبوع القادم."')])

# ── Quiz 5: Sales Psychology & Negotiation ──
T5 = 'Sales Psychology'
q('bpc_ps01', T5, 'A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much is the ball?', 'مضرب وكرة سعرهما معاً 1.10 دولار. المضرب أغلى من الكرة بدولار واحد. كم سعر الكرة؟', 'b',
  ('5 cents', '5 سنتات'),
  [('10 cents', '10 سنتات'), ('15 cents', '15 سنتاً'), ('1 dollar', 'دولار واحد')])
q('bpc_ps02', T5, 'What does the bat-and-ball puzzle show?', 'ماذا يُظهر لغز المضرب والكرة؟', 'c',
  ('The fast brain (System 1) gives quick but often wrong answers', 'العقل السريع (النظام 1) يعطي إجابات سريعة لكنها غالباً خاطئة'),
  [('Most people are bad at mathematics', 'معظم الناس ضعفاء في الرياضيات'), ('The slow brain always makes our decisions', 'العقل البطيء يتخذ قراراتنا دائماً'), ('People decide only by logic', 'الناس يقررون بالمنطق فقط')])
q('bpc_ps03', T5, 'What does Prospect Theory say about decisions under uncertainty?', 'ماذا تقول نظرية الاحتمالات (Prospect Theory) عن القرارات في ظل عدم اليقين؟', 'd',
  ('People are influenced by biases and do not decide purely rationally', 'الناس يتأثرون بالتحيزات ولا يقررون بعقلانية بحتة'),
  [('People always choose the highest expected value', 'الناس يختارون دائماً القيمة المتوقعة الأعلى'), ('People decide only on price', 'الناس يقررون بناءً على السعر فقط'), ('People ignore possible losses', 'الناس يتجاهلون الخسائر المحتملة')])
q('bpc_ps04', T5, 'What is loss aversion?', 'ما هو النفور من الخسارة؟', 'a',
  ('Avoiding a loss motivates people more than an equal gain', 'تجنّب الخسارة يحفّز الناس أكثر من مكسب مساوٍ لها'),
  [('People value gains and losses equally', 'الناس يقيّمون المكاسب والخسائر بالتساوي'), ('People ignore small losses', 'الناس يتجاهلون الخسائر الصغيرة'), ('People always buy the cheapest option', 'الناس يشترون دائماً الخيار الأرخص')])
q('bpc_ps05', T5, 'The doctor says "I am worried about side effects." Which reply is mirroring?', 'يقول الطبيب: "أنا قلق بشأن الآثار الجانبية". أي رد يمثّل أسلوب المرآة (Mirroring)؟', 'b',
  ('"Side effects?"', '"الآثار الجانبية؟"'),
  [('"Our product is very safe."', '"منتجنا آمن جداً."'), ('"All drugs have side effects."', '"كل الأدوية لها آثار جانبية."'), ('"Let me show you the price."', '"دعني أريك السعر."')])
q('bpc_ps06', T5, 'Calibrated questions should start with:', 'الأسئلة المعايَرة (Calibrated) يجب أن تبدأ بـ:', 'c',
  ('What or How', 'ماذا أو كيف'),
  [('Why', 'لماذا'), ('Do or Is', 'هل'), ('Can you', 'هل يمكنك')])
q('bpc_ps07', T5, 'Why ask a question that invites "No", such as "Is this a bad time to talk?"', 'لماذا نطرح سؤالاً يدعو إلى "لا"، مثل "هل هذا وقت غير مناسب للحديث؟"', 'd',
  ('"No" makes the customer feel safe and in control', '"لا" تجعل العميل يشعر بالأمان وبأنه مسيطر'),
  [('It ends the visit faster', 'لأنها تُنهي الزيارة أسرع'), ('It shows the rep is not interested', 'لأنها تُظهر أن المندوب غير مهتم'), ('It forces a "yes" later', 'لأنها تُجبره على قول "نعم" لاحقاً')])
q('bpc_ps08', T5, 'What is an accusation audit?', 'ما هو "تدقيق الاتهامات" (Accusation Audit)؟', 'a',
  ('Saying the customer\'s likely objections before he does', 'ذكر اعتراضات العميل المحتملة قبل أن يذكرها هو'),
  [('Blaming the competitor for problems', 'لوم المنافس على المشكلات'), ('Pointing out the customer\'s bias', 'الإشارة إلى تحيّز العميل'), ('Listing all the product\'s weaknesses', 'سرد كل نقاط ضعف المنتج')])
q('bpc_ps09', T5, 'Why use odd numbers, e.g. "average movement is 37–43 packs a month"?', 'لماذا نستخدم أرقاماً غير مدوّرة، مثل "متوسط الحركة 37–43 عبوة شهرياً"؟', 'b',
  ('They signal data-backed planning and build trust', 'لأنها توحي بتخطيط مبني على البيانات وتبني الثقة'),
  [('They confuse the customer', 'لأنها تربك العميل'), ('They make the price look higher', 'لأنها تجعل السعر يبدو أعلى'), ('They are easier to remember', 'لأنها أسهل في التذكّر')])
q('bpc_ps10', T5, 'Which phrase is used for labeling the customer\'s emotions?', 'أي عبارة تُستخدم لتسمية مشاعر العميل (Labeling)؟', 'c',
  ('"It sounds like slow turnover worries you."', '"يبدو أن بطء الدوران يقلقك."'),
  [('"You are wrong because…"', '"أنت مخطئ لأن..."'), ('"Trust me on this."', '"ثق بي في هذا."'), ('"Honestly, everyone buys it."', '"بصراحة، الجميع يشتريه."')])

SESSIONS = [
  ('3p-model-planning', '3P Model & Planning · نموذج 3P والتخطيط', 'bpc_pl'),
  ('social-styles', 'Social Styles · الأنماط الاجتماعية', 'bpc_ss'),
  ('call-opening-questioning', 'Call Opening & Questioning · افتتاح الزيارة وطرح الأسئلة', 'bpc_cm'),
  ('objections-closing', 'Objections & Closing · الاعتراضات والإغلاق', 'bpc_oc'),
  ('sales-psychology', 'Sales Psychology & Negotiation · علم نفس البيع والتفاوض', 'bpc_ps'),
]

# Sanity checks
ids = [x['id'] for x in Q]
assert len(ids) == len(set(ids)) == 50
for x in Q:
    assert [o['key'] for o in x['options']] == list('abcd') and x['correct'] in 'abcd'
    assert all(o['en'] and o['ar'] for o in x['options']) and x['en'] and x['ar']
from collections import Counter
print('correct keys:', Counter(x['correct'] for x in Q))

seed = json.dumps(Q, ensure_ascii=False)
assert '$seed$' not in seed
sess_sql = ',\n'.join(
    "  ('%s', '%s', array[%s], false, false)" % (slug, name, ', '.join("'%s'" % i for i in ids if i.startswith(p)))
    for slug, name, p in SESSIONS)

sql = f"""-- Post-Training Assessment: 5 extra quizzes from the BUSINESS PSYCHOLOGY CENTER deck (50 questions)
-- Run AFTER RUN-THIS-combined.sql. Safe to run twice: existing ids/slugs are skipped.
-- New sessions start CLOSED. Open each one in Admin > Sessions when you want to use it.
-- Generated by sql/build_bpc_quizzes.py; edit that file, not this one.

begin;

insert into public.pta_questions (id, topic, en, ar, options, correct)
select x.id, x.topic, x.en, x.ar, x.options, x.correct
from jsonb_to_recordset($seed${seed}$seed$::jsonb)
  as x(id text, topic text, en text, ar text, options jsonb, correct text)
on conflict (id) do nothing;

insert into public.pta_sessions (slug, name, question_ids, active, is_default) values
{sess_sql}
on conflict (slug) do nothing;

commit;

-- Check: bank_total should be 62 (12 + 50); each new quiz should show 10
select (select count(*) from public.pta_questions) as bank_total,
       (select string_agg(slug || '=' || cardinality(question_ids), ', ' order by created_at)
          from public.pta_sessions where not is_default) as new_quizzes;
"""
out = pathlib.Path(__file__).with_name('2026-12-06c-bpc-quizzes.sql')
out.write_text(sql, encoding='utf-8')
print('wrote', out)
