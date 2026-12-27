const { extractPhoneFromWhatsAppUrl } = require('./phone');

/**
 * Plataformas conhecidas de agendamento para barbearias, salões de beleza e clínicas.
 */
const BOOKING_DOMAINS = [
  // Barbearias & Salões de Beleza
  'trinks.com',
  'booksy.com',
  'appbarber.com.br',
  'fresha.com',
  'gendo.com.br',
  'belasis.com.br',
  'avec.app',
  'avecsalao.com.br',
  'salao99.com.br',
  'cashbarber.com.br',
  'barberweb.com.br',
  'barbearia.app',
  'topsalao.com.br',
  'suaagenda.com',
  'suagenda.com.br',
  'agendapro.com',
  'marquei.com.br',
  'agendaai.com.br',
  'belezanaweb.com.br',
  'getinapp.com.br',
  'stetic.com.br',
  'salao.vip',
  'salaovip.com.br',
  'meusalao.com.br',
  'bestbarber.app',
  'bestbarber.com.br',
  'barber.app',
  'barberia.app',
  'inbarber.com',
  'mybarber.com.br',
  'barbertime.com.br',
  'smartbarber.com.br',
  'digibarber.com.br',
  'onebarber.com.br',
  'barberclub.com.br',
  'barbercloud.com.br',
  'beautydate.com.br',
  'vagaro.com',
  'mindbodyonline.com',
  'schedulicity.com',
  'acuityscheduling.com',
  'square.site',
  'squareup.com/appointments',
  'setmore.com',
  'simplybook',
  'calendly.com',
  'cal.com',
  'tidycal.com',
  'youcanbook.me',
  'timelyapp.com',
  'glossgenius.com',
  'styleseat.com',
  'planity.com',
  'treatwell',
  'zappysoftware.com',
  'agendaki.com.br',
  'agendou.com.br',
  'horamarcada.com.br',
  'marcarhorario.com.br',
  'agendaja.com.br',
  'clickagenda.com.br',
  'agendaonline.com.br',
  'agendar.online',
  'agendei.io',
  'agende.ai',
  'agende.me',
  'agendfy.com',
  'tuagenda.com',
  'wappointment',
  'baberus.com',

  // Clínicas (Estética, Odontológica, Médica, Fisioterapia, Psicologia)
  'doctoralia.com.br',
  'boaconsulta.com',
  'feegow.com',
  'feegowclinic.com.br',
  'iclinic.com.br',
  'clinicorp.com',
  'gestaods.com.br',
  'amplimed.com.br',
  'shosp.com.br',
  'ninsaude.com',
  'zenklub.com.br',
  'vittude.com',
  'tuotempo.com',
  'simplesdental.com',
  'cloudia.com.br',
  'prontuarioverde.com.br',
  'agendarconsulta.com',
  'bellesoftware.com.br',
  'esteticapp.com.br',
  'clinicweb.com.br',
  'doctorid.com.br',
  'consultare.com.br',
  'drconsulta.com',
  'amorsaude.com.br',
  'clini.com.br',
  'clinicadigital.com.br',
  'agendamedica.com.br',
  'marcacaoonline.com.br',
  'mdmed.com.br',
  'conclia.com.br',
  'medplus.com.br'
];

const LINK_AGGREGATOR_DOMAINS = [
  'linktr.ee',
  'bio.site',
  'beacons.ai',
  'linkbio.co',
  'campsite.bio',
  'taplink.cc',
  'hoo.be',
  'msha.ke',
  'instabio.cc',
  'lnk.bio',
  'flow.page',
  'me-qr.com',
  'my.canva.site',
  'allmylinks.com',
  'solo.to',
  'carrd.co',
  'bio.link'
];

const STRONG_BOOKING_PHRASES = [
  'agendar horario',
  'agendar consulta',
  'agendamento online',
  'marcar horario',
  'marcar consulta',
  'reservar horario',
  'agende seu horario',
  'agende agora',
  'agende online',
  'fazer agendamento',
  'agendar servico',
  'agendar avaliacao',
  'book now',
  'book online',
  'online booking',
  'schedule appointment'
];

const SHORT_BOOKING_KEYWORDS = [
  'agendar',
  'agendamento',
  'agende',
  'marcar',
  'reservar',
  'reserva',
  'booking',
  'schedule',
  'appointment'
];

const BOOKING_PATH_SEGMENTS = [
  '/agendamento',
  '/agendar',
  '/agende',
  '/reserva',
  '/reservar',
  '/marcar',
  '/booking',
  '/book',
  '/schedule',
  '/appointments',
  '/horarios',
  '/marcar-horario',
  '/agendar-consulta'
];

const IGNORED_BOOKING_SUBSTRINGS = [
  '/blog/',
  '/artigo',
  '/noticia',
  '/politica',
  '/privacidade',
  '/termos',
  '/cookies',
  '/wp-content/',
  '/wp-json/',
  '/wp-includes/',
  'play.google.com',
  'apps.apple.com',
  'itunes.apple.com',
  'fonts.googleapis.com',
  'maps.google.com',
  'google.com/maps',
  'youtube.com',
  'youtu.be',
  'linkedin.com',
  'twitter.com',
  'x.com',
  'pinterest.com'
];

const IGNORED_SOCIAL_HANDLES = new Set([
  'trinks',
  'trinksoficial',
  'booksy',
  'booksybrasil',
  'booksybiz',
  'appbarber',
  'appbarberoficial',
  'fresha',
  'freshaapp',
  'gendo',
  'gendooficial',
  'belasis',
  'belasisoficial',
  'avec',
  'avecbrasil',
  'avecsalao',
  'salao99',
  'doctoralia',
  'doctoralia_br',
  'boaconsulta',
  'feegow',
  'feegowclinic',
  'iclinic',
  'clinicorp',
  'gestaods',
  'amplimed',
  'simplesdental',
  'calendly',
  'linktree',
  'linktree_hq',
  'linktr.ee',
  'beacons',
  'beacons.ai',
  'biosite',
  'canva',
  'wix',
  'squarespace',
  'wordpress',
  'shopify',
  'elementor',
  'rdstation',
  'google',
  'meta',
  'facebook',
  'instagram',
  'whatsapp',
  'tiktok',
  'youtube',
  'cashbarber',
  'bestbarber',
  'topsalao',
  'agendapro',
  'zenklub',
  'vittude',
  'drconsulta',
  'getinapp',
  'setmore',
  'vagaro',
  'mindbody',
  'square',
  'tuotempo'
]);

const IGNORED_IG_PATHS = new Set([
  'p',
  'reel',
  'reels',
  'stories',
  'explore',
  'accounts',
  'share',
  'sharer',
  'tv',
  'direct',
  'about',
  'developer',
  'legal',
  'privacy',
  'download',
  'web',
  'lite'
]);

const IGNORED_FB_PATHS = new Set([
  'sharer',
  'sharer.php',
  'share.php',
  'dialog',
  'plugins',
  'tr',
  'events',
  'groups',
  'watch',
  'marketplace',
  'policies',
  'privacy',
  'login',
  'hashtag',
  'help',
  'photo',
  'photo.php',
  'reel',
  'stories',
  'pg'
]);

const GENERIC_BUSINESS_WORDS = new Set([
  'barbearia',
  'barber',
  'shop',
  'barbershop',
  'salao',
  'beleza',
  'clinica',
  'estetica',
  'odontologica',
  'odonto',
  'medica',
  'studio',
  'espaco',
  'centro',
  'instituto',
  'hair',
  'beauty',
  'cabeleireiro',
  'cabeleireiros',
  'ltda',
  'me',
  'eireli',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'na',
  'no',
  'e',
  'a',
  'o',
  'os',
  'as',
  'para',
  'com',
  'por',
  'sp',
  'rj',
  'mg',
  'pr',
  'rs',
  'sc',
  'ba',
  'es',
  'df',
  'go',
  'pe',
  'ce'
]);

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Desembrulha URLs de redirecionamento (Google /url?q=, Instagram l.instagram.com, Facebook l.php, DuckDuckGo uddg=).
 */
function unwrapRedirectUrl(rawUrl) {
  if (!rawUrl) return '';
  let current = String(rawUrl).trim();
  for (let i = 0; i < 3; i += 1) {
    try {
      const parsed = new URL(current);
      const host = parsed.hostname.toLowerCase();

      if (host.includes('google.') && parsed.pathname === '/url') {
        const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
        if (target && /^https?:\/\//i.test(target)) {
          current = target;
          continue;
        }
      }
      if (host === 'l.instagram.com' || host === 'lm.facebook.com' || host === 'l.facebook.com') {
        const target = parsed.searchParams.get('u');
        if (target && /^https?:\/\//i.test(target)) {
          current = target;
          continue;
        }
      }
      if (host.includes('duckduckgo.com') && parsed.searchParams.get('uddg')) {
        const target = parsed.searchParams.get('uddg');
        if (target && /^https?:\/\//i.test(target)) {
          current = target;
          continue;
        }
      }
    } catch {
      break;
    }
    break;
  }
  return current;
}

function normalizeUrl(rawUrl, baseUrl) {
  if (!rawUrl) return '';
  let trimmed = String(rawUrl)
    .trim()
    .replace(/\\u002F/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/gi, '&');

  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('data:')
  ) {
    return '';
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    if (trimmed.startsWith('//')) {
      trimmed = 'https:' + trimmed;
    } else if (baseUrl) {
      try {
        trimmed = new URL(trimmed, baseUrl).toString();
      } catch {
        return '';
      }
    } else {
      trimmed = 'https://' + trimmed;
    }
  }

  try {
    const unwrapped = unwrapRedirectUrl(trimmed);
    return new URL(unwrapped).toString();
  } catch {
    return '';
  }
}

function extractInstagramUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(unwrapRedirectUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('instagram.com') && host !== 'instagr.am') return '';
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return '';
    const handle = segments[0].replace(/^@/, '');
    if (
      !handle ||
      IGNORED_IG_PATHS.has(handle.toLowerCase()) ||
      IGNORED_SOCIAL_HANDLES.has(handle.toLowerCase())
    ) {
      return '';
    }
    if (!/^[a-zA-Z0-9._]{2,35}$/.test(handle)) return '';
    return `https://instagram.com/${handle}`;
  } catch {
    return '';
  }
}

function extractFacebookUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(unwrapRedirectUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('facebook.com') && host !== 'fb.com' && host !== 'www.fb.com') return '';
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return '';
    const first = segments[0].toLowerCase();
    if (IGNORED_FB_PATHS.has(first) || IGNORED_SOCIAL_HANDLES.has(first)) return '';
    if (first === 'profile.php') {
      const id = parsed.searchParams.get('id');
      return id ? `https://facebook.com/profile.php?id=${id}` : '';
    }
    if (first === 'p' && segments[1]) {
      return `https://facebook.com/p/${segments[1]}`;
    }
    if (!/^[a-zA-Z0-9._-]{2,60}$/.test(segments[0])) return '';
    return `https://facebook.com/${segments[0]}`;
  } catch {
    return '';
  }
}

function extractTikTokUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(unwrapRedirectUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('tiktok.com')) return '';
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return '';
    const first = segments[0];
    if (!first.startsWith('@') || first.length < 3) return '';
    if (IGNORED_SOCIAL_HANDLES.has(first.slice(1).toLowerCase())) return '';
    return `https://tiktok.com/${first}`;
  } catch {
    return '';
  }
}

function isWhatsAppUrl(url) {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('wa.me/') ||
    lower.includes('api.whatsapp.com') ||
    lower.includes('whatsapp.com/send') ||
    lower.includes('wa.link/') ||
    lower.includes('contate.me/')
  );
}

function isLinkAggregator(url) {
  if (!url) return false;
  const lower = url.toLowerCase();
  return LINK_AGGREGATOR_DOMAINS.some((d) => lower.includes(d));
}

function isKnownBookingPlatform(url) {
  if (!url) return false;
  const lower = url.toLowerCase();
  return BOOKING_DOMAINS.some((domain) => lower.includes(domain));
}

/**
 * Pontua a probabilidade/qualidade de um link ser um Link de Agendamento real (0 a 100).
 */
function scoreBookingUrl(url, anchorText = '', isNativeMapsBooking = false) {
  if (!url) return 0;
  const unwrapped = unwrapRedirectUrl(url);
  const lowerUrl = unwrapped.toLowerCase();

  if (/\.(css|js|png|jpe?g|gif|svg|webp|ico|pdf|woff2?)(\?|$)/i.test(lowerUrl)) {
    return 0;
  }

  if (IGNORED_BOOKING_SUBSTRINGS.some((bad) => lowerUrl.includes(bad))) {
    return 0;
  }

  // Redes sociais nunca são link de agendamento
  if (
    lowerUrl.includes('instagram.com') ||
    lowerUrl.includes('facebook.com') ||
    lowerUrl.includes('fb.com') ||
    lowerUrl.includes('tiktok.com')
  ) {
    return 0;
  }

  if (isKnownBookingPlatform(unwrapped)) {
    return 100;
  }

  if (isNativeMapsBooking || lowerUrl.includes('rwg_token=')) {
    return 95;
  }

  const normLabel = normalizeText(anchorText);

  // WhatsApp só conta como agendamento (baixa prioridade) se o botão disser explicitamente "agendar/marcar"
  if (isWhatsAppUrl(unwrapped)) {
    if (
      STRONG_BOOKING_PHRASES.some((p) => normLabel.includes(p)) ||
      SHORT_BOOKING_KEYWORDS.some((k) => normLabel.includes(k))
    ) {
      return 30;
    }
    return 0;
  }

  if (isLinkAggregator(unwrapped)) {
    return 15;
  }

  if (STRONG_BOOKING_PHRASES.some((p) => normLabel.includes(p))) {
    return 75;
  }

  try {
    const parsed = new URL(unwrapped);
    const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
    if (BOOKING_PATH_SEGMENTS.some((seg) => pathAndQuery.includes(seg))) {
      return 60;
    }
  } catch {
    // ignore
  }

  if (SHORT_BOOKING_KEYWORDS.some((k) => normLabel.includes(k))) {
    return 45;
  }

  return 0;
}

function isBookingUrl(url, anchorText = '') {
  return scoreBookingUrl(url, anchorText) >= 45;
}

async function fetchHtmlFast(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) return { html: '', finalUrl: url };
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return { html: '', finalUrl: res.url || url };
    }
    const html = (await res.text()).slice(0, 450000);
    return { html, finalUrl: res.url || url };
  } catch {
    return { html: '', finalUrl: url };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extrai todos os candidatos (links, iframes, JSON-LD, URLs escapadas) de um HTML.
 */
function parseHtmlForSignals(html, baseUrl) {
  const signals = {
    instagram: '',
    facebook: '',
    tiktok: '',
    bookingLink: '',
    bookingScore: 0,
    whatsappLink: '',
    whatsappPhone: '',
    followUpUrls: []
  };

  if (!html) return signals;

  const considerBooking = (url, label = '') => {
    const score = scoreBookingUrl(url, label);
    if (score > signals.bookingScore) {
      signals.bookingScore = score;
      signals.bookingLink = unwrapRedirectUrl(url);
    }
  };

  const considerSocialAndWa = (url) => {
    if (!signals.instagram) {
      const ig = extractInstagramUrl(url);
      if (ig) signals.instagram = ig;
    }
    if (!signals.facebook) {
      const fb = extractFacebookUrl(url);
      if (fb) signals.facebook = fb;
    }
    if (!signals.tiktok) {
      const tt = extractTikTokUrl(url);
      if (tt) signals.tiktok = tt;
    }
    if (!signals.whatsappLink && isWhatsAppUrl(url)) {
      signals.whatsappLink = url;
      const phone = extractPhoneFromWhatsAppUrl(url);
      if (phone) signals.whatsappPhone = phone;
    }
  };

  let baseHost = '';
  try {
    baseHost = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    // ignore
  }

  // 1. Links <a href="...">texto</a>
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRegex.exec(html)) !== null) {
    const href = normalizeUrl(match[1], baseUrl);
    if (!href) continue;
    const text = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    considerSocialAndWa(href);
    considerBooking(href, text);

    // Guarda agregadores (Linktree/Bio) ou subpáginas de agendamento/contato para 2º salto
    if (isLinkAggregator(href) && !href.includes(baseHost)) {
      signals.followUpUrls.push({ url: href, priority: 100 });
    } else if (baseHost) {
      try {
        const u = new URL(href);
        if (u.hostname.toLowerCase() === baseHost && u.pathname !== '/') {
          const p = u.pathname.toLowerCase();
          if (
            p.includes('agend') ||
            p.includes('reserv') ||
            p.includes('marcar') ||
            p.includes('contato') ||
            p.includes('links')
          ) {
            signals.followUpUrls.push({ url: href, priority: 60 });
          }
        }
      } catch {
        // ignore
      }
    }
  }

  // 2. Iframes incorporados (muito comum em sites de clínicas/salões com Trinks, Booksy, Feegow, Calendly)
  const iframeRegex = /<iframe\b[^>]*src=["']([^"']+)["'][^>]*>/gi;
  while ((match = iframeRegex.exec(html)) !== null) {
    const src = normalizeUrl(match[1], baseUrl);
    if (src) considerBooking(src, 'iframe agendamento');
  }

  // 3. JSON-LD (sameAs frequentemente contém Instagram, Facebook e TikTok oficiais)
  const ldJsonRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((match = ldJsonRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        const sameAs = item?.sameAs;
        const urls = Array.isArray(sameAs) ? sameAs : typeof sameAs === 'string' ? [sameAs] : [];
        for (const u of urls) {
          const norm = normalizeUrl(u, baseUrl);
          if (norm) {
            considerSocialAndWa(norm);
            considerBooking(norm, 'sameAs');
          }
        }
      }
    } catch {
      // ignora JSON inválido
    }
  }

  // 4. HTML com URLs escapadas (Next.js __NEXT_DATA__, Linktree, Wix, React, data-href, onclick)
  const unescapedHtml = html.replace(/\\u002F/gi, '/').replace(/\\\//g, '/');

  if (!signals.instagram) {
    const rawIgs = unescapedHtml.match(/https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._]+/gi) || [];
    for (const c of rawIgs) {
      const ig = extractInstagramUrl(c);
      if (ig) {
        signals.instagram = ig;
        break;
      }
    }
  }

  if (!signals.facebook) {
    const rawFbs = unescapedHtml.match(/https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9._-]+/gi) || [];
    for (const c of rawFbs) {
      const fb = extractFacebookUrl(c);
      if (fb) {
        signals.facebook = fb;
        break;
      }
    }
  }

  if (!signals.tiktok) {
    const rawTts = unescapedHtml.match(/https?:\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9._]+/gi) || [];
    for (const c of rawTts) {
      const tt = extractTikTokUrl(c);
      if (tt) {
        signals.tiktok = tt;
        break;
      }
    }
  }

  // Busca plataformas de agendamento em qualquer lugar do HTML/JSON (mesmo dentro de scripts Linktree/Wix)
  if (signals.bookingScore < 100) {
    for (const domain of BOOKING_DOMAINS) {
      const escaped = domain.replace(/\./g, '\\.');
      const re = new RegExp(`https?:\\/\\/[^"'\\s<>\\\\]*${escaped}[^"'\\s<>\\\\]*`, 'i');
      const m = unescapedHtml.match(re);
      if (m && m[0]) {
        considerBooking(m[0], 'platform-json');
        if (signals.bookingScore >= 100) break;
      }
    }
  }

  // Busca Linktree/agregadores no HTML bruto caso o site use JS
  for (const agg of LINK_AGGREGATOR_DOMAINS) {
    const escaped = agg.replace(/\./g, '\\.');
    const re = new RegExp(`https?:\\/\\/[^"'\\s<>\\\\]*${escaped}[^"'\\s<>\\\\]*`, 'i');
    const m = unescapedHtml.match(re);
    if (m && m[0] && m[0] !== baseUrl) {
      signals.followUpUrls.push({ url: m[0], priority: 95 });
    }
  }

  if (!signals.whatsappLink) {
    const waMatch = unescapedHtml.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^"'\s<>\\]+/i);
    if (waMatch && waMatch[0]) {
      signals.whatsappLink = waMatch[0];
      signals.whatsappPhone = extractPhoneFromWhatsAppUrl(waMatch[0]);
    }
  }

  return signals;
}

/**
 * Visita o site (ou Linktree) do estabelecimento + até 2 páginas secundárias (ex: Linktree ou /agendamento)
 * para extrair Instagram, Facebook, TikTok, Link de Agendamento e WhatsApp com alta precisão.
 */
async function enrichFromWebsite(websiteUrl, timeoutMs = 6500) {
  const result = {
    instagram: '',
    facebook: '',
    tiktok: '',
    bookingLink: '',
    bookingScore: 0,
    whatsappPhone: '',
    whatsappLink: ''
  };

  const normalized = normalizeUrl(websiteUrl);
  if (!normalized) return result;

  // Classificação direta se o próprio website já for rede social ou plataforma de agendamento
  const directIg = extractInstagramUrl(normalized);
  if (directIg) {
    result.instagram = directIg;
    return result;
  }
  const directFb = extractFacebookUrl(normalized);
  if (directFb) {
    result.facebook = directFb;
    return result;
  }
  const directTt = extractTikTokUrl(normalized);
  if (directTt) {
    result.tiktok = directTt;
    return result;
  }
  if (isWhatsAppUrl(normalized)) {
    result.whatsappLink = normalized;
    result.whatsappPhone = extractPhoneFromWhatsAppUrl(normalized);
    return result;
  }

  const directScore = scoreBookingUrl(normalized, 'website');
  if (directScore >= 90) {
    result.bookingLink = normalized;
    result.bookingScore = directScore;
  }

  const lower = normalized.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('google.com')) {
    return result;
  }

  const mergeSignals = (sig) => {
    if (!result.instagram && sig.instagram) result.instagram = sig.instagram;
    if (!result.facebook && sig.facebook) result.facebook = sig.facebook;
    if (!result.tiktok && sig.tiktok) result.tiktok = sig.tiktok;
    if (!result.whatsappLink && sig.whatsappLink) result.whatsappLink = sig.whatsappLink;
    if (!result.whatsappPhone && sig.whatsappPhone) result.whatsappPhone = sig.whatsappPhone;
    if (sig.bookingScore > result.bookingScore) {
      result.bookingScore = sig.bookingScore;
      result.bookingLink = sig.bookingLink;
    }
  };

  // 1º salto: página principal
  const { html, finalUrl } = await fetchHtmlFast(normalized, timeoutMs);
  if (!html) return result;

  const firstSignals = parseHtmlForSignals(html, finalUrl);
  mergeSignals(firstSignals);

  // 2º salto (até 2 URLs prioritárias como Linktree ou /agendamento) se ainda faltar plataforma ou Instagram
  if (result.bookingScore < 95 || !result.instagram) {
    const visited = new Set([normalized, finalUrl]);
    const uniqueFollowUps = firstSignals.followUpUrls
      .sort((a, b) => b.priority - a.priority)
      .filter((item) => {
        if (visited.has(item.url)) return false;
        visited.add(item.url);
        return true;
      })
      .slice(0, 2);

    for (const next of uniqueFollowUps) {
      const sub = await fetchHtmlFast(next.url, 5500);
      if (sub.html) {
        const subSignals = parseHtmlForSignals(sub.html, sub.finalUrl);
        mergeSignals(subSignals);
      }
      if (result.bookingScore >= 100 && result.instagram) break;
    }
  }

  // Fallback para agregador apenas se nenhum link de agendamento melhor foi encontrado
  if (!result.bookingLink && isLinkAggregator(normalized)) {
    result.bookingLink = normalized;
    result.bookingScore = 15;
  }

  return result;
}

/**
 * Verifica se um resultado de busca web corresponde realmente ao estabelecimento (evita falsos positivos).
 */
function matchesBusinessIdentity(businessName, city, candidateUrl, candidateText = '') {
  const nameTokens = normalizeText(businessName)
    .split(' ')
    .filter((w) => w.length >= 2 && !GENERIC_BUSINESS_WORDS.has(w));

  const fallbackTokens = normalizeText(businessName)
    .split(' ')
    .filter((w) => w.length >= 3);

  const tokens = nameTokens.length > 0 ? nameTokens : fallbackTokens;
  if (tokens.length === 0) return false;

  const haystack = normalizeText(`${candidateUrl} ${candidateText}`);
  const compactHaystack = haystack.replace(/\s+/g, '');

  let matchedCount = 0;
  for (const token of tokens) {
    if (haystack.includes(token) || compactHaystack.includes(token)) {
      matchedCount += 1;
    }
  }

  const ratio = matchedCount / tokens.length;

  // Verifica se a cidade aparece no texto/URL
  const cityTokens = normalizeText(city)
    .split(' ')
    .filter((w) => w.length >= 3 && !GENERIC_BUSINESS_WORDS.has(w));
  const cityMatched = cityTokens.some((ct) => haystack.includes(ct));

  // Alta precisão:
  // - Se tem 1 token distintivo: precisa bater o token (e de preferência cidade se for muito curto)
  if (tokens.length === 1) {
    return matchedCount === 1 && (tokens[0].length >= 5 || cityMatched);
  }
  // - Se tem 2+ tokens: exige pelo menos 60% dos tokens OU 50% + cidade
  return ratio >= 0.6 || (ratio >= 0.5 && cityMatched);
}

/**
 * Busca auxiliar na web (DuckDuckGo HTML) para encontrar Instagram e Link de Agendamento
 * quando o perfil do Google Maps não tem site ou não listou esses links.
 */
async function searchWebDuckDuckGo(query, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=br-pt`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9'
      }
    });
    if (!res.ok) return [];
    const html = await res.text();

    const results = [];
    // Extrai blocos de resultado com URL + título + snippet
    const linkRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null) {
      const targetUrl = normalizeUrl(m[1]);
      const title = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      // Pega um trecho logo após o link para capturar o snippet
      const slice = html.slice(m.index, m.index + 900);
      const snippetMatch = slice.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i);
      const snippet = snippetMatch
        ? snippetMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        : '';

      if (targetUrl) {
        results.push({ url: targetUrl, title, snippet });
      }
    }
    return results.slice(0, 8);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Busca profunda validada para completar Instagram, Facebook/TikTok e Link de Agendamento ausentes.
 */
async function deepDiscoverLinks({ name, city, niche, needInstagram, needBooking }) {
  const discovered = {
    instagram: '',
    facebook: '',
    tiktok: '',
    bookingLink: '',
    bookingScore: 0,
    whatsappLink: '',
    whatsappPhone: ''
  };

  if (!name) return discovered;
  const cleanCity = String(city || '').split(',')[0].split('-')[0].trim();

  // 1. Busca focada em plataformas de agendamento + Linktree
  if (needBooking) {
    const bookingQuery = `"${name}" ${cleanCity} (trinks OR booksy OR appbarber OR fresha OR avec OR belasis OR gendo OR doctoralia OR bestbarber OR salao99 OR feegow OR clinicorp OR linktr.ee OR agendar)`;
    const results = await searchWebDuckDuckGo(bookingQuery);

    for (const r of results) {
      const text = `${r.title} ${r.snippet}`;
      if (!matchesBusinessIdentity(name, cleanCity, r.url, text)) continue;

      const score = scoreBookingUrl(r.url, r.title);
      if (score >= 60 && score > discovered.bookingScore) {
        discovered.bookingScore = score;
        discovered.bookingLink = unwrapRedirectUrl(r.url);
      }

      if (!discovered.instagram) {
        const ig = extractInstagramUrl(r.url);
        if (ig) discovered.instagram = ig;
      }

      // Se encontrou um Linktree/Bio válido do estabelecimento, visita para extrair tudo!
      if (isLinkAggregator(r.url) && (discovered.bookingScore < 95 || !discovered.instagram)) {
        const enriched = await enrichFromWebsite(r.url, 5500);
        if (enriched.bookingScore > discovered.bookingScore) {
          discovered.bookingScore = enriched.bookingScore;
          discovered.bookingLink = enriched.bookingLink;
        }
        if (!discovered.instagram && enriched.instagram) discovered.instagram = enriched.instagram;
        if (!discovered.facebook && enriched.facebook) discovered.facebook = enriched.facebook;
        if (!discovered.tiktok && enriched.tiktok) discovered.tiktok = enriched.tiktok;
        if (!discovered.whatsappLink && enriched.whatsappLink) {
          discovered.whatsappLink = enriched.whatsappLink;
          discovered.whatsappPhone = enriched.whatsappPhone;
        }
      }

      if (discovered.bookingScore >= 100) break;
    }
  }

  // 2. Busca focada em Instagram (se ainda não encontrado)
  if (needInstagram && !discovered.instagram) {
    const igQuery = `"${name}" ${cleanCity} site:instagram.com`;
    const results = await searchWebDuckDuckGo(igQuery);

    for (const r of results) {
      const ig = extractInstagramUrl(r.url);
      if (!ig) continue;
      if (matchesBusinessIdentity(name, cleanCity, ig, `${r.title} ${r.snippet}`)) {
        discovered.instagram = ig;
        break;
      }
    }
  }

  return discovered;
}

module.exports = {
  BOOKING_DOMAINS,
  unwrapRedirectUrl,
  normalizeUrl,
  extractInstagramUrl,
  extractFacebookUrl,
  extractTikTokUrl,
  isWhatsAppUrl,
  isBookingUrl,
  isKnownBookingPlatform,
  scoreBookingUrl,
  isLinkAggregator,
  enrichFromWebsite,
  deepDiscoverLinks
};
