export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    return {
      valid: false,
      error: 'Please enter a valid email address.',
      field: 'email',
    };
  }
  return { valid: true };
};

export const validatePassword = (password) => {
  // Min 8 chars, 1 number, 1 uppercase
  const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{8,}$/;
  if (!password || !passwordRegex.test(password)) {
    return {
      valid: false,
      error: 'La password deve essere di almeno 8 caratteri, contenere un numero e una maiuscola.',
      field: 'password',
      code: 'VALIDATION_ERROR',
    };
  }
  return { valid: true };
};

export const validatePersonalData = (data) => {
  const errors = {};
  let valid = true;

  // Nome: solo lettere, spazi e accenti, min 2 caratteri
  // Supporta caratteri accentati (à, è, é, ì, ò, ù, etc.) e apostrofi
  const nameRegex = /^[a-zA-Z0-9\u00C0-\u00FF\s']{2,}$/;
  if (!data.name || typeof data.name !== 'string' || !nameRegex.test(data.name.trim())) {
    valid = false;
    errors.name = 'Il nome deve contenere solo lettere e spazi ed essere di almeno 2 caratteri.';
  }

  // Cognome: solo lettere, spazi e accenti, min 2 caratteri
  if (!data.surname || typeof data.surname !== 'string' || !nameRegex.test(data.surname.trim())) {
    valid = false;
    errors.surname =
      'Il cognome deve contenere solo lettere e spazi ed essere di almeno 2 caratteri.';
  }

  // Età: intero tra 18 e 120
  const age = Number(data.age);
  if (!data.age || !Number.isInteger(age) || age < 18 || age > 120) {
    valid = false;
    errors.age = "L'età deve essere un numero intero compreso tra 18 e 120.";
  }

  // Nazione: ISO 3166-1 alpha-2 (2 lettere maiuscole)
  // Lista completa di codici ISO 3166-1 alpha-2
  const commonISOCodes = [
    'AF',
    'AL',
    'DZ',
    'AD',
    'AO',
    'AR',
    'AM',
    'AU',
    'AT',
    'AZ',
    'BS',
    'BH',
    'BD',
    'BB',
    'BY',
    'BE',
    'BZ',
    'BJ',
    'BT',
    'BO',
    'BA',
    'BW',
    'BR',
    'BN',
    'BG',
    'BF',
    'BI',
    'KH',
    'CM',
    'CA',
    'CV',
    'CF',
    'TD',
    'CL',
    'CN',
    'CO',
    'KM',
    'CG',
    'CR',
    'HR',
    'CU',
    'CY',
    'CZ',
    'DK',
    'DJ',
    'DM',
    'DO',
    'EC',
    'EG',
    'SV',
    'GQ',
    'ER',
    'EE',
    'ET',
    'FJ',
    'FI',
    'FR',
    'GA',
    'GM',
    'GE',
    'DE',
    'GH',
    'GR',
    'GD',
    'GT',
    'GN',
    'GW',
    'GY',
    'HT',
    'HN',
    'HU',
    'IS',
    'IN',
    'ID',
    'IR',
    'IQ',
    'IE',
    'IL',
    'IT',
    'JM',
    'JP',
    'JO',
    'KZ',
    'KE',
    'KI',
    'KP',
    'KR',
    'KW',
    'KG',
    'LA',
    'LV',
    'LB',
    'LS',
    'LR',
    'LY',
    'LI',
    'LT',
    'LU',
    'MK',
    'MG',
    'MW',
    'MY',
    'MV',
    'ML',
    'MT',
    'MH',
    'MR',
    'MU',
    'MX',
    'FM',
    'MD',
    'MC',
    'MN',
    'ME',
    'MA',
    'MZ',
    'MM',
    'NA',
    'NR',
    'NP',
    'NL',
    'NZ',
    'NI',
    'NE',
    'NG',
    'NO',
    'OM',
    'PK',
    'PW',
    'PA',
    'PG',
    'PY',
    'PE',
    'PH',
    'PL',
    'PT',
    'QA',
    'RO',
    'RU',
    'RW',
    'KN',
    'LC',
    'VC',
    'WS',
    'SM',
    'ST',
    'SA',
    'SN',
    'RS',
    'SC',
    'SL',
    'SG',
    'SK',
    'SI',
    'SB',
    'SO',
    'ZA',
    'SS',
    'ES',
    'LK',
    'SD',
    'SR',
    'SE',
    'CH',
    'SY',
    'TW',
    'TJ',
    'TZ',
    'TH',
    'TL',
    'TG',
    'TO',
    'TT',
    'TN',
    'TR',
    'TM',
    'TV',
    'UG',
    'UA',
    'AE',
    'GB',
    'US',
    'UY',
    'UZ',
    'VU',
    'VA',
    'VE',
    'VN',
    'YE',
    'ZM',
    'ZW',
  ];

  if (
    !data.country ||
    typeof data.country !== 'string' ||
    data.country.length !== 2 ||
    !commonISOCodes.includes(data.country.toUpperCase())
  ) {
    valid = false;
    errors.country = 'Seleziona una nazione valida (codice ISO alpha-2).';
  }

  // Sesso: 'M', 'F', 'O'
  if (!data.sex || !['M', 'F', 'O'].includes(data.sex)) {
    valid = false;
    errors.sex = 'Seleziona un sesso valido (M, F, O).';
  }

  return { valid, errors };
};

export const validateSignupInput = ({ username, email, password }) => {
  // 1. Username: 3-30 caratteri, solo [a-zA-Z0-9_], no spazi
  const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/;
  if (!username || !usernameRegex.test(username)) {
    return {
      valid: false,
      error:
        'Username must be 3-30 characters long and contain only letters, numbers, and underscores.',
      field: 'username',
    };
  }

  // 2. Email: usa helper condiviso
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) {
    return {
      valid: false,
      error: emailValidation.error,
      field: 'email',
    };
  }

  // 3. Password: usa helper condiviso
  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid) {
    return {
      valid: false,
      error: passwordValidation.error,
      field: 'password',
      code: passwordValidation.code || 'VALIDATION_ERROR',
    };
  }

  return { valid: true, error: null };
};
