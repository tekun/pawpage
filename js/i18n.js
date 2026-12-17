// UI text in English and Bahasa Malaysia. One dictionary; pages mark static text with
// data-i18n (textContent), data-i18n-ph (placeholder), data-i18n-aria (aria-label), data-i18n-alt (alt).
// BM DRAFT: not yet reviewed by a native speaker. "BM draft — native review needed" before release.
// Validation messages from the API stay in English for now.

export const DICT = {
  en: {
    'lang.toggle': 'Bahasa Malaysia', 'lang.toggleAria': 'Tukar ke Bahasa Malaysia', 'lang.draft': '',
    'nav.label': 'Main', 'nav.pets': 'Pets', 'nav.shelters': 'For shelters', 'nav.about': 'About', 'skip': 'Skip to content',
    'footer.main': 'PawPage is a hackathon prototype. No data is taken from the live PetFinder.my site. Payments are simulated.',
    'footer.pet': 'PawPage is a hackathon prototype. Payments are simulated; a live version would pay the shelter directly through a licensed provider. No data is taken from the live PetFinder.my site.',
    'common.loading': 'Loading…', 'common.cat': 'Cat', 'common.dog': 'Dog', 'common.demo': 'Demo',
    'common.raised': 'RM{raised} of RM{target} raised', 'common.verified': 'Verified rescuer (simulated)',
    'age.months': '{n} months', 'age.month': '{n} month', 'age.years': '{n} years', 'age.year': '{n} year',
    'risk.high': 'Higher long-stay risk', 'risk.mid': 'Moderate long-stay risk', 'risk.low': 'Lower long-stay risk',
    'yn.yes': 'yes', 'yn.no': 'no', 'yn.unsure': 'not sure', 'g.male': 'male', 'g.female': 'female', 'g.group': 'group',
    'goal.food': 'Food for one week', 'goal.vaccine': 'Vaccination', 'goal.deworm': 'Deworming', 'goal.sterilise': 'Sterilisation',
    'prices.note': 'Illustrative amounts based on SPCA Selangor published fees. The shelter replaces them with its own vet invoice.',
    'breed.mixed': 'Mixed breed', 'breed.other': 'Other breed', 'breed.id': 'Breed #{id}',
    'color.0': 'None', 'color.1': 'Black', 'color.2': 'Brown', 'color.3': 'Golden', 'color.4': 'Yellow', 'color.5': 'Cream', 'color.6': 'Gray', 'color.7': 'White',

    'idx.title': 'PawPage: sponsor the shelter pets who wait the longest',
    'idx.h1': 'Help the pets who wait the longest',
    'idx.lead': 'Some shelter pets wait months for a home: older animals, dark-coated dogs, pets with few photos. PawPage gives each of them a page with small, concrete goals, such as a week of food or a vaccination, and a card you can share after you help.',
    'idx.see': 'See pets', 'idx.shelter': 'I run a shelter', 'idx.how': 'How it works',
    'idx.how1': 'A shelter fills in a short form. A small model in your browser estimates how likely a pet is to wait more than 100 days, based on past public listings.',
    'idx.how2': 'The shelter gets tips on what it can change (photos, a fuller story) and sets goals priced from its own vet invoices.',
    'idx.how3': 'Sponsors give to a single goal and see the bar move. Payments in this demo are simulated.',
    'idx.listTitle': 'Pets that may wait longest',
    'idx.listNote': 'Sorted by estimated long-stay risk, highest first. The estimate comes from historical listings. It is not a judgement of any pet.',
    'idx.synth': 'The five demo profiles are synthetic, written for this demo. They are not real animals and not PetFinder.my listings.',
    'idx.err': 'Could not load pets: {e}', 'idx.unnamed': 'Unnamed',

    'cr.title': 'Create a sponsor page · PawPage', 'cr.h1': 'Create a sponsor page',
    'cr.intro': 'For shelters and rescuers. The estimate runs in this browser; nothing is sent until you create the page.',
    'cr.about': 'About the pet', 'cr.name': 'Name', 'cr.namePh': 'e.g. Bobo', 'cr.species': 'Species', 'cr.age': 'Age (months)',
    'cr.breed': 'Breed', 'cr.gender': 'Gender', 'cr.male': 'Male', 'cr.female': 'Female', 'cr.group': 'Group (2 or more)',
    'cr.qty': 'How many in the group', 'cr.size': 'Size when grown', 'cr.small': 'Small', 'cr.medium': 'Medium', 'cr.large': 'Large', 'cr.xl': 'Extra large',
    'cr.fur': 'Fur length', 'cr.short': 'Short', 'cr.long': 'Long', 'cr.c1': 'Main colour', 'cr.c2': 'Second colour', 'cr.c3': 'Third colour',
    'cr.vac': 'Vaccinated', 'cr.dew': 'Dewormed', 'cr.ste': 'Sterilised', 'cr.yes': 'Yes', 'cr.no': 'No', 'cr.unsure': 'Not sure',
    'cr.health': 'Health', 'cr.healthy': 'Healthy', 'cr.minor': 'Minor injury', 'cr.serious': 'Serious injury',
    'cr.fee': 'Adoption fee (RM)', 'cr.photoCount': 'Photos in the adoption listing',
    'cr.story': 'Story', 'cr.storyPh': 'Who is this pet? Personality, how they were found, what kind of home suits them.', 'cr.words': 'words',
    'cr.photos': 'Photos for the sponsor page (up to 3)',
    'cr.photosNote': 'Photos are resized in your browser. A small fingerprint (aHash) of each photo is kept to warn about photos that were already used on PawPage.',
    'cr.processing': 'Processing…', 'cr.photoN': 'Photo {n}',
    'cr.estimate': 'Estimate long-stay risk', 'cr.riskTitle': 'Estimated long-stay risk', 'cr.avg': 'Across all past listings the average was {p}.',
    'cr.riskExplain': 'This is the estimated chance that a pet with a similar listing waits more than 100 days, learned from about 15,000 public PetFinder.my listings from 2018–2019 (model AUC {auc}). It is an estimate, not a judgement of this pet, and it can be wrong for any single animal.',
    'cr.change': 'What you could change',
    'cr.changeExplain': 'Changes are estimated by re-running the model with that one detail changed. They show patterns in past listings (correlation), not proof that the change causes faster adoption.',
    'sugg.photos': 'Add more photos ({a} → {b})', 'sugg.description': 'Write a longer story ({a} → about 80 words)',
    'sugg.status': 'Confirm with your vet and list {list} status (counted here as if done)', 'sugg.name': 'Give the pet a name',
    'sugg.line': '{text}: estimated {from} → {to} ({d} points)',
    'sugg.none': 'No presentation change lowers the estimate noticeably. A sponsor page can still help with costs.',
    'cr.goals': 'Sponsor goals', 'cr.amount': 'Amount (RM)', 'cr.invoice': 'Vet invoice / quote reference', 'cr.invoicePh': 'e.g. INV-2026-0142',
    'cr.goalsNote': 'Medical goals need the reference number of the vet invoice or quote. Sponsors see it on the page.',
    'cr.create': 'Create sponsor page', 'cr.done': 'Page created', 'cr.open': 'Open the sponsor page',
    'cr.dup': 'Possible duplicate photo: {list}. Please check you are not listing the same pet twice. Reused photos are a common sign of donation scams.',
    'cr.dupItem': 'photo {n} looks like a photo on', 'cr.anotherPage': 'another page',
    'cr.storeLocal': 'Demo mode: the page is saved in this browser only (localStorage). Set API_BASE in js/config.js to use the Cloudflare Worker.',
    'cr.storeWorker': 'Saved to the PawPage server.',

    'pt.title': 'Sponsor {name} · PawPage', 'pt.notFound': 'Page not found', 'pt.seeAll': 'See all pets', 'pt.back': '← All pets',
    'pt.friend': 'A friend shared this page with you.', 'pt.thisPet': 'This pet', 'pt.synthetic': 'Demo profile (synthetic)',
    'pt.notVerified': 'Rescuer not verified', 'pt.dup': 'Photo similar to another page', 'pt.groupOf': 'group of {n}',
    'pt.facts': 'vaccinated: {v} · sterilised: {s}',
    'pt.riskNote': 'Long-stay risk is an estimate from patterns in past public listings, not a judgement of this pet.',
    'pt.story': 'Story', 'pt.noStory': 'No story yet.', 'pt.goals': 'Goals', 'pt.sponsors': '{n} sponsors', 'pt.sponsor1': '1 sponsor', 'pt.first': 'be the first sponsor',
    'pt.match': 'A demo sponsor matches gifts 1:1 (simulated), up to RM{cap} per pet. RM{left} of matching left.',
    'pt.goalOf': 'RM{a} of RM{b}', 'pt.invoice': 'vet invoice ref {r}', 'pt.sponsorBtn': 'Sponsor', 'pt.sponsorAria': 'Sponsor: {goal}', 'pt.funded': 'Funded',
    'pt.recent': 'Recent sponsors', 'pt.gave': '{name} gave RM{a}{m} for {goal}', 'pt.matched': ' (+RM{n} matched)', 'pt.anon': 'A kind person',
    'pt.verifyTitle': 'Verify as a rescuer (simulated)',
    'pt.verifyText': 'You created this page. In a live version a reviewer would check your registration and a recent vet invoice before showing the badge. Here the check is simulated.',
    'pt.reg': 'Organisation or registration number', 'pt.regOk': 'I can show the vet invoices listed above on request',
    'pt.verifyBtn': 'Request verification (simulated)', 'pt.confirmInv': 'Please confirm you can show the vet invoices.',
    'pt.checking': 'Checking registration… (simulated)', 'pt.approved': 'Verification approved (simulated). The badge now shows on this page.',
    'pt.err': 'Could not load this page: {e}', 'pt.heroAlt': 'Photo of {name}', 'pt.artAlt': 'Drawing of a {species}, no photo yet',
    'co.sim': 'SIMULATED PAYMENT. No money moves. This demo shows the flow only.', 'co.title': '{goal} for {name}',
    'co.amount': 'Amount (RM)', 'co.name': 'Name on the sponsor list (optional)', 'co.namePh': 'A kind person',
    'co.method': 'Payment method (simulated)', 'co.qr': 'QR bank transfer', 'co.card': 'Card (sandbox)', 'co.qrAria': 'Simulated QR code, not payable',
    'co.qrNote': 'SIMULATED code. It does not encode a payment and cannot be scanned to pay.',
    'co.cardLabel': 'Card number (sandbox)', 'co.cardNote': 'Sandbox only. Do not enter a real card. In a live version a licensed payment provider would handle this step.',
    'co.cancel': 'Cancel', 'co.pay': 'Complete simulated payment', 'co.left': 'RM{n} still needed.', 'co.median': 'Suggested amount is the median of past gifts.',
    'ty.title': 'Thank you! (simulated payment)', 'ty.gave': 'You gave RM{a} for {goal}.', 'ty.gaveMatched': 'You gave RM{a} for {goal}, and the demo sponsor matched RM{m}.',
    'ty.cardAlt': 'Share card: I sponsored {name}, {goal}, RM{a}', 'ty.download': 'Download card', 'ty.share': 'Share link', 'ty.copied': 'Link copied.',
    'ty.shareText': 'I sponsored {name} on PawPage. You can help too:',
    'card.sponsored': 'I sponsored', 'card.help': 'You can help too: link in my post', 'card.demo': 'Demo · payment simulated', 'card.shelterPet': 'a shelter pet',

    'wall.title': 'Sponsor wall', 'wall.note': 'First name and initial only, never full names. Gifts in this demo are simulated.',
    'wall.anon': '+{n} kind people', 'wall.more': '+{n} more', 'wall.gifts': '{n} gifts',
    'up.title': 'Updates from the rescuer', 'up.post': 'Post a thank-you update', 'up.postNote': 'A funded goal unlocks a ready-made update. Templates only, so sponsors see what was promised.',
    'up.btn.thanks': 'Thank sponsors: {goal}', 'up.btn.done': 'Mark done: {goal}', 'up.posted': 'Update posted. Share it so sponsors see where their gift went.',
    'up.thanks': 'Thank you, sponsors! {goal} for {name} is fully funded.',
    'up.done.food': "{name}'s food for the week is bought. Thank you, sponsors!", 'up.done.vaccine': '{name} got the vaccination today. Thank you, sponsors!',
    'up.done.deworm': '{name} has been dewormed. Thank you, sponsors!', 'up.done.sterilise': '{name} was sterilised today. Thank you, sponsors!',
    'up.card': 'Download update card', 'up.cardAlt': 'Update card: {text}',
    'wa.btn': 'Share on WhatsApp', 'wa.btnAria': 'Share on WhatsApp: {name} (opens WhatsApp)',
    'wa.ask': '{name} is waiting at a shelter and needs {goal}: RM{left} still needed (RM{raised} of RM{target} raised). Even RM5 helps.',
    'wa.askDone': 'All goals for {name} are funded. Thank you! Meet {name} here:',
    'wa.gave': 'I just sponsored {name} ({goal}, RM{a}). RM{left} is still needed. Can you help too?',
    'wa.update': 'Good news: {update} Next: {next}, RM{left} to go.', 'wa.updateDone': 'Good news: {update} All goals are funded.',
    'wa.demo': '(PawPage demo: payments are simulated)',
    'card.update': 'Update', 'card.thanksTo': 'Thanks to {names}',
    'ab.title': 'About PawPage · how the estimate works', 'ab.notTranslated': '',
    'err.goalAmount': '{goal}: enter a whole amount from RM1 to RM5000.', 'err.invoice': '{goal}: enter the vet invoice or quote reference (at least 3 letters or numbers).',
    'err.noGoal': 'Tick at least one goal.', 'err.amount': 'Enter a whole amount from RM{min} to RM{max}.', 'err.left': 'Only RM{n} is still needed for this goal. Enter RM{n} or less.',
  },
  ms: {
    'lang.toggle': 'English', 'lang.toggleAria': 'Switch to English', 'lang.draft': 'Terjemahan BM ialah draf dan perlu disemak oleh penutur asli (BM draft — native review needed).',
    'nav.label': 'Utama', 'nav.pets': 'Haiwan', 'nav.shelters': 'Untuk pusat perlindungan', 'nav.about': 'Tentang', 'skip': 'Langkau ke kandungan',
    'footer.main': 'PawPage ialah prototaip hackathon. Tiada data diambil daripada laman PetFinder.my secara langsung. Bayaran adalah simulasi.',
    'footer.pet': 'PawPage ialah prototaip hackathon. Bayaran adalah simulasi; versi sebenar akan membayar terus kepada pusat perlindungan melalui penyedia pembayaran berlesen. Tiada data diambil daripada laman PetFinder.my secara langsung.',
    'common.loading': 'Memuatkan…', 'common.cat': 'Kucing', 'common.dog': 'Anjing', 'common.demo': 'Demo',
    'common.raised': 'RM{raised} daripada RM{target} terkumpul', 'common.verified': 'Penyelamat disahkan (simulasi)',
    'age.months': '{n} bulan', 'age.month': '{n} bulan', 'age.years': '{n} tahun', 'age.year': '{n} tahun',
    'risk.high': 'Risiko menunggu lama lebih tinggi', 'risk.mid': 'Risiko menunggu lama sederhana', 'risk.low': 'Risiko menunggu lama lebih rendah',
    'yn.yes': 'ya', 'yn.no': 'tidak', 'yn.unsure': 'tidak pasti', 'g.male': 'jantan', 'g.female': 'betina', 'g.group': 'kumpulan',
    'goal.food': 'Makanan untuk seminggu', 'goal.vaccine': 'Vaksinasi', 'goal.deworm': 'Ubat cacing', 'goal.sterilise': 'Pemandulan',
    'prices.note': 'Jumlah ilustrasi berdasarkan yuran terbitan SPCA Selangor. Pusat perlindungan menggantikannya dengan invois doktor haiwan sendiri.',
    'breed.mixed': 'Baka campuran', 'breed.other': 'Baka lain', 'breed.id': 'Baka #{id}',
    'color.0': 'Tiada', 'color.1': 'Hitam', 'color.2': 'Coklat', 'color.3': 'Keemasan', 'color.4': 'Kuning', 'color.5': 'Krim', 'color.6': 'Kelabu', 'color.7': 'Putih',

    'idx.title': 'PawPage: taja haiwan perlindungan yang paling lama menunggu',
    'idx.h1': 'Bantu haiwan yang paling lama menunggu',
    'idx.lead': 'Sesetengah haiwan di pusat perlindungan menunggu berbulan-bulan untuk mendapat rumah: haiwan tua, anjing berbulu gelap, haiwan yang kurang gambar. PawPage memberi setiap seekor halaman dengan sasaran kecil yang jelas, seperti makanan untuk seminggu atau vaksin, dan kad yang boleh anda kongsi selepas membantu.',
    'idx.see': 'Lihat haiwan', 'idx.shelter': 'Saya mengurus pusat perlindungan', 'idx.how': 'Cara ia berfungsi',
    'idx.how1': 'Pusat perlindungan mengisi borang ringkas. Model kecil dalam pelayar anda menganggarkan kebarangkalian haiwan menunggu lebih 100 hari, berdasarkan iklan awam yang lalu.',
    'idx.how2': 'Pusat perlindungan mendapat cadangan tentang perkara yang boleh diubah (gambar, cerita yang lebih lengkap) dan menetapkan sasaran berdasarkan invois doktor haiwan sendiri.',
    'idx.how3': 'Penaja menyumbang kepada satu sasaran dan melihat bar kemajuan bergerak. Bayaran dalam demo ini ialah simulasi.',
    'idx.listTitle': 'Haiwan yang mungkin menunggu paling lama',
    'idx.listNote': 'Disusun mengikut anggaran risiko menunggu lama, tertinggi dahulu. Anggaran ini datang daripada iklan lampau. Ia bukan penilaian terhadap mana-mana haiwan.',
    'idx.synth': 'Lima profil demo ini rekaan, ditulis untuk demo ini. Ia bukan haiwan sebenar dan bukan iklan PetFinder.my.',
    'idx.err': 'Tidak dapat memuatkan senarai haiwan: {e}', 'idx.unnamed': 'Tiada nama',

    'cr.title': 'Cipta halaman penajaan · PawPage', 'cr.h1': 'Cipta halaman penajaan',
    'cr.intro': 'Untuk pusat perlindungan dan penyelamat. Anggaran dikira dalam pelayar ini; tiada apa-apa dihantar sehingga anda mencipta halaman.',
    'cr.about': 'Tentang haiwan', 'cr.name': 'Nama', 'cr.namePh': 'cth. Bobo', 'cr.species': 'Spesies', 'cr.age': 'Umur (bulan)',
    'cr.breed': 'Baka', 'cr.gender': 'Jantina', 'cr.male': 'Jantan', 'cr.female': 'Betina', 'cr.group': 'Kumpulan (2 atau lebih)',
    'cr.qty': 'Bilangan dalam kumpulan', 'cr.size': 'Saiz apabila dewasa', 'cr.small': 'Kecil', 'cr.medium': 'Sederhana', 'cr.large': 'Besar', 'cr.xl': 'Sangat besar',
    'cr.fur': 'Panjang bulu', 'cr.short': 'Pendek', 'cr.long': 'Panjang', 'cr.c1': 'Warna utama', 'cr.c2': 'Warna kedua', 'cr.c3': 'Warna ketiga',
    'cr.vac': 'Divaksin', 'cr.dew': 'Diberi ubat cacing', 'cr.ste': 'Dimandulkan', 'cr.yes': 'Ya', 'cr.no': 'Tidak', 'cr.unsure': 'Tidak pasti',
    'cr.health': 'Kesihatan', 'cr.healthy': 'Sihat', 'cr.minor': 'Kecederaan ringan', 'cr.serious': 'Kecederaan serius',
    'cr.fee': 'Yuran pengambilan (RM)', 'cr.photoCount': 'Bilangan gambar dalam iklan pengambilan',
    'cr.story': 'Cerita', 'cr.storyPh': 'Ceritakan tentang haiwan ini: perangainya, bagaimana ia ditemui, dan rumah yang sesuai untuknya.', 'cr.words': 'perkataan',
    'cr.photos': 'Gambar untuk halaman penajaan (maksimum 3)',
    'cr.photosNote': 'Gambar dikecilkan dalam pelayar anda. Cap jari kecil (aHash) bagi setiap gambar disimpan untuk memberi amaran tentang gambar yang sudah digunakan di PawPage.',
    'cr.processing': 'Memproses…', 'cr.photoN': 'Gambar {n}',
    'cr.estimate': 'Anggar risiko menunggu lama', 'cr.riskTitle': 'Anggaran risiko menunggu lama', 'cr.avg': 'Purata bagi semua iklan lampau ialah {p}.',
    'cr.riskExplain': 'Ini anggaran kebarangkalian haiwan dengan iklan yang serupa menunggu lebih 100 hari, dipelajari daripada kira-kira 15,000 iklan awam PetFinder.my dari 2018–2019 (AUC model {auc}). Ia anggaran, bukan penilaian terhadap haiwan ini, dan boleh tersilap bagi mana-mana haiwan.',
    'cr.change': 'Perkara yang boleh anda ubah',
    'cr.changeExplain': 'Perubahan dianggarkan dengan menjalankan semula model dengan satu butiran diubah. Ia menunjukkan corak dalam iklan lampau (korelasi), bukan bukti bahawa perubahan itu menyebabkan pengambilan lebih cepat.',
    'sugg.photos': 'Tambah gambar ({a} → {b})', 'sugg.description': 'Tulis cerita yang lebih panjang ({a} → kira-kira 80 perkataan)',
    'sugg.status': 'Sahkan dengan doktor haiwan dan nyatakan status {list} (dikira seolah-olah sudah dibuat)', 'sugg.name': 'Namakan haiwan ini',
    'sugg.line': '{text}: anggaran {from} → {to} ({d} mata)',
    'sugg.none': 'Tiada perubahan paparan yang dapat menurunkan anggaran dengan ketara. Halaman penajaan masih boleh membantu menampung kos.',
    'cr.goals': 'Sasaran penajaan', 'cr.amount': 'Jumlah (RM)', 'cr.invoice': 'Rujukan invois / sebut harga doktor haiwan', 'cr.invoicePh': 'cth. INV-2026-0142',
    'cr.goalsNote': 'Sasaran perubatan memerlukan nombor rujukan invois atau sebut harga doktor haiwan. Penaja dapat melihatnya di halaman.',
    'cr.create': 'Cipta halaman penajaan', 'cr.done': 'Halaman telah dicipta', 'cr.open': 'Buka halaman penajaan',
    'cr.dup': 'Kemungkinan gambar berulang: {list}. Sila pastikan anda tidak menyenaraikan haiwan yang sama dua kali. Gambar yang diguna semula ialah tanda biasa penipuan derma.',
    'cr.dupItem': 'gambar {n} menyerupai gambar di', 'cr.anotherPage': 'halaman lain',
    'cr.storeLocal': 'Mod demo: halaman disimpan dalam pelayar ini sahaja (localStorage). Tetapkan API_BASE dalam js/config.js untuk menggunakan Cloudflare Worker.',
    'cr.storeWorker': 'Disimpan ke pelayan PawPage.',

    'pt.title': 'Taja {name} · PawPage', 'pt.notFound': 'Halaman tidak dijumpai', 'pt.seeAll': 'Lihat semua haiwan', 'pt.back': '← Semua haiwan',
    'pt.friend': 'Seorang rakan berkongsi halaman ini dengan anda.', 'pt.thisPet': 'Haiwan ini', 'pt.synthetic': 'Profil demo (rekaan)',
    'pt.notVerified': 'Penyelamat belum disahkan', 'pt.dup': 'Gambar serupa dengan halaman lain', 'pt.groupOf': 'kumpulan {n} ekor',
    'pt.facts': 'divaksin: {v} · dimandulkan: {s}',
    'pt.riskNote': 'Risiko menunggu lama ialah anggaran daripada corak dalam iklan awam lampau, bukan penilaian terhadap haiwan ini.',
    'pt.story': 'Cerita', 'pt.noStory': 'Belum ada cerita.', 'pt.goals': 'Sasaran', 'pt.sponsors': '{n} penaja', 'pt.sponsor1': '1 penaja', 'pt.first': 'jadilah penaja pertama',
    'pt.match': 'Penaja demo memadankan sumbangan 1:1 (simulasi), sehingga RM{cap} bagi setiap haiwan. Baki padanan RM{left}.',
    'pt.goalOf': 'RM{a} daripada RM{b}', 'pt.invoice': 'ruj. invois doktor haiwan {r}', 'pt.sponsorBtn': 'Taja', 'pt.sponsorAria': 'Taja: {goal}', 'pt.funded': 'Tercapai',
    'pt.recent': 'Penaja terkini', 'pt.gave': '{name} menyumbang RM{a}{m} untuk {goal}', 'pt.matched': ' (+RM{n} dipadankan)', 'pt.anon': 'Insan baik hati',
    'pt.verifyTitle': 'Sahkan sebagai penyelamat (simulasi)',
    'pt.verifyText': 'Anda mencipta halaman ini. Dalam versi sebenar, penyemak akan memeriksa pendaftaran anda dan invois doktor haiwan terkini sebelum lencana dipaparkan. Di sini semakan adalah simulasi.',
    'pt.reg': 'Nombor organisasi atau pendaftaran', 'pt.regOk': 'Saya boleh menunjukkan invois doktor haiwan di atas apabila diminta',
    'pt.verifyBtn': 'Mohon pengesahan (simulasi)', 'pt.confirmInv': 'Sila sahkan bahawa anda boleh menunjukkan invois doktor haiwan.',
    'pt.checking': 'Menyemak pendaftaran… (simulasi)', 'pt.approved': 'Pengesahan diluluskan (simulasi). Lencana kini dipaparkan di halaman ini.',
    'pt.err': 'Tidak dapat memuatkan halaman ini: {e}', 'pt.heroAlt': 'Gambar {name}', 'pt.artAlt': 'Lukisan {species}, belum ada gambar',
    'co.sim': 'BAYARAN SIMULASI. Tiada wang dipindahkan. Demo ini hanya menunjukkan alirannya.', 'co.title': '{goal} untuk {name}',
    'co.amount': 'Jumlah (RM)', 'co.name': 'Nama dalam senarai penaja (pilihan)', 'co.namePh': 'Insan baik hati',
    'co.method': 'Kaedah bayaran (simulasi)', 'co.qr': 'Pindahan bank QR', 'co.card': 'Kad (sandbox)', 'co.qrAria': 'Kod QR simulasi, tidak boleh digunakan untuk membayar',
    'co.qrNote': 'Kod SIMULASI. Kod ini tidak memproses bayaran dan tidak boleh diimbas untuk membuat bayaran.',
    'co.cardLabel': 'Nombor kad (sandbox)', 'co.cardNote': 'Sandbox sahaja. Jangan masukkan kad sebenar. Dalam versi sebenar, penyedia pembayaran berlesen akan mengendalikan langkah ini.',
    'co.cancel': 'Batal', 'co.pay': 'Selesaikan bayaran simulasi', 'co.left': 'RM{n} diperlukan lagi.', 'co.median': 'Jumlah yang dicadangkan ialah median sumbangan terdahulu.',
    'ty.title': 'Terima kasih! (bayaran simulasi)', 'ty.gave': 'Anda menyumbang RM{a} untuk {goal}.', 'ty.gaveMatched': 'Anda menyumbang RM{a} untuk {goal}, dan penaja demo memadankan RM{m}.',
    'ty.cardAlt': 'Kad perkongsian: Saya menaja {name}, {goal}, RM{a}', 'ty.download': 'Muat turun kad', 'ty.share': 'Kongsi pautan', 'ty.copied': 'Pautan disalin.',
    'ty.shareText': 'Saya menaja {name} di PawPage. Anda juga boleh membantu:',
    'card.sponsored': 'Saya menaja', 'card.help': 'Anda juga boleh bantu: pautan dalam hantaran saya', 'card.demo': 'Demo · bayaran simulasi', 'card.shelterPet': 'haiwan perlindungan',

    'wall.title': 'Dinding penaja', 'wall.note': 'Nama pertama dan huruf pangkal sahaja, bukan nama penuh. Sumbangan dalam demo ini adalah simulasi.',
    'wall.anon': '+{n} insan baik hati', 'wall.more': '+{n} lagi', 'wall.gifts': '{n} sumbangan',
    'up.title': 'Berita daripada penyelamat', 'up.post': 'Siarkan ucapan terima kasih', 'up.postNote': 'Sasaran yang tercapai membolehkan anda berkongsi berita siap sedia. Ini hanyalah templat supaya penaja tahu apa yang dijanjikan.',
    'up.btn.thanks': 'Terima kasih penaja: {goal}', 'up.btn.done': 'Tandakan selesai: {goal}', 'up.posted': 'Berita telah disiarkan. Kongsikan supaya penaja tahu ke mana sumbangan mereka pergi.',
    'up.thanks': 'Terima kasih, para penaja! {goal} untuk {name} telah dibiayai sepenuhnya.',
    'up.done.food': 'Makanan {name} untuk seminggu sudah dibeli. Terima kasih, para penaja!', 'up.done.vaccine': '{name} sudah divaksin hari ini. Terima kasih, para penaja!',
    'up.done.deworm': '{name} sudah diberi ubat cacing. Terima kasih, para penaja!', 'up.done.sterilise': '{name} sudah dimandulkan hari ini. Terima kasih, para penaja!',
    'up.card': 'Muat turun kad berita', 'up.cardAlt': 'Kad berita: {text}',
    'wa.btn': 'Kongsi di WhatsApp', 'wa.btnAria': 'Kongsi di WhatsApp: {name} (membuka WhatsApp)',
    'wa.ask': '{name} sedang menunggu di pusat perlindungan dan memerlukan {goal}: RM{left} lagi diperlukan (RM{raised} daripada RM{target} terkumpul). RM5 pun membantu.',
    'wa.askDone': 'Semua sasaran untuk {name} sudah dibiayai. Terima kasih! Kenali {name} di sini:',
    'wa.gave': 'Saya baru menaja {name} ({goal}, RM{a}). RM{left} lagi diperlukan. Boleh bantu juga?',
    'wa.update': 'Berita baik: {update} Seterusnya: {next}, tinggal RM{left}.', 'wa.updateDone': 'Berita baik: {update} Semua sasaran sudah dibiayai.',
    'wa.demo': '(demo PawPage: bayaran simulasi)',
    'card.update': 'Berita terkini', 'card.thanksTo': 'Terima kasih kepada {names}',
    'ab.title': 'Tentang PawPage · cara anggaran berfungsi', 'ab.notTranslated': 'Kandungan halaman ini belum diterjemahkan ke Bahasa Malaysia.',
    'err.goalAmount': '{goal}: masukkan jumlah ringgit penuh (tanpa sen) dari RM1 hingga RM5000.', 'err.invoice': '{goal}: masukkan rujukan invois atau sebut harga doktor haiwan (sekurang-kurangnya 3 huruf atau nombor).',
    'err.noGoal': 'Tandakan sekurang-kurangnya satu sasaran.', 'err.amount': 'Masukkan jumlah ringgit penuh (tanpa sen) dari RM{min} hingga RM{max}.', 'err.left': 'Hanya RM{n} lagi diperlukan untuk sasaran ini. Masukkan RM{n} atau kurang.',
  },
};

const KEY = 'pawpage:lang';
let current = 'en';
try { current = globalThis.localStorage?.getItem(KEY) === 'ms' ? 'ms' : 'en'; } catch { /* storage blocked */ }

export const getLang = () => current;
export function setLang(lang) {
  current = lang === 'ms' ? 'ms' : 'en';
  try { globalThis.localStorage?.setItem(KEY, current); } catch { /* ignore */ }
}

export function t(key, vars = {}) {
  const s = DICT[current][key] ?? DICT.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function applyI18n(doc = document) {
  doc.documentElement.lang = current;
  for (const el of doc.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of doc.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const el of doc.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const el of doc.querySelectorAll('[data-i18n-alt]')) el.alt = t(el.dataset.i18nAlt);
}

/** Translate the page, add the EN/BM toggle to the header nav and the BM draft note to the footer. Toggling reloads. */
export function mountLang(doc = document) {
  applyI18n(doc);
  const nav = doc.querySelector('header.top nav');
  if (nav && !doc.getElementById('langBtn')) {
    const b = doc.createElement('button');
    b.type = 'button'; b.id = 'langBtn'; b.className = 'lang';
    b.textContent = t('lang.toggle');
    b.setAttribute('aria-label', t('lang.toggleAria'));
    b.lang = current === 'en' ? 'ms' : 'en';
    b.addEventListener('click', () => { setLang(current === 'en' ? 'ms' : 'en'); location.reload(); });
    nav.appendChild(b);
  }
  const note = t('lang.draft');
  const f = doc.querySelector('footer');
  if (note && f && !doc.getElementById('langDraft')) {
    const p = doc.createElement('p'); p.id = 'langDraft'; p.textContent = note; f.prepend(p);
  }
}
