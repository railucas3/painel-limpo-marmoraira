const { randomUUID } = require('crypto');
const PDFDocument = require('pdfkit');
const knex = require('../database');
const AppError = require('../utils/AppError');
const { effectivePrice, elementReferenceValue, serviceReferenceValue } = require('../calc/pricing.cjs');

// jsonb: pg devolve objeto já parseado; sqlite devolve string. Normaliza ambos.
const parseJson = (value, fallback = null) => {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const QUOTE_STATUSES = ['PENDENTE', 'APROVADO', 'NEGOCIANDO', 'FINALIZADO', 'CANCELADO'];

const SVC_LABEL = { filete: 'Filete', tira: 'Tira', borda: 'Borda', frontao: 'Frontao', saia: 'Saia', rodapia: 'Rodape', rebaixoItaliano: 'Rebaixo', furos: 'Furos', recorteCanto: 'Recorte' };
const SVC_COLOR = { filete: '#10b981', tira: '#14b8a6', borda: '#8b5cf6', frontao: '#2563eb', saia: '#f59e0b', rodapia: '#06b6d4', rebaixoItaliano: '#475569', furos: '#ef4444', recorteCanto: '#f97316' };

// Normaliza serviços de um item: novo array `services` ou conversão do legado.
const itemServices = (item) => {
  if (Array.isArray(item?.services) && item.services.length) return item.services;
  return Object.entries(item?.technicalServices || {})
    .filter(([, s]) => s?.enabled)
    .map(([serviceKey, s]) => ({ serviceKey, ...s, ...((item?.serviceDrawings || []).find((d) => d.serviceKey === serviceKey) || {}) }));
};

const formatCurrency = (value) =>
  `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

const formatMeasure = (value) => `${Number(value || 0)} cm`;

// Dimensões de desenho do serviço (cm). Espelha o frontend (TechnicalCanvas/StonePieceFigure).
const getServiceDrawingSize = (serviceKey, service) => {
  switch (serviceKey) {
    case 'filete':
      return { widthCm: Number(service?.comprimento || 60), heightCm: Number(service?.altura || 3) };
    case 'borda':
      return { widthCm: Number(service?.comprimento || 80), heightCm: 6 };
    case 'frontao':
    case 'saia':
      return { widthCm: Number(service?.comprimento || 80), heightCm: Number(service?.altura || 10) };
    case 'rodapia':
      return { widthCm: Number(service?.comprimento || 80), heightCm: Number(service?.altura || 7) };
    case 'rebaixoItaliano':
      return { widthCm: Number(service?.comprimento || 60), heightCm: 5 };
    case 'furos':
      return { widthCm: Math.max(16, Number(service?.quantidade || 1) * 10), heightCm: 14 };
    case 'recorteCanto':
      return { widthCm: 18, heightCm: 18 };
    default:
      return { widthCm: 20, heightCm: 20 };
  }
};

const getElementLabel = (type) => {
  switch (type) {
    case 'cuba':
      return 'Cuba';
    case 'cooktop':
      return 'Cooktop';
    case 'areaMolhada':
      return 'Área Molhada';
    case 'areaSeca':
      return 'Área Seca';
    default:
      return 'Elemento';
  }
};

// Espelha o StonePieceFigure (width=280, padding=28) do frontend para reproduzir,
// no PDF, exatamente o tamanho com que cada peça aparece no compositor de layout.
// Sem isto, posições (em px do compositor) e tamanhos (em cm) usavam unidades
// diferentes e o layout consolidado saía distorcido.
const COMPOSER_WIDTH = 280;
const COMPOSER_PAD = 28;
const getComposerPieceFootprint = (item) => {
  const widthCm = Number(item?.largura || 0);
  const heightCm = Number(item?.altura || 0);
  const boardScale = Math.min((COMPOSER_WIDTH - COMPOSER_PAD * 2) / Math.max(1, widthCm), 1.6);
  return { w: widthCm * boardScale, h: heightCm * boardScale, pad: COMPOSER_PAD };
};

class QuoteController {
  constructor() {
    this.index = this.index.bind(this);
    this.show = this.show.bind(this);
    this.store = this.store.bind(this);
    this.updateStatus = this.updateStatus.bind(this);
    this.destroy = this.destroy.bind(this);
    this.renderPdf = this.renderPdf.bind(this);
    this.renderPdfMarmista = this.renderPdfMarmista.bind(this);
    this.buildQuoteSummary = this.buildQuoteSummary.bind(this);
    this.drawPiecePreview = this.drawPiecePreview.bind(this);
  }

  async index(req, res) {
    const { marmoraria_id } = req.user;
    const quotes = await knex('quotes')
      .where({ marmoraria_id })
      .orderBy('created_at', 'desc');

    res.status(200).json({ success: true, data: quotes });
  }

  async buildQuoteSummary(body, marmorariaId = null) {
    const items = Array.isArray(body.items) ? body.items : [];
    const serviceIds = Array.isArray(body.service_ids) ? body.service_ids : [];

    // Escopo por tenant: só consideramos pedras/serviços da própria marmoraria.
    const scopeStones = (q) => (marmorariaId ? q.andWhere('marmoraria_id', marmorariaId) : q);
    const scopeServices = (q) => (marmorariaId ? q.andWhere('marmoraria_id', marmorariaId) : q);

    // Inclui também as pedras vinculadas a elementos e serviços (podem diferir da
    // pedra principal) para que o "valor de referência" use o preço correto.
    const stoneIds = [...new Set(
      items.flatMap((item) => [
        item?.stone_id,
        ...(Array.isArray(item?.canvasElements) ? item.canvasElements.map((e) => e?.stone_id) : []),
        ...Object.values(item?.technicalServices || {}).map((s) => s?.stone_id),
        ...(Array.isArray(item?.services) ? item.services.map((s) => s?.stone_id) : []),
      ]).filter(Boolean),
    )];
    const [stones, extraServices] = await Promise.all([
      stoneIds.length ? scopeStones(knex('stones').whereIn('id', stoneIds)) : Promise.resolve([]),
      serviceIds.length ? scopeServices(knex('services').whereIn('id', serviceIds)) : Promise.resolve([]),
    ]);

    const stonesMap = new Map(stones.map((stone) => [String(stone.id), stone]));
    const stonePrice = (stoneId) => Number(stonesMap.get(String(stoneId || ''))?.price || 0);

    if (items.length) {
      let areaTotal = 0;
      let stoneTotal = 0;
      let manualTechnicalTotal = 0;
      let areaSeca = 0;
      let areaMolhada = 0;
      let tiraAmericana = 0;

      items.forEach((item) => {
        const largura = Number(item?.largura || 0);
        const altura = Number(item?.altura || 0);
        const pieceArea = (largura * altura) / 10000;
        const stone = stonesMap.get(String(item?.stone_id || ''));

        areaTotal += pieceArea;
        stoneTotal += pieceArea * Number(stone?.price || 0);
        tiraAmericana += Number(item?.tira_americana || 0);

        (item?.canvasElements || []).forEach((element) => {
          const reference = elementReferenceValue(element, stonePrice(element?.stone_id || item?.stone_id));
          manualTechnicalTotal += effectivePrice(element?.price, reference);
          const elementArea = (Number(element?.widthCm || 0) * Number(element?.heightCm || 0)) / 10000;
          if (element?.type === 'areaSeca') areaSeca += elementArea;
          if (element?.type === 'areaMolhada') areaMolhada += elementArea;
        });

        Object.entries(item?.technicalServices || {}).forEach(([serviceKey, service]) => {
          if (service?.enabled) {
            const reference = serviceReferenceValue(serviceKey, service, stonePrice(service?.stone_id));
            manualTechnicalTotal += effectivePrice(service?.price, reference);
          }
        });

        // Instâncias de serviço (novo modelo): cada uma carrega medidas/pedra/valor.
        (Array.isArray(item?.services) ? item.services : []).forEach((svc) => {
          const reference = serviceReferenceValue(svc?.serviceKey, svc, stonePrice(svc?.stone_id));
          manualTechnicalTotal += effectivePrice(svc?.price, reference);
        });
      });

      const additionalServicesTotal = extraServices.reduce((sum, service) => sum + Number(service.price || 0), 0);
      const subtotal = stoneTotal + manualTechnicalTotal + additionalServicesTotal;
      const discount = Number(body.discount || 0);
      const total = subtotal - discount;
      const firstItem = items[0] || {};

      return {
        quoteInsert: {
          client: body.client,
          client_email: body.client_email,
          client_phone: body.client_phone,
          client_address: body.client_address,
          payment_term: body.payment_term,
          stone_id: items.length === 1 ? firstItem.stone_id || null : null,
          largura: items.length === 1 ? Number(firstItem.largura || 0) : 0,
          altura: items.length === 1 ? Number(firstItem.altura || 0) : 0,
          tira_americana: tiraAmericana,
          area_seca: areaSeca,
          area_molhada: areaMolhada,
          area_total: areaTotal,
          stone_total: stoneTotal,
          services_total: manualTechnicalTotal + additionalServicesTotal,
          subtotal,
          discount,
          total,
        },
        extraServices,
        stonesMap,
      };
    }

    const stone = body.stone_id
      ? await scopeStones(knex('stones').where({ id: body.stone_id })).first()
      : null;
    const areaTotal = (Number(body.largura || 0) * Number(body.altura || 0)) / 10000;
    const stoneTotal = stone ? Number(stone.price || 0) * areaTotal : 0;
    const servicesTotal = extraServices.reduce((sum, service) => sum + Number(service.price || 0), 0);
    const subtotal = stoneTotal + servicesTotal;
    const discount = Number(body.discount || 0);

    return {
      quoteInsert: {
        client: body.client,
        client_email: body.client_email,
        client_phone: body.client_phone,
        client_address: body.client_address,
        payment_term: body.payment_term,
        stone_id: body.stone_id || null,
        largura: Number(body.largura || 0),
        altura: Number(body.altura || 0),
        tira_americana: Number(body.tira_americana || 0),
        area_seca: Number(body.area_seca || 0),
        area_molhada: Number(body.area_molhada || 0),
        area_total: areaTotal,
        stone_total: stoneTotal,
        services_total: servicesTotal,
        subtotal,
        discount,
        total: subtotal - discount,
      },
      extraServices,
      stonesMap: new Map(stone ? [[String(stone.id), stone]] : []),
    };
  }

  async store(req, res) {
    const { marmoraria_id } = req.user;
    const body = req.body || {};
    if (!body.client || !String(body.client).trim()) {
      throw new AppError('O nome do cliente é obrigatório', 400);
    }
    const { quoteInsert } = await this.buildQuoteSummary(body, marmoraria_id);
    const items = Array.isArray(body.items) ? body.items : [];

    const layoutData = {
      layoutPieces: Array.isArray(body.layoutPieces) ? body.layoutPieces : [],
      layoutConfirmed: !!body.layoutConfirmed,
      service_ids: Array.isArray(body.service_ids) ? body.service_ids : [],
    };

    const quoteId = randomUUID();

    await knex.transaction(async (trx) => {
      await trx('quotes').insert({
        id: quoteId,
        ...quoteInsert,
        status: 'PENDENTE',
        marmoraria_id,
        items_count: items.length || 1,
        layout_data: JSON.stringify(layoutData),
      });

      if (items.length) {
        const rows = items.map((item, index) => ({
          id: randomUUID(),
          quote_id: quoteId,
          position: index,
          stone_id: item.stone_id || null,
          largura: Number(item.largura || 0),
          altura: Number(item.altura || 0),
          tira_americana: Number(item.tira_americana || 0),
          item_data: JSON.stringify({
            frontendId: item.id,
            canvasElements: item.canvasElements || [],
            serviceDrawings: item.serviceDrawings || [],
            technicalServices: item.technicalServices || {},
            services: item.services || [],
            frontao_altura: item.frontao_altura,
            frontao_comprimento: item.frontao_comprimento,
            saia_altura: item.saia_altura,
            saia_comprimento: item.saia_comprimento,
            borda_tipo: item.borda_tipo,
            borda_comprimento: item.borda_comprimento,
          }),
        }));
        await trx('quote_items').insert(rows);
      }
    });

    const quote = await knex('quotes').where({ id: quoteId }).first();
    res.status(201).json({ success: true, data: quote });
  }

  // Reconstrói o orçamento completo (peças + desenho + layout) para reabrir/visualizar.
  async show(req, res) {
    const { marmoraria_id } = req.user;
    const quote = await knex('quotes').where({ id: req.params.id, marmoraria_id }).first();
    if (!quote) throw new AppError('Orçamento não encontrado', 404);

    const itemRows = await knex('quote_items').where({ quote_id: quote.id }).orderBy('position', 'asc');
    const items = itemRows.map((row, index) => {
      const data = parseJson(row.item_data, {}) || {};
      return {
        id: data.frontendId ?? index + 1,
        stone_id: row.stone_id || '',
        largura: row.largura,
        altura: row.altura,
        tira_americana: row.tira_americana,
        canvasElements: data.canvasElements || [],
        serviceDrawings: data.serviceDrawings || [],
        technicalServices: data.technicalServices || {},
        services: data.services || [],
        frontao_altura: data.frontao_altura,
        frontao_comprimento: data.frontao_comprimento,
        saia_altura: data.saia_altura,
        saia_comprimento: data.saia_comprimento,
        borda_tipo: data.borda_tipo,
        borda_comprimento: data.borda_comprimento,
      };
    });

    const layout = parseJson(quote.layout_data, {}) || {};

    res.status(200).json({
      success: true,
      data: {
        ...quote,
        layout_data: layout,
        items,
        layoutPieces: layout.layoutPieces || [],
        layoutConfirmed: !!layout.layoutConfirmed,
        service_ids: layout.service_ids || [],
      },
    });
  }

  // Atualiza apenas o status do orçamento (fluxo: pendente → aprovado, etc.).
  async updateStatus(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;
    const { status } = req.body || {};

    if (!QUOTE_STATUSES.includes(status)) {
      throw new AppError('Status inválido', 400);
    }

    const quote = await knex('quotes').where({ id, marmoraria_id }).first();
    if (!quote) throw new AppError('Orçamento não encontrado', 404);

    await knex('quotes').where({ id, marmoraria_id }).update({ status, updated_at: knex.fn.now() });
    const updated = await knex('quotes').where({ id }).first();
    res.status(200).json({ success: true, data: updated });
  }

  // Remove o orçamento e suas peças (escopo por tenant).
  async destroy(req, res) {
    const { marmoraria_id } = req.user;
    const { id } = req.params;

    const quote = await knex('quotes').where({ id, marmoraria_id }).first();
    if (!quote) throw new AppError('Orçamento não encontrado', 404);

    await knex.transaction(async (trx) => {
      await trx('quote_items').where({ quote_id: id }).del();
      await trx('quotes').where({ id, marmoraria_id }).del();
    });

    res.status(200).json({ success: true, message: 'Orçamento removido com sucesso' });
  }

  drawPieceWithAnnotations(doc, item, x, y, width, height, strokeColor = '#0f172a') {
    // Desenha a peça com anotações visuais (setas e labels) mostrando serviços aplicados
    const largura = Number(item?.largura || 0);
    const altura = Number(item?.altura || 0);
    if (!largura || !altura) return;

    const scale = Math.min((width - 24) / largura, (height - 24) / altura);
    const stoneW = largura * scale;
    const stoneH = altura * scale;
    const stoneX = x + (width - stoneW) / 2;
    const stoneY = y + (height - stoneH) / 2;

    // Desenho principal da peça
    doc.save();
    doc.roundedRect(stoneX, stoneY, stoneW, stoneH, 6).lineWidth(2).strokeColor(strokeColor).stroke();
    doc.restore();

    const services = itemServices(item).filter((s) => s.visible !== false);

    // Anotações dos serviços ao redor da peça
    const positions = [
      { x: stoneX + stoneW / 2, y: stoneY - 40, align: 'center', label: 'TOPO' },
      { x: stoneX + stoneW + 40, y: stoneY + stoneH / 2, align: 'left', label: 'LATERAL' },
      { x: stoneX + stoneW / 2, y: stoneY + stoneH + 30, align: 'center', label: 'BASE' },
      { x: stoneX - 40, y: stoneY + stoneH / 2, align: 'right', label: 'ESQUERDA' },
    ];

    services.forEach((svc, idx) => {
      const color = SVC_COLOR[svc.serviceKey] || '#64748b';
      const label = SVC_LABEL[svc.serviceKey] || svc.serviceKey;
      const posIdx = idx % positions.length;
      const pos = positions[posIdx];

      // Caixa com cor do serviço
      doc.save();
      doc.fillColor(color).fillOpacity(0.15).rect(pos.x - 35, pos.y - 12, 70, 24).fill();
      doc.fillOpacity(1);
      doc.strokeColor(color).lineWidth(1.5).rect(pos.x - 35, pos.y - 12, 70, 24).stroke();

      // Texto do serviço
      doc.fillColor(color).fontSize(7).font('Helvetica-Bold').text(
        label,
        pos.x - 30, pos.y - 8,
        { width: 60, align: 'center' }
      );

      // Seta até a peça
      const arrowX = pos.label === 'TOPO' ? stoneX + stoneW / 2
        : pos.label === 'BASE' ? stoneX + stoneW / 2
        : pos.label === 'LATERAL' ? stoneX + stoneW
        : stoneX;

      const arrowY = pos.label === 'TOPO' ? stoneY
        : pos.label === 'BASE' ? stoneY + stoneH
        : stoneY + stoneH / 2;

      doc.strokeColor(color).lineWidth(1).moveTo(pos.x, pos.y).lineTo(arrowX, arrowY).stroke();
      doc.restore();
    });

    // Desenhar a peça de novo com detalhes
    doc.save();
    doc.roundedRect(stoneX, stoneY, stoneW, stoneH, 6).lineWidth(1.5).strokeColor(strokeColor).stroke();

    // Elementos (cuba, cooktop, etc.)
    (item.canvasElements || []).forEach((element) => {
      const elementX = stoneX + Number(element.x || 0) * scale;
      const elementY = stoneY + Number(element.y || 0) * scale;
      const elementW = Math.max(10, Number(element.widthCm || 1) * scale);
      const elementH = Math.max(10, Number(element.heightCm || 1) * scale);
      const color = element.type === 'cuba' ? '#ef4444'
        : element.type === 'cooktop' ? '#10b981'
        : element.type === 'areaMolhada' ? '#3b82f6'
        : '#f59e0b';

      doc.save();
      doc.translate(elementX, elementY);
      if (element.rotation) doc.rotate(Number(element.rotation) || 0, { origin: [0, 0] });
      doc.rect(0, 0, elementW, elementH).fillOpacity(0.18).fillColor(color).fill();
      doc.fillOpacity(1);
      doc.rect(0, 0, elementW, elementH).lineWidth(1).strokeColor(color).stroke();
      doc.fillColor('#0f172a').fontSize(6).font('Helvetica').text(getElementLabel(element.type), 3, 3, {
        width: Math.max(6, elementW - 6),
        lineBreak: false,
        ellipsis: true,
      });
      doc.restore();
    });

    // Serviços técnicos
    services.forEach((drawing) => {
      const serviceX = stoneX + Number(drawing.x || 0) * scale;
      const serviceY = stoneY + Number(drawing.y || 0) * scale;
      const size = getServiceDrawingSize(drawing.serviceKey, drawing);
      const serviceW = Math.max(16, Number(size.widthCm) * scale);
      const serviceH = Math.max(8, Number(size.heightCm) * scale);
      const color = SVC_COLOR[drawing.serviceKey] || '#64748b';

      doc.save();
      doc.translate(serviceX, serviceY);
      if (drawing.rotation) doc.rotate(Number(drawing.rotation) || 0, { origin: [0, 0] });
      doc.rect(0, 0, serviceW, serviceH).lineWidth(1.2).dash(2, { space: 2 }).strokeColor(color).stroke().undash();
      doc.fillColor(color).fontSize(5).font('Helvetica-Bold').text(SVC_LABEL[drawing.serviceKey] || drawing.serviceKey, 2, 2, { width: Math.max(16, serviceW - 4), lineBreak: false });
      doc.restore();
    });

    doc.restore();
  }

  drawPiecePreview(doc, item, x, y, width, height, strokeColor = '#0f172a') {
    const largura = Number(item?.largura || 0);
    const altura = Number(item?.altura || 0);
    if (!largura || !altura) return;

    const scale = Math.min((width - 24) / largura, (height - 24) / altura);
    const stoneW = largura * scale;
    const stoneH = altura * scale;
    const stoneX = x + (width - stoneW) / 2;
    const stoneY = y + (height - stoneH) / 2;

    doc.save();
    doc.roundedRect(stoneX, stoneY, stoneW, stoneH, 6).lineWidth(1.5).strokeColor(strokeColor).stroke();

    (item.canvasElements || []).forEach((element) => {
      const elementX = stoneX + Number(element.x || 0) * scale;
      const elementY = stoneY + Number(element.y || 0) * scale;
      const elementW = Math.max(10, Number(element.widthCm || 1) * scale);
      const elementH = Math.max(10, Number(element.heightCm || 1) * scale);
      const color = element.type === 'cuba' ? '#ef4444'
        : element.type === 'cooktop' ? '#10b981'
        : element.type === 'areaMolhada' ? '#3b82f6'
        : '#f59e0b';

      // Gira pelo canto sup-esq (igual ao canvas/figura). PDFKit não entende hex
      // de 8 dígitos (#rrggbbaa) — usa fillOpacity para o preenchimento translúcido.
      doc.save();
      doc.translate(elementX, elementY);
      if (element.rotation) doc.rotate(Number(element.rotation) || 0, { origin: [0, 0] });
      doc.rect(0, 0, elementW, elementH).fillOpacity(0.18).fillColor(color).fill();
      doc.fillOpacity(1);
      doc.rect(0, 0, elementW, elementH).lineWidth(1).strokeColor(color).stroke();
      doc.fillColor('#0f172a').fontSize(7).font('Helvetica').text(getElementLabel(element.type), 3, 3, {
        width: Math.max(6, elementW - 6),
        lineBreak: false,
        ellipsis: true,
      });
      doc.restore();
    });

    itemServices(item).forEach((drawing) => {
      if (drawing.visible === false) return;
      // x/y em cm relativos ao canto da pedra; cada serviço carrega as próprias medidas.
      const serviceX = stoneX + Number(drawing.x || 0) * scale;
      const serviceY = stoneY + Number(drawing.y || 0) * scale;
      const size = getServiceDrawingSize(drawing.serviceKey, drawing);
      const serviceW = Math.max(16, Number(size.widthCm) * scale);
      const serviceH = Math.max(8, Number(size.heightCm) * scale);
      const color = SVC_COLOR[drawing.serviceKey] || '#64748b';

      doc.save();
      doc.translate(serviceX, serviceY);
      if (drawing.rotation) doc.rotate(Number(drawing.rotation) || 0, { origin: [0, 0] });
      doc.rect(0, 0, serviceW, serviceH).lineWidth(0.9).dash(2, { space: 2 }).strokeColor(color).stroke().undash();
      doc.fillColor(color).fontSize(6).font('Helvetica-Bold').text(SVC_LABEL[drawing.serviceKey] || drawing.serviceKey, 2, 2, { width: Math.max(16, serviceW - 4), lineBreak: false });
      doc.restore();
    });

    doc.restore();
  }

  async renderPdf(req, res) {
    const body = req.body || {};
    const { extraServices, stonesMap } = await this.buildQuoteSummary(body, req.user?.marmoraria_id || null);
    const stonePrice = (stoneId) => Number(stonesMap.get(String(stoneId || ''))?.price || 0);
    const items = Array.isArray(body.items) ? body.items : [];
    const totals = body.totals || {};
    const filename = `orcamento-${Date.now()}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.pipe(res);

    // ── Paleta (tokens do painel: slate quente + laranja suave) ──
    const INK = '#2b2722';
    const ACCENT = '#cf7434';
    const MUTED = '#8c8378';
    const SOFT = '#f5f1eb';
    const LINE = '#e7e1d8';
    const card = (x, y, w, h, fill = '#ffffff', stroke = LINE) => doc.roundedRect(x, y, w, h, 12).fillAndStroke(fill, stroke);

    // Cabeçalho com a marca zetto
    doc.roundedRect(40, 40, 515, 92, 16).fill(INK);
    doc.fillColor(ACCENT).fontSize(9).font('Helvetica-Bold').text('ORCAMENTO', 58, 56, { characterSpacing: 2 });
    doc.fillColor('#ffffff').fontSize(27).font('Helvetica-Bold').text('zetto', 58, 68);
    doc.fillColor('#d8d2c8').fontSize(9).font('Helvetica').text('Proposta tecnica de marmoraria', 58, 103, { width: 320 });
    doc.roundedRect(415, 58, 120, 56, 12).fill('#37322c');
    doc.fillColor('#b9b1a5').fontSize(8).font('Helvetica-Bold').text('VALOR FINAL', 431, 72, { characterSpacing: 1 });
    doc.fillColor(ACCENT).fontSize(18).font('Helvetica-Bold').text(formatCurrency(totals.total || 0), 431, 88, { width: 100 });

    // Cliente
    card(40, 154, 250, 108);
    doc.fillColor(MUTED).fontSize(8).font('Helvetica-Bold').text('CLIENTE', 56, 168, { characterSpacing: 1 });
    doc.fillColor(INK).fontSize(13).font('Helvetica-Bold').text(body.client || 'Cliente nao informado', 56, 182, { width: 220 });
    doc.fillColor('#5f5851').fontSize(9).font('Helvetica').text(body.client_phone || 'Sem telefone', 56, 206, { width: 220 });
    doc.text(body.client_email || 'Sem e-mail', 56, 220, { width: 220 });
    doc.text(body.client_address || 'Sem endereco', 56, 234, { width: 220 });

    // Comercial
    card(305, 154, 250, 108);
    doc.fillColor(MUTED).fontSize(8).font('Helvetica-Bold').text('CONDICOES COMERCIAIS', 321, 168, { characterSpacing: 1 });
    doc.fillColor('#5f5851').fontSize(9.5).font('Helvetica').text(`Pagamento: ${body.payment_term || 'Nao informado'}`, 321, 188, { width: 224 });
    doc.text(`Desconto aplicado: ${formatCurrency(body.discount || 0)}`, 321, 206, { width: 224 });
    doc.text(`Pecas no projeto: ${items.length}`, 321, 224, { width: 224 });
    doc.text(`Servicos extras: ${extraServices.length}`, 321, 242, { width: 224 });

    // ── Faixa de visuais: desenho 2D (vetor) + render 3D (imagem do cliente) ──
    const visTop = 272;
    const visH = 150;
    card(40, visTop, 250, visH);
    card(305, visTop, 250, visH);
    doc.fillColor(INK).fontSize(10).font('Helvetica-Bold').text('Desenho tecnico (2D)', 56, visTop + 12);
    doc.fillColor(MUTED).fontSize(7.5).font('Helvetica').text(`Area total: ${Number(totals.totalArea || 0).toFixed(2)} m²`, 56, visTop + 26);
    doc.fillColor(INK).fontSize(10).font('Helvetica-Bold').text('Visualizacao 3D', 321, visTop + 12);

    // 2D: grade vetorial de até 4 peças (pedra + elementos + serviços)
    const vpieces = items.filter((it) => Number(it.largura) && Number(it.altura)).slice(0, 4);
    if (vpieces.length === 0) {
      doc.fillColor(MUTED).fontSize(8).font('Helvetica').text('Sem pecas com medidas.', 56, visTop + 72);
    } else {
      const cols = vpieces.length <= 1 ? 1 : 2;
      const rows = Math.ceil(vpieces.length / cols);
      const gx = 50;
      const gy = visTop + 40;
      const gw = 230;
      const gh = visH - 52;
      const cw = gw / cols;
      const ch = gh / rows;
      vpieces.forEach((it, i) => {
        const px = gx + (i % cols) * cw;
        const py = gy + Math.floor(i / cols) * ch;
        this.drawPiecePreview(doc, it, px, py, cw - 6, ch - 6, INK);
      });
    }

    // 3D: imagem capturada no cliente (data URL PNG) embutida; degrada se ausente.
    const v3d = body.viewer3d && typeof body.viewer3d === 'object' ? body.viewer3d : null;
    const img3d = v3d
      ? (v3d[items[0] && items[0].id] || Object.values(v3d).find((s) => typeof s === 'string' && s.startsWith('data:image')))
      : null;
    let placed3d = false;
    if (img3d && typeof img3d === 'string' && img3d.startsWith('data:image')) {
      try {
        const buf = Buffer.from(img3d.split(',')[1] || '', 'base64');
        // Só embute se for realmente um PNG ou JPEG (evita travar o stream com lixo).
        const isPng = buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        const isJpg = buf.length > 24 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        if (isPng || isJpg) {
          doc.image(buf, 321, visTop + 30, { fit: [218, visH - 44], align: 'center', valign: 'center' });
          placed3d = true;
        }
      } catch (e) { placed3d = false; }
    }
    if (!placed3d) {
      doc.fillColor(MUTED).fontSize(8).font('Helvetica').text('Abra a aba 3D no orcamento antes de gerar o PDF para incluir o render aqui.', 321, visTop + 70, { width: 218, lineGap: 2 });
    }

    // ── Colunas: peças (esq) + serviços/acabamentos (dir) ──
    const colTop = 432;
    const colH = 168;
    const leftX = 40;
    const rightX = 305;
    card(leftX, colTop, 250, colH);
    card(rightX, colTop, 250, colH);
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('Pecas do projeto', leftX + 16, colTop + 12);
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('Servicos e acabamentos', rightX + 16, colTop + 12);

    const pieceValue = (item) => {
      const sp = stonePrice(item.stone_id);
      let v = ((Number(item.largura || 0) * Number(item.altura || 0)) / 10000) * sp;
      (item.canvasElements || []).forEach((el) => { v += effectivePrice(el.price, elementReferenceValue(el, stonePrice(el.stone_id || item.stone_id))); });
      (Array.isArray(item.services) ? item.services : []).forEach((s) => { v += effectivePrice(s.price, serviceReferenceValue(s.serviceKey, s, stonePrice(s.stone_id))); });
      Object.entries(item.technicalServices || {}).forEach(([k, s]) => { if (s?.enabled) v += effectivePrice(s.price, serviceReferenceValue(k, s, stonePrice(s.stone_id))); });
      return v;
    };

    let ly = colTop + 34;
    const maxPieces = 5;
    items.slice(0, maxPieces).forEach((item, i) => {
      const name = stonesMap.get(String(item.stone_id || ''))?.name || 'Sem pedra';
      doc.fillColor(INK).fontSize(8.5).font('Helvetica-Bold').text(`${i + 1}. ${name}`, leftX + 16, ly, { width: 150, lineBreak: false, ellipsis: true });
      doc.fillColor(ACCENT).fontSize(8.5).font('Helvetica-Bold').text(formatCurrency(pieceValue(item)), leftX + 150, ly, { width: 84, align: 'right' });
      doc.fillColor(MUTED).fontSize(7).font('Helvetica').text(`${formatMeasure(item.largura)} x ${formatMeasure(item.altura)}`, leftX + 16, ly + 10);
      ly += 23;
    });
    if (items.length > maxPieces) doc.fillColor(MUTED).fontSize(7).font('Helvetica-Oblique').text(`+ ${items.length - maxPieces} peca(s)`, leftX + 16, ly);

    const svcRows = [];
    items.forEach((item, i) => {
      (item.canvasElements || []).forEach((el) => svcRows.push({ label: `${getElementLabel(el.type)} · peca ${i + 1}`, value: effectivePrice(el.price, elementReferenceValue(el, stonePrice(el.stone_id || item.stone_id))) }));
      itemServices(item).forEach((s) => svcRows.push({ label: `${SVC_LABEL[s.serviceKey] || s.serviceKey} · peca ${i + 1}`, value: effectivePrice(s.price, serviceReferenceValue(s.serviceKey, s, stonePrice(s.stone_id))) }));
    });
    extraServices.forEach((s) => svcRows.push({ label: `${s.name} · extra`, value: Number(s.price || 0) }));

    let ry = colTop + 34;
    const maxSvc = 7;
    if (svcRows.length === 0) doc.fillColor(MUTED).fontSize(8).font('Helvetica').text('Nenhum servico ou acabamento.', rightX + 16, ry);
    svcRows.slice(0, maxSvc).forEach((r) => {
      doc.fillColor('#5f5851').fontSize(8).font('Helvetica').text(r.label, rightX + 16, ry, { width: 150, lineBreak: false, ellipsis: true });
      doc.fillColor(INK).fontSize(8).font('Helvetica-Bold').text(formatCurrency(r.value), rightX + 150, ry, { width: 84, align: 'right' });
      ry += 17;
    });
    if (svcRows.length > maxSvc) doc.fillColor(MUTED).fontSize(7).font('Helvetica-Oblique').text(`+ ${svcRows.length - maxSvc} item(s)`, rightX + 16, ry);

    // ── Faixa de totais ──
    const ty = colTop + colH + 12;
    doc.roundedRect(40, ty, 515, 62, 14).fill(INK);
    doc.fillColor('#b9b1a5').fontSize(8).font('Helvetica-Bold').text('SUBTOTAL', 60, ty + 14, { characterSpacing: 1 });
    doc.fillColor('#ffffff').fontSize(12).font('Helvetica-Bold').text(formatCurrency(totals.subtotal || 0), 60, ty + 28);
    doc.fillColor('#b9b1a5').fontSize(8).font('Helvetica-Bold').text('DESCONTO', 205, ty + 14, { characterSpacing: 1 });
    doc.fillColor('#e6b89c').fontSize(12).font('Helvetica-Bold').text(`- ${formatCurrency(body.discount || 0)}`, 205, ty + 28);
    doc.fillColor(ACCENT).fontSize(9).font('Helvetica-Bold').text('TOTAL FINAL', 392, ty + 12, { characterSpacing: 1 });
    doc.fillColor('#ffffff').fontSize(19).font('Helvetica-Bold').text(formatCurrency(totals.total || 0), 392, ty + 26, { width: 150 });

    doc.fillColor(MUTED).fontSize(7).font('Helvetica').text('Documento gerado pelo zetto · valores conforme medidas e materiais informados.', 40, ty + 70, { width: 515, align: 'center' });

    doc.end();
  }


  async renderPdfMarmista(req, res) {
    const body = req.body || {};
    const { extraServices, stonesMap } = await this.buildQuoteSummary(body, req.user?.marmoraria_id || null);
    const items = Array.isArray(body.items) ? body.items : [];

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="producao-${Date.now()}.pdf"`);

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.pipe(res);

    const INK = '#1a1a1a';
    const ACCENT = '#cf7434';

    // ===== PÁGINA 1: CABEÇALHO E SERVIÇOS =====
    doc.roundedRect(40, 40, 515, 50, 10).fill(INK);
    doc.fillColor(ACCENT).fontSize(11).font('Helvetica-Bold').text('INSTRUÇÕES DE PRODUÇÃO', 60, 48);
    doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold').text('zetto', 60, 65);

    let y = 110;
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('CLIENTE', 40, y);
    doc.fillColor('#333').fontSize(10).font('Helvetica').text(body.client || '-', 150, y);

    y += 22;
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('PEDRA', 40, y);
    const mainStone = stonesMap.get(String(items[0]?.stone_id || ''));
    doc.fillColor('#333').fontSize(10).font('Helvetica').text(mainStone?.name || '-', 150, y);

    y += 22;
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('DIMENSÕES', 40, y);
    doc.fillColor('#333').fontSize(10).font('Helvetica').text(
      `${items[0]?.largura || 0}cm × ${items[0]?.altura || 0}cm`,
      150, y
    );

    // Serviços
    y += 35;
    doc.fillColor(INK).fontSize(11).font('Helvetica-Bold').text('SERVIÇOS', 40, y);
    y += 16;

    const allServices = [];
    items.forEach((item) => {
      itemServices(item).forEach(svc => {
        allServices.push({
          ...svc, 
          stoneName: stonesMap.get(String(item.stone_id))?.name || 'N/A'
        });
      });
    });

    allServices.forEach((svc, idx) => {
      const label = SVC_LABEL[svc.serviceKey] || svc.serviceKey;
      const color = SVC_COLOR[svc.serviceKey] || '#666';

      doc.fillColor(color).fontSize(9).font('Helvetica-Bold').text(`${idx + 1}. ${label}`, 50, y);

      const specs = [];
      if (svc.comprimento) specs.push(`${svc.comprimento}cm`);
      if (svc.altura) specs.push(`h${svc.altura}cm`);
      if (svc.tipo && svc.tipo !== 'reta') specs.push(`${svc.tipo}`);
      if (svc.quantidade && svc.quantidade > 1) specs.push(`x${svc.quantidade}`);

      doc.fillColor('#555').fontSize(8).font('Helvetica').text(
        specs.length > 0 ? specs.join(' ') : '—',
        130, y
      );
      y += 12;
    });

    // ===== PÁGINA 2: DESENHOS =====
    doc.addPage();
    y = 40;

    doc.fillColor(INK).fontSize(12).font('Helvetica-Bold').text('INSTRUÇÕES VISUAIS', 40, y);
    y += 22;

    const vpieces = items.filter((it) => Number(it.largura) && Number(it.altura));
    vpieces.forEach((item, pidx) => {
      if (y > 680) {
        doc.addPage();
        y = 40;
      }

      doc.fillColor(INK).fontSize(10).font('Helvetica-Bold').text(`PEÇA ${pidx + 1}`, 40, y);
      y += 12;

      // Desenho simples à esquerda
      this.drawPiecePreview(doc, item, 40, y, 220, 110, INK);

      // Serviços à direita
      const pieceSvcs = itemServices(item);
      doc.fillColor(INK).fontSize(9).font('Helvetica-Bold').text('APLICAR:', 280, y);
      y += 12;

      let sy = y;
      if (pieceSvcs.length === 0) {
        doc.fillColor('#666').fontSize(8).font('Helvetica').text('Apenas corte', 290, sy);
      } else {
        pieceSvcs.forEach((svc, sidx) => {
          const label = SVC_LABEL[svc.serviceKey] || svc.serviceKey;
          const color = SVC_COLOR[svc.serviceKey] || '#666';

          doc.fillColor(color).fontSize(9).font('Helvetica-Bold').text(
            `${sidx + 1}. ${label}`,
            290, sy
          );
          sy += 11;

          const specs = [];
          if (svc.comprimento) specs.push(`${svc.comprimento}cm`);
          if (svc.altura) specs.push(`h${svc.altura}cm`);
          if (svc.tipo && svc.tipo !== 'reta') specs.push(`${svc.tipo}`);
          if (svc.quantidade && svc.quantidade > 1) specs.push(`x${svc.quantidade}`);

          if (specs.length > 0) {
            doc.fillColor('#555').fontSize(7).font('Helvetica').text(specs.join(' '), 300, sy);
            sy += 9;
          }
        });
      }

      y += 125;
      y += 10;
    });

    // ===== PÁGINA 3: CHECKLIST =====
    if (y > 680) {
      doc.addPage();
      y = 40;
    } else {
      y += 20;
    }

    doc.fillColor(INK).fontSize(12).font('Helvetica-Bold').text('CHECKLIST DE PRODUÇÃO', 40, y);
    y += 20;

    const checklist = [
      'Verificar medidas com cliente',
      'Cortar pedras conforme desenho',
      'Executar serviços técnicos',
      'Polir e acabar peças',
      'Inspeção de qualidade',
      'Preparar transporte',
      'Agendar entrega',
      'Confirmar com cliente',
    ];

    checklist.forEach((item) => {
      doc.fillColor('#333').fontSize(9).font('Helvetica').text(`[ ] ${item}`, 60, y);
      y += 14;
    });

    y += 12;
    doc.roundedRect(40, y, 515, 40, 8).fill(INK);
    doc.fillColor('#fff').fontSize(9).font('Helvetica-Bold').text(
      `${items.length} peça(s) | ${allServices.length} serviço(s)`,
      60, y + 10
    );
    doc.fillColor('#ccc').fontSize(8).font('Helvetica').text(
      `Gerado: ${new Date().toLocaleString('pt-BR')}`,
      60, y + 24
    );

    doc.end();
  }

}

module.exports = new QuoteController();
