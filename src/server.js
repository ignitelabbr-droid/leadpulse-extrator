const path = require('node:path');
const express = require('express');
const {
  upsertLead,
  queryLeads,
  getStats,
  deleteLead,
  clearLeads,
  createJob,
  updateJob,
  listJobs
} = require('./db');
const { runMapsExtraction } = require('./scraper');
const { generateExcelBuffer, generateCsvString } = require('./exporter');

const app = express();
const PORT = Number(process.env.PORT) || 3456;
const HOST = process.env.HOST || '0.0.0.0';

// CORS para permitir conexão do painel hospedado na Vercel
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'healthy' });
});

// Estado da extração ativa + clientes SSE
const sseClients = new Set();
let activeRun = {
  running: false,
  stopRequested: false,
  jobId: null,
  niche: '',
  city: '',
  query: '',
  current: 0,
  total: 0,
  added: 0,
  duplicates: 0,
  logs: []
};

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function pushLog(message) {
  const entry = {
    time: new Date().toLocaleTimeString('pt-BR'),
    message
  };
  activeRun.logs.push(entry);
  if (activeRun.logs.length > 150) {
    activeRun.logs.shift();
  }
  broadcast('log', entry);
}

// SSE: stream de eventos em tempo real
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`event: state\ndata: ${JSON.stringify(activeRun)}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Status atual e estatísticas gerais
app.get('/api/status', (_req, res) => {
  res.json({
    run: activeRun,
    stats: getStats(),
    jobs: listJobs(15)
  });
});

// Lista leads com filtros
app.get('/api/leads', (req, res) => {
  const leads = queryLeads({
    niche: req.query.niche,
    city: req.query.city,
    search: req.query.search,
    onlyWhatsapp: req.query.onlyWhatsapp,
    onlyWithInstagram: req.query.onlyWithInstagram,
    onlyWithBooking: req.query.onlyWithBooking
  });
  res.json({ leads, total: leads.length });
});

// Exclui um lead específico
app.delete('/api/leads/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'ID inválido.' });
  }
  deleteLead(id);
  broadcast('stats', getStats());
  res.json({ ok: true });
});

// Limpa todos os leads
app.delete('/api/leads', (_req, res) => {
  if (activeRun.running) {
    return res.status(409).json({ error: 'Pare a extração antes de limpar a base.' });
  }
  clearLeads();
  broadcast('stats', getStats());
  res.json({ ok: true });
});

// Inicia uma nova extração
app.post('/api/extract/start', (req, res) => {
  if (activeRun.running) {
    return res.status(409).json({ error: 'Já existe uma extração em andamento.' });
  }

  const niche = String(req.body.niche || '').trim();
  const city = String(req.body.city || '').trim();
  const customQuery = String(req.body.customQuery || '').trim();
  const maxResults = Math.min(Math.max(Number(req.body.maxResults) || 30, 1), 200);
  const headless = req.body.headless !== false;
  const enrichWebsites = req.body.enrichWebsites !== false;
  const deepSearch = req.body.deepSearch !== false;

  if (!customQuery && (!niche || !city)) {
    return res.status(400).json({ error: 'Informe o nicho e a cidade (ou uma busca personalizada).' });
  }

  const query = customQuery || `${niche} em ${city}`;
  const jobId = createJob({
    niche: niche || 'Personalizado',
    city: city || 'Personalizado',
    query,
    maxResults
  });

  activeRun = {
    running: true,
    stopRequested: false,
    jobId,
    niche: niche || 'Personalizado',
    city: city || '',
    query,
    current: 0,
    total: maxResults,
    added: 0,
    duplicates: 0,
    logs: []
  };

  broadcast('state', activeRun);
  res.json({ ok: true, jobId, query });

  // Executa extração em background
  runMapsExtraction({
    niche: activeRun.niche,
    city: activeRun.city,
    customQuery: query,
    maxResults,
    headless,
    enrichWebsites,
    deepSearch,
    shouldStop: () => activeRun.stopRequested,
    onLead: async (leadData) => {
      const result = upsertLead(leadData);
      if (!result.isDuplicate) {
        activeRun.added += 1;
      } else {
        activeRun.duplicates += 1;
      }
      return result;
    },
    emit: (event, payload) => {
      if (event === 'log') {
        pushLog(payload);
      } else if (event === 'progress_collect') {
        broadcast('progress_collect', payload);
      } else if (event === 'progress') {
        activeRun.current = payload.current;
        activeRun.total = payload.total;
        broadcast('progress', payload);
      } else if (event === 'lead') {
        broadcast('lead', payload);
        broadcast('stats', getStats());
      }
    }
  })
    .then((stats) => {
      const finalStatus = activeRun.stopRequested ? 'stopped' : 'completed';
      updateJob(jobId, {
        status: finalStatus,
        found_count: stats.found,
        new_count: stats.added,
        duplicate_count: stats.duplicates,
        finished_at: new Date().toLocaleString('sv-SE').replace('T', ' ')
      });
      pushLog(
        `Concluído! Encontrados: ${stats.found} | Novos: ${stats.added} | Duplicados ignorados: ${stats.duplicates}.`
      );
    })
    .catch((err) => {
      updateJob(jobId, {
        status: 'error',
        error_message: err.message,
        finished_at: new Date().toLocaleString('sv-SE').replace('T', ' ')
      });
      pushLog(`Erro na extração: ${err.message}`);
    })
    .finally(() => {
      activeRun.running = false;
      activeRun.stopRequested = false;
      broadcast('state', activeRun);
      broadcast('stats', getStats());
      broadcast('jobs', listJobs(15));
    });
});

// Solicita parada da extração atual
app.post('/api/extract/stop', (_req, res) => {
  if (!activeRun.running) {
    return res.json({ ok: true, message: 'Nenhuma extração ativa.' });
  }
  activeRun.stopRequested = true;
  pushLog('Parada solicitada... finalizando o item atual com segurança.');
  broadcast('state', activeRun);
  res.json({ ok: true });
});

// Exportação Excel (.xlsx)
app.get('/api/export/xlsx', async (req, res) => {
  try {
    const leads = queryLeads({
      niche: req.query.niche,
      city: req.query.city,
      search: req.query.search,
      onlyWhatsapp: req.query.onlyWhatsapp,
      onlyWithInstagram: req.query.onlyWithInstagram,
      onlyWithBooking: req.query.onlyWithBooking
    });

    const buffer = await generateExcelBuffer(leads);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="leads-extrator-${stamp}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: `Erro ao gerar Excel: ${err.message}` });
  }
});

// Exportação CSV (.csv)
app.get('/api/export/csv', (req, res) => {
  try {
    const leads = queryLeads({
      niche: req.query.niche,
      city: req.query.city,
      search: req.query.search,
      onlyWhatsapp: req.query.onlyWhatsapp,
      onlyWithInstagram: req.query.onlyWithInstagram,
      onlyWithBooking: req.query.onlyWithBooking
    });

    const csv = generateCsvString(leads);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="leads-extrator-${stamp}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: `Erro ao gerar CSV: ${err.message}` });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`\n=======================================================`);
  console.log(`  LEADPULSE rodando em: http://${HOST}:${PORT}`);
  console.log(`=======================================================\n`);
});
