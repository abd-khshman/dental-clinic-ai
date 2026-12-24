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
      signOut: 'تسجيل الخروج',
      doctor: 'طبيب',
      secretary: 'سكرتيرة',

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
      signOut: 'Sign out',
      doctor: 'Doctor',
      secretary: 'Secretary',

      serverError: 'Could not reach the server. Try again in a moment.',

      // Form errors
      requiredField: 'This field is required',
      invalidEmail: 'Enter a valid email address',
    },
  },
};
