const BY_CODE = {
  email_exists: 'Ин почта аллакай сабт шудааст',
  user_already_exists: 'Ин почта аллакай сабт шудааст',
  email_address_invalid: 'Почта нодуруст аст',
  validation_failed: 'Маълумот нодуруст аст',
  weak_password: 'Рамзи ҳисоб хеле кӯтоҳ аст',
  over_email_send_rate_limit: 'Бисёр нома фиристода шуд. Як дақиқа интизор шавед',
  over_request_rate_limit: 'Бисёр кӯшиш шуд. Каме интизор шавед',
  otp_expired: 'Рамз нодуруст аст ё муҳлаташ гузашт',
  otp_disabled: 'Тасдиқ бо рамз ҳоло хомӯш аст',
  signup_disabled: 'Сабти ном ҳоло баста аст',
  email_not_confirmed: 'Аввал почтаро тасдиқ кунед',
  request_timeout: 'Ҷавоб дер монд. Боз кӯшиш кунед',
  session_expired: 'Рамз нодуруст аст ё муҳлаташ гузашт',
  flow_state_expired: 'Рамз нодуруст аст ё муҳлаташ гузашт',
  flow_state_not_found: 'Рамз нодуруст аст ё муҳлаташ гузашт',
  user_banned: 'Ҳисоби шумо баста шудааст',
}

export function authError(error) {
  const message = String(error?.message || '').trim()
  if (error?.tajik || (message && !/[A-Za-z]/.test(message))) return message || 'Нашуд. Боз кӯшиш кунед'
  const code = error?.code
  if (code && BY_CODE[code]) return BY_CODE[code]
  if (/already registered|already been registered|already exists/i.test(message)) return 'Ин почта аллакай сабт шудааст'
  if (/password/i.test(message)) return 'Рамзи ҳисоб хеле кӯтоҳ аст'
  if (/email/i.test(message) && /invalid|valid/i.test(message)) return 'Почта нодуруст аст'
  if (/token|otp|expired/i.test(message)) return 'Рамз нодуруст аст ё муҳлаташ гузашт'
  if (/rate limit|only request this after|security purposes|too many/i.test(message)) return 'Каме интизор шавед ва боз фиристед'
  if (/fetch|network/i.test(message)) return 'Пайванд нашуд. Интернет ро санҷед'
  return 'Нашуд. Боз кӯшиш кунед'
}
