const fs = require('node:fs');
const { chromium } = require('playwright-core');
const { parseBrazilianPhone, extractPhoneFromWhatsAppUrl } = require('./utils/phone');
const {
  unwrapRedirectUrl,
  extractInstagramUrl,
  extractFacebookUrl,
  extractTikTokUrl,
  isWhatsAppUrl,
  scoreBookingUrl,
  enrichFromWebsite,
  deepDiscoverLinks
} = require('./utils/links');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractPlaceIdFromUrl(url) {
  if (!url) return '';
  const cidMatch = url.match(/!1s(0x[0-9a-fA-F]+:0x[0-9a-fA-F]+)/);
  if (cidMatch) return cidMatch[1];
  const chijMatch = url.match(/!1s(ChIJ[a-zA-Z0-9_-]+)/);
  if (chijMatch) return chijMatch[1];
  return '';
}

async function launchBrowser(headless = true) {
  const effectiveHeadless =
    process.platform === 'linux' && !process.env.DISPLAY ? true : headless;

  const launchArgs = [
    '--disable-blink-features=AutomationControlled',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-first-run',
    '--renderer-process-limit=1'
  ];

  // 1. Tenta binário explícito (Docker/Linux: Chromium do sistema)
  const candidatePaths = [
    process.env.CHROMIUM_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome'
  ].filter(Boolean);

  for (const executablePath of candidatePaths) {
    if (fs.existsSync(executablePath)) {
      return await chromium.launch({
        executablePath,
        headless: effectiveHeadless,
        args: launchArgs
      });
    }
  }

  // 2. Fallback para Windows/macOS local (Chrome ou Edge instalados)
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({
        channel,
        headless: effectiveHeadless,
        args: launchArgs
      });
    } catch {
      // tenta próximo canal
    }
  }

  throw new Error(
    'Nenhum navegador compatível (Chromium, Google Chrome ou Microsoft Edge) foi encontrado no sistema.'
  );
}

async function dismissConsentIfPresent(page) {
  const consentSelectors = [
    'button:has-text("Aceitar tudo")',
    'button:has-text("Accept all")',
    'button:has-text("Rejeitar tudo")',
    'button:has-text("Reject all")',
    'form[action*="consent"] button'
  ];

  for (const selector of consentSelectors) {
    try {
      const btn = page.locator(selector).first();
      if (await btn.isVisible({ timeout: 1500 })) {
        await btn.click();
        await sleep(1200);
        return;
      }
    } catch {
      // ignora
    }
  }
}

/**
 * Coleta URLs de estabelecimentos no painel lateral do Google Maps.
 */
async function collectPlaceUrls(page, maxResults, shouldStop, emit) {
  const collected = new Map();

  try {
    await page.waitForSelector('div[role="feed"], h1.DUwDvf', { timeout: 15000 });
  } catch {
    emit('log', 'Nenhum resultado carregado para esta busca.');
    return [];
  }

  const feed = page.locator('div[role="feed"]').first();
  const hasFeed = await feed.isVisible().catch(() => false);

  if (!hasFeed) {
    const currentUrl = page.url();
    if (currentUrl.includes('/maps/place/')) {
      return [{ url: currentUrl, name: '' }];
    }
    return [];
  }

  let stagnantRounds = 0;
  let lastCount = 0;

  while (collected.size < maxResults && !shouldStop()) {
    const items = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('div[role="feed"] a[href*="/maps/place/"]'));
      return links.map((a) => ({
        href: a.href,
        label: a.getAttribute('aria-label') || a.textContent || ''
      }));
    });

    for (const item of items) {
      if (collected.size >= maxResults) break;
      const cleanUrl = item.href.split('?')[0];
      if (!collected.has(cleanUrl)) {
        collected.set(cleanUrl, { url: item.href, name: item.label.trim() });
      }
    }

    emit('progress_collect', {
      collected: collected.size,
      target: maxResults
    });

    if (collected.size >= maxResults) break;

    if (collected.size === lastCount) {
      stagnantRounds += 1;
    } else {
      stagnantRounds = 0;
      lastCount = collected.size;
    }

    const reachedEnd = await page.evaluate(() => {
      const feedEl = document.querySelector('div[role="feed"]');
      if (!feedEl) return true;
      const txt = feedEl.innerText || '';
      return (
        txt.includes('Você chegou ao final da lista') ||
        txt.includes("You've reached the end of the list")
      );
    });

    if (reachedEnd || stagnantRounds >= 5) {
      break;
    }

    await page.evaluate(() => {
      const feedEl = document.querySelector('div[role="feed"]');
      if (feedEl) {
        feedEl.scrollBy(0, 1400);
      }
    });

    await sleep(1400);
  }

  return Array.from(collected.values()).slice(0, maxResults);
}

/**
 * Extrai os dados detalhados de um único estabelecimento no Google Maps + enriquecimento preciso.
 */
async function extractPlaceDetails(page, placeUrl, { niche, city, enrichWebsites, deepSearch }) {
  await page.goto(placeUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });

  try {
    await page.waitForSelector('h1', { timeout: 10000 });
  } catch {
    // segue tentando ler o que houver
  }

  await sleep(750);

  // Rola o painel do estabelecimento para revelar "Perfis sociais" e links de agendamento lazy-loaded
  await page.evaluate(async () => {
    const scrollContainer =
      document.querySelector('div[role="main"] .m6QErb.DxyBCb') ||
      document.querySelector('div[role="main"]');
    if (scrollContainer) {
      scrollContainer.scrollBy(0, 500);
      await new Promise((r) => setTimeout(r, 250));
      scrollContainer.scrollBy(0, 500);
      await new Promise((r) => setTimeout(r, 250));
    }
  });

  const raw = await page.evaluate(() => {
    const cleanLabel = (el) => {
      if (!el) return { aria: '', text: '' };
      return {
        aria: (el.getAttribute('aria-label') || '').trim(),
        text: (el.textContent || '').trim()
      };
    };

    const h1 = document.querySelector('h1.DUwDvf') || document.querySelector('h1');
    const name = h1 ? (h1.textContent || '').trim() : '';

    const addrBtn =
      document.querySelector('button[data-item-id="address"]') ||
      document.querySelector('button[aria-label^="Endereço:"]') ||
      document.querySelector('button[aria-label^="Address:"]');
    let address = '';
    if (addrBtn) {
      const { aria, text } = cleanLabel(addrBtn);
      address = aria.replace(/^(Endereço|Address):\s*/i, '').trim() || text;
    }

    const phoneBtn =
      document.querySelector('button[data-item-id^="phone:tel:"]') ||
      document.querySelector('button[aria-label^="Telefone:"]') ||
      document.querySelector('button[aria-label^="Phone:"]');
    let phone = '';
    if (phoneBtn) {
      const dataId = phoneBtn.getAttribute('data-item-id') || '';
      const { aria, text } = cleanLabel(phoneBtn);
      phone =
        aria.replace(/^(Telefone|Phone):\s*/i, '').trim() ||
        text ||
        dataId.replace(/^phone:tel:/i, '').trim();
    }

    const websiteLink =
      document.querySelector('a[data-item-id="authority"]') ||
      document.querySelector('a[aria-label^="Website:"]') ||
      document.querySelector('a[aria-label^="Site:"]');
    const website = websiteLink ? websiteLink.href : '';

    // Coleta TODOS os links do card (inclusive redirecionamentos google.com/url?q= e botões de agendamento)
    const allAnchors = Array.from(document.querySelectorAll('div[role="main"] a[href^="http"]')).map(
      (a) => ({
        href: a.href,
        dataItemId: a.getAttribute('data-item-id') || '',
        text: (a.textContent || '').trim(),
        aria: (a.getAttribute('aria-label') || '').trim()
      })
    );

    return {
      name,
      address,
      phone,
      website,
      allAnchors,
      currentUrl: window.location.href
    };
  });

  if (!raw.name) {
    return null;
  }

  let instagram = '';
  let facebook = '';
  let tiktok = '';
  let bookingLink = '';
  let bookingScore = 0;
  let rawPhone = raw.phone || '';
  let extraWhatsappLink = '';

  const unwrappedWebsite = unwrapRedirectUrl(raw.website || '');

  const considerBooking = (url, label, isNative = false) => {
    const clean = unwrapRedirectUrl(url);
    const score = scoreBookingUrl(clean, label, isNative);
    if (score > bookingScore) {
      bookingScore = score;
      bookingLink = clean;
    }
  };

  const considerSocialAndWa = (url) => {
    const clean = unwrapRedirectUrl(url);
    if (!instagram) {
      const ig = extractInstagramUrl(clean);
      if (ig) instagram = ig;
    }
    if (!facebook) {
      const fb = extractFacebookUrl(clean);
      if (fb) facebook = fb;
    }
    if (!tiktok) {
      const tt = extractTikTokUrl(clean);
      if (tt) tiktok = tt;
    }
    if (isWhatsAppUrl(clean)) {
      extraWhatsappLink = extraWhatsappLink || clean;
      if (!rawPhone) {
        rawPhone = extractPhoneFromWhatsAppUrl(clean);
      }
    }
  };

  // 1. Analisa website principal do Maps
  if (unwrappedWebsite) {
    considerSocialAndWa(unwrappedWebsite);
    considerBooking(unwrappedWebsite, 'website', false);
  }

  // 2. Analisa todos os links/botões do painel do Google Maps (inclui "Agendar", "Perfis sociais", google.com/url?q=...)
  for (const a of raw.allAnchors) {
    const unwrapped = unwrapRedirectUrl(a.href);
    const lower = unwrapped.toLowerCase();
    if (
      lower.includes('google.com/maps') ||
      lower.includes('accounts.google.com') ||
      lower.includes('support.google.com') ||
      lower.includes('policies.google.com') ||
      lower.includes('gstatic.com')
    ) {
      continue;
    }

    const label = `${a.dataItemId} ${a.text} ${a.aria}`;
    const isNativeBooking =
      a.dataItemId.includes('booking') ||
      a.dataItemId.includes('reserve') ||
      lower.includes('rwg_token=');

    considerSocialAndWa(unwrapped);
    considerBooking(unwrapped, label, isNativeBooking);
  }

  // 3. Enriquecimento profundo no site/Linktree do estabelecimento (2 saltos + JSON-LD + iframes)
  if (enrichWebsites && unwrappedWebsite && (bookingScore < 95 || !instagram || !facebook || !rawPhone)) {
    const enriched = await enrichFromWebsite(unwrappedWebsite);
    if (!instagram && enriched.instagram) instagram = enriched.instagram;
    if (!facebook && enriched.facebook) facebook = enriched.facebook;
    if (!tiktok && enriched.tiktok) tiktok = enriched.tiktok;
    if (enriched.bookingScore > bookingScore) {
      bookingScore = enriched.bookingScore;
      bookingLink = enriched.bookingLink;
    }
    if (!extraWhatsappLink && enriched.whatsappLink) extraWhatsappLink = enriched.whatsappLink;
    if (!rawPhone && enriched.whatsappPhone) rawPhone = enriched.whatsappPhone;
  }

  // 4. Busca web validada de fallback (quando o local não tem site ou ainda falta Instagram / plataforma de agendamento)
  if (deepSearch && (!instagram || bookingScore < 90)) {
    const effectiveCity = city || (raw.address ? raw.address.split(',').slice(-2, -1)[0] || '' : '');
    const found = await deepDiscoverLinks({
      name: raw.name,
      city: effectiveCity,
      niche,
      needInstagram: !instagram,
      needBooking: bookingScore < 90
    });

    if (!instagram && found.instagram) instagram = found.instagram;
    if (!facebook && found.facebook) facebook = found.facebook;
    if (!tiktok && found.tiktok) tiktok = found.tiktok;
    if (found.bookingScore > bookingScore) {
      bookingScore = found.bookingScore;
      bookingLink = found.bookingLink;
    }
    if (!extraWhatsappLink && found.whatsappLink) extraWhatsappLink = found.whatsappLink;
    if (!rawPhone && found.whatsappPhone) rawPhone = found.whatsappPhone;
  }

  const parsedPhone = parseBrazilianPhone(rawPhone);
  const isWhatsapp = parsedPhone.isWhatsapp || Boolean(extraWhatsappLink);
  const whatsappLink = parsedPhone.whatsappLink || extraWhatsappLink || '';

  return {
    place_id: extractPlaceIdFromUrl(raw.currentUrl || placeUrl),
    name: raw.name,
    phone: parsedPhone.formatted || rawPhone,
    phone_digits: parsedPhone.digits,
    is_whatsapp: isWhatsapp,
    whatsapp_link: whatsappLink,
    instagram,
    facebook,
    tiktok,
    address: raw.address,
    booking_link: bookingLink,
    website: unwrappedWebsite,
    maps_url: raw.currentUrl || placeUrl
  };
}

/**
 * Executa uma extração completa no Google Maps para um nicho e cidade.
 */
async function runMapsExtraction(options) {
  const {
    niche,
    city,
    customQuery,
    maxResults = 30,
    headless = true,
    enrichWebsites = true,
    deepSearch = true,
    shouldStop = () => false,
    onLead = async () => ({ isDuplicate: false }),
    emit = () => {}
  } = options;

  const query = customQuery ? customQuery.trim() : `${niche} em ${city}`.trim();
  const stats = {
    query,
    found: 0,
    added: 0,
    duplicates: 0,
    processed: 0,
    totalTargets: 0
  };

  emit('log', `Abrindo navegador para buscar: "${query}" (meta: ${maxResults} leads)...`);
  const browser = await launchBrowser(headless);

  try {
    const context = await browser.newContext({
      locale: 'pt-BR',
      viewport: { width: 1366, height: 900 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    });

    const page = await context.newPage();

    await page.route('**/*', (route) => {
      const type = route.request().resourceType();
      if (type === 'image' || type === 'media' || type === 'font') {
        return route.abort();
      }
      return route.continue();
    });

    const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}?hl=pt-BR`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await dismissConsentIfPresent(page);

    emit('log', 'Coletando lista de estabelecimentos no Google Maps...');
    const places = await collectPlaceUrls(page, maxResults, shouldStop, emit);
    stats.totalTargets = places.length;
    stats.found = places.length;

    emit('log', `${places.length} estabelecimentos encontrados. Iniciando extração detalhada...`);

    for (let i = 0; i < places.length; i += 1) {
      if (shouldStop()) {
        emit('log', 'Extração interrompida pelo usuário.');
        break;
      }

      const target = places[i];
      stats.processed = i + 1;

      try {
        emit('progress', {
          current: i + 1,
          total: places.length,
          name: target.name || `Item ${i + 1}`,
          added: stats.added,
          duplicates: stats.duplicates
        });

        const details = await extractPlaceDetails(page, target.url, {
          niche,
          city,
          enrichWebsites,
          deepSearch
        });
        if (!details) continue;

        const leadPayload = {
          ...details,
          niche,
          city,
          search_query: query
        };

        const saved = await onLead(leadPayload);
        if (saved.isDuplicate) {
          stats.duplicates += 1;
          emit('log', `[Duplicado ignorado] ${details.name}`);
        } else {
          stats.added += 1;
          emit('lead', saved.lead);
          const tags = [
            details.is_whatsapp ? 'WhatsApp' : details.phone ? 'Fixo' : 'Sem tel',
            details.instagram ? 'IG' : null,
            details.facebook ? 'FB' : null,
            details.tiktok ? 'TikTok' : null,
            details.booking_link ? 'Agendamento' : null
          ]
            .filter(Boolean)
            .join(' • ');
          emit('log', `[+ Novo] ${details.name} (${tags})`);
        }
      } catch (err) {
        emit('log', `[Aviso] Falha ao extrair ${target.name || target.url}: ${err.message}`);
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  return stats;
}

module.exports = {
  runMapsExtraction
};
