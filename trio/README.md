# Trio 1.8 · Mac

## English quick start

Click **EN** beside the Trio logo to switch the interface, Mac menus and language used for future model replies. Click **TR** to switch back. Trio remembers this preference on this Mac. Existing chat text and notes keep their original wording.

Open **Connections** to check sign-ins and review each provider’s extra spending settings before confirming them for this app session. Trio uses the subscription clients. **Try demo** runs a local example without contacting a model or writing to your project.

- **Ask** sends a question to one chosen agent by default. Choose **Ask all three** to compare answers. Attach a folder for project questions. Trio picks the files to send by searching names and contents on this Mac. Turkish questions also match common English code terms. You can ask follow-ups or turn an excerpt into a plan.
- **Review website** opens a public page in a temporary Chrome session. Check the text and desktop and mobile captures before relying on the review. Claude and Codex receive screenshots and page data. Grok receives text and layout data. Enable **Compare with my project** to include relevant project files and memory.
- **Project memory** lets you edit, pin or remove notes shared by the three agents for this folder. You can also disable automatic saving or memory use. Changes affect the next request. General chat and website-only reviews stay separate.
- **Plan** requires a project folder. Open **Lead** to choose a connected leader and set a task count from 1 to 12, or let the leader decide. Connect the leader, assigned agents and final reviewer. The leader can take tasks. Trio suggests a reviewer without assigned edits whenever possible.

### Added after 1.8

- **Auto** is the default in the menu beside **Send**, which replaces the three tabs. Your chosen agent answers, proposes a plan for file changes, or asks when unsure, all in the same request. Choose **Ask**, **Review website** or **Plan** to set it yourself. Follow-ups have the same menu.
- Correct a wrong choice with **Turn into plan** or **Just answer**. This uses another request. Plans need an attached project. Plans and file writes always need your approval.
- Agents can ask multiple-choice questions in single-agent chats. The card shows the suggested option and why. **You decide** leaves it to the agent.
- **Decisions made for you** lists choices agents report making without asking. Use **Change** to request a new plan. The list may be incomplete.

### What changed in 1.8

- **Merge and recheck locally** updates a reviewed draft with compatible edits from disk. Choose a check to run offline in a temporary copy. This costs zero model requests and works at the request cap. A conflict or changed rename or deletion leaves the original draft intact. Use **Request changes** to resolve it. Review the diff and any failed checks before **Apply changes**. Undo restores the version on disk at merge time.
- The previous AI review is labeled **Review before merge**. For an updated assessment, choose **Request AI review** and pick a reviewer. This skips planning and worker tasks. If the review stops, **Return to local result** keeps the merged draft available.
- **Ask all three** shuffles replies and sends the question and lettered answers to the comparing agent. Trio hides the author fields and masks common provider names in the comparison copy. Writing style can still give clues. The result reveals each original answer and its author. Use **Get second opinion** on the latest comparison for a separate assessment from a different agent. It sees the same labeled answers without the first verdict. This costs one extra subscription request under normal conditions.
- New three-agent chats start at 24 requests, enough for six standard comparisons. A new question needs room for all four requests. Extra reads, repairs and second opinions also count. Single-agent chats start at 14. Existing sessions retain their limits.
- Each subscription step gets at most one automatic repair for malformed JSON, a reply blocked by the secret filter or a text mismatch. Trio sends a brief reason and the original context. It discards rejected output and rechecks the replacement. Quota errors, unauthorized edits and direct API calls never trigger automatic repair.
- The task picker and model validation now use the same subscription model list.

### What changed in 1.7.2

**Before sending a request**, Trio checks saved file contents, both sides of draft and conflict changes, and the earlier messages it will reuse. If a file may contain a secret, Trio skips it when optional. If a task needs it, or the saved instructions or changes look sensitive, Trio stops before contacting the agent. Check the file and replan, or start a new session with clean inputs. Opening an old session leaves its saved contents intact.

**Code examples** in questions and Markdown can include identifiers such as `oauth2Token` and `sha256Digest`. Trio still checks literal assignments in shell scripts and configuration files. The form label exception is limited to form fields and recognized schema and translation contexts.

### Highlights from 1.7.1

**Ask all three** works in Ask and Review website. The three signed-in agents respond independently. The selected agent makes a fourth request to compare their replies. Expand the individual answers and check the original evidence. Each follow-up repeats this process. Extra file reads count separately. New single-agent chats start with 14 requests and three-agent chats with 24. At the limit you can approve six more. This mode uses subscriptions only. On failure, resume just the missing work, or compare two completed answers. Adding instructions on resume requests fresh answers from all three.

**Search all** beside History opens all local sessions, 50 at a time. Search by project or initial message. Turkish searches such as `istanbul` and `ışık` match `İstanbul` and `IŞIK` in either language. Deleting an entry also removes its local snapshots, undo data and automatic notes. Project files, edited notes, pinned notes and usage records are preserved.

**Plan and review** lets you choose a reviewer separately. Each task has optional subscription model and effort controls. Defaults use the signed-in client. Model availability varies by plan. Switching the assigned agent resets its model options. Input and output counts appear with ↓ and ↑ when reported. API requests always use the fixed model shown at approval. The default API effort is medium and the output cap is 32,768 tokens including reasoning. Incomplete replies can still consume credits.

**Draft recovery** reloads current files on Replan, merges non-overlapping edits and retains conflicting proposals for inspection. Assign a conflicting file to a task to reconcile the versions, or choose **Keep disk version** to drop that proposal. If a file leaves the approved scope, keep its disk version. Your current project stays unchanged until Apply. Approve each new plan. The next plan receives the earlier review. **Fix these issues** starts a focused revision. Check the failed output before choosing to share it with the team for that round. The previous local check is selected again for the next approval.

**File handling** supports up to 20 editable paths totalling 180 KB per task. Split larger tasks. Unsupported or private paths are removed from generated plans and flagged. Text-based Xcode and Unity formats are supported. The automatic repair limit includes exact-text mismatches. Direct API requests and quota errors never retry automatically. Add **Rename or delete files** operations manually in the plan. Use the new path for edits. After **Request changes**, use **Remove** beside an **Already staged** action to cancel it. A note alone does not cancel a file operation. Removing a rename returns draft edits to the original path. Removing a deletion restores the earlier draft when available. The project stays unchanged until **Apply changes**. Renames require a new, unused relative path. The final confirmation lists both the removal and the new file. Undo checks for intervening edits. New project directories use 0755. Private app data remains restricted.

**Swift · Xcode** parses changed Swift files and checks property lists, entitlements, project metadata and storyboard or scheme XML in an offline temporary copy. It does not build, link, sign or run an Xcode target.

The secret filter checks unquoted assignments in configuration files such as INI and YAML. In scripts, notes and prompts it blocks unquoted values that look random, such as mixed letters and digits. Ordinary source references like `password: newPassword`, form messages like **Required** and words in translation files are allowed. Quoted credentials and recognizable key formats remain protected. Hidden files such as `.env` remain outside the project scope.

**Mac settings** follow the system appearance. The Mac stays awake during active work. Use **Trio → Run notifications** for background alerts when a plan, question or API approval needs attention, a draft or answer is ready, or a run stops with an error. Reopening a completed session does not repeat the alert. The Dock badge works independently. **Trio → Open diagnostics log** shows a size-limited record of process error categories and internal locations. It omits raw process output.

### Included credits only

When **Included credits only** appears in **API & budget**, the locked provider rows take precedence over the manual setup below. A provider with a paid fallback stays blocked even if you raise a monthly cap or reassign a task. Subscription sign-ins are separate. Choose an eligible agent and **API once**, then approve that single request. Switch to **Subscriptions only** to stop all direct API use.

A verified grant is bound to its key, amount and UTC end date. It is shared across all projects, including chats without a folder. Monthly caps can reduce access. A new calendar month never replenishes the grant. Trio stops accepting requests eight minutes before the displayed cutoff to allow in-flight calls to complete. A changed key or expired grant requires a fresh billing check and local provisioning. Restarting the app or editing monthly caps cannot renew a grant.

Trio estimates usage locally. Before approving, check that the provider still stops at zero, has enough promotional credits, no purchased credits, no auto-reload and no invoicing. If billing changes, choose **Subscriptions only**. Other apps can consume promotional credits. Trio cannot read live balances or change billing. For initial setup, **Enter key** saves a Claude developer key in a user-only file in the app’s private support directory. Keep it out of chat and project files.

### Hybrid mode for installations without a locked grant

**API & budget** controls optional direct requests. Hybrid starts with a $0 budget. Normal chat, website reviews and development still use subscriptions. **Subscriptions only** disables the direct route. Grok Build Pro+ always uses the signed-in Grok Build client. Trio uses the Pro+ label supplied for this installation. Its sign-in check verifies an OAuth session, not your billing tier.

1. In **Connections**, check the subscriptions. In **API & budget**, check whether your provider shows a connected private file. The key stays on this Mac and is sent only to the selected API endpoint. File detection checks the format, not account ownership, remaining credits or model access. Use the organization that received your grant. A shared organization can use up credits outside Trio.
2. Set the monthly total, the monthly amount for the selected folder and a separate credit allocation with an expiry for each provider you want to use. Leave the rest at zero. Projectless chats and site-only reviews share a separate **No project** budget. Set that budget with the folder detached or from a site-only session. Limits roll over on the first day of each UTC month. Each allocation covers all projects until the start of its expiry date in UTC. Recheck the balance and set a new expiry after your grant renews. Editing a current allocation changes its total, preserving the amount already used.
3. Select **API once** with Codex for the OpenAI Responses API (GPT-6.2 Sol) or Claude for Anthropic Messages (Sonnet 5.6). You can also pause or reopen a blocked session and select an individual step under **Next request**. All other calls, including requests for more context, use subscriptions. If a step is queued, other approved subscription tasks can continue while it waits.
4. Check the recipient, data scope, estimate and reservation. Confirm that the API account has enough included credit and no paid fallback, then select **Approve once**. Declining, pausing or letting the five-minute approval lapse sends no API request for that step. Reopening a run requires a fresh choice. The separate plan and file approvals still apply.
5. Expand **API** in a session to review model, estimated cost, input and output tokens. Trio uses standard pricing for the configured models. The estimate assumes 2,000 output tokens. The larger reservation covers a conservative input estimate and up to 32,768 output tokens. If usage is unavailable after sending, the reservation stays in the ledger. The dashboard includes these holds. Definite unbilled rejections release them.

Trio cannot enforce a provider-side promotional-credit-only policy. Check the provider’s balance, paid credits, auto-recharge and invoicing before approving a call. Price changes, account-specific rates and use outside Trio may affect actual costs. To prevent direct API use, leave limits at zero or select **Subscriptions only**. Billing records live in `Hybrid.sqlite` beside the local settings. Deleting a session leaves its accounting entries intact. Never put keys in project files, notes, source archives or chat.

### Edit and run a plan

1. Review the shared goal and select the final reviewer. Add, remove, reorder or reassign tasks. Use **Pick files** or enter one relative path per line, including new files. Each task may edit up to 20 paths. Leave the list empty for advice only.
2. Enable parallel work for up to three independent tasks at once. Tasks sharing an agent or file run in order. **Run alone** waits for earlier tasks and holds later ones until the selected task finishes.
3. For a clean Git repository with a commit, optionally enable **Temporary Git worktree per task**. Trio creates separate detached checkouts, supplies relevant text to agents, verifies their proposed edits in those checkouts and saves individual patches. Checkouts are removed after use. If an unexpected change prevents cleanup, review the retained path shown by Trio. Large repositories need additional time and disk space.
4. Choose optional offline checks for trusted projects. Click **Approve and start**. Watch the agent, elapsed time, stage and completed tasks. Received sizes appear when the command-line client releases output. Some clients buffer their response until the end.
5. Expand **Task patches** for individual Git changes and open the file names in **Final review** for combined changes. **Apply changes** writes the approved draft. Trio creates no commits or pushes. If the Git checkout has changed, inspect it before continuing. **Undo** restores the originals if the applied files still match.

### Pause, switch and resume

Use **Pause** or reopen an interrupted session from **History**. **Resume from here** shows progress, any usage limit and the remaining assignments. Add an optional note and choose another leader, respondent or pending assignee. Confirm any new recipients before continuing. Successful tasks are kept. An interrupted request restarts and can use more quota.

Trio counts attempts per agent within each session. Use **Connections → Usage** to check a provider’s actual balance. A rate limit stops further scheduling while independent requests already in flight can finish. Trio waits for your choice before retrying or switching agents. New single-agent chats start with 14 requests and three-agent chats with 24. At the limit choose **Add 6 requests**. Approving a plan allows at least three requests per remaining task and review step, including two potential file reads each. The plan shows its request cap. This cap cannot enforce a spending limit.

Session history, saved source snapshots, drafts, undo data and memory live under `~/Library/Application Support/Trio`. Assigned providers can receive relevant project files, notes, decisions and drafts. Keep credentials and sensitive data out of prompts and shared files. Only run code checks in projects you trust.

---

## Türkçe kullanım kılavuzu

Trio logosunun yanındaki **EN** veya **TR** düğmesi arayüzü, Mac menülerini ve sonraki model yanıtlarının dilini değiştirir. Tercihin bu Mac’te saklanır. Önceki mesajların ve notların metni korunur.

Trio 1.8’de **Soru sor** ile sohbet edebilir, **Web incele** ile bir sayfanın masaüstü ve mobil görünümlerini inceleyebilir veya **Plan hazırla** ile üç ajanı birlikte çalıştırabilirsin. Soru ve web incelemesi proje dosyalarını değiştirmez.

## 1.8 sonrası eklenenler

**Otomatik çalışma biçimi** varsayılan seçenektir. Üstteki üç sekmenin yerini **Gönder** düğmesinin yanındaki menü aldı. Seçtiğin ajan isteğini yanıtlar, dosya değişikliği gerekiyorsa plan önerir veya emin değilse sana sorar. Bu karar aynı istekte verilir. Belirli bir davranış istersen menüden **Soru sor**, **Web incele** veya **Plan hazırla** seç. Takip mesajlarında da aynı menü bulunur.

- Trio isteğini yanlış anlarsa yanıtın altındaki **Plana çevir** veya planın üstündeki **Sadece yanıtla** ile düzelt. Bu işlem yeni bir istek kullanır. **Sohbete dön** yanıtlanmış bir sohbeti istek kullanmadan açar.
- Plan önerisi için proje klasörü eklenmiş olmalı. Projeyle karşılaştırılmayan web incelemelerinde ve **Üçüne sor** yanıtlarında plan önerilmez. Plan ve dosya yazma onayları her zaman gerekir. Planı onayladığında ilgili dosyalar plandaki diğer ajanlarla paylaşılır.
- Ajanlar tek ajanlı sohbette de seçenekli soru sorabilir. Önerilen seçenek ve gerekçesi kartta görünür. **Sen karar ver** seçimi ajana bırakır. Her soru genellikle bir ek istek kullanır.
- **Senin yerine verilen kararlar** plan ve son inceleme ekranlarında ajanların sormadan yaptığı seçimleri listeler. **Değiştir** ile kararı düzeltip yeni plan isteyebilirsin. Listeyi ajanlar bildirir, eksik olabilir.

## 1.8 ile gelen yenilikler

- **Birleştir ve yerelde denetle** diskteki uyumlu değişiklikleri incelenmiş taslağa ekler. Seçtiğin kontrol geçici kopyada çevrimdışı çalışır. Model isteği gönderilmez. İstek sınırında da kullanabilirsin. Çakışma varsa ya da silinecek veya taşınacak dosya değişmişse taslak korunur. **Düzeltme iste** ile çakışmayı çözebilirsin. Farkları ve kontrol sonucunu inceleyip **Değişiklikleri uygula** seçeneğini kullan. Geri alırsan dosyalar birleştirme anındaki sürüme döner.
- **Birleştirme öncesi inceleme** eski taslak içindir. Yeni bir görüş almak istersen **Yapay zekâ incelemesi iste** ile bir ajan seç. Plan ve görevler tekrarlanmaz. İnceleme durursa **Yerel sonuca dön** ile birleştirilmiş taslağı açabilirsin.
- **Üçüne sor** yanıtları karıştırır. Karşılaştırmayı yapan ajan soruyu ve harflerle işaretlenmiş yanıtları alır. Trio yazar bilgisini gizler ve karşılaştırma kopyasında yaygın sağlayıcı adlarını maskeler. Yazım tarzı yine de ipucu verebilir. Sonuçta özgün yanıtları ve yazarlarını görürsün. Son karşılaştırmada **İkinci görüş al** ile başka bir ajana aynı yanıtları ilk değerlendirmeyi göstermeden karşılaştırabilirsin. Normalde bir ek abonelik isteği kullanılır.
- Yeni üç ajanlı sohbetler 24 istekle başlar. Altı standart karşılaştırmaya yeter. Yeni bir soru için en az dört istek gerekir. Ek okumalar, düzeltmeler ve ikinci görüşler de sayılır. Tek ajanlı sohbetler 14 istekle başlar. Eski çalışmalar kendi sınırlarını korur.
- Geçersiz JSON, gizli bilgi filtresine takılan yanıt veya eşleşmeyen düzenleme için her abonelik adımında en fazla bir otomatik düzeltme yapılır. Trio yalnızca kısa bir açıklama ile ilk bağlamı gönderir. Reddedilen yanıtı atar ve yeni yanıtı tekrar denetler. Kota hatalarında, izin dışı düzenlemelerde ve doğrudan API isteklerinde otomatik düzeltme yapılmaz.
- Görevlerdeki model seçenekleri ve model doğrulaması artık aynı abonelik listesini kullanır.

## 1.7.2 ile gelen yenilikler

**İstek göndermeden önce** Trio kayıtlı dosyaları, taslak ve çakışmalardaki her iki sürümü ve kullanacağı önceki mesajları denetler. Gizli bilgi içerebilecek bir dosya isteğe bağlıysa atlanır. Görev bu dosyayı gerektiriyorsa veya kayıtlı talimatlarda ya da değişikliklerde risk varsa istek gönderilmez. Dosyayı kontrol edip planı yenile veya gizli bilgileri çıkararak yeni bir çalışma başlat. Eski bir oturumu açmak kayıtlı içeriği silmez.

**Kod örneklerinde** artık `oauth2Token` ve `sha256Digest` gibi adları sorularda ve Markdown dosyalarında kullanabilirsin. Betiklerdeki ve yapılandırma dosyalarındaki sabit değerler denetlenir. Etiket istisnası form alanları ve tanınan şema ve çeviri bağlamlarıyla sınırlıdır.

## 1.7.1 ile gelen yenilikler

**Üçüne sor** seçeneğinde üç ajan ayrı yanıt verir. Seçilen ajan dördüncü istekte ortak noktaları ve farkları özetler. Her takip sorusu aynı şekilde çalışır. Sadece abonelikler kullanılır. Yanıtlardan biri eksikse yalnızca eksik adımı sürdür veya mevcut iki yanıtı karşılaştır. Yeni talimat eklersen üç ajan da tekrar yanıtlar. Geçmişteki **Tümü** ile proje adına veya ilk mesaja göre eski çalışmaları ara, aç veya sil. Her iki dilde de `istanbul` araması `İstanbul` ile, `ışık` araması `IŞIK` ile eşleşir.

**Son inceleme** için mümkünse düzenleme yapmayacak bir ajan önerilir. Görev başına abonelik modeli ve efor seçebilirsin. Kullanılabilir modeller aboneliğine bağlıdır. Giriş ve çıkış jetonları bildirildiğinde ↓ ve ↑ ile görünür. Doğrudan API çağrılarında onay ekranındaki sabit model kullanılır. Varsayılan efor orta, düşünme dahil üst sınır 32.768 çıktı jetonudur. Yarım kalan yanıtlar da kredi tüketebilir.

**Planı yenile** diskteki sürümleri okur ve çakışmayan değişiklikleri birleştirir. Çakışan düzenlemeyi incele. İki sürümü uzlaştırmak için dosyayı bir göreve ata veya önceki öneriden vazgeçmek için **Disktekini koru** seçeneğini kullan. Önceki inceleme bulguları yeni plana taşınır. **Sorunları düzelt** ile yeni tur başlatabilirsin. Başarısız test çıktısını yalnızca kontrol edip paylaşımı onayladığında ekip alır. Aynı kontrol yeni planda tekrar seçili gelir.

**Dosyayı taşı veya sil** işlemlerini plana kendin eklersin. Yeni yol boşta olmalı. **Düzeltme iste** sonrasında, **Taslakta bekliyor** bölümündeki **Kaldır** düğmesiyle bir işlemi iptal edebilirsin. Tek başına not yazmak işlemi iptal etmez. Taşımayı iptal ettiğinde düzenlemeler eski dosya yoluna döner. Silmeyi iptal ettiğinde varsa önceki taslak geri gelir. Değişiklikler son onaya kadar taslakta bekler. Çalışma dizinlerinde yeni klasörler 0755 izniyle açılır. Görev başına en çok 20 düzenlenebilir dosya ve toplam 180 KB kaynak kullanılır. Abonelikte otomatik düzeltme sınırı eşleşmeyen düzenlemeleri de kapsar. API çağrıları ve kota hataları otomatik tekrarlanmaz.

Gizli bilgi filtresi tırnaksız değerleri INI ve YAML gibi yapılandırma dosyalarında denetler. Betiklerde, notlarda ve istemlerde harf ve rakam karışımı gibi rastgele görünen tırnaksız değerleri engeller. Kaynak kodunda `password: newPassword` gibi değişkenler kullanılabilir. **Required** gibi form mesajlarına ve çeviri dosyalarındaki sözcüklere izin verilir. Tırnak içindeki kimlik bilgileri ve bilinen anahtar biçimleri korunur. `.env` gibi gizli dosyalar kapsam dışında kalır.

**Swift · Xcode** çevrimdışı kopyada Swift sözdizimini ve desteklenen Xcode proje, özellik listesi ve XML dosyalarını kontrol eder. Derleme veya imzalama yapmaz. Görünüm Mac temasını izler. Trio çalışırken otomatik uyku engellenir. **Trio → Çalışma bildirimleri** ile Trio arka plandayken bekleyen onaylar ve sorular için bildirim alabilirsin. Taslak veya yanıt hazır olduğunda ve çalışma hata nedeniyle durduğunda da bildirim gelir. Geçmişi açmak aynı bildirimi tekrarlamaz. **Tanılama kaydını aç** ham çıktı yerine hata türlerini ve uygulama içindeki konumlarını gösterir.

## İlk açılış

**Bağlantılar** ekranında kullanacağın hesabı kontrol et. Ek harcama ayarlarını doğruladıktan sonra kutuyu işaretle. Bu seçim uygulamadan çıkınca sıfırlanır.

## Yalnızca dahil olan krediler

**API ve bütçe** ekranında **Yalnızca dahil olan krediler** görünüyorsa aşağıdaki elle kredi ayarları geçerli değildir. Ücretli kullanıma geçebilen sağlayıcının API erişimi kapalı kalır. Abonelik oturumları ayrıdır. Uygun bir ajanla **Bir kez API** seç ve yalnızca o isteği onayla. **Yalnızca abonelik** tüm doğrudan API isteklerini kapatır.

Pay, doğrulanan anahtara, tutara ve UTC bitiş tarihine bağlıdır. Projesiz sohbetler dahil her proje aynı payı kullanır. Aylık sınırları azaltabilirsin. Yeni ayda kredi payı yenilenmez. Devam eden isteklerin tamamlanması için son sekiz dakikada yeni istek kabul edilmez. Anahtar değiştiğinde veya süre dolduğunda hesap tekrar kontrol edilmeli ve yerel kredi ayarı yenilenmelidir.

Trio gerçek bakiyeyi okuyamaz veya ödeme ayarlarını değiştiremez. Onaydan önce yeterli dahil kredi olduğunu, satın alınmış bakiye olmadığını, otomatik yükleme ve faturalandırmanın kapalı olduğunu kontrol et. Durum değişirse **Yalnızca abonelik** seç. Diğer uygulamalar aynı krediyi harcayabilir.

## Kilitli kredi ayarı olmayan kurulumlarda hibrit mod

**API ve bütçe** ekranında başlangıç bütçesi 0 dolardır. Öncelik aboneliklerindir. **Yalnızca abonelik** doğrudan API isteklerini kapatır. Grok Build Pro+ her zaman mevcut abonelik oturumunu kullanır.

1. **Bağlantılar** bölümünde hesaplarını doğrula. Özel anahtar dosyası doğru kuruluşa ait olmalı. Dosyanın algılanması, anahtarın çalıştığını veya kredi bakiyeni doğrulamaz.
2. Tüm projeler ve seçili klasör için aylık sınırları belirle. Projesiz sohbetler ve yalnızca web sitesi incelemeleri için ayrı bir sınır vardır. Her sağlayıcı için sadece kullanabileceğin kredi payını ve bitiş gününü gir. Aylık sınırlar UTC’ye göre ay başında yenilenir. Kredi payı, belirlenen günün başında sona erer. Yeni kredi geldikten sonra bakiyeyi kontrol edip payı ve tarihi güncelle.
3. **Bir kez API** ile Codex rolü için OpenAI Responses API veya Claude için Anthropic Messages kullanılır. Duraklatılan ya da kotaya takılan bir çalışmada **Bir sonraki istek** alanından adımı seçebilirsin. Sonraki istekler aboneliğe döner. Her API isteği için tahmini tutarı ve ayrılacak payı inceleyip ayrıca onay ver. Beş dakika içinde onaylanmayan istek gönderilmez.
4. Çalışmadaki **API** satırı, kullanılan modeli, jeton sayılarını ve tahmini bedeli gösterir. Yanıt yarım kaldığında kullanım doğrulanamazsa ayrılan tutar bütçede tutulur. Geçmişi silmek harcama kayıtlarını silmez.

Trio gerçek bakiyeyi veya kuruluştaki diğer harcamaları göremez. Ücretli bakiye, otomatik yükleme veya faturalandırma açıksa ek ücret doğabilir. Onaydan önce sağlayıcının ayarlarını kontrol et. Anahtarlarını projeye, sohbetlere veya hafıza notlarına ekleme.

## Proje hafızası

**Proje seç** ile projenin kök klasörünü aç. Sol menüdeki **Proje hafızası** o klasöre ait notları gösterir. Yeni bir sohbette veya planda aynı notlar kullanılabilir. Bir çalışma açtığında Trio o çalışmanın projesine geçer. Son seçtiğin klasör, hâlâ aynı konumdaysa sonraki açılışta yeniden seçilir. Klasörü ayırmak için **Soru sor** ekranında dosya kapsamının yanındaki çarpıya bas.

> Dün nerede kalmıştık? Son kararlarımızı, uygulanmış değişiklikleri ve bekleyen işleri ayrı ayrı özetle.

**Üç ajan aynı hafızayı kullanır.** Tek ajanlı sohbette yalnızca seçtiğin ajana, planlama ve görevlerde o adıma katılan ajana sabit notlar ve konuyla ilgili diğer kayıtlar iletilir. Her yeni istekte seçim tekrarlanır. Bir ajan çalışırken not değiştirebilirsin. Değişiklik, devam eden isteğin ardından gönderilecek ilk istekte geçerli olur. Hafızaya eklediğin bir not plan veya dosya değişikliği için onay sayılmaz.

- **Not ekle** ile bir proje bilgisi, karar, tercih veya kural yaz. Örneğin, “Yeni ekranlarda mevcut buton bileşenini kullan. Yeni bir kütüphane eklemeden önce bana sor.”
- **Sabitle** ile önemli notları hafıza açıkken her proje isteğine dahil et. **Sabiti kaldır** ile normal seçime geri dön. Notları metin veya kategoriye göre bul. **Çalışmayı aç** kaynak sohbet veya görev kaydını gösterir.
- **Düzenle** otomatik bir özeti kendi notuna dönüştürür. Otomatik kayıtlar bu metni değiştiremez. **Sil** tek bir notu kaldırır. **Hafızayı temizle** sadece seçili projenin tüm notlarını onayından sonra kaldırır. Eski sohbetler ve proje dosyaları korunur. Gönderilmiş istekler geri çekilmez. Bir bilgi mevcut sohbette de geçiyorsa yeni bir çalışma açarak devam et.
- **Otomatik kaydet** açıkken Trio proje hakkındaki sohbetlerden, projeyle karşılaştırılan web sayfalarından, kararlarından ve çalışmanın son durumundan kısa kayıtlar çıkarır. İlk açılışta dosya türleri ve son 100 proje çalışmasındaki uygun kayıtlar da kullanılır. Genel sohbetler, provalar ve projesiz site incelemeleri dışarıda kalır. Özetlerde hata veya eksik bilgi olabilir.
- **Otomatik kaydet** kapalıyken mevcut notlar kullanılır ve yeni notları sen eklersin. **Hafızayı kullan** kapalıyken kayıtların durur, otomatik kayıt ve ajanlara not aktarımı durur. İki ayar da her proje için ayrı saklanır.

Trio klasörün tam konumunu kullanır. Aynı adlı farklı klasörlerin hafızaları ayrıdır. Klasörü taşımak veya yeniden adlandırmak yeni bir hafıza açar. Notlar bu Mac’te `~/Library/Application Support/Trio/Memory` altında yerel JSON dosyalarında saklanır. Bu dosyalar ayrıca şifrelenmez. Gizli bilgi ekleme. Son seçilen klasörün bilgisi `LastProject.json` dosyasındadır.

Her not en fazla 1.800 karakterdir. Proje başına 400 kişisel not ekleyebilirsin. Son 160 otomatik kayıt ve proje özeti korunur. Sabitlediğin ve düzenlediğin notlar otomatik ayıklamadan etkilenmez. Sabit notlar için yaklaşık 5.000, bir istekte paylaşılacak toplam notlar için yaklaşık 10.500 karakterlik alan ayrılır. Hafıza için ek bir API isteği gönderilmez. Notların metni ve üretilen özetler normal abonelik kullanımına dahildir.

## Soru sor

1. **Gönder** yanındaki menüden **Soru sor** seçeneğini kullan. Genel bir soru için doğrudan yazabilirsin. Projen hakkında konuşmak için **Proje seç** ile klasörünü ekle. Seçili bir klasörü sorudan çıkarmak için **Kapsamı incele** yanındaki çarpıyı kullan.
2. Claude, Codex veya Grok Build kartına tıkla. Üçüne sor kapalıyken yalnızca seçtiğin ajan yanıt verir. Diğer iki hesabın bağlı olması gerekmez.
3. **Soruyu gönder** düğmesini veya ⌘ Enter kısayolunu kullan. Proje eklediysen hangi ajanla paylaşılacağını onayla. İlgili dosya adları ve metinleri o ajana gönderilir. **Soru sor** seçiliyken sohbet plan öneremez, görev dağıtamaz ve test başlatamaz.
4. Yanıtta **İncelenen dosyalar** bölümünü açabilir, takip soruları sorabilir veya **Durdur** ile yanıtı kesebilirsin. **Geçmiş** bölümünden konuşmayı yeniden açabilirsin. Son mesajlar takip sorularına bağlam sağlar. Ajan bütün depoyu okumaz. Trio ilgili dosyaları bu Mac’te adlarına ve içeriklerine bakarak seçer. Türkçe sorular yaygın İngilizce kod terimleriyle de eşleşir. Ajan gerekirse en fazla iki ek okuma turu isteyebilir.
5. Proje ekliyse **Plana çevir** aynı isteği plana dönüştürür. Projesiz bir sohbette **Plana aktar** ile yeni bir taslak açabilirsin. Hedefi ve sohbetten taşınacak metni düzenle. Bu adım otomatik plan isteği göndermez. Asıl sohbet geçmişte kalır.

> Bu projede iki ayrı uygulama var. İkisinin de giriş noktalarını incele. Hangi işleri yaptıklarını ve aralarındaki bağlantıyı dosya adlarıyla açıkla.

## Web incele

**Soru sor** alanına bir bağlantı yapıştırıp neye bakılmasını istediğini yazabilirsin. İstersen menüden **Web incele** seçeneğini kullan, adresi gir ve inceleme için bir ajan seç. Tek başına adres vermen de yeterli.

> https://example.com sayfasına bak. İlk ekranda ne anlatılıyor? Mobilde gezinmek kolay mı?

1. Açılacak adresi ve paylaşılacak verileri kontrol et. **İncelemeyi başlat** dediğinde Trio sayfayı Mac’indeki Chrome veya Chromium ile geçici bir oturumda açar. Kişisel tarayıcı oturumun kullanılmaz.
2. **Masaüstü** ve **Mobil** küçük resimlerine tıklayarak ilk ekranı büyüt. Masaüstü 1360 × 860, mobil 390 × 844 piksel olarak oluşturulur. Mobil görünüm aynı sayfa içeriğinin tarayıcıda telefon boyutuna uyarlanmış halidir.
3. Sayfayı tek başına incelemek için **Projemle karşılaştır** kutusunu boş bırak. Bu durumda seçili bir klasör olsa bile dosyaları paylaşılmaz. Karşılaştırma için bu kutuyu işaretleyebilir veya daha sonra sonucun altındaki **Projemle karşılaştır** düğmesine basabilirsin. Gerekirse proje klasörünü seç ve paylaşımı onayla.
4. Karşılaştırma aynı ajanla devam eder. İlgili proje kaynakları ve dosya adları ajana iletilir. Trio siteye proje dosyalarını göndermez. Yerel projeyi çalıştırmaz. İncelenen dosyaları yanıtın altında görebilirsin.
5. Takip soruları son kaydedilen görüntüleri ve aynı paylaşım kapsamını kullanır. **Yeniden incele** ile sayfayı güncel haliyle alabilir ve karşılaştırmayı kapatabilirsin. Yeni bir adres önceki sayfanın görüntülerinin yerini alır. Önceki yanıtlar geçmişte kalır. İki kaydı ayrı tutmak için **Yeni çalışma** kullan.

> Şimdi projemle karşılaştır. Menüde ve ana eylem düğmesinde neler farklı? Önerilerini ilgili dosya adlarıyla açıkla.

**Görüntü ve metin** · Claude ve Codex iki ekran görüntüsünü, görünür metinlerden alıntıları ve düzen ölçümlerini kullanır. Grok Build metin ve ölçümleri alır. Grok seçildiğinde görüntüler Mac’inde kalır. Görseller, adres ve çıkarılan sayfa bilgileri yerel sohbet kaydına eklenir. Model çağrıları abonelik kotasını kullanır. Trio bu özellik için ücretli bir web API’si kullanmaz.

**Kapsam** · Her inceleme tek bir herkese açık HTTP veya HTTPS sayfasını ve görüntülemek için gereken kaynakları kapsar. Trio giriş yapmaz, form göndermez ve menülere tıklamaz. Doğrulama gerektiren sayfalar, özel ağlar, dosya indirmeleri ve bazı dış kaynaklar engellenir. Sayfa eksik görünebilir. Görüntüleri kontrol et. Gizli bağlantılar, oturum kodları ve kişisel bilgiler paylaşma.

## Plan hazırla

1. Menüden **Plan hazırla** seçeneğini kullan. Koordinatör, inceleyen ve görev verdiğin ajanlar bağlı olmalı.
2. **Proje seç** ile projenin kök klasörünü veya ilgili alt klasörü aç. **Kapsamı incele** ile dosyaları gör. Git projelerinde takip edilmeyen dosyalar başlangıçta dışarıda kalır. Yeni bir Git projesinde henüz eklenmemiş dosyalar varsa bu ekrandaki seçeneği aç.
3. Hedefi yaz. **Claude yönetsin** düğmesinden koordinatörünü seç. Görev sayısını 1 ile 12 arasında belirle veya koordinatöre bırak. Koordinatör de görev alabilir. Varsayılan ayar önemli kararlarda soru sorulmasını ister. Tasarım ve mimariye daha sık müdahale etmek için **Her kararı sor** seçeneğini aç.
4. **Planı hazırla** ile öneriyi al. Görev ekle, kaldır veya sırasını değiştir. Koordinatörü, görevleri ve ajanları düzenle. **Dosya seç** ile ara veya yeni dosyalar dahil proje köküne göre her satıra bir yol yaz. Görev başına en fazla 20 yol ekleyebilirsin. Boş liste yalnızca incelemeye izin verir.
5. İstersen **Yerel kontrol** seç. En fazla üç bağımsız görev aynı anda çalışabilir. Aynı ajanı veya dosyayı paylaşan işler sırayla yürür. **Tek başına çalıştır** seçili görev önceki işlerin bitmesini bekler ve kendinden sonraki işleri bekletir.
6. **Son inceleme** ekranında her dosya adına tıklayıp farkları oku. **Düzeltme iste** ile taslağı yeni bir tura taşı. **Değişiklikleri uygula** yerel dosyaları yazar. Commit veya push yapılmaz.

### Geçici Git çalışma ağaçları

En az bir commit içeren temiz bir Git deposunun kökünü seç. Planı onaylamadan önce **Görev başına geçici Git çalışma ağacı** seçeneğini aç. Trio her görev için ayrı bir kopya oluşturur, önerilen düzenlemeleri kopyada doğrular ve farkları kaydeder. Büyük depolarda ek süre ve disk alanı gerekir. Kullanımdan sonra kopyalar kaldırılır. Beklenmedik bir değişiklik yüzünden korunan kopyalar varsa Trio konumunu gösterir.

**Görev farkları** bölümünden her görevi, **Son inceleme** ekranından birleşik taslağı incele. Projene yazmak için ayrıca onay vermen gerekir. Git HEAD kaydı değişmişse veya çalışma klasörü temiz değilse uygulama durur.

### Örnek ilk istek

> Sepet ekranına ürün sayısı ve boş durum ekle. Mevcut tasarım sistemini koru. Bir ajan bileşenle, diğeri testlerle ilgilensin. Veri yapısını veya bağımlılıkları değiştirmeden önce bana sor.

**Prova başlat** sabit bir örnekle aynı onay akışını gösterir. Model isteği göndermez ve projenin dosyalarını değiştirmez.

## Kontrol sende

- **Geçmiş** üzerinden yarım kalan bir çalışmayı aç. **Kaldığın yerden sürdür** bölümünde bir not ekleyebilir, koordinatörü, yanıtlayanı veya bekleyen görevlerin ajanlarını değiştirebilirsin. Yeni ajanlara gönderilecek kapsamı kontrol edip onayla.
- Aşamayı, geçen süreyi ve tamamlanan görevleri izleyebilirsin. Komut satırı aracı veri ilettikçe alınan boyut görünür. Bazı araçlar tüm yanıtı en sonda iletir.
- **Duraklat** yerel işlemi durdurur. Bitmiş taslaklar saklanır. Sürdürmek yarım kalan adım için yeni istek başlatır. Önceden iletilen isteğin kota kullanımı geri alınamayabilir.
- **Talimat ver** çalışan adımları durdurur ve yeni talimatla kaldıkları aşamadan başlatır. Görev paylaşımını değiştirmek için **Planı yenile** seçeneğini kullan.
- **Karar bekliyor** ekranında seçeneklerden birini seçebilir veya kendi cevabını yazabilirsin. Yanıt sonraki adımlara eklenir. Plan ve yazma onayları zorunludur. Ajanların tüm belirsizlikleri fark etmesi garanti edilemez.
- **Geri al** önceki dosya içeriklerini geri getirir ve o turda oluşturulan yeni dosyaları kaldırır. Sonradan değişen bir dosya varsa uygulama veya geri alma işlemi durur. Dosya izinleri korunur. Etiketler gibi ek dosya özelliklerinin korunacağı garanti edilmez.
- Geçmişteki bir kaydı silmek yerel taslağı, geri alma kopyasını ve o çalışmadan eklenen otomatik notları siler. Düzenlediğin veya sabitlediğin notlar korunur. Bu işlem uygulanmış kodu geri almaz.

## Abonelikler ve maliyet

Trio, komut satırı araçlarına ortamdan API anahtarı aktarmadan abonelik isteklerinden önce oturum türünü denetler. Claude için Claude.ai hesabını, Codex için ChatGPT girişini, Grok için ayrı OAuth oturumunu kullanır. Grok model listesinde desteklenen birinci taraf model bulunamazsa durur. API anahtarına veya başka sağlayıcıya otomatik geçiş yoktur.

Trio ücretli ek kullanımı kapatamaz ve hesap bakiyelerini göremez. Otomatik yüklemeyi kapatmak mevcut ücretli kredilerin kullanımını her durumda engellemez. Şu ayarları kontrol et.

- [Claude kullanım kredileri](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans) içinde Usage credits ve otomatik yükleme.
- [ChatGPT kullanım ekranı](https://chatgpt.com/codex/settings/usage) içinde ek kredi kullanımı ve otomatik yükleme.
- [Grok ek kullanım ayarları](https://docs.grok.com/x-subscription/extra-usage) içinde Auto Top-up, ek kullanım ve [aylık harcama sınırı](https://docs.grok.com/x-subscription/spending-caps).

Sohbette her soru varsayılan olarak bir model isteği gönderir. Ek dosya talepleri her biri için birer istek daha gerektirir. Ek soru ve dosya isteği yoksa plan için bir, her görev için bir ve son inceleme için bir istek kullanılır. Tek ajanla ilk sınır 14, Üçüne sor ile 24 istektir. Planı onayladığında her görev ve son inceleme için iki ek okuma dahil en az üçer istek ayrılır. Sınırda onayınla 6 istek daha eklenebilir. Bu sayı bir parasal sınır veya token sınırı değildir. Ajan başına deneme sayısını çalışma ekranında, gerçek kullanımını **Bağlantılar → Kullanım** üzerinden takip edebilirsin. Kota hatasında başlamış bağımsız işler tamamlanabilir. Trio yeni görevleri ve tekrar denemeyi kararına kadar bekletir.

## Veriler ve sınırlar

- Uygulama bu Mac’te çalışır. Hedef, ilgili dosya adları, seçilen kaynak içerikleri, kararların ve taslaklar resmî araçlarla hizmet sağlayıcılara iletilir. Kendi proje verilerini paylaşmadan önce yetkini ve kapsamı kontrol et.
- Gizli dizinler, bilinen anahtar biçimleri ve desteklenmeyen dosyalar süzülür. Filtre her sırrı yakalayamaz. Gizli bilgileri hedef metnine veya paylaşacağın kaynaklara koyma.
- Çalışma kayıtları, okunan dosyaların kopyaları ve geri alma verileri Mac’inde `~/Library/Application Support/Trio/Sessions` altında yerel JSON dosyalarında saklanır. Grok oturumunu resmî araç ayrı bir `Trio/Grok` dizininde yönetir. Oturum dosyalarını paylaşma. Sağlayıcıların kendi saklama kuralları geçerlidir.
- Ajanlar proje dizininde serbestçe terminal komutu çalıştırmaz. Kaynak metni alır ve değişiklik önerir. Yerel kontrol seçersen denetimler sınırlı bir geçici kopyada çalışır. Proje bağımlılıkları kurulmaz, ağ erişimi kapalıdır. Yalnızca güvendiğin projelerde kod testi aç.
- Sözdizimi denetimi JS, JSON, Python ve PHP dosyalarını destekler. Node.js ve Python testleri için yerleşik test araçları kullanılır. Harici paket, veritabanı, ağ, özel derleme ortamı veya yüklenmeyen kaynak gerektiren testler eksik kalabilir. İnceleyen ajan kontrol türünü, başarı durumunu ve atlanan dosya sayısını alır. Başarısız testin çıktısı yalnızca paylaşmayı seçersen bir sonraki düzeltme için iletilir.
- Kaynak dosya başına 180 KB, proje başına 30.000 desteklenen dosya sınırı vardır. Test kopyasının üst sınırları 4.000 dosya, 30 MB ve 60 saniyedir. Büyük projelerde alt klasör ve dar kapsamlı görevler seç.
- Bu sürüm Mac’teki Node.js, Claude Code ve Codex kurulumlarını kullanır. Grok aracı uygulama paketindedir. Yerel imzalı bu paket bu Mac için hazırlanmıştır.

## Kaynaktan derleme

Apple Silicon, macOS, Xcode komut satırı araçları ve Node.js 22.13 veya üstü gerekir. npm ile kilit dosyasındaki playwright-core ve ipaddr.js paketlerini kur. Uygulama paketi bu iki bağımlılığı içerir. Web incelemesi için Chrome veya Chromium gerekir. Çalışma zamanında Claude Code ve Codex yerel olarak bulunmalıdır. Grok ikilisi kaynak arşivine dahil değildir. Var olan Trio.app paketinin Contents/Helpers/grok dosyasını kullanabilir veya [resmî Grok Build aracını](https://docs.grok.com/build/overview) kurabilirsin.

```sh
npm ci --ignore-scripts
node --test tests/*.test.mjs
bash build.sh "$PWD/build/Trio.app" "/tam/yol/Trio.app/Contents/Helpers/grok"
codesign --verify --deep --strict build/Trio.app
```

Testler gerçek model isteği göndermez. Mac testleri macOS sandbox-exec ile kısıtlanan işlemleri başlatır. Başka bir sandbox içinden çalıştırıldığında bu testler sistem tarafından engellenebilir.
