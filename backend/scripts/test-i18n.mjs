import i18n from '../config/i18n.js';

const t = i18n.t.bind(i18n);
console.log('IT:', t('auth.invalid_credentials', { lng: 'it' }));
console.log('EN:', t('auth.invalid_credentials', { lng: 'en' }));
