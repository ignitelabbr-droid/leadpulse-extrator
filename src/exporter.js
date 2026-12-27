const ExcelJS = require('exceljs');

const COLUMNS = [
  { header: 'Nome', key: 'name', width: 32 },
  { header: 'Nicho', key: 'niche', width: 20 },
  { header: 'Cidade', key: 'city', width: 20 },
  { header: 'Telefone / Zap', key: 'phone', width: 20 },
  { header: 'É WhatsApp?', key: 'is_whatsapp_label', width: 14 },
  { header: 'Link WhatsApp', key: 'whatsapp_link', width: 30 },
  { header: 'Instagram', key: 'instagram', width: 32 },
  { header: 'Facebook', key: 'facebook', width: 30 },
  { header: 'TikTok', key: 'tiktok', width: 28 },
  { header: 'Endereço', key: 'address', width: 46 },
  { header: 'Link de Agendamento', key: 'booking_link', width: 38 },
  { header: 'Site', key: 'website', width: 32 },
  { header: 'Google Maps', key: 'maps_url', width: 34 },
  { header: 'Extraído em', key: 'created_at', width: 20 }
];

async function generateExcelBuffer(leads) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Bot Extrator de Leads';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Leads Extraídos', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  sheet.columns = COLUMNS;

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  for (const lead of leads) {
    const row = sheet.addRow({
      name: lead.name || '',
      niche: lead.niche || '',
      city: lead.city || '',
      phone: lead.phone || '',
      is_whatsapp_label: lead.is_whatsapp ? 'Sim' : 'Não',
      whatsapp_link: lead.whatsapp_link || '',
      instagram: lead.instagram || '',
      facebook: lead.facebook || '',
      tiktok: lead.tiktok || '',
      address: lead.address || '',
      booking_link: lead.booking_link || '',
      website: lead.website || '',
      maps_url: lead.maps_url || '',
      created_at: lead.created_at || ''
    });

    // Transforma URLs em hyperlinks clicáveis no Excel
    for (const colKey of ['whatsapp_link', 'instagram', 'facebook', 'tiktok', 'booking_link', 'website', 'maps_url']) {
      const val = lead[colKey];
      if (val && /^https?:\/\//i.test(val)) {
        const cell = row.getCell(colKey);
        cell.value = { text: val, hyperlink: val };
        cell.font = { color: { argb: 'FF2563EB' }, underline: true };
      }
    }

    if (lead.is_whatsapp) {
      const waCell = row.getCell('is_whatsapp_label');
      waCell.font = { bold: true, color: { argb: 'FF15803D' } };
    }
  }

  sheet.autoFilter = {
    from: 'A1',
    to: `N${Math.max(leads.length + 1, 1)}`
  };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generateCsvString(leads) {
  const header = COLUMNS.map((c) => escapeCsvCell(c.header)).join(';');
  const lines = leads.map((lead) =>
    [
      lead.name || '',
      lead.niche || '',
      lead.city || '',
      lead.phone || '',
      lead.is_whatsapp ? 'Sim' : 'Não',
      lead.whatsapp_link || '',
      lead.instagram || '',
      lead.facebook || '',
      lead.tiktok || '',
      lead.address || '',
      lead.booking_link || '',
      lead.website || '',
      lead.maps_url || '',
      lead.created_at || ''
    ]
      .map(escapeCsvCell)
      .join(';')
  );

  // BOM UTF-8 para abrir corretamente acentos no Excel em português
  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  generateExcelBuffer,
  generateCsvString
};
