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

      // Patient page
      backToPatients: 'رجوع إلى المرضى',
      patientNotFound: 'المريض غير موجود، أو تم حذفه.',
      medicalNotes: 'الملاحظات الطبية',
      visitsTotal: 'مجموع الزيارات',
      paymentsTotal: 'مجموع الدفعات',
      refundsTotal: 'مجموع المرجع',

      // Visits
      visits: 'الزيارات',
      noVisits: 'لا توجد زيارات مسجلة',
      cost: 'التكلفة',
      treatment: 'العلاج',
      date: 'التاريخ',
      addedBy: 'أضافها: {{name}}',

      // Payments. The type names are the ones the API uses.
      payments: 'الدفعات',
      noPayments: 'لا توجد دفعات مسجلة',
      payment: 'دفعة',
      refund: 'مرجع',

      serverError: 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.',

      // Forms
      addPatient: 'إضافة مريض',
      editPatient: 'تعديل البيانات',
      editPatientTitle: 'تعديل بيانات المريض',
      fileNumber: 'رقم الملف',
      fullName: 'الاسم',
      phoneOptional: 'الهاتف (اختياري)',
      medicalNotesOptional: 'الملاحظات الطبية (اختياري)',
      save: 'حفظ',
      cancel: 'إلغاء',

      // Form errors
      requiredField: 'هذا الحقل مطلوب',
      invalidPhone: 'اكتب رقماً من 10 خانات يبدأ بـ 07',
      usedFileNumber: 'رقم الملف مستخدم لمريض آخر',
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

      // Patient page
      backToPatients: 'Back to patients',
      patientNotFound: 'This patient does not exist, or was deleted.',
      medicalNotes: 'Medical notes',
      visitsTotal: 'Total visits',
      paymentsTotal: 'Total payments',
      refundsTotal: 'Total refunds',

      // Visits
      visits: 'Visits',
      noVisits: 'No visits recorded',
      cost: 'Cost',
      treatment: 'Treatment',
      date: 'Date',
      addedBy: 'Added by: {{name}}',

      // Payments. The type names are the ones the API uses.
      payments: 'Payments',
      noPayments: 'No payments recorded',
      payment: 'Payment',
      refund: 'Refund',

      serverError: 'Could not reach the server. Try again in a moment.',

      // Forms
      addPatient: 'Add patient',
      editPatient: 'Edit details',
      editPatientTitle: 'Edit patient details',
      fileNumber: 'File number',
      fullName: 'Name',
      phoneOptional: 'Phone (optional)',
      medicalNotesOptional: 'Medical notes (optional)',
      save: 'Save',
      cancel: 'Cancel',

      // Form errors
      requiredField: 'This field is required',
      invalidPhone: 'Enter 10 digits that start with 07',
      usedFileNumber: 'Another patient has this file number',
      invalidEmail: 'Enter a valid email address',
    },
  },
};
