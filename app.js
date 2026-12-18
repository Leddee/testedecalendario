/* ==========================================================================
   ParkFlow MKT — Lógica Principal de Gestão Multi-Parques & Calendário
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'parkflow_mkt_data_v1';
  const THEME_KEY = 'parkflow_mkt_theme';

  const CHANNELS_CATALOG = [
    { id: 'Instagram Feed', label: '📸 Insta Feed', short: 'Feed' },
    { id: 'Instagram Reels', label: '🎬 Reels', short: 'Reels' },
    { id: 'Instagram Stories', label: '📱 Stories', short: 'Stories' },
    { id: 'TikTok', label: '🎵 TikTok', short: 'TikTok' },
    { id: 'Facebook', label: '👍 Facebook', short: 'Facebook' },
    { id: 'WhatsApp / Canal', label: '💬 WhatsApp', short: 'WhatsApp' },
    { id: 'YouTube Shorts', label: '▶️ YouTube', short: 'YouTube' },
    { id: 'Google Meu Negócio', label: '📍 Google MN', short: 'Google' },
    { id: 'Tráfego Pago (Ads)', label: '🚀 Ads Pago', short: 'Ads' },
    { id: 'E-mail / Blog', label: '✉️ E-mail/Site', short: 'E-mail' }
  ];

  const STATUS_META = {
    idea: { label: 'Ideia / Pauta', icon: '💡', css: 'status-idea' },
    production: { label: 'Em Produção', icon: '🎨', css: 'status-production' },
    approval: { label: 'Em Aprovação', icon: '⏳', css: 'status-approval' },
    scheduled: { label: 'Agendado', icon: '📅', css: 'status-scheduled' },
    published: { label: 'Publicado', icon: '✅', css: 'status-published' }
  };

  // Ordem Segunda (1) -> Domingo (0)
  const WEEKDAYS_ORDER = [
    { dayIndex: 1, name: 'Segunda-feira', short: 'Seg' },
    { dayIndex: 2, name: 'Terça-feira', short: 'Ter' },
    { dayIndex: 3, name: 'Quarta-feira', short: 'Qua' },
    { dayIndex: 4, name: 'Quinta-feira', short: 'Qui' },
    { dayIndex: 5, name: 'Sexta-feira', short: 'Sex' },
    { dayIndex: 6, name: 'Sábado', short: 'Sáb' },
    { dayIndex: 0, name: 'Domingo', short: 'Dom' }
  ];

  const FIXED_HOLIDAYS = {
    '01-01': '🎉 Ano Novo / Alta Temp.',
    '04-21': '🇧🇷 Tiradentes (Feriado)',
    '05-01': '👷 Dia do Trabalho',
    '06-12': '❤️ Dia dos Namorados',
    '07-01': '☀️ Férias Escolares',
    '08-09': '👨‍👧 Dia dos Pais',
    '09-07': '🇧🇷 Independência',
    '10-12': '🎈 Dia das Crianças (Pico!)',
    '11-02': '🕯️ Finados',
    '11-15': '🇧🇷 Proclamação',
    '11-20': '✊ Consciência Negra',
    '11-27': '🏷️ Black Friday Parques',
    '12-24': '🎄 Véspera de Natal',
    '12-25': '🎅 Natal em Família',
    '12-31': '✨ Réveillon'
  };

  // Estado de UI
  let appData = {
    parks: [],
    posts: [],
    routines: []
  };

  let uiState = {
    activeView: 'week', // 'week' | 'month' | 'routines' | 'kanban' | 'list'
    referenceDate: new Date(),
    filters: {
      search: '',
      parkId: 'all',
      channel: 'all',
      status: 'all',
      format: 'all'
    }
  };

  // ==========================================================================
  // UTILITÁRIOS DE DATA E TEXTO
  // ==========================================================================

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseISODate(isoStr) {
    const parts = (isoStr || '').split('-').map(Number);
    if (parts.length !== 3) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function formatBRDate(isoStr) {
    const parts = (isoStr || '').split('-');
    if (parts.length !== 3) return isoStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatShortBRDate(dateObj) {
    const d = String(dateObj.getDate()).padStart(2, '0');
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${d}/${m}`;
  }

  // Retorna a Segunda-feira da semana de `dateObj`
  function getMondayOfWeek(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = d.getDay(); // 0 (Dom) a 6 (Sáb)
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function addDays(dateObj, days) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  // ==========================================================================
  // DADOS INICIAIS DE DEMONSTRAÇÃO (CENTRADOS NA SEMANA ATUAL)
  // ==========================================================================

  function buildDemoData() {
    const parks = [
      {
        id: 'park_acqua',
        name: 'Acqua Park Sol',
        tag: 'ACQUA',
        color: '#0ea5e9',
        location: 'Unidade Litoral',
        notes: 'Parque aquático familiar — foco em combos, piscinas de ondas e verão'
      },
      {
        id: 'park_serra',
        name: 'EcoParque Serra Verde',
        tag: 'SERRA',
        color: '#10b981',
        location: 'Unidade Serra',
        notes: 'Ecoturismo, tirolesa, trilhas, gastronomia e passeios escolares'
      },
      {
        id: 'park_radical',
        name: 'Adventure Radical Park',
        tag: 'RADIC',
        color: '#f97316',
        location: 'Unidade Interior',
        notes: 'Montanhas-russas, público jovem, excursões e passaporte adrenalina'
      },
      {
        id: 'park_dino',
        name: 'DinoWorld Família',
        tag: 'DINO',
        color: '#8b5cf6',
        location: 'Unidade Capital',
        notes: 'Parque temático infantil, aniversários e experiências educativas'
      }
    ];

    const routines = [
      {
        id: 'rot_1',
        dayOfWeek: 1, // Segunda
        parkId: 'park_acqua',
        time: '10:00',
        title: 'Segunda Premiada: Lote Promocional da Semana',
        format: 'Arte Estática',
        channels: ['Instagram Feed', 'Instagram Stories', 'WhatsApp / Canal'],
        customPlaces: 'Grupos de Excursão, Lista VIP',
        responsible: 'Ana (Social Media)',
        notes: 'Abrir vendas da semana com link rastreado na bio e disparo no canal VIP.'
      },
      {
        id: 'rot_2',
        dayOfWeek: 1, // Segunda
        parkId: 'all',
        time: '14:00',
        title: 'Calendário de Funcionamento & Previsão da Semana',
        format: 'Stories',
        channels: ['Instagram Stories', 'Google Meu Negócio'],
        customPlaces: '',
        responsible: 'Ana (Social Media)',
        notes: 'Fixar horários, atrações abertas e tirar dúvidas na caixinha.'
      },
      {
        id: 'rot_3',
        dayOfWeek: 2, // Terça
        parkId: 'park_radical',
        time: '11:30',
        title: 'POV Primeira Pessoa: Montanha-Russa / Atração Radical',
        format: 'Reels / Vídeo',
        channels: ['Instagram Reels', 'TikTok', 'YouTube Shorts'],
        customPlaces: '',
        responsible: 'Carla (Videomaker)',
        notes: 'Vídeo dinâmico de até 25s com áudio em alta para alcance orgânico.'
      },
      {
        id: 'rot_4',
        dayOfWeek: 2, // Terça
        parkId: 'park_serra',
        time: '16:30',
        title: 'Roteiro Natureza: O que fazer no EcoParque',
        format: 'Carrossel',
        channels: ['Instagram Feed', 'Facebook'],
        customPlaces: 'Blog de Viagens / Parceiros',
        responsible: 'Lucas (Design)',
        notes: 'Carrossel educativo de 5 telas com CTA para salvar o post.'
      },
      {
        id: 'rot_5',
        dayOfWeek: 3, // Quarta
        parkId: 'park_dino',
        time: '11:00',
        title: 'Quarta da Família: Depoimentos + Aniversariante do Mês',
        format: 'Carrossel',
        channels: ['Instagram Feed', 'Instagram Stories', 'Facebook'],
        customPlaces: 'Grupos de Mães & Escolas',
        responsible: 'Lucas (Design)',
        notes: 'Destacar benefício de entrada grátis/desconto para aniversariantes.'
      },
      {
        id: 'rot_6',
        dayOfWeek: 4, // Quinta
        parkId: 'all',
        time: '12:00',
        title: '#TBT Melhores Momentos + Esquenta Fim de Semana',
        format: 'Foto Real',
        channels: ['Instagram Feed', 'Facebook', 'Tráfego Pago (Ads)'],
        customPlaces: '',
        responsible: 'Pedro (Tráfego)',
        notes: 'Impulsionar post para público num raio de 120km de cada parque.'
      },
      {
        id: 'rot_7',
        dayOfWeek: 5, // Sexta
        parkId: 'park_acqua',
        time: '09:30',
        title: 'Sextou Verão: Virada de Lote Fim de Semana',
        format: 'Reels / Vídeo',
        channels: ['Instagram Reels', 'Instagram Stories', 'WhatsApp / Canal', 'Tráfego Pago (Ads)'],
        customPlaces: 'Agências e Hotéis Parceiros',
        responsible: 'Carla (Videomaker)',
        notes: 'Urgência de virada de lote às 23h59.'
      },
      {
        id: 'rot_8',
        dayOfWeek: 6, // Sábado
        parkId: 'all',
        time: '10:30',
        title: 'Cobertura Ao Vivo: Parque em Movimento & Bastidores',
        format: 'Stories',
        channels: ['Instagram Stories', 'TikTok'],
        customPlaces: '',
        responsible: 'Equipe Local dos Parques',
        notes: 'Mostrar alegria das famílias, gastronomia e fila rápida.'
      },
      {
        id: 'rot_9',
        dayOfWeek: 0, // Domingo
        parkId: 'park_dino',
        time: '17:00',
        title: 'Resumo do Fim de Semana + Abertura Agenda Próxima Semana',
        format: 'Reels / Vídeo',
        channels: ['Instagram Reels', 'Instagram Stories', 'WhatsApp / Canal'],
        customPlaces: '',
        responsible: 'Ana (Social Media)',
        notes: 'Fechamento emocional de domingo convidando para planejar a próxima visita.'
      }
    ];

    const monday = getMondayOfWeek(new Date());
    const dMon = toISODate(monday);
    const dTue = toISODate(addDays(monday, 1));
    const dWed = toISODate(addDays(monday, 2));
    const dThu = toISODate(addDays(monday, 3));
    const dFri = toISODate(addDays(monday, 4));
    const dSat = toISODate(addDays(monday, 5));
    const dSun = toISODate(addDays(monday, 6));

    const posts = [
      {
        id: uid('post'),
        parkId: 'park_acqua',
        title: 'Segunda Premiada: Combo 4 Ingressos com 30% OFF',
        date: dMon,
        time: '10:00',
        status: 'published',
        format: 'Arte Estática',
        category: 'Promoção & Ingressos',
        channels: ['Instagram Feed', 'Instagram Stories', 'WhatsApp / Canal'],
        customPlaces: 'Grupos de Excursão, Hotéis Parceiros',
        responsible: 'Ana (Social Media)',
        mediaUrl: 'https://drive.google.com/',
        caption: '💦 SEGUNDA PREMIADA NO ACQUA PARK SOL!\nGaranta o combo família com 30% OFF somente hoje até as 23h59.\n🎟️ Compre pelo link da bio ou chame no WhatsApp!\n#AcquaParkSol #ParqueAquatico #LazerEmFamilia',
        notes: 'Arte aprovada com selo de lote limitado.',
        checklist: { art: true, copy: true, approved: true }
      },
      {
        id: uid('post'),
        parkId: 'park_serra',
        title: 'Horários Especiais & Trilha das Cachoeiras',
        date: dMon,
        time: '14:30',
        status: 'published',
        format: 'Stories',
        category: 'Informativo',
        channels: ['Instagram Stories', 'Google Meu Negócio'],
        customPlaces: 'Recepção Pousadas da Serra',
        responsible: 'Ana (Social Media)',
        mediaUrl: '',
        caption: 'Confira os horários desta semana no EcoParque Serra Verde! 🌲✨ Estacionamento gratuito para compras antecipadas.',
        notes: 'Atualizar também banner no Google Meu Negócio.',
        checklist: { art: true, copy: true, approved: true }
      },
      {
        id: uid('post'),
        parkId: 'park_radical',
        title: 'POV Tirolesa & Looping Duplo — Você encararia?',
        date: dTue,
        time: '11:30',
        status: 'scheduled',
        format: 'Reels / Vídeo',
        category: 'Atrações & Radical',
        channels: ['Instagram Reels', 'TikTok', 'YouTube Shorts'],
        customPlaces: '',
        responsible: 'Carla (Videomaker)',
        mediaUrl: 'https://drive.google.com/',
        caption: 'Marca aqui o amigo que vai gritar do início ao fim na nossa Montanha-Russa! 🎢🔥\nIngressos antecipados com desconto na bio.\n#AdventureRadical #Adrenalina #ParqueDeDiversoes',
        notes: 'Usar corte rápido nos primeiros 2 segundos.',
        checklist: { art: true, copy: true, approved: true }
      },
      {
        id: uid('post'),
        parkId: 'park_dino',
        title: '5 Motivos para comemorar o aniversário no DinoWorld',
        date: dWed,
        time: '11:00',
        status: 'scheduled',
        format: 'Carrossel',
        category: 'Família & Natureza',
        channels: ['Instagram Feed', 'Facebook', 'WhatsApp / Canal'],
        customPlaces: 'Grupos de Mães',
        responsible: 'Lucas (Design)',
        mediaUrl: '',
        caption: '🦕 Aniversariante não paga acompanhado de 2 pagantes! Veja como reservar a festa do seu pequeno no DinoWorld.',
        notes: 'Incluir foto real do encontro com o T-Rex.',
        checklist: { art: true, copy: true, approved: true }
      },
      {
        id: uid('post'),
        parkId: 'park_acqua',
        title: 'Campanha Tráfego Pago — Passaporte Fim de Semana',
        date: dThu,
        time: '09:00',
        status: 'approval',
        format: 'Anúncio (Ads)',
        category: 'Promoção & Ingressos',
        channels: ['Tráfego Pago (Ads)', 'Instagram Reels', 'Facebook'],
        customPlaces: '',
        responsible: 'Pedro (Tráfego)',
        mediaUrl: '',
        caption: 'O calor chegou! ☀️ Venha curtir mais de 18 atrações aquáticas com toda a família. Clique em Saiba Mais e garanta o 1º lote!',
        notes: 'Aguardando validação de verba pela gerência comercial.',
        checklist: { art: true, copy: true, approved: false }
      },
      {
        id: uid('post'),
        parkId: 'park_serra',
        title: '#TBT Mirante Pôr do Sol + Gastronomia da Serra',
        date: dThu,
        time: '16:00',
        status: 'production',
        format: 'Foto Real',
        category: 'Prova Social',
        channels: ['Instagram Feed', 'Instagram Stories'],
        customPlaces: 'Portal de Turismo Regional',
        responsible: 'Lucas (Design)',
        mediaUrl: '',
        caption: 'Aquele fim de tarde inesquecível no mirante do EcoParque Serra Verde 🌄🍃',
        notes: 'Selecionar melhores fotos enviadas pelos visitantes da última semana.',
        checklist: { art: false, copy: true, approved: false }
      },
      {
        id: uid('post'),
        parkId: 'park_radical',
        title: 'Sextou Radical: Virada de Lote Excursões & Galera',
        date: dFri,
        time: '10:30',
        status: 'production',
        format: 'Reels / Vídeo',
        category: 'Promoção & Ingressos',
        channels: ['Instagram Reels', 'TikTok', 'WhatsApp / Canal'],
        customPlaces: 'Promoters & Excursões Cadastradas',
        responsible: 'Carla (Videomaker)',
        mediaUrl: '',
        caption: '🚨 ÚLTIMAS HORAS DO LOTE PROMOCIONAL! Reúna a galera e garanta o fim de semana mais insano do mês.',
        notes: 'Inserir contagem regressiva nos Stories também.',
        checklist: { art: false, copy: false, approved: false }
      },
      {
        id: uid('post'),
        parkId: 'park_acqua',
        title: 'Stories Ao Vivo: Abertura da Piscina de Ondas + DJ',
        date: dSat,
        time: '10:30',
        status: 'idea',
        format: 'Stories',
        category: 'Bastidores',
        channels: ['Instagram Stories', 'TikTok'],
        customPlaces: 'Telão LED Praça de Alimentação',
        responsible: 'Equipe Local',
        mediaUrl: '',
        caption: '',
        notes: 'Gravar chegada das famílias, recreação infantil e entrevistar 2 visitantes.',
        checklist: { art: false, copy: false, approved: false }
      },
      {
        id: uid('post'),
        parkId: 'park_dino',
        title: 'Show dos Dinossauros às 15h — Chamada de Domingo',
        date: dSun,
        time: '10:00',
        status: 'idea',
        format: 'Reels / Vídeo',
        category: 'Evento / Feriado',
        channels: ['Instagram Reels', 'Instagram Stories', 'Facebook'],
        customPlaces: '',
        responsible: 'Ana (Social Media)',
        mediaUrl: '',
        caption: 'Hoje tem encontro marcado com os gigantes da pré-história! 🦖✨ Show especial às 15h incluso no ingresso.',
        notes: 'Reaproveitar takes do espetáculo novo.',
        checklist: { art: false, copy: false, approved: false }
      }
    ];

    return { parks, posts, routines };
  }

  // ==========================================================================
  // PERSISTÊNCIA & TEMA
  // ==========================================================================

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.parks) && Array.isArray(parsed.posts)) {
          appData = {
            parks: parsed.parks,
            posts: parsed.posts,
            routines: Array.isArray(parsed.routines) ? parsed.routines : []
          };
          return;
        }
      }
    } catch (err) {
      console.warn('Falha ao carregar localStorage, iniciando dados padrão:', err);
    }
    appData = buildDemoData();
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    } catch (err) {
      console.warn('Erro ao salvar no localStorage:', err);
    }
  }

  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const btn = document.getElementById('btnToggleTheme');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️ Tema Claro' : '🌙 Tema Escuro';
    }
  }

  // ==========================================================================
  // HELPERS DE DOMÍNIO
  // ==========================================================================

  function getParkById(parkId) {
    return appData.parks.find((p) => p.id === parkId) || {
      id: 'unknown',
      name: 'Parque Removido',
      tag: 'PARQUE',
      color: '#64748b'
    };
  }

  function postMatchesFilters(post) {
    const f = uiState.filters;
    if (f.parkId !== 'all' && post.parkId !== f.parkId) return false;
    if (f.status !== 'all' && post.status !== f.status) return false;
    if (f.format !== 'all' && post.format !== f.format) return false;
    if (f.channel !== 'all') {
      const inChannels = (post.channels || []).includes(f.channel);
      const inCustom = (post.customPlaces || '').toLowerCase().includes(f.channel.toLowerCase());
      if (!inChannels && !inCustom) return false;
    }
    if (f.search.trim() !== '') {
      const q = f.search.trim().toLowerCase();
      const park = getParkById(post.parkId);
      const haystack = [
        post.title,
        post.caption,
        post.notes,
        post.responsible,
        post.customPlaces,
        post.category,
        park.name,
        park.tag,
        ...(post.channels || [])
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }

  function getFilteredPosts() {
    return appData.posts
      .filter(postMatchesFilters)
      .sort((a, b) => {
        const cmpDate = (a.date || '').localeCompare(b.date || '');
        if (cmpDate !== 0) return cmpDate;
        return (a.time || '').localeCompare(b.time || '');
      });
  }

  function parseCustomPlaces(customStr) {
    if (!customStr || !customStr.trim()) return [];
    return customStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // ==========================================================================
  // RENDERIZAÇÃO GERAL
  // ==========================================================================

  function renderAll() {
    renderSidebarParks();
    populateFilterSelects();
    updateTopbarAndPeriod();
    renderKPIs();
    renderActiveView();
  }

  function renderSidebarParks() {
    const badge = document.getElementById('parksCountBadge');
    const container = document.getElementById('sidebarParksList');
    if (badge) badge.textContent = appData.parks.length;
    if (!container) return;

    const totalAll = appData.posts.length;
    let html = `
      <button class="park-nav-item ${uiState.filters.parkId === 'all' ? 'active' : ''}" data-select-park="all">
        <span class="park-nav-left">
          <span class="park-dot" style="background: linear-gradient(135deg,#2563eb,#10b981)"></span>
          <span class="park-nav-name">Todos os Parques</span>
        </span>
        <span class="park-count-pill">${totalAll}</span>
      </button>
    `;

    appData.parks.forEach((park) => {
      const count = appData.posts.filter((p) => p.parkId === park.id).length;
      const isActive = uiState.filters.parkId === park.id;
      html += `
        <button class="park-nav-item ${isActive ? 'active' : ''}" data-select-park="${escapeHtml(park.id)}" title="${escapeHtml(park.name)} (${escapeHtml(park.location || '')})">
          <span class="park-nav-left">
            <span class="park-dot" style="background:${escapeHtml(park.color)}"></span>
            <span class="park-nav-name">${escapeHtml(park.name)}</span>
          </span>
          <span class="park-count-pill">${count}</span>
        </button>
      `;
    });

    container.innerHTML = html;

    container.querySelectorAll('[data-select-park]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.filters.parkId = btn.getAttribute('data-select-park');
        renderAll();
      });
    });
  }

  function populateFilterSelects() {
    const parkSel = document.getElementById('filterPark');
    const chanSel = document.getElementById('filterChannel');
    const statusSel = document.getElementById('filterStatus');
    const formatSel = document.getElementById('filterFormat');
    const clearBtn = document.getElementById('btnClearFilters');

    if (parkSel) {
      let opts = `<option value="all">🏞️ Todos os Parques</option>`;
      appData.parks.forEach((p) => {
        opts += `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`;
      });
      parkSel.innerHTML = opts;
      parkSel.value = uiState.filters.parkId;
    }

    if (chanSel) {
      let opts = `<option value="all">📍 Todos os Lugares / Canais</option>`;
      CHANNELS_CATALOG.forEach((c) => {
        opts += `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`;
      });
      chanSel.innerHTML = opts;
      chanSel.value = uiState.filters.channel;
    }

    if (statusSel) statusSel.value = uiState.filters.status;
    if (formatSel) formatSel.value = uiState.filters.format;

    const hasActiveFilter =
      uiState.filters.parkId !== 'all' ||
      uiState.filters.channel !== 'all' ||
      uiState.filters.status !== 'all' ||
      uiState.filters.format !== 'all' ||
      uiState.filters.search.trim() !== '';

    if (clearBtn) clearBtn.hidden = !hasActiveFilter;
  }

  function updateTopbarAndPeriod() {
    const titleEl = document.getElementById('currentViewTitle');
    const subEl = document.getElementById('currentViewSubtitle');
    const periodGroup = document.getElementById('periodNavGroup');
    const periodLabel = document.getElementById('currentPeriodLabel');

    document.querySelectorAll('.nav-view-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === uiState.activeView);
    });

    const viewMeta = {
      week: {
        title: 'Grade Semanal de Postagens',
        sub: 'Veja e arraste o que cada parque posta de segunda a domingo e em quais lugares',
        showNav: true
      },
      month: {
        title: 'Calendário Mensal Editorial',
        sub: 'Visão completa do mês com datas sazonais de turismo/lazer e distribuição por parque',
        showNav: true
      },
      routines: {
        title: 'Rotina Fixa da Semana (Matriz Padrão)',
        sub: 'Defina as regras fixas do setor (ex: toda segunda posta promoção em tais lugares) e gere a semana em 1 clique',
        showNav: false
      },
      kanban: {
        title: 'Fluxo de Produção do Setor (Kanban)',
        sub: 'Arraste os cards entre Ideia, Produção, Aprovação, Agendado e Publicado',
        showNav: false
      },
      list: {
        title: 'Planilha Geral de Postagens',
        sub: 'Gerenciamento rápido em tabela, cópia de legendas e troca de status em lote',
        showNav: false
      }
    };

    const currentMeta = viewMeta[uiState.activeView];
    if (titleEl) titleEl.textContent = currentMeta.title;
    if (subEl) subEl.textContent = currentMeta.sub;
    if (periodGroup) periodGroup.hidden = !currentMeta.showNav;

    if (periodLabel) {
      if (uiState.activeView === 'week') {
        const mon = getMondayOfWeek(uiState.referenceDate);
        const sun = addDays(mon, 6);
        periodLabel.textContent = `${formatShortBRDate(mon)} a ${formatShortBRDate(sun)}/${sun.getFullYear()}`;
      } else if (uiState.activeView === 'month') {
        const months = [
          'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
          'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
        ];
        periodLabel.textContent = `${months[uiState.referenceDate.getMonth()]} ${uiState.referenceDate.getFullYear()}`;
      }
    }
  }

  function renderKPIs() {
    const strip = document.getElementById('kpiStrip');
    if (!strip) return;

    // Se estiver na visão semanal, calculamos KPIs sobre os posts filtrados da semana visível;
    // Se mensal, do mês visível; nas demais, do filtro geral.
    let scopePosts = getFilteredPosts();
    let scopeLabel = 'Filtrados';

    if (uiState.activeView === 'week') {
      const mon = toISODate(getMondayOfWeek(uiState.referenceDate));
      const sun = toISODate(addDays(getMondayOfWeek(uiState.referenceDate), 6));
      scopePosts = scopePosts.filter((p) => p.date >= mon && p.date <= sun);
      scopeLabel = 'Nesta Semana';
    } else if (uiState.activeView === 'month') {
      const y = uiState.referenceDate.getFullYear();
      const m = String(uiState.referenceDate.getMonth() + 1).padStart(2, '0');
      const prefix = `${y}-${m}`;
      scopePosts = scopePosts.filter((p) => (p.date || '').startsWith(prefix));
      scopeLabel = 'Neste Mês';
    }

    const total = scopePosts.length;
    const inCreation = scopePosts.filter((p) => p.status === 'idea' || p.status === 'production').length;
    const waitingApproval = scopePosts.filter((p) => p.status === 'approval').length;
    const readyOrPublished = scopePosts.filter((p) => p.status === 'scheduled' || p.status === 'published').length;

    const todayISO = toISODate(new Date());
    const overdue = scopePosts.filter(
      (p) => p.date < todayISO && p.status !== 'published' && p.status !== 'scheduled'
    ).length;

    strip.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-info">
          <span>Posts (${scopeLabel})</span>
          <strong>${total}</strong>
        </div>
        <div class="kpi-badge" style="background:var(--brand-soft);color:var(--brand-primary)">📅</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <span>Ideia & Produção</span>
          <strong>${inCreation}</strong>
        </div>
        <div class="kpi-badge status-production">🎨</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <span>Em Aprovação</span>
          <strong>${waitingApproval}</strong>
        </div>
        <div class="kpi-badge status-approval">⏳</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <span>Agendados / No Ar</span>
          <strong>${readyOrPublished}</strong>
        </div>
        <div class="kpi-badge status-published">✅</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-info">
          <span>Atenção / Pendentes</span>
          <strong style="color:${overdue > 0 ? 'var(--danger)' : 'inherit'}">${overdue}</strong>
        </div>
        <div class="kpi-badge" style="background:${overdue > 0 ? 'var(--danger-bg)' : 'var(--bg-surface-alt)'}">⚡</div>
      </div>
    `;
  }

  // ==========================================================================
  // RENDERIZAÇÃO DAS 5 VISÕES
  // ==========================================================================

  function renderActiveView() {
    const container = document.getElementById('mainViewContainer');
    if (!container) return;

    switch (uiState.activeView) {
      case 'week':
        renderWeekView(container);
        break;
      case 'month':
        renderMonthView(container);
        break;
      case 'routines':
        renderRoutinesView(container);
        break;
      case 'kanban':
        renderKanbanView(container);
        break;
      case 'list':
        renderListView(container);
        break;
    }
  }

  function buildPostCardHTML(post, showDateInCard) {
    const park = getParkById(post.parkId);
    const st = STATUS_META[post.status] || STATUS_META.idea;
    const customList = parseCustomPlaces(post.customPlaces);

    const channelsChips = (post.channels || [])
      .map((chId) => {
        const meta = CHANNELS_CATALOG.find((c) => c.id === chId);
        return `<span class="channel-chip">${escapeHtml(meta ? meta.label : chId)}</span>`;
      })
      .concat(
        customList.map((cp) => `<span class="channel-chip custom-place">📍 ${escapeHtml(cp)}</span>`)
      )
      .join('');

    const chk = post.checklist || {};
    const doneCount = [chk.art, chk.copy, chk.approved].filter(Boolean).length;

    return `
      <article class="post-card" draggable="true" data-post-id="${escapeHtml(post.id)}" style="--park-color:${escapeHtml(park.color)}">
        <div class="post-card-top">
          <span class="park-pill" title="${escapeHtml(park.name)}">
            <span class="park-pill-dot" style="background:${escapeHtml(park.color)}"></span>
            ${escapeHtml(park.tag)} · ${escapeHtml(park.name)}
          </span>
          <span class="post-time-label">${showDateInCard ? formatBRDate(post.date).slice(0, 5) + ' ' : ''}${escapeHtml(post.time || '')}</span>
        </div>

        <div class="post-card-title">${escapeHtml(post.title)}</div>

        <div class="post-channels-list">
          ${channelsChips || '<span class="channel-chip">Sem canal</span>'}
        </div>

        <div class="post-card-footer">
          <span class="status-badge ${st.css}">${st.icon} ${st.label}</span>
          <span class="post-meta-mini" title="Formato: ${escapeHtml(post.format)} | Checklist ${doneCount}/3">
            ${escapeHtml(post.format || '')} · ${doneCount}/3✓
          </span>
        </div>
      </article>
    `;
  }

  // 1. VISÃO SEMANAL (SEGUNDA A DOMINGO)
  function renderWeekView(container) {
    const monday = getMondayOfWeek(uiState.referenceDate);
    const todayISO = toISODate(new Date());
    const filtered = getFilteredPosts();

    let colsHTML = '';

    for (let i = 0; i < 7; i++) {
      const dayDate = addDays(monday, i);
      const iso = toISODate(dayDate);
      const dayInfo = WEEKDAYS_ORDER[i];
      const isToday = iso === todayISO;

      const dayPosts = filtered.filter((p) => p.date === iso);

      // Verifica rotinas fixas daquele dia da semana que ainda não viraram post nesta data
      const matchingRoutines = appData.routines.filter((r) => {
        if (Number(r.dayOfWeek) !== dayInfo.dayIndex) return false;
        if (uiState.filters.parkId !== 'all' && r.parkId !== 'all' && r.parkId !== uiState.filters.parkId) {
          return false;
        }
        // Verifica se já existe post com título igual na data
        const alreadyExists = appData.posts.some(
          (p) => p.date === iso && p.title.toLowerCase() === r.title.toLowerCase()
        );
        return !alreadyExists;
      });

      const cardsHTML = dayPosts.map((p) => buildPostCardHTML(p, false)).join('');

      const ghostsHTML = matchingRoutines
        .map((r) => {
          const pName = r.parkId === 'all' ? 'Todos os Parques' : getParkById(r.parkId).tag;
          return `
            <div class="routine-ghost-card">
              <strong>🔁 Rotina (${escapeHtml(pName)} · ${escapeHtml(r.time)})</strong>
              <div>${escapeHtml(r.title)}</div>
              <button type="button" class="btn-activate-ghost" data-spawn-routine="${escapeHtml(r.id)}" data-target-date="${iso}">
                + Criar post neste dia
              </button>
            </div>
          `;
        })
        .join('');

      colsHTML += `
        <div class="day-column ${isToday ? 'is-today' : ''}" data-drop-date="${iso}">
          <div class="day-col-header">
            <div class="day-col-title">
              <span class="day-name">
                ${dayInfo.name}
                ${isToday ? '<span class="today-tag">HOJE</span>' : ''}
              </span>
              <span class="day-date-num">${formatShortBRDate(dayDate)} · ${dayPosts.length} post(s)</span>
            </div>
            <button class="btn-add-in-day" data-new-post-date="${iso}" title="Nova postagem em ${dayInfo.name}">+</button>
          </div>
          <div class="day-col-body">
            ${cardsHTML || (!ghostsHTML ? '<div class="empty-day-hint">Nenhuma postagem agendada.<br/>Clique em + ou arraste para cá.</div>' : '')}
            ${ghostsHTML}
          </div>
        </div>
      `;
    }

    container.innerHTML = `<div class="week-grid">${colsHTML}</div>`;
    bindCardAndDropEvents(container);
  }

  // 2. VISÃO MENSAL
  function renderMonthView(container) {
    const year = uiState.referenceDate.getFullYear();
    const month = uiState.referenceDate.getMonth();

    const firstOfMonth = new Date(year, month, 1);
    const startMonday = getMondayOfWeek(firstOfMonth);
    const todayISO = toISODate(new Date());
    const filtered = getFilteredPosts();

    const headersHTML = WEEKDAYS_ORDER.map(
      (w) => `<div class="month-weekday-name">${w.short}</div>`
    ).join('');

    let cellsHTML = '';
    // 42 células (6 semanas completas) cobrem qualquer mês com elegância
    for (let i = 0; i < 42; i++) {
      const cellDate = addDays(startMonday, i);
      const iso = toISODate(cellDate);
      const isCurrentMonth = cellDate.getMonth() === month;
      const isToday = iso === todayISO;
      const mmdd = iso.slice(5);
      const holiday = FIXED_HOLIDAYS[mmdd];

      // Se já passamos do mês na última linha (i >= 35) e a linha inteira for do próximo mês, podemos pular
      if (i === 35 && !isCurrentMonth) break;

      const dayPosts = filtered.filter((p) => p.date === iso);
      const pillsHTML = dayPosts
        .map((p) => {
          const park = getParkById(p.parkId);
          const st = STATUS_META[p.status] || STATUS_META.idea;
          return `
            <div class="month-post-pill" draggable="true" data-post-id="${escapeHtml(p.id)}" style="--park-color:${escapeHtml(park.color)}" title="${escapeHtml(park.name)} — ${escapeHtml(p.title)} (${ (p.channels || []).join(', ') })">
              ${st.icon} <strong>${escapeHtml(park.tag)}</strong> ${escapeHtml(p.time || '')} · ${escapeHtml(p.title)}
            </div>
          `;
        })
        .join('');

      cellsHTML += `
        <div class="month-cell ${!isCurrentMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''}" data-drop-date="${iso}">
          <div class="month-cell-top">
            <span class="month-day-num">${cellDate.getDate()}</span>
            ${holiday ? `<span class="holiday-chip" title="${escapeHtml(holiday)}">${escapeHtml(holiday)}</span>` : ''}
            <button class="month-cell-add" data-new-post-date="${iso}" title="Adicionar post em ${formatBRDate(iso)}">+</button>
          </div>
          ${pillsHTML}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="month-calendar-box">
        <div class="month-weekdays-header">${headersHTML}</div>
        <div class="month-days-grid">${cellsHTML}</div>
      </div>
    `;

    bindCardAndDropEvents(container);
  }

  // 3. VISÃO DE ROTINA FIXA DA SEMANA (SEGUNDA A DOMINGO)
  function renderRoutinesView(container) {
    let colsHTML = '';

    WEEKDAYS_ORDER.forEach((dayInfo) => {
      const rules = appData.routines
        .filter((r) => {
          if (Number(r.dayOfWeek) !== dayInfo.dayIndex) return false;
          if (uiState.filters.parkId !== 'all' && r.parkId !== 'all' && r.parkId !== uiState.filters.parkId) {
            return false;
          }
          return true;
        })
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

      const cardsHTML = rules
        .map((r) => {
          const isAll = r.parkId === 'all';
          const park = isAll
            ? { name: 'Todos os Parques', tag: 'REDE', color: '#2563eb' }
            : getParkById(r.parkId);
          const customList = parseCustomPlaces(r.customPlaces);

          const chChips = (r.channels || [])
            .map((chId) => {
              const meta = CHANNELS_CATALOG.find((c) => c.id === chId);
              return `<span class="channel-chip">${escapeHtml(meta ? meta.label : chId)}</span>`;
            })
            .concat(customList.map((c) => `<span class="channel-chip custom-place">📍 ${escapeHtml(c)}</span>`))
            .join('');

          return `
            <article class="post-card" data-routine-id="${escapeHtml(r.id)}" style="--park-color:${escapeHtml(park.color)}">
              <div class="post-card-top">
                <span class="park-pill">
                  <span class="park-pill-dot" style="background:${escapeHtml(park.color)}"></span>
                  ${escapeHtml(park.tag)} · ${escapeHtml(park.name)}
                </span>
                <span class="post-time-label">${escapeHtml(r.time || '')}</span>
              </div>
              <div class="post-card-title">${escapeHtml(r.title)}</div>
              <div class="post-channels-list">${chChips}</div>
              <div class="post-card-footer">
                <span class="post-meta-mini">🎬 ${escapeHtml(r.format || '')}</span>
                <span class="post-meta-mini">👤 ${escapeHtml(r.responsible || 'Setor')}</span>
              </div>
            </article>
          `;
        })
        .join('');

      colsHTML += `
        <div class="day-column">
          <div class="day-col-header">
            <div class="day-col-title">
              <span class="day-name">Toda ${dayInfo.name}</span>
              <span class="day-date-num">${rules.length} pauta(s) fixa(s)</span>
            </div>
            <button class="btn-add-in-day" data-new-routine-day="${dayInfo.dayIndex}" title="Adicionar pauta fixa na ${dayInfo.name}">+</button>
          </div>
          <div class="day-col-body">
            ${cardsHTML || '<div class="empty-day-hint">Sem pauta fixa neste dia.<br/>Clique em + para definir.</div>'}
          </div>
        </div>
      `;
    });

    container.innerHTML = `
      <div class="routines-banner">
        <div>
          <h3>🔁 Mapa de Pautas Fixas por Dia da Semana</h3>
          <p>Padronize o que cada parque publica em cada dia e lugar (ex: toda segunda promoção no Feed + WhatsApp). Depois gere os posts da semana com 1 clique.</p>
        </div>
        <div class="routines-banner-actions">
          <button class="btn btn-secondary" id="btnNewRoutineTop">+ Nova Pauta Fixa</button>
          <button class="btn btn-primary" id="btnGenerateFromRoutinesBanner">⚡ Gerar Posts na Semana Atual</button>
        </div>
      </div>
      <div class="week-grid">${colsHTML}</div>
    `;

    const btnNewR = container.querySelector('#btnNewRoutineTop');
    if (btnNewR) btnNewR.addEventListener('click', () => openRoutineModal(null, 1));

    const btnGen = container.querySelector('#btnGenerateFromRoutinesBanner');
    if (btnGen) btnGen.addEventListener('click', generateWeekFromRoutines);

    container.querySelectorAll('[data-new-routine-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openRoutineModal(null, Number(btn.getAttribute('data-new-routine-day')));
      });
    });

    container.querySelectorAll('[data-routine-id]').forEach((card) => {
      card.addEventListener('click', () => {
        openRoutineModal(card.getAttribute('data-routine-id'));
      });
    });
  }

  // 4. VISÃO KANBAN DO SETOR
  function renderKanbanView(container) {
    const filtered = getFilteredPosts();
    const statuses = ['idea', 'production', 'approval', 'scheduled', 'published'];

    const colsHTML = statuses
      .map((stKey) => {
        const meta = STATUS_META[stKey];
        const items = filtered.filter((p) => p.status === stKey);
        const cards = items.map((p) => buildPostCardHTML(p, true)).join('');

        return `
          <div class="kanban-col" data-drop-status="${stKey}">
            <div class="kanban-col-header">
              <span>${meta.icon} ${meta.label}</span>
              <span class="park-count-pill">${items.length}</span>
            </div>
            <div class="kanban-col-body">
              ${cards || '<div class="empty-day-hint">Arraste postagens para esta etapa</div>'}
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `<div class="kanban-board">${colsHTML}</div>`;
    bindCardAndDropEvents(container);
  }

  // 5. VISÃO PLANILHA / LISTA GERENCIAL
  function renderListView(container) {
    const filtered = getFilteredPosts();

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="table-card" style="padding:36px;text-align:center;color:var(--text-muted)">
          Nenhuma postagem encontrada para os filtros selecionados.
        </div>
      `;
      return;
    }

    const rowsHTML = filtered
      .map((post) => {
        const park = getParkById(post.parkId);
        const dObj = parseISODate(post.date);
        const weekdayLabel = WEEKDAYS_ORDER.find((w) => w.dayIndex === dObj.getDay())?.short || '';
        const customList = parseCustomPlaces(post.customPlaces);
        const placesHTML = (post.channels || [])
          .map((c) => `<span class="channel-chip">${escapeHtml(c)}</span>`)
          .concat(customList.map((c) => `<span class="channel-chip custom-place">📍 ${escapeHtml(c)}</span>`))
          .join(' ');

        const chk = post.checklist || {};
        const doneCount = [chk.art, chk.copy, chk.approved].filter(Boolean).length;

        const statusOptions = Object.keys(STATUS_META)
          .map(
            (k) =>
              `<option value="${k}" ${post.status === k ? 'selected' : ''}>${STATUS_META[k].icon} ${STATUS_META[k].label}</option>`
          )
          .join('');

        return `
          <tr>
            <td>
              <strong>${formatBRDate(post.date)}</strong> (${weekdayLabel})<br/>
              <span style="color:var(--text-muted);font-size:12px">${escapeHtml(post.time || '')}</span>
            </td>
            <td>
              <span class="park-pill">
                <span class="park-pill-dot" style="background:${escapeHtml(park.color)}"></span>
                ${escapeHtml(park.name)}
              </span>
            </td>
            <td>
              <strong>${escapeHtml(post.title)}</strong><br/>
              <span style="color:var(--text-muted);font-size:12px">${escapeHtml(post.format)} · ${escapeHtml(post.category || '')}</span>
            </td>
            <td>
              <div style="display:flex;flex-wrap:wrap;gap:4px;max-width:260px">${placesHTML}</div>
            </td>
            <td>${escapeHtml(post.responsible || '—')}</td>
            <td><strong>${doneCount}/3</strong> ✓</td>
            <td>
              <select class="table-status-select" data-quick-status="${escapeHtml(post.id)}">
                ${statusOptions}
              </select>
            </td>
            <td>
              <div class="table-actions">
                <button class="mini-btn" data-copy-post-caption="${escapeHtml(post.id)}" title="Copiar legenda">📋</button>
                <button class="mini-btn" data-edit-post="${escapeHtml(post.id)}" title="Editar postagem">✏️ Editar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="table-card">
        <table class="posts-table">
          <thead>
            <tr>
              <th>Data & Dia</th>
              <th>Parque</th>
              <th>Pauta & Formato</th>
              <th>Lugares de Postagem</th>
              <th>Responsável</th>
              <th>Check</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>${rowsHTML}</tbody>
        </table>
      </div>
    `;

    container.querySelectorAll('[data-quick-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const id = sel.getAttribute('data-quick-status');
        const target = appData.posts.find((p) => p.id === id);
        if (target) {
          target.status = sel.value;
          saveState();
          renderKPIs();
          showToast('Status atualizado!');
        }
      });
    });

    container.querySelectorAll('[data-copy-post-caption]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-copy-post-caption');
        const target = appData.posts.find((p) => p.id === id);
        if (target && target.caption) {
          navigator.clipboard.writeText(target.caption);
          showToast('Legenda copiada para a área de transferência!');
        } else {
          showToast('Este post ainda não possui legenda cadastrada.');
        }
      });
    });

    container.querySelectorAll('[data-edit-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPostModal(btn.getAttribute('data-edit-post'));
      });
    });
  }

  // ==========================================================================
  // INTERAÇÕES DE CARDS & DRAG-AND-DROP
  // ==========================================================================

  function bindCardAndDropEvents(container) {
    // Abrir modal ao clicar no post
    container.querySelectorAll('[data-post-id]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openPostModal(el.getAttribute('data-post-id'));
      });

      el.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', el.getAttribute('data-post-id'));
      });
    });

    // Botões de "+" em um dia específico
    container.querySelectorAll('[data-new-post-date]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openPostModal(null, btn.getAttribute('data-new-post-date'));
      });
    });

    // Botão rápido de criar post a partir do ghost de rotina
    container.querySelectorAll('[data-spawn-routine]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const rId = btn.getAttribute('data-spawn-routine');
        const targetDate = btn.getAttribute('data-target-date');
        spawnSingleRoutineOnDate(rId, targetDate);
      });
    });

    // Drop em datas (Semana e Mês)
    container.querySelectorAll('[data-drop-date]').forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const postId = e.dataTransfer.getData('text/plain');
        const newDate = zone.getAttribute('data-drop-date');
        const post = appData.posts.find((p) => p.id === postId);
        if (post && newDate && post.date !== newDate) {
          post.date = newDate;
          saveState();
          renderAll();
          showToast(`Post movido para ${formatBRDate(newDate)}`);
        }
      });
    });

    // Drop em colunas de status (Kanban)
    container.querySelectorAll('[data-drop-status]').forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const postId = e.dataTransfer.getData('text/plain');
        const newStatus = zone.getAttribute('data-drop-status');
        const post = appData.posts.find((p) => p.id === postId);
        if (post && newStatus && post.status !== newStatus) {
          post.status = newStatus;
          saveState();
          renderAll();
          showToast(`Status alterado para ${STATUS_META[newStatus].label}`);
        }
      });
    });
  }

  // ==========================================================================
  // GERADOR AUTOMÁTICO DE SEMANA PELA ROTINA FIXA
  // ==========================================================================

  function spawnSingleRoutineOnDate(routineId, isoDate) {
    const rule = appData.routines.find((r) => r.id === routineId);
    if (!rule) return;

    const targetParks =
      rule.parkId === 'all'
        ? appData.parks.filter((p) => uiState.filters.parkId === 'all' || p.id === uiState.filters.parkId)
        : appData.parks.filter((p) => p.id === rule.parkId);

    let created = 0;
    targetParks.forEach((park) => {
      const exists = appData.posts.some(
        (p) => p.date === isoDate && p.parkId === park.id && p.title.toLowerCase() === rule.title.toLowerCase()
      );
      if (!exists) {
        appData.posts.push({
          id: uid('post'),
          parkId: park.id,
          title: rule.title,
          date: isoDate,
          time: rule.time || '10:00',
          status: 'idea',
          format: rule.format || 'Arte Estática',
          category: 'Promoção & Ingressos',
          channels: [...(rule.channels || [])],
          customPlaces: rule.customPlaces || '',
          responsible: rule.responsible || '',
          mediaUrl: '',
          caption: '',
          notes: rule.notes || '',
          checklist: { art: false, copy: false, approved: false }
        });
        created++;
      }
    });

    saveState();
    renderAll();
    showToast(`${created} post(s) criado(s) a partir da rotina!`);
  }

  function generateWeekFromRoutines() {
    if (appData.parks.length === 0) {
      showToast('Cadastre pelo menos um parque primeiro.');
      return;
    }
    const monday = getMondayOfWeek(uiState.referenceDate);
    let createdCount = 0;

    for (let i = 0; i < 7; i++) {
      const dayDate = addDays(monday, i);
      const iso = toISODate(dayDate);
      const weekday = dayDate.getDay();

      const rulesForDay = appData.routines.filter((r) => Number(r.dayOfWeek) === weekday);

      rulesForDay.forEach((rule) => {
        const targetParks =
          rule.parkId === 'all' ? appData.parks : appData.parks.filter((p) => p.id === rule.parkId);

        targetParks.forEach((park) => {
          if (uiState.filters.parkId !== 'all' && park.id !== uiState.filters.parkId) return;

          const exists = appData.posts.some(
            (p) => p.date === iso && p.parkId === park.id && p.title.toLowerCase() === rule.title.toLowerCase()
          );

          if (!exists) {
            appData.posts.push({
              id: uid('post'),
              parkId: park.id,
              title: rule.title,
              date: iso,
              time: rule.time || '10:00',
              status: 'idea',
              format: rule.format || 'Arte Estática',
              category: 'Promoção & Ingressos',
              channels: [...(rule.channels || [])],
              customPlaces: rule.customPlaces || '',
              responsible: rule.responsible || '',
              mediaUrl: '',
              caption: '',
              notes: rule.notes || '',
              checklist: { art: false, copy: false, approved: false }
            });
            createdCount++;
          }
        });
      });
    }

    if (uiState.activeView === 'routines') {
      uiState.activeView = 'week';
    }
    saveState();
    renderAll();

    if (createdCount > 0) {
      showToast(`⚡ ${createdCount} postagem(ns) gerada(s) na semana com sucesso!`);
    } else {
      showToast('Todas as pautas da rotina já estavam criadas nesta semana.');
    }
  }

  // ==========================================================================
  // MODAL 1: CRIAR / EDITAR POSTAGEM
  // ==========================================================================

  function renderChannelsPicker(containerId, selectedChannels) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const set = new Set(selectedChannels || []);

    container.innerHTML = CHANNELS_CATALOG.map((ch) => {
      const isChecked = set.has(ch.id);
      return `
        <label class="channel-toggle ${isChecked ? 'checked' : ''}">
          <input type="checkbox" value="${escapeHtml(ch.id)}" ${isChecked ? 'checked' : ''} />
          <span>${escapeHtml(ch.label)}</span>
        </label>
      `;
    }).join('');

    container.querySelectorAll('.channel-toggle input').forEach((inp) => {
      inp.addEventListener('change', () => {
        inp.closest('.channel-toggle').classList.toggle('checked', inp.checked);
      });
    });
  }

  function getSelectedChannelsFromPicker(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    return Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map((i) => i.value);
  }

  function openPostModal(postId = null, defaultDateISO = null) {
    if (appData.parks.length === 0) {
      showToast('Cadastre um parque antes de criar postagens.');
      openParkModal();
      return;
    }

    const modal = document.getElementById('postModal');
    const titleHeader = document.getElementById('postModalTitle');
    const parksContainer = document.getElementById('postParksSelector');
    const btnSelectAll = document.getElementById('btnSelectAllParks');
    const hintEl = document.getElementById('parkSelectHint');
    const btnDelete = document.getElementById('btnDeletePost');
    const btnDuplicate = document.getElementById('btnDuplicatePost');

    const editingPost = postId ? appData.posts.find((p) => p.id === postId) : null;

    document.getElementById('postId').value = editingPost ? editingPost.id : '';
    titleHeader.textContent = editingPost ? 'Editar Postagem' : 'Nova Postagem';

    // Renderiza seleção de parques (radio ao editar, checkbox múltiplo ao criar!)
    const inputType = editingPost ? 'radio' : 'checkbox';
    const preselectedParkId = editingPost
      ? editingPost.parkId
      : uiState.filters.parkId !== 'all'
      ? uiState.filters.parkId
      : appData.parks[0].id;

    parksContainer.innerHTML = appData.parks
      .map((park) => {
        const checked = park.id === preselectedParkId;
        return `
          <label class="park-choice-chip ${checked ? 'selected' : ''}">
            <input type="${inputType}" name="postParkChoice" value="${escapeHtml(park.id)}" ${checked ? 'checked' : ''} />
            <span class="park-dot" style="background:${escapeHtml(park.color)}"></span>
            <span>${escapeHtml(park.name)}</span>
          </label>
        `;
      })
      .join('');

    parksContainer.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('change', () => {
        parksContainer.querySelectorAll('.park-choice-chip').forEach((lbl) => {
          const i = lbl.querySelector('input');
          lbl.classList.toggle('selected', i.checked);
        });
      });
    });

    btnSelectAll.hidden = Boolean(editingPost);
    hintEl.hidden = Boolean(editingPost);

    document.getElementById('postTitle').value = editingPost ? editingPost.title : '';
    document.getElementById('postStatus').value = editingPost ? editingPost.status : 'idea';
    document.getElementById('postDate').value = editingPost
      ? editingPost.date
      : defaultDateISO || toISODate(uiState.referenceDate);
    document.getElementById('postTime').value = editingPost ? editingPost.time || '11:00' : '11:00';
    document.getElementById('postFormat').value = editingPost ? editingPost.format : 'Reels / Vídeo';
    document.getElementById('postCategory').value = editingPost
      ? editingPost.category || 'Promoção & Ingressos'
      : 'Promoção & Ingressos';

    renderChannelsPicker(
      'postChannelsPicker',
      editingPost ? editingPost.channels : ['Instagram Feed', 'Instagram Stories']
    );

    document.getElementById('postCustomPlaces').value = editingPost ? editingPost.customPlaces || '' : '';
    document.getElementById('postResponsible').value = editingPost ? editingPost.responsible || '' : '';
    document.getElementById('postMediaUrl').value = editingPost ? editingPost.mediaUrl || '' : '';
    document.getElementById('postCaption').value = editingPost ? editingPost.caption || '' : '';
    document.getElementById('postNotes').value = editingPost ? editingPost.notes || '' : '';

    const chk = editingPost && editingPost.checklist ? editingPost.checklist : {};
    document.getElementById('chkArtReady').checked = Boolean(chk.art);
    document.getElementById('chkCopyReady').checked = Boolean(chk.copy);
    document.getElementById('chkApproved').checked = Boolean(chk.approved);

    btnDelete.hidden = !editingPost;
    btnDuplicate.hidden = !editingPost;

    modal.hidden = false;
  }

  function handleSavePostForm(e) {
    e.preventDefault();

    const postId = document.getElementById('postId').value;
    const selectedParks = Array.from(
      document.querySelectorAll('#postParksSelector input:checked')
    ).map((i) => i.value);

    if (selectedParks.length === 0) {
      showToast('Selecione pelo menos um parque!');
      return;
    }

    const channels = getSelectedChannelsFromPicker('postChannelsPicker');
    const customPlaces = document.getElementById('postCustomPlaces').value.trim();

    if (channels.length === 0 && !customPlaces) {
      showToast('Escolha pelo menos um lugar/rede onde será postado!');
      return;
    }

    const payloadBase = {
      title: document.getElementById('postTitle').value.trim(),
      status: document.getElementById('postStatus').value,
      date: document.getElementById('postDate').value,
      time: document.getElementById('postTime').value,
      format: document.getElementById('postFormat').value,
      category: document.getElementById('postCategory').value,
      channels,
      customPlaces,
      responsible: document.getElementById('postResponsible').value.trim(),
      mediaUrl: document.getElementById('postMediaUrl').value.trim(),
      caption: document.getElementById('postCaption').value,
      notes: document.getElementById('postNotes').value,
      checklist: {
        art: document.getElementById('chkArtReady').checked,
        copy: document.getElementById('chkCopyReady').checked,
        approved: document.getElementById('chkApproved').checked
      }
    };

    if (postId) {
      const idx = appData.posts.findIndex((p) => p.id === postId);
      if (idx !== -1) {
        appData.posts[idx] = {
          ...appData.posts[idx],
          ...payloadBase,
          parkId: selectedParks[0]
        };
      }
      showToast('Postagem atualizada!');
    } else {
      selectedParks.forEach((pId) => {
        appData.posts.push({
          id: uid('post'),
          parkId: pId,
          ...payloadBase
        });
      });
      showToast(
        selectedParks.length > 1
          ? `Campanha criada para ${selectedParks.length} parques!`
          : 'Nova postagem criada!'
      );
    }

    saveState();
    closeModal('postModal');
    renderAll();
  }

  // ==========================================================================
  // MODAL 2: GERENCIAR PARQUES
  // ==========================================================================

  function openParkModal() {
    resetParkForm();
    renderParksManagerList();
    document.getElementById('parkModal').hidden = false;
  }

  function resetParkForm() {
    document.getElementById('parkId').value = '';
    document.getElementById('parkName').value = '';
    document.getElementById('parkTag').value = '';
    document.getElementById('parkLocation').value = '';
    document.getElementById('parkColor').value = '#0ea5e9';
    document.getElementById('parkNotes').value = '';
    document.getElementById('parkFormModeLabel').textContent = 'ADICIONAR NOVO PARQUE';
    document.getElementById('btnCancelParkEdit').hidden = true;
    document.getElementById('btnSavePark').textContent = 'Adicionar Parque';
  }

  function renderParksManagerList() {
    const listEl = document.getElementById('parksManagerList');
    if (!listEl) return;

    if (appData.parks.length === 0) {
      listEl.innerHTML = `<div class="empty-day-hint">Nenhum parque cadastrado ainda.</div>`;
      return;
    }

    listEl.innerHTML = appData.parks
      .map((park) => {
        const postCount = appData.posts.filter((p) => p.parkId === park.id).length;
        return `
          <div class="park-manager-row">
            <div class="park-manager-info">
              <span class="park-color-badge" style="background:${escapeHtml(park.color)}">${escapeHtml(park.tag)}</span>
              <div>
                <strong>${escapeHtml(park.name)}</strong>
                <div style="font-size:12px;color:var(--text-muted)">
                  ${escapeHtml(park.location || 'Sem local')} · ${postCount} post(s)
                </div>
              </div>
            </div>
            <div class="table-actions">
              <button type="button" class="mini-btn" data-edit-park="${escapeHtml(park.id)}">✏️ Editar</button>
              <button type="button" class="mini-btn" data-delete-park="${escapeHtml(park.id)}" style="color:var(--danger)">🗑️</button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-edit-park]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const park = appData.parks.find((p) => p.id === btn.getAttribute('data-edit-park'));
        if (!park) return;
        document.getElementById('parkId').value = park.id;
        document.getElementById('parkName').value = park.name;
        document.getElementById('parkTag').value = park.tag;
        document.getElementById('parkLocation').value = park.location || '';
        document.getElementById('parkColor').value = park.color || '#0ea5e9';
        document.getElementById('parkNotes').value = park.notes || '';
        document.getElementById('parkFormModeLabel').textContent = 'EDITANDO PARQUE: ' + park.name.toUpperCase();
        document.getElementById('btnCancelParkEdit').hidden = false;
        document.getElementById('btnSavePark').textContent = 'Atualizar Parque';
      });
    });

    listEl.querySelectorAll('[data-delete-park]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pId = btn.getAttribute('data-delete-park');
        const park = getParkById(pId);
        const linkedCount = appData.posts.filter((p) => p.parkId === pId).length;
        const msg =
          linkedCount > 0
            ? `Excluir "${park.name}" também removerá ${linkedCount} postagem(ns) vinculada(s). Confirmar?`
            : `Deseja excluir o parque "${park.name}"?`;
        if (!confirm(msg)) return;

        appData.parks = appData.parks.filter((p) => p.id !== pId);
        appData.posts = appData.posts.filter((p) => p.parkId !== pId);
        appData.routines = appData.routines.filter((r) => r.parkId !== pId);
        if (uiState.filters.parkId === pId) uiState.filters.parkId = 'all';

        saveState();
        renderParksManagerList();
        renderAll();
        showToast('Parque removido.');
      });
    });
  }

  function handleSaveParkForm(e) {
    e.preventDefault();
    const id = document.getElementById('parkId').value;
    const name = document.getElementById('parkName').value.trim();
    const tag = document.getElementById('parkTag').value.trim().toUpperCase();
    const location = document.getElementById('parkLocation').value.trim();
    const color = document.getElementById('parkColor').value;
    const notes = document.getElementById('parkNotes').value.trim();

    if (!name || !tag) return;

    if (id) {
      const idx = appData.parks.findIndex((p) => p.id === id);
      if (idx !== -1) {
        appData.parks[idx] = { ...appData.parks[idx], name, tag, location, color, notes };
      }
      showToast('Parque atualizado!');
    } else {
      appData.parks.push({
        id: uid('park'),
        name,
        tag,
        location,
        color,
        notes
      });
      showToast('Novo parque adicionado!');
    }

    saveState();
    resetParkForm();
    renderParksManagerList();
    renderAll();
  }

  // ==========================================================================
  // MODAL 3: ROTINAS FIXAS SEMANAIS
  // ==========================================================================

  function openRoutineModal(routineId = null, defaultDay = 1) {
    const modal = document.getElementById('routineModal');
    const parkSelect = document.getElementById('routineParkId');
    const btnDel = document.getElementById('btnDeleteRoutine');

    let opts = `<option value="all">🌐 Todos os Parques (Rede)</option>`;
    appData.parks.forEach((p) => {
      opts += `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`;
    });
    parkSelect.innerHTML = opts;

    const editing = routineId ? appData.routines.find((r) => r.id === routineId) : null;

    document.getElementById('routineId').value = editing ? editing.id : '';
    document.getElementById('routineModalTitle').textContent = editing
      ? 'Editar Pauta Fixa da Semana'
      : 'Nova Pauta Fixa da Semana';
    document.getElementById('routineDay').value = editing ? String(editing.dayOfWeek) : String(defaultDay);
    parkSelect.value = editing
      ? editing.parkId
      : uiState.filters.parkId !== 'all'
      ? uiState.filters.parkId
      : 'all';
    document.getElementById('routineTime').value = editing ? editing.time || '10:30' : '10:30';
    document.getElementById('routineTitle').value = editing ? editing.title : '';
    document.getElementById('routineFormat').value = editing ? editing.format : 'Arte Estática';
    document.getElementById('routineResponsible').value = editing ? editing.responsible || '' : '';
    document.getElementById('routineCustomPlaces').value = editing ? editing.customPlaces || '' : '';
    document.getElementById('routineNotes').value = editing ? editing.notes || '' : '';

    renderChannelsPicker(
      'routineChannelsPicker',
      editing ? editing.channels : ['Instagram Feed', 'Instagram Stories', 'WhatsApp / Canal']
    );

    btnDel.hidden = !editing;
    modal.hidden = false;
  }

  function handleSaveRoutineForm(e) {
    e.preventDefault();
    const id = document.getElementById('routineId').value;
    const channels = getSelectedChannelsFromPicker('routineChannelsPicker');
    const customPlaces = document.getElementById('routineCustomPlaces').value.trim();

    if (channels.length === 0 && !customPlaces) {
      showToast('Selecione pelo menos um lugar para publicar esta rotina.');
      return;
    }

    const payload = {
      dayOfWeek: Number(document.getElementById('routineDay').value),
      parkId: document.getElementById('routineParkId').value,
      time: document.getElementById('routineTime').value,
      title: document.getElementById('routineTitle').value.trim(),
      format: document.getElementById('routineFormat').value,
      responsible: document.getElementById('routineResponsible').value.trim(),
      channels,
      customPlaces,
      notes: document.getElementById('routineNotes').value.trim()
    };

    if (id) {
      const idx = appData.routines.findIndex((r) => r.id === id);
      if (idx !== -1) appData.routines[idx] = { ...appData.routines[idx], ...payload };
      showToast('Pauta fixa atualizada!');
    } else {
      appData.routines.push({ id: uid('rot'), ...payload });
      showToast('Nova pauta fixa salva na matriz semanal!');
    }

    saveState();
    closeModal('routineModal');
    renderAll();
  }

  // ==========================================================================
  // EXPORTAÇÃO CSV, BACKUP JSON & UTILITÁRIOS
  // ==========================================================================

  function exportToCSV() {
    const posts = getFilteredPosts();
    const headers = [
      'Data',
      'Dia da Semana',
      'Horario',
      'Parque',
      'Sigla',
      'Titulo / Pauta',
      'Status',
      'Formato',
      'Objetivo',
      'Lugares / Redes',
      'Outros Lugares',
      'Responsavel',
      'Legenda',
      'Observacoes',
      'Link Midia'
    ];

    const csvEscape = (val) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = posts.map((p) => {
      const park = getParkById(p.parkId);
      const dObj = parseISODate(p.date);
      const wName = WEEKDAYS_ORDER.find((w) => w.dayIndex === dObj.getDay())?.name || '';
      const st = STATUS_META[p.status]?.label || p.status;
      return [
        formatBRDate(p.date),
        wName,
        p.time,
        park.name,
        park.tag,
        p.title,
        st,
        p.format,
        p.category,
        (p.channels || []).join(', '),
        p.customPlaces,
        p.responsible,
        p.caption,
        p.notes,
        p.mediaUrl
      ]
        .map(csvEscape)
        .join(';');
    });

    const csvContent = '\uFEFF' + [headers.map(csvEscape).join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calendario-parques-mkt-${toISODate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Planilha CSV exportada (pronta para Excel)!');
  }

  function exportBackupJSON() {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-parkflow-mkt-${toISODate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado com sucesso!');
  }

  function importBackupJSON(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.parks) || !Array.isArray(parsed.posts)) {
          throw new Error('Formato inválido');
        }
        appData = {
          parks: parsed.parks,
          posts: parsed.posts,
          routines: Array.isArray(parsed.routines) ? parsed.routines : []
        };
        saveState();
        renderAll();
        showToast('Backup importado com sucesso!');
      } catch (err) {
        alert('O arquivo selecionado não é um backup válido do ParkFlow MKT.');
      }
    };
    reader.readAsText(file);
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.hidden = true;
  }

  // ==========================================================================
  // INICIALIZAÇÃO DE EVENTOS GLOBAIS
  // ==========================================================================

  function initEvents() {
    // Troca de visões
    document.querySelectorAll('.nav-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.activeView = btn.getAttribute('data-view');
        closeMobileSidebar();
        renderAll();
      });
    });

    // Navegação de período (Semana / Mês)
    document.getElementById('btnPrevPeriod').addEventListener('click', () => {
      if (uiState.activeView === 'week') {
        uiState.referenceDate = addDays(uiState.referenceDate, -7);
      } else if (uiState.activeView === 'month') {
        uiState.referenceDate = new Date(
          uiState.referenceDate.getFullYear(),
          uiState.referenceDate.getMonth() - 1,
          1
        );
      }
      renderAll();
    });

    document.getElementById('btnNextPeriod').addEventListener('click', () => {
      if (uiState.activeView === 'week') {
        uiState.referenceDate = addDays(uiState.referenceDate, 7);
      } else if (uiState.activeView === 'month') {
        uiState.referenceDate = new Date(
          uiState.referenceDate.getFullYear(),
          uiState.referenceDate.getMonth() + 1,
          1
        );
      }
      renderAll();
    });

    document.getElementById('btnTodayPeriod').addEventListener('click', () => {
      uiState.referenceDate = new Date();
      renderAll();
    });

    // Botões de Nova Postagem e Gerar Semana
    document.getElementById('btnSidebarNewPost').addEventListener('click', () => {
      closeMobileSidebar();
      openPostModal();
    });
    document.getElementById('btnHeaderNewPost').addEventListener('click', () => openPostModal());
    document.getElementById('btnApplyRoutines').addEventListener('click', generateWeekFromRoutines);

    // Filtros
    document.getElementById('searchInput').addEventListener('input', (e) => {
      uiState.filters.search = e.target.value;
      populateFilterSelects();
      renderKPIs();
      renderActiveView();
    });

    document.getElementById('filterPark').addEventListener('change', (e) => {
      uiState.filters.parkId = e.target.value;
      renderAll();
    });

    document.getElementById('filterChannel').addEventListener('change', (e) => {
      uiState.filters.channel = e.target.value;
      renderAll();
    });

    document.getElementById('filterStatus').addEventListener('change', (e) => {
      uiState.filters.status = e.target.value;
      renderAll();
    });

    document.getElementById('filterFormat').addEventListener('change', (e) => {
      uiState.filters.format = e.target.value;
      renderAll();
    });

    document.getElementById('btnClearFilters').addEventListener('click', () => {
      uiState.filters = { search: '', parkId: 'all', channel: 'all', status: 'all', format: 'all' };
      document.getElementById('searchInput').value = '';
      renderAll();
    });

    // Modal Postagem
    document.getElementById('postForm').addEventListener('submit', handleSavePostForm);

    document.getElementById('btnSelectAllParks').addEventListener('click', () => {
      const inputs = document.querySelectorAll('#postParksSelector input[type="checkbox"]');
      const allChecked = Array.from(inputs).every((i) => i.checked);
      inputs.forEach((i) => {
        i.checked = !allChecked;
        i.closest('.park-choice-chip').classList.toggle('selected', i.checked);
      });
    });

    document.getElementById('btnCopyCaption').addEventListener('click', () => {
      const txt = document.getElementById('postCaption').value;
      if (!txt.trim()) {
        showToast('Escreva uma legenda primeiro para copiar.');
        return;
      }
      navigator.clipboard.writeText(txt);
      showToast('Legenda copiada!');
    });

    document.getElementById('btnDeletePost').addEventListener('click', () => {
      const id = document.getElementById('postId').value;
      if (!id) return;
      if (!confirm('Deseja excluir esta postagem do calendário?')) return;
      appData.posts = appData.posts.filter((p) => p.id !== id);
      saveState();
      closeModal('postModal');
      renderAll();
      showToast('Postagem excluída.');
    });

    document.getElementById('btnDuplicatePost').addEventListener('click', () => {
      const id = document.getElementById('postId').value;
      const orig = appData.posts.find((p) => p.id === id);
      if (!orig) return;
      const copy = {
        ...orig,
        id: uid('post'),
        title: orig.title + ' (Cópia)',
        status: 'idea',
        checklist: { ...(orig.checklist || {}) }
      };
      appData.posts.push(copy);
      saveState();
      closeModal('postModal');
      renderAll();
      openPostModal(copy.id);
      showToast('Postagem duplicada! Ajuste a data ou o parque.');
    });

    // Modal Parques
    document.getElementById('btnOpenParkModal').addEventListener('click', () => {
      closeMobileSidebar();
      openParkModal();
    });
    document.getElementById('parkForm').addEventListener('submit', handleSaveParkForm);
    document.getElementById('btnCancelParkEdit').addEventListener('click', resetParkForm);

    document.querySelectorAll('#parkColorSwatches .swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        document.getElementById('parkColor').value = sw.getAttribute('data-color');
      });
    });

    // Modal Rotinas Fixas
    document.getElementById('routineForm').addEventListener('submit', handleSaveRoutineForm);
    document.getElementById('btnDeleteRoutine').addEventListener('click', () => {
      const id = document.getElementById('routineId').value;
      if (!id) return;
      if (!confirm('Remover esta pauta fixa da matriz semanal?')) return;
      appData.routines = appData.routines.filter((r) => r.id !== id);
      saveState();
      closeModal('routineModal');
      renderAll();
      showToast('Regra de rotina removida.');
    });

    // Fechamento genérico de modais
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.hidden = true;
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay').forEach((m) => (m.hidden = true));
      }
    });

    // Ferramentas de Rodapé
    document.getElementById('btnExportCSV').addEventListener('click', exportToCSV);
    document.getElementById('btnExportJSON').addEventListener('click', exportBackupJSON);
    document.getElementById('btnImportJSON').addEventListener('click', () => {
      document.getElementById('inputImportJSON').click();
    });
    document.getElementById('inputImportJSON').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importBackupJSON(e.target.files[0]);
        e.target.value = '';
      }
    });
    document.getElementById('btnPrintView').addEventListener('click', () => window.print());

    document.getElementById('btnToggleTheme').addEventListener('click', () => {
      const curr = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(curr === 'dark' ? 'light' : 'dark');
    });

    document.getElementById('btnResetDemo').addEventListener('click', () => {
      if (!confirm('Restaurar os parques e postagens de demonstração? Seus dados atuais serão substituídos.')) {
        return;
      }
      appData = buildDemoData();
      uiState.referenceDate = new Date();
      uiState.filters = { search: '', parkId: 'all', channel: 'all', status: 'all', format: 'all' };
      saveState();
      renderAll();
      showToast('Dados de demonstração restaurados!');
    });

    // Menu Mobile
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('btnOpenSidebar').addEventListener('click', () => {
      sidebar.classList.add('open');
      backdrop.classList.add('open');
    });
    document.getElementById('btnCloseSidebar').addEventListener('click', closeMobileSidebar);
    backdrop.addEventListener('click', closeMobileSidebar);
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  }

  // Boot
  document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    loadState();
    initEvents();
    renderAll();
  });
})();
