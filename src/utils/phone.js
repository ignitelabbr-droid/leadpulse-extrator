/**
 * Utilitários para normalização de telefones brasileiros e detecção de celular/WhatsApp.
 */

function onlyDigits(str) {
  return String(str || '').replace(/\D/g, '');
}

/**
 * Normaliza um telefone brasileiro e identifica se é celular/WhatsApp.
 * @param {string} rawPhone
 * @returns {{ formatted: string, digits: string, isWhatsapp: boolean, whatsappLink: string }}
 */
function parseBrazilianPhone(rawPhone) {
  if (!rawPhone) {
    return { formatted: '', digits: '', isWhatsapp: false, whatsappLink: '' };
  }

  let digits = onlyDigits(rawPhone);
  if (!digits) {
    return { formatted: '', digits: '', isWhatsapp: false, whatsappLink: '' };
  }

  // Remove código do país 55 se presente (12 ou 13 dígitos)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }

  // Remove zero à esquerda do DDD (ex: 011999999999)
  if (digits.startsWith('0') && (digits.length === 11 || digits.length === 12)) {
    digits = digits.slice(1);
  }

  // 0800 / 4004 / números curtos
  if (digits.startsWith('0800') || digits.startsWith('0300') || digits.length < 10) {
    return {
      formatted: rawPhone.trim(),
      digits,
      isWhatsapp: false,
      whatsappLink: ''
    };
  }

  const ddd = digits.slice(0, 2);
  const number = digits.slice(2);
  const dddNum = parseInt(ddd, 10);
  const validDdd = dddNum >= 11 && dddNum <= 99;

  // Celular no Brasil: DDD (2 dígitos) + 9 + 8 dígitos = 11 dígitos
  if (validDdd && digits.length === 11 && number.startsWith('9')) {
    const formatted = `(${ddd}) ${number.slice(0, 5)}-${number.slice(5)}`;
    return {
      formatted,
      digits,
      isWhatsapp: true,
      whatsappLink: `https://wa.me/55${digits}`
    };
  }

  // Telefone fixo: DDD (2 dígitos) + 8 dígitos = 10 dígitos
  if (validDdd && digits.length === 10) {
    const formatted = `(${ddd}) ${number.slice(0, 4)}-${number.slice(4)}`;
    return {
      formatted,
      digits,
      isWhatsapp: false,
      whatsappLink: ''
    };
  }

  return {
    formatted: rawPhone.trim(),
    digits,
    isWhatsapp: false,
    whatsappLink: ''
  };
}

/**
 * Extrai número de telefone de um link do WhatsApp (wa.me, api.whatsapp.com).
 * @param {string} url
 * @returns {string}
 */
function extractPhoneFromWhatsAppUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('wa.me')) {
      const pathDigits = onlyDigits(parsed.pathname);
      if (pathDigits.length >= 10) return pathDigits;
    }
    if (host.includes('whatsapp.com')) {
      const phoneParam = parsed.searchParams.get('phone');
      if (phoneParam) {
        const d = onlyDigits(phoneParam);
        if (d.length >= 10) return d;
      }
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

module.exports = {
  onlyDigits,
  parseBrazilianPhone,
  extractPhoneFromWhatsAppUrl
};
