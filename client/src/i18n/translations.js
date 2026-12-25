// Every text the user sees, in both languages. Both must have the same keys.
// "translation" is the name i18next expects for the default group of texts.
export const translations = {
  ar: {
    translation: {
      clinicName: 'عيادة الأسنان',
      otherLanguage: 'English',

      // Login page
      loginPhrase: 'زيارة هادئة تبدأ بملف مرتّب',
      signIn: 'تسجيل الدخول',
      loginHint: 'أدخل بريدك وكلمة السر لفتح ملفات المرضى.',
      email: 'البريد الإلكتروني',
      password: 'كلمة السر',
      wrongLogin: 'البريد الإلكتروني أو كلمة السر غير صحيحة.',
      tooManyLogins: 'محاولات كثيرة غير صحيحة. حاول مرة أخرى بعد 15 دقيقة.',

      // After login. The role names are the ones the API uses.
      mainMenu: 'القائمة الرئيسية',
      signOut: 'تسجيل الخروج',
      doctor: 'طبيب',
      secretary: 'سكرتيرة',

      // Patients page
      patients: 'المرضى',
      loading: 'جارٍ التحميل',
      retry: 'إعادة المحاولة',
      noPatients: 'لا يوجد مرضى بعد',
      searchLabel: 'ابحث بالاسم أو الهاتف أو رقم الملف',
      searchHint: 'اسم، هاتف أو رقم ملف',
      noResults: 'لا توجد نتائج مطابقة',
      clearSearch: 'مسح البحث',

      // Pager. The names inside {{ }} are replaced by the values given to t().
      pages: 'صفحات القائمة',
      pageRange: '{{from}}–{{to}} من {{total}}',
      previousPage: 'الصفحة السابقة',
      nextPage: 'الصفحة التالية',
      pageNumber: 'صفحة {{number}}',

      // Patient card
      file: 'ملف',
      lastVisit: 'آخر زيارة',
      lastTreatment: 'آخر علاج',
      none: 'لا يوجد',
      balance: 'الرصيد',
      accountStatus: 'حالة الحساب',
      due: 'مستحق',
      credit: 'رصيد للمريض',
      settled: 'مسدّد',

      serverError: 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.',

      // Form errors
      requiredField: 'هذا الحقل مطلوب',
      invalidEmail: 'اكتب بريداً إلكترونياً صحيحاً',
    },
  },
  en: {
    translation: {
      clinicName: 'Dental Clinic',
      otherLanguage: 'العربية',

      // Login page
      loginPhrase: 'A calm visit starts with a clear file',
      signIn: 'Sign in',
      loginHint: 'Enter your email and password to open patient files.',
      email: 'Email',
      password: 'Password',
      wrongLogin: 'Incorrect email or password.',
      tooManyLogins: 'Too many failed attempts. Try again in 15 minutes.',

      // After login. The role names are the ones the API uses.
      mainMenu: 'Main menu',
      signOut: 'Sign out',
      doctor: 'Doctor',
      secretary: 'Secretary',

      // Patients page
      patients: 'Patients',
      loading: 'Loading',
      retry: 'Try again',
      noPatients: 'No patients yet',
      searchLabel: 'Search by name, phone or file number',
      searchHint: 'Name, phone or file number',
      noResults: 'No matching patients',
      clearSearch: 'Clear search',

      // Pager. The names inside {{ }} are replaced by the values given to t().
      pages: 'List pages',
      pageRange: '{{from}}–{{to}} of {{total}}',
      previousPage: 'Previous page',
      nextPage: 'Next page',
      pageNumber: 'Page {{number}}',

      // Patient card
      file: 'File',
      lastVisit: 'Last visit',
      lastTreatment: 'Last treatment',
      none: 'None',
      balance: 'Balance',
      accountStatus: 'Account',
      due: 'Due',
      credit: 'Patient credit',
      settled: 'Settled',

      serverError: 'Could not reach the server. Try again in a moment.',

      // Form errors
      requiredField: 'This field is required',
      invalidEmail: 'Enter a valid email address',
    },
  },
};
