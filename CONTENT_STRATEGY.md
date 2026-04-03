# Content Strategy — Russian Viral Attention Account

## Account Positioning

A Russian-language broad-attention Threads account that feels like a real person:
- slightly annoyed by modern life
- notices weird social patterns others ignore
- phrases things in ways that make people stop and comment
- occasionally references useful links in bio (VPN / crypto cards) — subtly, not advertisingly

This is **not** a niche account. It is **not** a brand. It is **not** an ad account.
It looks like an interesting opinionated person whose profile is worth visiting.

The funnel: **POST → profile visit → BIO LINK → VPN/crypto card referral**

---

## Bio Ideas (Russian)

- `интернет без ограничений | платить где хочешь | ссылка ↓`
- `наблюдаю. иногда полезное в закрепе`
- `говорю что думаю. иногда полезные штуки в bio`
- `замечаю раздражающее. закреп для тех кому актуально ↓`
- `живу онлайн. нормальный интернет и карты — в профиле`

---

## Pinned Post / Bio Link Strategy

- Pinned post should not look like an ad
- Something like: *"собрал всё что реально использую для нормальной жизни онлайн — ссылки в профиле"*
- Bio link points to VPN / crypto cards referral page
- The link should feel like a recommendation from a real person, not a promo

---

## CTA Philosophy

**80% of posts: zero CTA.** Pure engagement. The account grows on content alone.

**15%: soft curiosity nudge.** A closing line that makes people visit the profile:
- `ссылка в профиле если понимаешь о чём я`
- `есть кое-что в закрепе для тех кому это актуально`
- `закреп в профиле`

**5%: soft thematic mention.** Loosely connects the post topic to VPN/access/payments and nudges profile:
- VPN: mention of blocked apps, limited access, normal internet abroad
- Cards: mention of payment friction, cards not working, inaccessible services

**Never:** direct affiliate links in posts, "buy now" language, robotic promo copy.

---

## Topic Buckets

| Bucket | What it covers |
|--------|----------------|
| `bytovye-spory` | Domestic annoyances, rude habits, everyday friction |
| `otnosheniya` | Relationship miscommunication, dating friction |
| `dengi-i-realnost` | Price shock, subscriptions, inflation reality |
| `privychki-razdrazhiteli` | Social habits that annoy everyone |
| `internet-i-cifra` | Websites, apps, digital life absurdities |
| `rabochie-realii` | Work/office frustrations |
| `socialnye-nablyudeniya` | Double standards, social hypocrisy |
| `goroda-i-pereezd` | Relocation, city comparisons, cultural shock |
| `gendernye-nablyudeniya` | Gender/dating observations (edgy but grounded) |
| `absurdy-sovremennosti` | Modern absurdities and bureaucratic nonsense |
| `unpopular-opinions` | Contrarian takes that feel true |
| `dry-humor` | Deadpan everyday situations |
| `vce-delayt-no-besit` | "Everyone does it but it's still annoying" — голосовые, тележки, очереди |
| `pochemu-eto-norma` | "Why is this considered normal?" — сверхурочные, опоздания, просить повышение |
| `mikro-nablyudeniya` | Micro-observations: behavior in lifts, how people look at phones, voice with bosses |
| `socialnye-strannosti` | Social weirdness: why we apologize for legitimate questions, laughing at bad jokes |
| `dostup-i-ogranicheniya` | Blocked apps, regional restrictions, internet access (VPN angle) |
| `karty-i-platezhi` | Card payment failures, inaccessible foreign services (cards angle) |

---

## Hook Intent Taxonomy

| Intent | Description |
|--------|-------------|
| `ragebait` | Specific situation that genuinely irritates people |
| `contrarian_take` | Against the consensus — genuinely defensible |
| `annoying_truth` | Everyone knows it, nobody says it |
| `uncomfortable_observation` | Makes you wince or pause |
| `petty_observation` | Small but perfectly precise micro-complaint |
| `internet_truth` | Something real about digital/online life |
| `cultural_comparison` | Two countries, two very different norms |
| `absurd_but_true` | Sounds absurd, impossible to disagree |
| `dry_joke` | One dry, slightly bitter observation. Never explain it. |
| `social_friction` | Social tension, double standards, hypocrisy everyone recognizes |
| `blocked_access_frustration` | Blocked apps, restricted internet, regional walls |
| `everyone_pretends` | "Everyone acts like X but actually Y" |

---

## Post Modes

Each post is randomly assigned a structure mode that shapes how it ends:

| Mode | Weight | Behaviour |
|------|--------|-----------|
| `default` | 55% | Standard post, no forced structure |
| `question` | 25% | Ends with a natural question ("или это только у меня?" / "вы тоже это замечали?") |
| `story` | 15% | Micro-story: situation → twist/surprise → short conclusion |
| `question_story` | 5% | Micro-story + natural question at the end |

~45% of scheduled posts will include either a question, a story structure, or both. This drives comments without forcing it on every post.

**There is no Telegram command to force a specific post mode.** Mode is always picked randomly.

To change the distribution, edit `POST_MODE_POLICY` in `src/config/constants.ts`:

```typescript
export const POST_MODE_POLICY: Record<PostMode, number> = {
  default: 0.55,
  question: 0.25,
  story: 0.15,
  question_story: 0.05,
};
```

Weights must sum to `1.0`. Set a weight to `0` to disable a mode entirely (e.g. `story: 0` if you never want story format).

---

## Quality Filter Logic

Reject and regenerate if:
- First sentence contains a generic AI opener (`знаете что`, `многие из нас`, `хочу поделиться`, etc.)
- Post body contains advice/self-help AI patterns (`следует отметить`, `вы должны`, `рекомендую вам`, etc.)
- Post body contains LinkedIn-style performance phrases (`рад поделиться`, `горжусь тем`, `урок который я`, etc.)
- Last sentence is a hollow motivational ending (`всё получится`, `будьте собой`, etc.)
- Post has more than 4 newlines (too blog-post-like, too long)
- Post is in the BANNED_PHRASES list

Accept if: none of the above are triggered. No minimum term requirement — the model handles content quality via prompt.

---

## Viral Mechanics (STEPPS)

Every generated post is prompted to use 2–3 of these principles:

- **Trigger** — tied to a real everyday situation the reader instantly recognizes
- **Emotion** — genuine anger / жиза / surprise / irritation — not empty affect
- **Social Currency** — the post makes the reader feel smarter or more perceptive than those who "don't notice"
- **Public Pattern** — describes behaviour everyone has observed around them
- **Open Loop** — creates unresolved tension or a question that pulls readers into comments

Additionally, the prompt enforces a "read till end" structure: strong opening → slight escalation → twist/contradiction/unresolved ending.

---

## Telegram Commands

```
/generate                   — random topic + random hook + random post mode
/generate vpn               — VPN/blocked access angle, vpn_mention CTA forced
/generate vpn_access        — VPN/privacy/travel angle, vpn_mention CTA forced
/generate vpn_blocked <x>   — blocked service topic, vpn_mention CTA forced
/generate cards             — payment frustration angle, cards_mention CTA forced
/generate cards_access      — cross-border payments angle, cards_mention CTA forced
/generate cards_blocked <x> — specific payment topic, cards_mention CTA forced
/generate <custom text>     — custom angle, random hook, random post mode
/approve                    — publish pending draft
/reject                     — discard pending draft
/post_now                   — generate and publish immediately
/pause / /resume            — scheduler control
/status                     — current state + recent posts
```

---

## 30 Sample Post Ideas

1. Телефон садится до 1% в момент когда это хуже всего
2. Пишут "можешь поговорить?" и ждут ответа — пиши сразу вопрос
3. Instagram заблокирован, а объяснить бабушке почему — отдельный квест
4. Подписки "всего по 299" — посчитай сколько их у тебя
5. Встреча которая могла быть сообщением в чате
6. "Как хочешь" никогда не означает как хочешь
7. Публичный Wi-Fi в кафе: работает только для одобренных сайтов
8. Visa принимается везде — кроме именно тех мест где нужна
9. Сосед сверлит в воскресенье в 8 утра и ему норм
10. Человек слушает тебя но смотрит в телефон
11. Переехал в другую страну — начало бесить другое, не то же самое
12. Открыть нужный сайт: "недоступно в вашем регионе"
13. Три справки ради одной справки — классика
14. Стоишь у лифта и никто не двигается
15. В аэропорту вода стоит как обед в нормальном ресторане
16. "Срочно нужно" — задача которая ждала три месяца
17. Корпоративное "конечно" не означает согласие
18. Оплатить иностранный сервис российской картой: квест
19. Открытые офисы придумали люди которые там не работают
20. "Не злюсь" — сказано тоном от которого хочется уйти
21. Лечь спать в 11, проснуться с телефоном в руках
22. Купить подписку и обнаружить что половины контента нет — регион
23. Написать длинное сообщение, удалить, написать "ок"
24. Инфляция которой нет, но продукты дороже в два раза
25. Двойные стандарты которые все видят и никто не называет
26. "Я просто честный" — предисловие к грубости
27. Снять наличные в банкомате за границей — ещё один квест
28. Открытый офис и коллега с рыбой на обед
29. Дедлайн сдвинули и делают вид что так и было
30. "Расскажи о себе" на свидании означает "слушай меня два часа"

---

## 15 Fully Written Example Posts (Russian)

**1.**
Человек пишет "можешь поговорить?" и ждёт ответа.
Просто напиши вопрос сразу. Я не знаю могу ли я "поговорить" пока не знаю о чём.

**2.**
Instagram заблокирован уже два года.
Объяснить маме почему он не открывается — это отдельная работа на полчаса.

**3.**
"Как хочешь" — это не разрешение делать как хочешь.
Это проверка, поймёшь ли ты сам что нужно сделать.

**4.**
Visa "принимается везде" — кроме именно того сайта где мне нужно оплатить подписку.

**5.**
Сосед начинает сверлить в 8 утра в воскресенье.
И не потому что ему срочно. Просто он так живёт.

**6.**
Три подписки по 199, две по 299, одна по 599.
Всё это "небольшие расходы". Посчитай в год.

**7.**
Открыл нужный сайт — "контент недоступен в вашем регионе".
Нормальный интернет это оказывается роскошь. Ссылка в профиле если понимаешь о чём я.

**8.**
Встреча длилась 40 минут.
Итог можно было написать в одном сообщении.

**9.**
"Срочно нужен отчёт" — задача которая лежала три месяца.
Сегодня вдруг к вечеру.

**10.**
Корпоративное "конечно, без проблем" — это не согласие.
Это вежливый способ сказать что тебя услышали но ничего не произойдёт.

**11.**
Переехал. Думал что раздражители останутся там.
Оказалось они едут с тобой, просто в другой упаковке.

**12.**
Все говорят что хотят честности.
Мало кто имеет в виду честность о себе.

**13.**
Купить воды в аэропорту: 250 рублей за пол-литра.
Голод и жажда — маркетинговая стратегия терминала.

**14.**
Попытаться оплатить зарубежный сервис обычной картой в 2025 году — это приключение.
Карта не та, банк не тот, система не та. Решение есть — в профиле.

**15.**
"Сильный и молчаливый" чаще всего означает что человек просто не умеет говорить о том что чувствует.
Это не характер. Это навык которого нет.

---

## Soft VPN/Cards Mention Examples (non-ad tone)

### VPN angle (soft):
- *"Открыл нужный сайт — недоступно в регионе. Это уже просто норма жизни. Ссылка в профиле если надоело."*
- *"За границей интернет просто работает. Всё открывается. Это странно ощущается поначалу. Есть решение в закрепе."*
- *"Instagram заблокирован. WhatsApp лагает. Публичный Wi-Fi режет трафик. Ссылка в профиле для тех кому актуально."*

### Cards angle (soft):
- *"Попробовал оплатить подписку — карта не прошла. Обходной путь нашёл, в профиле если нужно."*
- *"Visa принимается везде кроме нужных мест. Надоело объяснять иностранным сайтам что я нормальный платёжеспособный человек. Решение есть, закреп в профиле."*
- *"Международные платежи в 2025 году — квест. Но решаемый. Ссылка в профиле."*

---

## What Posts Should Feel Like

The best posts should feel like:
- **"finally someone said it"** — relieved agreement
- **"this is so annoying / ugh true"** — instant recognition
- **"this is going to start a fight"** — provocative but grounded
- **"okay that's actually funny"** — dry, unexpected
- **"wait that's exactly my life"** — hyper-relatable

Desired qualities: scroll-stopping first line, emotional recognizability, compact, quotable, commentable.

Avoid: advice-column tone, formal structure, lists, corporate phrasing, long explanations, AI voice.
