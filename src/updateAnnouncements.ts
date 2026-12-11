import { NOVACORD_LANGUAGES, type NovaCordLanguage } from './languagePreferences'

export type UpdateAnnouncementCopy = {
  title: string
  intro: string
  features: readonly string[]
  acknowledge: string
  saveError: string
}

const baseUpdateAnnouncementCopy: Record<NovaCordLanguage, UpdateAnnouncementCopy> = {
  fr: {
    title: 'NovaCord a été mis à jour',
    intro: 'Organise tes serveurs, crée des groupes de discussion et découvre les dernières nouveautés NovaCord. Le bug de synchronisation des groupes privés est résolu.',
    features: [
      'Nouvelle barre latérale NovaCord : icônes de serveurs, sélection animée et infobulles.',
      'Accès direct à la découverte, à la création et à la jonction de serveurs.',
      'Les nouveaux serveurs apparaissent dans l’annuaire public et peuvent être rejoints sans invitation.',
      'Le raccourci Mes bots reste accessible depuis la barre d’accueil.',
      'Nouvel espace Partenariats sur la page Amis : collaborations à la une, rotation partagée toutes les 24 h et gestion réservée au staff.',
    ],
    acknowledge: 'Compris',
    saveError: 'Impossible d’enregistrer la lecture de cette annonce. Réessayez.',
  },
  en: {
    title: 'NovaCord has been updated',
    intro: 'Here’s what’s new since your last visit. The private group sync issue has been fixed.',
    features: [
      'Choose a language before signing in, with 31 languages available.',
      'Settings navigation and account sections have been redesigned.',
      'Private and voice call controls and status displays have been improved.',
      'Automatic updates wait until NovaCord is idle before applying.',
      'A new Partnerships space on Friends highlights collaborations, rotates every 24 hours for everyone, and includes staff-only management.',
    ],
    acknowledge: 'Got it',
    saveError: 'Could not save that you read this notice. Please try again.',
  },
  es: {
    title: 'NovaCord se ha actualizado',
    intro: 'Novedades desde tu última visita.',
    features: [
      'Elige el idioma antes de iniciar sesión; hay 31 idiomas disponibles.',
      'Se rediseñaron la navegación de ajustes y las secciones de la cuenta.',
      'Se mejoraron los controles y estados de llamadas privadas y de voz.',
      'Las actualizaciones automáticas esperan a que NovaCord esté inactivo.',
      'Nuevo espacio de colaboraciones en Amigos, con rotación compartida cada 24 horas y gestión exclusiva para el equipo.',
    ],
    acknowledge: 'Entendido',
    saveError: 'No se pudo guardar que leíste este aviso. Inténtalo de nuevo.',
  },
  de: {
    title: 'NovaCord wurde aktualisiert',
    intro: 'Das ist neu seit deinem letzten Besuch.',
    features: [
      'Wähle vor der Anmeldung aus 31 verfügbaren Sprachen.',
      'Navigation und Kontobereiche in den Einstellungen wurden überarbeitet.',
      'Steuerung und Status privater Sprach- und Videoanrufe wurden verbessert.',
      'Automatische Updates warten, bis NovaCord inaktiv ist.',
      'Neuer Partnerschaftsbereich auf der Freundeseite mit gemeinsamer 24-Stunden-Rotation und Verwaltung nur für das Team.',
    ],
    acknowledge: 'Verstanden',
    saveError: 'Der Hinweis konnte nicht als gelesen gespeichert werden. Bitte versuche es erneut.',
  },
  pt: {
    title: 'O NovaCord foi atualizado',
    intro: 'Eis as novidades desde a tua última visita.',
    features: [
      'Escolhe o idioma antes de iniciar sessão; estão disponíveis 31 idiomas.',
      'A navegação e as secções da conta nas definições foram renovadas.',
      'Os controlos e estados das chamadas privadas e de voz foram melhorados.',
      'As atualizações automáticas aguardam até o NovaCord estar inativo.',
      'Novo espaço de parcerias na página Amigos, com rotação partilhada a cada 24 horas e gestão exclusiva da equipa.',
    ],
    acknowledge: 'Entendi',
    saveError: 'Não foi possível guardar a leitura deste aviso. Tenta novamente.',
  },
  'pt-BR': {
    title: 'O NovaCord foi atualizado',
    intro: 'Veja as novidades desde sua última visita.',
    features: [
      'Escolha o idioma antes de entrar; há 31 idiomas disponíveis.',
      'A navegação e as seções da conta nas configurações foram renovadas.',
      'Os controles e status das chamadas privadas e de voz foram aprimorados.',
      'As atualizações automáticas aguardam o NovaCord ficar inativo.',
      'Novo espaço de parcerias na página Amigos, com rotação compartilhada a cada 24 horas e gerenciamento exclusivo da equipe.',
    ],
    acknowledge: 'Entendi',
    saveError: 'Não foi possível salvar que você leu este aviso. Tente novamente.',
  },
  it: {
    title: 'NovaCord è stato aggiornato',
    intro: 'Ecco le novità dalla tua ultima visita.',
    features: [
      'Scegli la lingua prima di accedere: ne sono disponibili 31.',
      'La navigazione e le sezioni dell’account nelle impostazioni sono state rinnovate.',
      'Sono stati migliorati i controlli e gli stati delle chiamate private e vocali.',
      'Gli aggiornamenti automatici attendono che NovaCord sia inattivo.',
      'Nuovo spazio Partnership nella pagina Amici, con rotazione condivisa ogni 24 ore e gestione riservata allo staff.',
    ],
    acknowledge: 'Ho capito',
    saveError: 'Impossibile salvare la lettura di questo avviso. Riprova.',
  },
  nl: {
    title: 'NovaCord is bijgewerkt',
    intro: 'Dit is er nieuw sinds je laatste bezoek.',
    features: [
      'Kies vóór het inloggen uit 31 beschikbare talen.',
      'De navigatie en accountonderdelen in de instellingen zijn vernieuwd.',
      'De bediening en status van privé- en spraakgesprekken zijn verbeterd.',
      'Automatische updates wachten tot NovaCord niet actief is.',
      'Nieuwe partnersectie op de Vriendenpagina, met een gedeelde rotatie om de 24 uur en beheer voorbehouden aan het team.',
    ],
    acknowledge: 'Begrepen',
    saveError: 'Je leesbevestiging kon niet worden opgeslagen. Probeer het opnieuw.',
  },
  ru: {
    title: 'NovaCord обновлён',
    intro: 'Что нового с вашего последнего визита.',
    features: [
      'Выбор языка до входа: доступен 31 язык.',
      'Обновлены навигация настроек и разделы аккаунта.',
      'Улучшены элементы управления и статусы личных и голосовых звонков.',
      'Автоматическое обновление ждёт, пока NovaCord не используется.',
      'Новое пространство партнёрств на странице друзей: общая ротация каждые 24 часа и управление только для команды.',
    ],
    acknowledge: 'Понятно',
    saveError: 'Не удалось сохранить отметку о прочтении. Попробуйте ещё раз.',
  },
  uk: {
    title: 'NovaCord оновлено',
    intro: 'Що нового від вашого останнього візиту.',
    features: [
      'Вибір мови до входу: доступна 31 мова.',
      'Оновлено навігацію налаштувань і розділи облікового запису.',
      'Покращено керування та статуси приватних і голосових викликів.',
      'Автоматичне оновлення чекає, доки NovaCord не використовується.',
      'Новий простір партнерств на сторінці друзів: спільна ротація кожні 24 години та керування лише для команди.',
    ],
    acknowledge: 'Зрозуміло',
    saveError: 'Не вдалося зберегти позначку про прочитання. Спробуйте ще раз.',
  },
  pl: {
    title: 'NovaCord został zaktualizowany',
    intro: 'Nowości od Twojej ostatniej wizyty.',
    features: [
      'Wybierz język przed zalogowaniem — dostępnych jest 31 języków.',
      'Odświeżono nawigację ustawień i sekcje konta.',
      'Ulepszono sterowanie i status połączeń prywatnych oraz głosowych.',
      'Automatyczna aktualizacja czeka, aż NovaCord będzie nieaktywny.',
      'Nowa sekcja partnerstw na stronie znajomych, ze wspólną rotacją co 24 godziny i zarządzaniem tylko dla zespołu.',
    ],
    acknowledge: 'Rozumiem',
    saveError: 'Nie udało się zapisać potwierdzenia przeczytania. Spróbuj ponownie.',
  },
  tr: {
    title: 'NovaCord güncellendi',
    intro: 'Son ziyaretinden bu yana yapılan yenilikler.',
    features: [
      'Giriş yapmadan önce 31 dil arasından seçim yap.',
      'Ayarlar gezinmesi ve hesap bölümleri yenilendi.',
      'Özel ve sesli arama kontrolleri ile durumları iyileştirildi.',
      'Otomatik güncellemeler NovaCord boşta olana kadar bekler.',
      'Arkadaşlar sayfasında ortaklık alanı: herkes için 24 saatte bir dönüşüm ve yalnızca ekip için yönetim.',
    ],
    acknowledge: 'Anladım',
    saveError: 'Bu bildirimi okuduğun kaydedilemedi. Lütfen tekrar dene.',
  },
  ar: {
    title: 'تم تحديث NovaCord',
    intro: 'إليك الجديد منذ زيارتك الأخيرة.',
    features: [
      'اختر اللغة قبل تسجيل الدخول من بين 31 لغة متاحة.',
      'تم تجديد التنقل في الإعدادات وأقسام الحساب.',
      'تحسنت عناصر التحكم وحالات المكالمات الخاصة والصوتية.',
      'ينتظر التحديث التلقائي حتى يصبح NovaCord غير نشط.',
      'مساحة جديدة للشراكات في صفحة الأصدقاء، بتناوب مشترك كل 24 ساعة وإدارة مخصصة لفريق العمل.',
    ],
    acknowledge: 'حسنًا',
    saveError: 'تعذر حفظ تأكيد قراءة هذا الإشعار. حاول مرة أخرى.',
  },
  ja: {
    title: 'NovaCordが更新されました',
    intro: '前回のご利用から追加・改善された内容です。',
    features: [
      'ログイン前に、31言語から表示言語を選べます。',
      '設定のナビゲーションとアカウント項目を刷新しました。',
      'プライベート通話とボイス通話の操作・状態表示を改善しました。',
      'NovaCordが操作されていないときに自動更新を適用します。',
      'フレンドページにパートナー紹介を追加。全ユーザー共通で24時間ごとに切り替わり、管理はスタッフ限定です。',
    ],
    acknowledge: '確認しました',
    saveError: 'お知らせを読んだことを保存できませんでした。もう一度お試しください。',
  },
  ko: {
    title: 'NovaCord가 업데이트되었습니다',
    intro: '지난 방문 이후 새로워진 내용을 확인하세요.',
    features: [
      '로그인 전에 31개 언어 중 하나를 선택할 수 있습니다.',
      '설정 탐색과 계정 섹션을 새롭게 구성했습니다.',
      '개인 통화와 음성 통화의 제어 및 상태 표시를 개선했습니다.',
      'NovaCord가 유휴 상태일 때 자동 업데이트를 적용합니다.',
      '친구 페이지에 파트너십 공간을 추가했습니다. 모두에게 24시간마다 동일하게 전환되며 관리는 스태프만 할 수 있습니다.',
    ],
    acknowledge: '확인',
    saveError: '이 알림을 읽은 상태로 저장하지 못했습니다. 다시 시도하세요.',
  },
  'zh-CN': {
    title: 'NovaCord 已更新',
    intro: '以下是你上次访问后推出的改进。',
    features: [
      '登录前可从 31 种语言中选择界面语言。',
      '重新设计了设置导航和账户分区。',
      '改进了私密通话和语音通话的控制项与状态显示。',
      'NovaCord 空闲时才会自动安装更新。',
      '好友页面新增合作伙伴展示区，全体用户每 24 小时同步轮换，管理仅限工作人员。',
    ],
    acknowledge: '知道了',
    saveError: '无法保存已读状态，请重试。',
  },
  'zh-TW': {
    title: 'NovaCord 已更新',
    intro: '以下是你上次造訪後推出的改進。',
    features: [
      '登入前可從 31 種語言中選擇介面語言。',
      '重新設計了設定導覽與帳戶區塊。',
      '改善了私人通話與語音通話的控制項和狀態顯示。',
      'NovaCord 閒置時才會自動安裝更新。',
      '好友頁面新增合作夥伴專區，所有使用者每 24 小時同步輪替，僅限工作人員管理。',
    ],
    acknowledge: '知道了',
    saveError: '無法儲存已讀狀態，請再試一次。',
  },
  hi: {
    title: 'NovaCord अपडेट हो गया है',
    intro: 'आपकी पिछली विज़िट के बाद हुए बदलाव।',
    features: [
      'साइन इन करने से पहले 31 भाषाओं में से चुनें।',
      'सेटिंग नेविगेशन और खाता अनुभागों को नया रूप दिया गया है।',
      'निजी और वॉइस कॉल के नियंत्रण और स्थिति प्रदर्शन बेहतर किए गए हैं।',
      'NovaCord निष्क्रिय होने पर ही स्वचालित अपडेट लागू होते हैं।',
      'मित्र पेज पर नई साझेदारी जगह: सभी के लिए हर 24 घंटे में समान रोटेशन और केवल स्टाफ के लिए प्रबंधन।',
    ],
    acknowledge: 'समझ गया',
    saveError: 'इस सूचना को पढ़ा हुआ सहेजा नहीं जा सका। फिर से कोशिश करें।',
  },
  id: {
    title: 'NovaCord telah diperbarui',
    intro: 'Berikut perubahan sejak kunjungan terakhirmu.',
    features: [
      'Pilih bahasa sebelum masuk; tersedia 31 bahasa.',
      'Navigasi pengaturan dan bagian akun telah diperbarui.',
      'Kontrol dan status panggilan pribadi serta suara telah ditingkatkan.',
      'Pembaruan otomatis menunggu hingga NovaCord tidak aktif.',
      'Ruang kemitraan baru di halaman Teman, dengan rotasi bersama setiap 24 jam dan pengelolaan khusus staf.',
    ],
    acknowledge: 'Mengerti',
    saveError: 'Status telah membaca pemberitahuan ini tidak dapat disimpan. Coba lagi.',
  },
  th: {
    title: 'อัปเดต NovaCord แล้ว',
    intro: 'สิ่งใหม่ตั้งแต่ครั้งล่าสุดที่คุณเข้ามา',
    features: [
      'เลือกภาษาก่อนเข้าสู่ระบบได้จาก 31 ภาษา',
      'ปรับโฉมการนำทางในการตั้งค่าและส่วนต่าง ๆ ของบัญชี',
      'ปรับปรุงการควบคุมและสถานะของสายส่วนตัวและสายเสียง',
      'ระบบจะรอให้ NovaCord ว่างก่อนติดตั้งการอัปเดตอัตโนมัติ',
      'เพิ่มพื้นที่พาร์ทเนอร์ในหน้าเพื่อน หมุนเวียนพร้อมกันทุก 24 ชั่วโมง และให้ทีมงานจัดการเท่านั้น',
    ],
    acknowledge: 'รับทราบ',
    saveError: 'บันทึกสถานะการอ่านประกาศไม่ได้ โปรดลองอีกครั้ง',
  },
  vi: {
    title: 'NovaCord đã được cập nhật',
    intro: 'Những thay đổi kể từ lần truy cập trước của bạn.',
    features: [
      'Chọn ngôn ngữ trước khi đăng nhập, với 31 ngôn ngữ khả dụng.',
      'Làm mới điều hướng cài đặt và các mục tài khoản.',
      'Cải thiện điều khiển và trạng thái cuộc gọi riêng tư, cuộc gọi thoại.',
      'Cập nhật tự động sẽ chờ đến khi NovaCord không hoạt động.',
      'Không gian đối tác mới trên trang Bạn bè, luân phiên đồng bộ mỗi 24 giờ và chỉ nhân viên mới được quản lý.',
    ],
    acknowledge: 'Đã hiểu',
    saveError: 'Không thể lưu trạng thái đã đọc thông báo. Vui lòng thử lại.',
  },
  el: {
    title: 'Το NovaCord ενημερώθηκε',
    intro: 'Δες τι νέο υπάρχει από την τελευταία σου επίσκεψη.',
    features: [
      'Επίλεξε γλώσσα πριν συνδεθείς από 31 διαθέσιμες γλώσσες.',
      'Ανανεώθηκαν η πλοήγηση των ρυθμίσεων και οι ενότητες λογαριασμού.',
      'Βελτιώθηκαν τα χειριστήρια και οι ενδείξεις ιδιωτικών και φωνητικών κλήσεων.',
      'Οι αυτόματες ενημερώσεις περιμένουν μέχρι το NovaCord να είναι ανενεργό.',
      'Νέος χώρος συνεργασιών στη σελίδα Φίλοι, με κοινή εναλλαγή κάθε 24 ώρες και διαχείριση μόνο από το προσωπικό.',
    ],
    acknowledge: 'Εντάξει',
    saveError: 'Δεν ήταν δυνατή η αποθήκευση της ανάγνωσης. Δοκίμασε ξανά.',
  },
  sv: {
    title: 'NovaCord har uppdaterats',
    intro: 'Det här är nytt sedan ditt senaste besök.',
    features: [
      'Välj språk innan du loggar in; 31 språk finns tillgängliga.',
      'Inställningarnas navigering och kontosektioner har gjorts om.',
      'Kontroller och status för privata samtal och röstsamtal har förbättrats.',
      'Automatiska uppdateringar väntar tills NovaCord är inaktivt.',
      'Nytt partnerskapsutrymme på vänsidan, med gemensam rotation var 24:e timme och hantering endast för personal.',
    ],
    acknowledge: 'Jag förstår',
    saveError: 'Det gick inte att spara att du läst meddelandet. Försök igen.',
  },
  da: {
    title: 'NovaCord er blevet opdateret',
    intro: 'Her er nyt siden dit seneste besøg.',
    features: [
      'Vælg sprog, før du logger ind; 31 sprog er tilgængelige.',
      'Navigationen i indstillingerne og kontoafsnittene er blevet fornyet.',
      'Styring og status for private opkald og taleopkald er forbedret.',
      'Automatiske opdateringer venter, indtil NovaCord er inaktivt.',
      'Nyt partnerskabsområde på vennesiden med fælles rotation hver 24. time og administration kun for medarbejdere.',
    ],
    acknowledge: 'Forstået',
    saveError: 'Det kunne ikke gemmes, at du har læst beskeden. Prøv igen.',
  },
  no: {
    title: 'NovaCord er oppdatert',
    intro: 'Dette er nytt siden forrige besøk.',
    features: [
      'Velg språk før du logger inn; 31 språk er tilgjengelige.',
      'Navigasjonen i innstillingene og kontodelene er fornyet.',
      'Kontroller og status for private samtaler og taleanrop er forbedret.',
      'Automatiske oppdateringer venter til NovaCord er inaktivt.',
      'Nytt partnerskapsområde på vennesiden, med felles rotasjon hver 24. time og administrering kun for ansatte.',
    ],
    acknowledge: 'Skjønner',
    saveError: 'Kunne ikke lagre at du har lest meldingen. Prøv igjen.',
  },
  fi: {
    title: 'NovaCord on päivitetty',
    intro: 'Tässä uudet asiat edellisen käyntisi jälkeen.',
    features: [
      'Valitse kieli ennen kirjautumista; vaihtoehtoja on 31.',
      'Asetusten navigointi ja tiliosiot on uudistettu.',
      'Yksityis- ja äänipuheluiden ohjaimia ja tilatietoja on parannettu.',
      'Automaattiset päivitykset odottavat, kunnes NovaCord on käyttämättä.',
      'Uusi kumppanuusalue kaverisivulla, yhteinen 24 tunnin vaihtuminen ja hallinta vain henkilöstölle.',
    ],
    acknowledge: 'Selvä',
    saveError: 'Ilmoituksen lukemista ei voitu tallentaa. Yritä uudelleen.',
  },
  cs: {
    title: 'NovaCord byl aktualizován',
    intro: 'Novinky od tvé poslední návštěvy.',
    features: [
      'Před přihlášením si můžeš vybrat z 31 jazyků.',
      'Přepracovali jsme navigaci nastavení a sekce účtu.',
      'Vylepšili jsme ovládání a stav soukromých i hlasových hovorů.',
      'Automatické aktualizace počkají, až NovaCord nebude aktivní.',
      'Nový prostor partnerství na stránce Přátelé, se společným střídáním každých 24 hodin a správou pouze pro tým.',
    ],
    acknowledge: 'Rozumím',
    saveError: 'Nepodařilo se uložit potvrzení o přečtení. Zkus to znovu.',
  },
  ro: {
    title: 'NovaCord a fost actualizat',
    intro: 'Noutăți de la ultima ta vizită.',
    features: [
      'Alege limba înainte de autentificare; sunt disponibile 31 de limbi.',
      'Navigarea setărilor și secțiunile contului au fost refăcute.',
      'Am îmbunătățit comenzile și stările apelurilor private și vocale.',
      'Actualizările automate așteaptă până când NovaCord nu este folosit.',
      'Un nou spațiu de parteneriate în pagina Prieteni, cu rotație comună la fiecare 24 de ore și administrare doar pentru echipă.',
    ],
    acknowledge: 'Am înțeles',
    saveError: 'Nu am putut salva confirmarea de citire. Încearcă din nou.',
  },
  hu: {
    title: 'A NovaCord frissült',
    intro: 'Újdonságok a legutóbbi látogatásod óta.',
    features: [
      'Bejelentkezés előtt 31 nyelv közül választhatsz.',
      'Megújult a beállítások navigációja és a fiók szekciói.',
      'Fejlesztettük a privát és hanghívások vezérlőit és állapotjelzéseit.',
      'Az automatikus frissítés megvárja, amíg a NovaCord tétlen.',
      'Új partneri terület az Ismerősök oldalon, közös 24 órás váltással és kizárólag a csapat számára elérhető kezeléssel.',
    ],
    acknowledge: 'Rendben',
    saveError: 'Nem sikerült elmenteni az olvasási visszaigazolást. Próbáld újra.',
  },
  hr: {
    title: 'NovaCord je ažuriran',
    intro: 'Novosti od tvoje posljednje posjete.',
    features: [
      'Odaberi jezik prije prijave; dostupno je 31 jezika.',
      'Redizajnirani su navigacija postavki i odjeljci računa.',
      'Poboljšane su kontrole i status privatnih i glasovnih poziva.',
      'Automatska ažuriranja čekaju dok NovaCord nije aktivan.',
      'Novi prostor partnerstava na stranici prijatelja, sa zajedničkom rotacijom svakih 24 sata i upravljanjem samo za osoblje.',
    ],
    acknowledge: 'U redu',
    saveError: 'Nije moguće spremiti potvrdu čitanja. Pokušaj ponovno.',
  },
  he: {
    title: 'NovaCord עודכן',
    intro: 'אלה החידושים מאז הביקור האחרון שלך.',
    features: [
      'אפשר לבחור שפה לפני הכניסה, מתוך 31 שפות זמינות.',
      'ניווט ההגדרות ומקטעי החשבון עוצבו מחדש.',
      'שופרו הבקרים והמצבים של שיחות פרטיות ושיחות קוליות.',
      'עדכונים אוטומטיים ממתינים עד ש-NovaCord לא יהיה בשימוש.',
      'מרחב שותפויות חדש בעמוד החברים, עם תחלופה משותפת כל 24 שעות וניהול לצוות בלבד.',
    ],
    acknowledge: 'הבנתי',
    saveError: 'לא ניתן לשמור שההודעה נקראה. כדאי לנסות שוב.',
  },
}

const groupAndFolderFeatures: Record<NovaCordLanguage, readonly [string, string]> = {
  fr: [
    'Crée des groupes de discussion privés et invite tes amis, jusqu’à 20 personnes par groupe.',
    'Range tes serveurs dans des dossiers depuis la barre latérale.',
  ],
  en: [
    'Create private group chats and invite friends, with up to 20 people per group.',
    'Organize your servers into folders from the sidebar.',
  ],
  es: [
    'Crea grupos privados e invita a tus amigos, con hasta 20 personas por grupo.',
    'Organiza tus servidores en carpetas desde la barra lateral.',
  ],
  de: [
    'Erstelle private Gruppenchats und lade Freunde ein – mit bis zu 20 Personen pro Gruppe.',
    'Ordne deine Server in Ordnern in der Seitenleiste.',
  ],
  pt: [
    'Cria grupos privados e convida os teus amigos, até 20 pessoas por grupo.',
    'Organiza os teus servidores em pastas na barra lateral.',
  ],
  'pt-BR': [
    'Crie grupos privados e convide seus amigos, com até 20 pessoas por grupo.',
    'Organize seus servidores em pastas na barra lateral.',
  ],
  it: [
    'Crea gruppi privati e invita i tuoi amici, fino a 20 persone per gruppo.',
    'Organizza i server in cartelle dalla barra laterale.',
  ],
  nl: [
    'Maak privégroepen en nodig vrienden uit, met maximaal 20 personen per groep.',
    'Orden je servers in mappen vanuit de zijbalk.',
  ],
  ru: [
    'Создавай приватные группы и приглашай друзей — до 20 участников в каждой.',
    'Сортируй серверы по папкам на боковой панели.',
  ],
  uk: [
    'Створюй приватні групи та запрошуй друзів — до 20 учасників у кожній.',
    'Впорядковуй сервери за папками на бічній панелі.',
  ],
  pl: [
    'Twórz prywatne grupy i zapraszaj znajomych — do 20 osób w każdej grupie.',
    'Porządkuj serwery w folderach na pasku bocznym.',
  ],
  tr: [
    'Özel grup sohbetleri oluştur ve arkadaşlarını davet et; her grupta en fazla 20 kişi.',
    'Sunucularını kenar çubuğundaki klasörlerde düzenle.',
  ],
  ar: [
    'أنشئ مجموعات خاصة وادعُ أصدقاءك، بحد أقصى 20 شخصًا في كل مجموعة.',
    'نظّم خوادمك في مجلدات من الشريط الجانبي.',
  ],
  ja: [
    'プライベートグループを作成して友達を招待できます。各グループは最大20人です。',
    'サイドバーでサーバーをフォルダーに整理できます。',
  ],
  ko: [
    '비공개 그룹을 만들고 친구를 초대하세요. 그룹당 최대 20명까지 참여할 수 있습니다.',
    '사이드바에서 서버를 폴더별로 정리하세요.',
  ],
  'zh-CN': [
    '创建私人群聊并邀请好友，每个群组最多 20 人。',
    '在侧边栏中将服务器整理到文件夹。',
  ],
  'zh-TW': [
    '建立私人群組並邀請好友，每個群組最多 20 人。',
    '在側邊欄中將伺服器整理到資料夾。',
  ],
  hi: [
    'निजी समूह चैट बनाएँ और दोस्तों को आमंत्रित करें; हर समूह में अधिकतम 20 लोग।',
    'साइडबार से अपने सर्वर को फ़ोल्डरों में व्यवस्थित करें।',
  ],
  id: [
    'Buat grup privat dan undang teman, hingga 20 orang per grup.',
    'Atur server ke dalam folder dari bilah sisi.',
  ],
  th: [
    'สร้างกลุ่มส่วนตัวและเชิญเพื่อนเข้าร่วมได้สูงสุด 20 คนต่อกลุ่ม',
    'จัดระเบียบเซิร์ฟเวอร์เป็นโฟลเดอร์จากแถบด้านข้าง',
  ],
  vi: [
    'Tạo nhóm riêng tư và mời bạn bè, tối đa 20 người mỗi nhóm.',
    'Sắp xếp máy chủ vào thư mục từ thanh bên.',
  ],
  el: [
    'Δημιούργησε ιδιωτικές ομάδες και κάλεσε φίλους, έως 20 άτομα ανά ομάδα.',
    'Οργάνωσε τους διακομιστές σου σε φακέλους από την πλαϊνή γραμμή.',
  ],
  sv: [
    'Skapa privata gruppchattar och bjud in vänner, upp till 20 personer per grupp.',
    'Ordna dina servrar i mappar från sidofältet.',
  ],
  da: [
    'Opret private gruppechats, og invitér venner — op til 20 personer pr. gruppe.',
    'Organisér dine servere i mapper fra sidepanelet.',
  ],
  no: [
    'Opprett private gruppechatter og inviter venner, med opptil 20 personer per gruppe.',
    'Organiser serverne dine i mapper fra sidepanelet.',
  ],
  fi: [
    'Luo yksityisiä ryhmäkeskusteluja ja kutsu ystäviä, enintään 20 henkilöä ryhmässä.',
    'Järjestä palvelimet kansioihin sivupalkista.',
  ],
  cs: [
    'Vytvářej soukromé skupinové chaty a pozvi přátele, až 20 osob ve skupině.',
    'Uspořádej servery do složek na postranním panelu.',
  ],
  ro: [
    'Creează grupuri private și invită prieteni, cu până la 20 de persoane în fiecare grup.',
    'Organizează serverele în dosare din bara laterală.',
  ],
  hu: [
    'Hozz létre privát csoportokat, és hívj meg barátokat — csoportonként legfeljebb 20 főt.',
    'Rendezd mappákba a szervereidet az oldalsávon.',
  ],
  hr: [
    'Stvori privatne grupne razgovore i pozovi prijatelje — do 20 osoba u grupi.',
    'Organiziraj poslužitelje u mape na bočnoj traci.',
  ],
  he: [
    'אפשר ליצור קבוצות פרטיות ולהזמין חברים, עד 20 אנשים בקבוצה.',
    'אפשר לארגן את השרתים בתיקיות בסרגל הצד.',
  ],
}

for (const { code } of NOVACORD_LANGUAGES) {
  const copy = baseUpdateAnnouncementCopy[code]
  baseUpdateAnnouncementCopy[code] = {
    ...copy,
    features: [...copy.features, ...groupAndFolderFeatures[code]],
  }
}

export const updateAnnouncementCopy = baseUpdateAnnouncementCopy

const updateAnnouncementStorageKey = (accountId: string) => `novacord:update-announcement:${accountId}`

export function hasUnreadUpdateAnnouncement(
  accountId: string,
  version: string,
  storage: Pick<Storage, 'getItem'> = localStorage,
): boolean {
  if (!accountId || !version) return false
  try {
    return storage.getItem(updateAnnouncementStorageKey(accountId)) !== version
  } catch (error) {
    console.error('Impossible de vérifier si l’annonce de mise à jour a été lue.', error)
    return true
  }
}

export function markUpdateAnnouncementRead(
  accountId: string,
  version: string,
  storage: Pick<Storage, 'setItem'> = localStorage,
): boolean {
  if (!accountId || !version) return false
  try {
    storage.setItem(updateAnnouncementStorageKey(accountId), version)
    return true
  } catch (error) {
    console.error('Impossible d’enregistrer la lecture de l’annonce de mise à jour.', error)
    return false
  }
}
