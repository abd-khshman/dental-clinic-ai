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
      demoHint: 'زائر؟ ادخل دون حساب. كل البيانات وهمية.',
      demoSignIn: 'جرّب الموقع كسكرتير',

      // After login. The role names are the ones the API uses.
      mainMenu: 'القائمة الرئيسية',
      signOut: 'تسجيل الخروج',
      doctor: 'طبيب',
      secretary: 'سكرتير',

      // Patients page
      patients: 'المرضى',
      loading: 'جارٍ التحميل',
      retry: 'إعادة المحاولة',
      noPatients: 'لا يوجد مرضى بعد',
      searchLabel: 'ابحث بالاسم أو الهاتف أو رقم الملف',
      searchHint: 'اسم، هاتف أو رقم ملف',
      noResults: 'لا توجد نتائج مطابقة',
      clearSearch: 'مسح البحث',

      // Assistant page. The names in the examples are patients of the demo data.
      assistant: 'المساعد',
      you: 'أنت',
      conversation: 'المحادثة',
      newConversation: 'محادثة جديدة',
      assistantGreeting: 'كيف أساعدك اليوم؟',
      assistantIntro:
        'اسأل عن مريض: رصيده، زياراته، دفعاته أو ملاحظاته الطبية. أو اسأل عن العيادة: الدوام، الأسعار والتعليمات.',
      exampleBalance: 'كم رصيد وائل جرار؟',
      exampleTreatment: 'ما آخر علاج لأحمد الطراونة؟',
      examplePayments: 'ما هي دفعات كريم نصار؟',
      exampleDocuments: 'كم سعر تنظيف الأسنان؟',
      yourQuestion: 'اكتب سؤالك',
      send: 'إرسال',
      assistantSearching: 'جارٍ البحث...',
      assistantWarning: 'قد يخطئ المساعد، فتأكد من ملف المريض.',
      assistantBusy: 'المساعد مشغول الآن. حاول مرة أخرى بعد قليل.',
      assistantNotInCountry:
        'المساعد غير متاح في بلدك، بسبب شروط خدمة الذكاء الاصطناعي المجانية. باقي الموقع متاح لك.',
      conversationTooLong: 'المحادثة طويلة جداً. ابدأ محادثة جديدة.',

      // A visit or payment that the assistant prepared
      visit: 'زيارة',
      patientWithFile: '{{name}}، ملف {{fileNumber}}',
      notSavedYet: 'لم تُحفظ بعد',
      saved: 'تم الحفظ',
      replacedByNewer: 'استُبدلت ببطاقة أحدث.',
      reviewAndSave: 'مراجعة وحفظ',
      openPatient: 'فتح ملف المريض',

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
      patientName: 'اسم المريض',
      phoneNumber: 'رقم الهاتف',
      medicalStatus: 'الحالة الصحية',
      visitsTotal: 'مجموع الزيارات',
      paymentsTotal: 'مجموع الدفعات',
      refundsTotal: 'مجموع المرجع',

      // Visits
      visits: 'الزيارات',
      noVisits: 'لا توجد زيارات مسجلة',
      addVisit: 'إضافة زيارة',
      editVisit: 'تعديل الزيارة',
      editVisitOf: 'تعديل زيارة {{date}}',
      deleteVisitOf: 'حذف زيارة {{date}}',
      visitNotFound: 'الزيارة غير موجودة، أو تم حذفها.',
      cost: 'التكلفة',
      costJod: 'التكلفة (د.أ)',
      treatment: 'العلاج',
      date: 'التاريخ',
      addedBy: 'أضافها: {{name}}',

      // Payments. The type names are the ones the API uses.
      payments: 'الدفعات',
      noPayments: 'لا توجد دفعات مسجلة',
      payment: 'دفعة',
      refund: 'مرجع',
      addPayment: 'إضافة دفعة',
      editPayment: 'تعديل الدفعة',
      editPaymentOf: 'تعديل {{type}} {{amount}}، {{date}}',
      deletePaymentOf: 'حذف {{type}} {{amount}}، {{date}}',
      paymentNotFound: 'الدفعة غير موجودة، أو تم حذفها.',
      paymentType: 'النوع',
      amountJod: 'المبلغ (د.أ)',
      noteOptional: 'ملاحظة (اختياري)',
      largeRefund: 'المرجع أكبر مما دفعه المريض. تأكد من المبلغ قبل الحفظ.',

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

      // Deleting. payment and refund have their own texts, because of the Arabic grammar.
      delete: 'حذف',
      deletePatient: 'حذف المريض',
      deletePatientTitle: 'حذف المريض؟',
      deletePatientText:
        'سيتم حذف ملف {{name}} (رقم {{fileNumber}}) مع الزيارات والدفعات. لا يمكن استرجاعه من التطبيق، ويبقى رقم الملف محجوزاً.',
      deleteVisitTitle: 'حذف الزيارة؟',
      deleteVisitText:
        'سيتم حذف زيارة {{date}} بقيمة {{amount}}، وسيتغيّر رصيد المريض. لا يمكن استرجاعها من التطبيق.',
      deletePaymentTitle: 'حذف الدفعة؟',
      deletePaymentText:
        'سيتم حذف دفعة {{date}} بقيمة {{amount}}، وسيتغيّر رصيد المريض. لا يمكن استرجاعها من التطبيق.',
      deleteRefundTitle: 'حذف المرجع؟',
      deleteRefundText:
        'سيتم حذف مرجع {{date}} بقيمة {{amount}}، وسيتغيّر رصيد المريض. لا يمكن استرجاعه من التطبيق.',
      deleteNotAllowed: 'ليس لديك صلاحية للحذف.',

      // Form errors
      requiredField: 'هذا الحقل مطلوب',
      invalidPhone: 'اكتب رقماً من 10 خانات يبدأ بـ 07',
      invalidDate: 'اختر تاريخاً من سنة 2000 حتى اليوم',
      invalidMoney: 'اكتب مبلغاً مثل 25 أو 25.500',
      zeroMoney: 'اكتب مبلغاً أكبر من صفر',
      // The list does not show deleted patients, so the message says why the number may not be found.
      usedFileNumber: 'رقم الملف مستخدم، وقد يكون لمريض محذوف. اختر رقماً آخر',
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
      demoHint: 'Just visiting? No account needed. All the data is fake.',
      demoSignIn: 'Try the app as a secretary',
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

      // Assistant page. The names in the examples are patients of the demo data.
      assistant: 'Assistant',
      you: 'You',
      conversation: 'Conversation',
      newConversation: 'New conversation',
      assistantGreeting: 'How can I help you today?',
      assistantIntro:
        'Ask about a patient: their balance, visits, payments or medical notes. Or ask about the clinic: its hours, prices and instructions.',
      exampleBalance: 'What is the balance of وائل جرار?',
      exampleTreatment: 'What was the last treatment of أحمد الطراونة?',
      examplePayments: 'What are the payments of كريم نصار?',
      exampleDocuments: 'How much is a teeth cleaning?',
      yourQuestion: 'Type your question',
      send: 'Send',
      assistantSearching: 'Searching...',
      assistantWarning: 'The assistant can make mistakes, so check the patient file.',
      assistantBusy: 'The assistant is busy now. Try again in a moment.',
      assistantNotInCountry:
        'The assistant is not available in your country, because of the terms of the free AI service. You can use the rest of the app.',
      conversationTooLong: 'This conversation is too long. Start a new one.',

      // A visit or payment that the assistant prepared
      visit: 'Visit',
      patientWithFile: '{{name}}, file {{fileNumber}}',
      notSavedYet: 'Not saved yet',
      saved: 'Saved',
      replacedByNewer: 'Replaced by a newer card.',
      reviewAndSave: 'Review and save',
      openPatient: 'Open patient file',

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
      patientName: 'Patient name',
      phoneNumber: 'Phone number',
      medicalStatus: 'Medical status',
      visitsTotal: 'Total visits',
      paymentsTotal: 'Total payments',
      refundsTotal: 'Total refunds',

      // Visits
      visits: 'Visits',
      noVisits: 'No visits recorded',
      addVisit: 'Add visit',
      editVisit: 'Edit visit',
      editVisitOf: 'Edit visit of {{date}}',
      deleteVisitOf: 'Delete visit of {{date}}',
      visitNotFound: 'This visit does not exist, or was deleted.',
      cost: 'Cost',
      costJod: 'Cost (JOD)',
      treatment: 'Treatment',
      date: 'Date',
      addedBy: 'Added by: {{name}}',

      // Payments. The type names are the ones the API uses.
      payments: 'Payments',
      noPayments: 'No payments recorded',
      payment: 'Payment',
      refund: 'Refund',
      addPayment: 'Add payment',
      editPayment: 'Edit payment',
      editPaymentOf: 'Edit {{type}} {{amount}}, {{date}}',
      deletePaymentOf: 'Delete {{type}} {{amount}}, {{date}}',
      paymentNotFound: 'This payment does not exist, or was deleted.',
      paymentType: 'Type',
      amountJod: 'Amount (JOD)',
      noteOptional: 'Note (optional)',
      largeRefund: 'This refund is larger than what the patient paid. Check the amount before saving.',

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

      // Deleting. payment and refund have their own texts, because of the Arabic grammar.
      delete: 'Delete',
      deletePatient: 'Delete patient',
      deletePatientTitle: 'Delete patient?',
      deletePatientText:
        'The file of {{name}} (number {{fileNumber}}) will be deleted, with the visits and payments. The app cannot restore it, and the file number stays reserved.',
      deleteVisitTitle: 'Delete visit?',
      deleteVisitText:
        'The visit of {{date}} for {{amount}} will be deleted, and the balance will change. The app cannot restore it.',
      deletePaymentTitle: 'Delete payment?',
      deletePaymentText:
        'The payment of {{date}} for {{amount}} will be deleted, and the balance will change. The app cannot restore it.',
      deleteRefundTitle: 'Delete refund?',
      deleteRefundText:
        'The refund of {{date}} for {{amount}} will be deleted, and the balance will change. The app cannot restore it.',
      deleteNotAllowed: 'You are not allowed to delete.',

      // Form errors
      requiredField: 'This field is required',
      invalidPhone: 'Enter 10 digits that start with 07',
      invalidDate: 'Choose a date from the year 2000 until today',
      invalidMoney: 'Enter an amount like 25 or 25.500',
      zeroMoney: 'Enter an amount above zero',
      // The list does not show deleted patients, so the message says why the number may not be found.
      usedFileNumber: 'This file number is used, maybe by a deleted patient. Choose another number',
      invalidEmail: 'Enter a valid email address',
    },
  },
};
