import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'fr' | 'ar';

const translations = {
  fr: {
    appName: 'Velmora',
    install: 'Installer la caisse',
    loginTitle: 'Connexion',
    loginSubtitle: 'Sélectionnez votre poste',
    day: 'Comptoir Nhar',
    night: 'Comptoir Lil',
    owner: 'Patron',
    pinLabel: 'Code PIN',
    pinClear: 'Effacer',
    pinSubmit: 'Valider',
    passwordLabel: 'Mot de passe',
    passwordPlaceholder: 'Saisir le mot de passe',
    loginButton: 'Se connecter',
    loadingLogin: 'Connexion...',
    wrongPin: 'Code PIN incorrect',
    wrongPassword: 'Mot de passe incorrect',
    connectionError: 'Erreur de connexion',
    openShift: 'Ouvrir Shift',
    openingCash: 'Fond de caisse (DT)',
    openShiftButton: 'OUVRIR LE SHIFT',
    logout: 'Déconnexion',
    closeShift: 'Clôturer Shift',
    closeShiftTitle: 'Clôture de Shift',
    declaredCash: 'Montant déclaré en caisse (DT)',
    closeShiftButton: 'CLÔTURER LE SHIFT',
    closeConfirm: 'Confirmer la clôture',
    closeConfirmText: 'Êtes-vous sûr ? La clôture est définitive.',
    closeSuccess: 'Shift clôturé avec succès ✅',
    cart: 'Commande',
    emptyCart: 'Aucun article',
    total: 'Total',
    checkout: 'ENCAISSER',
    saleSuccess: 'Paiement réussi',
    clearCart: 'Vider',
    add: 'Ajouter',
    remove: 'Supprimer',
    decrease: 'Diminuer',
    all: 'Tous',
    noProduct: 'Aucun produit disponible',
    refresh: 'Actualiser',
    adminTitle: 'Tableau de bord — Velmora',
    date: 'Date',
    tabsSales: 'Ventes',
    tabsProducts: 'Produits',
    tabsAudit: 'Audit',
    tabsOrders: 'Commandes',
    newOrder: 'Nouvelle commande',
    noOrders: 'Aucune commande pour le moment',
    orderFilterAll: 'Tous',
    orderFilterDay: 'Nhar',
    orderFilterNight: 'Lil',
    live: 'En direct',
    article: 'Article',
    dayRevenue: 'Recette Nhar',
    nightRevenue: 'Recette Lil',
    grandTotal: 'Total Jour',
    ticketCount: 'Nombre de tickets',
    dayShift: 'Shift Nhar',
    nightShift: 'Shift Lil',
    emptySales: 'Aucune vente pour cette période',
    addProduct: 'Ajouter produit',
    editProduct: 'Modifier',
    deleteProduct: 'Supprimer',
    available: 'Disponible',
    unavailable: 'Indisponible',
    auditEmpty: 'Aucun événement',
    loading: 'Chargement...',
    retry: 'Réessayer',
    time: 'Heure',
  },
  ar: {
    appName: 'ڤلمورا',
    install: 'تثبيت الصندوق',
    loginTitle: 'الدخول',
    loginSubtitle: 'اختار دورك',
    day: 'صندوق النهار',
    night: 'صندوق الليل',
    owner: 'المولى',
    pinLabel: 'الرمز',
    pinClear: 'مسح',
    pinSubmit: 'دخول',
    passwordLabel: 'كلمة السر',
    passwordPlaceholder: 'كتب كلمة السر',
    loginButton: 'دخول',
    loadingLogin: 'دخول...',
    wrongPin: 'الرمز غالط',
    wrongPassword: 'كلمة السر غالطة',
    connectionError: 'الكونكسيون طاحت',
    openShift: 'فتح الوردية',
    openingCash: 'فلوس الصندوق في البداية (د.ت)',
    openShiftButton: 'حلّ الوردية',
    logout: 'خروج',
    closeShift: 'تسكير الوردية',
    closeShiftTitle: 'تسكير الوردية',
    declaredCash: 'قداش فلوس موجودة في الصندوق؟ (د.ت)',
    closeShiftButton: 'سكّر الوردية',
    closeConfirm: 'متأكد؟ الوردية باش تتسكّر',
    closeConfirmText: 'متأكد؟ الوردية باش تتسكّر نهائيًا.',
    closeSuccess: 'تم تسكير الوردية بنجاح ✅',
    cart: 'الطلبية',
    emptyCart: '0 منتج',
    total: 'المجموع',
    checkout: 'خلّص',
    saleSuccess: 'تم الدفع بنجاح',
    clearCart: 'فارغ',
    add: 'زيد',
    remove: 'حيّد',
    decrease: 'نقصّ',
    all: 'الكل',
    noProduct: 'ما فماش منتج',
    refresh: 'تحديث',
    adminTitle: 'لوحة متابعة المحل — ڤلمورا',
    date: 'التاريخ',
    tabsSales: 'المبيعات',
    tabsProducts: 'المنتجات',
    tabsAudit: 'السجل',
    tabsOrders: 'الطلبيات',
    newOrder: 'طلبية جديدة',
    noOrders: 'مازال ما فماش طلبيات',
    orderFilterAll: 'الكل',
    orderFilterDay: 'نهار',
    orderFilterNight: 'ليل',
    live: 'مباشر',
    article: 'منتج',
    dayRevenue: 'مدخول صندوق النهار',
    nightRevenue: 'مدخول صندوق الليل',
    grandTotal: 'إجمالي اليوم',
    ticketCount: 'عدد الطلبيات',
    dayShift: 'صندوق النهار',
    nightShift: 'صندوق الليل',
    emptySales: 'مازال ما فماش مبيعات في الوردية هذي',
    addProduct: 'زيد منتج',
    editProduct: 'بدّل',
    deleteProduct: 'حيّد',
    available: 'متوفر',
    unavailable: 'موقوف',
    auditEmpty: 'السجل فارغ',
    loading: 'يتحمّل البيانات...',
    retry: 'عاود جرّب',
    time: 'الوقت',
  },
} as const;

export const categoryTranslations: Record<AppLanguage, Record<string, string>> = {
  fr: {
    'Hot coffee': 'Hot coffee', 'Thé': 'Thé', Boissons: 'Boissons', Jus: 'Jus', Mojito: 'Mojito',
    'Ice coffee': 'Ice coffee', 'Ice Drink': 'Ice Drink', 'Ice Drink (Milkshake)': 'Ice Drink',
    'Petit Gâteau': 'Petit Gâteau', 'Mini petit déjeuner': 'Mini petit déjeuner',
  },
  ar: {
    'Hot coffee': 'قهوة ساخنة', 'قهوة ساخنة': 'قهوة ساخنة',
    'Thé': 'شاي', 'شاي': 'شاي',
    Boissons: 'مشروبات', Jus: 'عصائر', Mojito: 'موهيتو',
    'Ice coffee': 'قهوة مثلجة', 'Ice Drink': 'ميلك شيك', 'Ice Drink (Milkshake)': 'ميلك شيك',
    'Petit Gâteau': 'حلويات', 'Mini petit déjeuner': 'فطور صغير',
  },
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: keyof typeof translations.fr) => string;
  category: (name: string) => string;
  currency: (value: number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() =>
    typeof window !== 'undefined' && window.localStorage.getItem('velmora_language') === 'ar' ? 'ar' : 'fr'
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    window.localStorage.setItem('velmora_language', lang);
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => ({
    lang,
    setLang: setLangState,
    toggleLang: () => setLangState((current) => current === 'fr' ? 'ar' : 'fr'),
    t: (key) => translations[lang][key],
    category: (name) => categoryTranslations[lang][name] ?? name,
    currency: (value) => lang === 'ar'
      ? `${Number(value || 0).toFixed(3)} د.ت`
      : `${Number(value || 0).toFixed(3)} DT`,
  }), [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider requis');
  return context;
}

export const LanguageSwitcher: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { lang, setLang } = useLanguage();
  return (
    <div className={`inline-flex rounded-xl border border-slate-200 bg-white p-1 ${className}`} role="group" aria-label="Langue">
      {(['fr', 'ar'] as AppLanguage[]).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => setLang(option)}
          className={`h-9 min-w-11 rounded-lg px-2 text-xs font-extrabold ${lang === option ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
};
