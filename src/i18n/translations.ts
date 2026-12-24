export type AppLanguageCode =
  | 'fr'
  | 'en'
  | 'es'
  | 'pt'
  | 'ar'
  | 'de'
  | 'it'
  | 'zh'
  | 'ru'
  | 'hi'
  | 'tr'
  | 'sw';

export interface LanguageOption {
  code: AppLanguageCode;
  label: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {code: 'fr', label: 'Français', dir: 'ltr'},
  {code: 'en', label: 'English', dir: 'ltr'},
  {code: 'es', label: 'Español', dir: 'ltr'},
  {code: 'pt', label: 'Português', dir: 'ltr'},
  {code: 'ar', label: 'العربية', dir: 'rtl'},
  {code: 'de', label: 'Deutsch', dir: 'ltr'},
  {code: 'it', label: 'Italiano', dir: 'ltr'},
  {code: 'zh', label: '中文', dir: 'ltr'},
  {code: 'ru', label: 'Русский', dir: 'ltr'},
  {code: 'hi', label: 'हिन्दी', dir: 'ltr'},
  {code: 'tr', label: 'Türkçe', dir: 'ltr'},
  {code: 'sw', label: 'Kiswahili', dir: 'ltr'},
];

export interface UiStrings {
  navSearch: string;
  navTrainings: string;
  navAlerts: string;
  navApplications: string;
  navProfile: string;
  titleSearch: string;
  titleTrainings: string;
  titleAlerts: string;
  titleApplications: string;
  titleProfile: string;
  newAlert: string;
  openMenu: string;
  closeMenu: string;
  localStorageNote: string;
  moreLanguages: string;
  translateTooltip: string;
  newCountSuffix: string;
}

export const TRANSLATIONS: Record<AppLanguageCode, UiStrings> = {
  fr: {
    navSearch: 'Recherche',
    navTrainings: 'Formations',
    navAlerts: 'Alertes',
    navApplications: 'Candidatures',
    navProfile: 'Mon profil',
    titleSearch: 'Recherche d’emploi',
    titleTrainings: 'Formations disponibles',
    titleAlerts: 'Alertes automatiques',
    titleApplications: 'Suivi des candidatures',
    titleProfile: 'Mon profil',
    newAlert: 'Nouvelle alerte',
    openMenu: 'Ouvrir le menu',
    closeMenu: 'Fermer le menu',
    localStorageNote: 'Les alertes, votre profil et vos candidatures sont enregistrés localement sur cet appareil.',
    moreLanguages: 'Autres langues (Google Traduction)',
    translateTooltip: 'Langue du site',
    newCountSuffix: 'nouv.',
  },
  en: {
    navSearch: 'Search',
    navTrainings: 'Trainings',
    navAlerts: 'Alerts',
    navApplications: 'Applications',
    navProfile: 'My profile',
    titleSearch: 'Job Search',
    titleTrainings: 'Available Trainings',
    titleAlerts: 'Automated Alerts',
    titleApplications: 'Application Tracker',
    titleProfile: 'My Profile',
    newAlert: 'New alert',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    localStorageNote: 'Alerts, profile, and applications are saved locally on this device.',
    moreLanguages: 'More languages (Google Translate)',
    translateTooltip: 'Site language',
    newCountSuffix: 'new',
  },
  es: {
    navSearch: 'Buscar',
    navTrainings: 'Formación',
    navAlerts: 'Alertas',
    navApplications: 'Candidaturas',
    navProfile: 'Mi perfil',
    titleSearch: 'Búsqueda de empleo',
    titleTrainings: 'Formaciones disponibles',
    titleAlerts: 'Alertas automáticas',
    titleApplications: 'Seguimiento de candidaturas',
    titleProfile: 'Mi perfil',
    newAlert: 'Nueva alerta',
    openMenu: 'Abrir menú',
    closeMenu: 'Cerrar menú',
    localStorageNote: 'Las alertas, tu perfil y candidaturas se guardan localmente en este dispositivo.',
    moreLanguages: 'Más idiomas (Traductor de Google)',
    translateTooltip: 'Idioma del sitio',
    newCountSuffix: 'nuevas',
  },
  pt: {
    navSearch: 'Pesquisa',
    navTrainings: 'Formações',
    navAlerts: 'Alertas',
    navApplications: 'Candidaturas',
    navProfile: 'Meu perfil',
    titleSearch: 'Busca de emprego',
    titleTrainings: 'Formações disponíveis',
    titleAlerts: 'Alertas automáticos',
    titleApplications: 'Acompanhamento de candidaturas',
    titleProfile: 'Meu perfil',
    newAlert: 'Novo alerta',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    localStorageNote: 'Alertas, perfil e candidaturas são salvos localmente neste dispositivo.',
    moreLanguages: 'Mais idiomas (Google Tradutor)',
    translateTooltip: 'Idioma do site',
    newCountSuffix: 'novas',
  },
  ar: {
    navSearch: 'بحث',
    navTrainings: 'التدريب',
    navAlerts: 'التنبيهات',
    navApplications: 'الطلبات',
    navProfile: 'ملفي',
    titleSearch: 'البحث عن وظيفة',
    titleTrainings: 'الدورات التدريبية المتاحة',
    titleAlerts: 'التنبيهات التلقائية',
    titleApplications: 'متابعة طلبات التوظيف',
    titleProfile: 'ملفي الشخصي',
    newAlert: 'تنبيه جديد',
    openMenu: 'فتح القائمة',
    closeMenu: 'إغلاق القائمة',
    localStorageNote: 'تُحفظ التنبيهات وملفك الشخصي وطلباتك محليًا على هذا الجهاز.',
    moreLanguages: 'لغات أخرى (ترجمة جوجل)',
    translateTooltip: 'لغة الموقع',
    newCountSuffix: 'جديد',
  },
  de: {
    navSearch: 'Suche',
    navTrainings: 'Kurse',
    navAlerts: 'Benachrichtigungen',
    navApplications: 'Bewerbungen',
    navProfile: 'Mein Profil',
    titleSearch: 'Jobsuche',
    titleTrainings: 'Verfügbare Schulungen',
    titleAlerts: 'Automatische Alerts',
    titleApplications: 'Bewerbungsübersicht',
    titleProfile: 'Mein Profil',
    newAlert: 'Neuer Alert',
    openMenu: 'Menü öffnen',
    closeMenu: 'Menü schließen',
    localStorageNote: 'Alerts, Profil und Bewerbungen werden lokal auf diesem Gerät gespeichert.',
    moreLanguages: 'Weitere Sprachen (Google Übersetzer)',
    translateTooltip: 'Website-Sprache',
    newCountSuffix: 'neu',
  },
  it: {
    navSearch: 'Ricerca',
    navTrainings: 'Formazione',
    navAlerts: 'Avvisi',
    navApplications: 'Candidature',
    navProfile: 'Il mio profilo',
    titleSearch: 'Ricerca lavoro',
    titleTrainings: 'Corsi disponibili',
    titleAlerts: 'Avvisi automatici',
    titleApplications: 'Monitoraggio candidature',
    titleProfile: 'Il mio profilo',
    newAlert: 'Nuovo avviso',
    openMenu: 'Apri menu',
    closeMenu: 'Chiudi menu',
    localStorageNote: 'Avvisi, profilo e candidature sono salvati localmente su questo dispositivo.',
    moreLanguages: 'Altre lingue (Google Traduttore)',
    translateTooltip: 'Lingua del sito',
    newCountSuffix: 'nuovi',
  },
  zh: {
    navSearch: '搜索',
    navTrainings: '培训课程',
    navAlerts: '提醒',
    navApplications: '申请记录',
    navProfile: '个人资料',
    titleSearch: '职位搜索',
    titleTrainings: '可用培训课程',
    titleAlerts: '自动提醒',
    titleApplications: '申请跟踪',
    titleProfile: '我的资料',
    newAlert: '新建提醒',
    openMenu: '打开菜单',
    closeMenu: '关闭菜单',
    localStorageNote: '提醒、个人资料和申请记录仅保存在当前设备上。',
    moreLanguages: '更多语言（Google 翻译）',
    translateTooltip: '网站语言',
    newCountSuffix: '新',
  },
  ru: {
    navSearch: 'Поиск',
    navTrainings: 'Обучение',
    navAlerts: 'Оповещения',
    navApplications: 'Отклики',
    navProfile: 'Мой профиль',
    titleSearch: 'Поиск работы',
    titleTrainings: 'Доступные курсы',
    titleAlerts: 'Автоматические оповещения',
    titleApplications: 'Отслеживание откликов',
    titleProfile: 'Мой профиль',
    newAlert: 'Новое оповещение',
    openMenu: 'Открыть меню',
    closeMenu: 'Закрыть меню',
    localStorageNote: 'Оповещения, профиль и отклики сохраняются локально на этом устройстве.',
    moreLanguages: 'Другие языки (Google Переводчик)',
    translateTooltip: 'Язык сайта',
    newCountSuffix: 'нов.',
  },
  hi: {
    navSearch: 'खोज',
    navTrainings: 'प्रशिक्षण',
    navAlerts: 'अलर्ट',
    navApplications: 'आवेदन',
    navProfile: 'मेरी प्रोफ़ाइल',
    titleSearch: 'नौकरी खोज',
    titleTrainings: 'उपलब्ध प्रशिक्षण',
    titleAlerts: 'स्वचालित अलर्ट',
    titleApplications: 'आवेदन ट्रैकर',
    titleProfile: 'मेरी प्रोफ़ाइल',
    newAlert: 'नया अलर्ट',
    openMenu: 'मेनू खोलें',
    closeMenu: 'मेनू बंद करें',
    localStorageNote: 'अलर्ट, प्रोफ़ाइल और आवेदन इस डिवाइस पर स्थानीय रूप से सहेजे जाते हैं।',
    moreLanguages: 'अन्य भाषाएँ (Google अनुवाद)',
    translateTooltip: 'साइट की भाषा',
    newCountSuffix: 'नए',
  },
  tr: {
    navSearch: 'Arama',
    navTrainings: 'Eğitimler',
    navAlerts: 'Uyarılar',
    navApplications: 'Başvurular',
    navProfile: 'Profilim',
    titleSearch: 'İş Arama',
    titleTrainings: 'Mevcut Eğitimler',
    titleAlerts: 'Otomatik Uyarılar',
    titleApplications: 'Başvuru Takibi',
    titleProfile: 'Profilim',
    newAlert: 'Yeni uyarı',
    openMenu: 'Menüyü aç',
    closeMenu: 'Menüyü kapat',
    localStorageNote: 'Uyarılar, profil ve başvurular bu cihazda yerel olarak saklanır.',
    moreLanguages: 'Diğer diller (Google Çeviri)',
    translateTooltip: 'Site dili',
    newCountSuffix: 'yeni',
  },
  sw: {
    navSearch: 'Tafuta',
    navTrainings: 'Mafunzo',
    navAlerts: 'Arifa',
    navApplications: 'Maombi',
    navProfile: 'Wasifu wangu',
    titleSearch: 'Utafutaji wa Kazi',
    titleTrainings: 'Mafunzo Yanayopatikana',
    titleAlerts: 'Arifa za Kiotomatiki',
    titleApplications: 'Ufuatiliaji wa Maombi',
    titleProfile: 'Wasifu Wangu',
    newAlert: 'Arifa mpya',
    openMenu: 'Fungua menyu',
    closeMenu: 'Funga menyu',
    localStorageNote: 'Arifa, wasifu na maombi huhifadhiwa kwenye kifaa hiki.',
    moreLanguages: 'Lugha zaidi (Google Tafsiri)',
    translateTooltip: 'Lugha ya tovuti',
    newCountSuffix: 'mpya',
  },
};
