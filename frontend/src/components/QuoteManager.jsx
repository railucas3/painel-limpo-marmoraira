import React, { useState, useEffect, Suspense, lazy } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { 
  Plus, Search, FileText, Calculator, 
  User, Mail, Phone, MapPin, 
  Layers, Ruler, CheckCircle2, Loader2,
  ChevronRight, ArrowLeft, Printer, Send,
  Trash2, Box, PencilRuler
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import TechnicalCanvas from './TechnicalCanvas';
// Carregado sob demanda: o three.js (~1.4MB) só entra quando o utilizador abre o 3D.
const Viewer3D = lazy(() => import('./Viewer3D'));
import TechnicalServices from './TechnicalServices';
import StoneLayoutComposer from './StoneLayoutComposer';
import QuoteFinalPreview from './QuoteFinalPreview';
import { effectivePrice, elementReferenceValue, serviceReferenceValue } from '../utils/pricing';
import { SERVICE_BLUEPRINT, createServiceInstance } from '../utils/services';

const createTechnicalServices = () => ({
  filete: { enabled: false, altura: 3, comprimento: 150, stone_id: '', price: '' },
  borda: { enabled: false, tipo: 'reta', comprimento: 0, stone_id: '', price: '' },
  frontao: { enabled: false, altura: 10, comprimento: 0, stone_id: '', price: '' },
  saia: { enabled: false, altura: 10, comprimento: 0, stone_id: '', price: '' },
  rodapia: { enabled: false, altura: 0, comprimento: 0, stone_id: '', price: '' },
  rebaixoItaliano: { enabled: false, comprimento: 0, stone_id: '', price: '' },
  furos: { enabled: false, quantidade: 0, tipo: 'torneira', stone_id: '', price: '' },
  recorteCanto: { enabled: false, quantidade: 0, stone_id: '', price: '' },
});

const createQuoteItem = (id) => ({
  id,
  stone_id: '',
  largura: '',
  altura: '',
  frontao_altura: 10,
  frontao_comprimento: '',
  saia_altura: 10,
  saia_comprimento: '',
  tira_americana: 0,
  borda_tipo: 'reta',
  borda_comprimento: '',
  canvasElements: [],
  serviceDrawings: [],
  technicalServices: createTechnicalServices(),
  services: [], // instâncias de serviços (filete, borda, frontão…) — múltiplas por tipo
});

export default function QuoteManager({ onSaved }) {
  const [step, setStep] = useState(1);
  const [stones, setStones] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentQuoteItemIndex, setCurrentQuoteItemIndex] = useState(0);
  // Guarda contra duplicar o orçamento: depois de salvar, mantemos o id; se nada
  // mudou, o botão apenas reabre a pré-visualização em vez de criar outro registo.
  const [savedQuoteId, setSavedQuoteId] = useState(null);
  const [viewMode, setViewMode] = useState('2d'); // '2d' (Konva) | '3d' (Three.js)

  const [clientData, setClientData] = useState({
    name: '',
    email: '',
    phone: '',
    address: ''
  });

  const [quoteItems, setQuoteItems] = useState([createQuoteItem(1)]);
  const [layoutPieces, setLayoutPieces] = useState([]);
  const [layoutConfirmed, setLayoutConfirmed] = useState(false);
  const [showFinalPreview, setShowFinalPreview] = useState(false);

  const [formData, setFormData] = useState({
    service_ids: [],
    discount: 0,
    payment_term: 'À vista'
  });

  useEffect(() => {
    loadInitialData();
  }, []);

  // Qualquer alteração nas peças/cliente/condições invalida o orçamento já salvo,
  // forçando um novo registo no próximo "Gerar".
  useEffect(() => {
    setSavedQuoteId(null);
  }, [quoteItems, clientData, formData]);

  async function loadInitialData() {
    try {
      const [stonesRes, servicesRes] = await Promise.all([
        api.get('/marmoraria/stones'),
        api.get('/marmoraria/services')
      ]);
      setStones(stonesRes.data.data);
      setServices(servicesRes.data.data);
    } catch (error) {
      toast.error('Erro ao carregar dados iniciais');
    } finally {
      setLoading(false);
    }
  }

  function addQuoteItem() {
    const newId = Math.max(...quoteItems.map(i => i.id), 0) + 1;
    setQuoteItems([...quoteItems, createQuoteItem(newId)]);
  }

  function updateQuoteItemTechnicalService(id, serviceKey, field, value) {
    setQuoteItems(quoteItems.map(item => {
      if (item.id !== id) return item;
      return {
        ...item,
        technicalServices: {
          ...item.technicalServices,
          [serviceKey]: {
            ...item.technicalServices[serviceKey],
            [field]: value
          }
        }
      };
    }));
    setLayoutConfirmed(false);
  }

  function removeQuoteItem(id) {
    if (quoteItems.length > 1) {
      setQuoteItems(quoteItems.filter(i => i.id !== id));
      setLayoutPieces(layoutPieces.filter(piece => piece.quoteItemId !== id));
      setLayoutConfirmed(false);
      if (currentQuoteItemIndex > 0 && id === quoteItems[currentQuoteItemIndex].id) {
        setCurrentQuoteItemIndex(prev => Math.max(0, prev - 1));
      }
    }
  }

  function updateQuoteItem(id, field, value) {
    setQuoteItems(quoteItems.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ));
    setLayoutConfirmed(false);
  }

  function updateQuoteItemElements(id, elements) {
    setQuoteItems(quoteItems.map(item => 
      item.id === id ? { ...item, canvasElements: elements } : item
    ));
    setLayoutConfirmed(false);
  }

  function updateQuoteItemServiceDrawings(id, serviceDrawings) {
    setQuoteItems(quoteItems.map(item =>
      item.id === id ? { ...item, serviceDrawings } : item
    ));
    setLayoutConfirmed(false);
  }

  // ── Serviços como INSTÂNCIAS (múltiplas por tipo) ──────────────────────────
  function addServiceInstance(serviceKey) {
    setQuoteItems((items) => items.map((item, idx) => {
      if (idx !== currentQuoteItemIndex) return item;
      const list = item.services || [];
      const inst = createServiceInstance(serviceKey, item.stone_id, list.length);
      return { ...item, services: [...list, inst] };
    }));
    setLayoutConfirmed(false);
  }

  function updateServiceInstance(serviceId, patch) {
    setQuoteItems((items) => items.map((item, idx) => {
      if (idx !== currentQuoteItemIndex) return item;
      return { ...item, services: (item.services || []).map((s) => (s.id === serviceId ? { ...s, ...patch } : s)) };
    }));
    setLayoutConfirmed(false);
  }

  function removeServiceInstance(serviceId) {
    setQuoteItems((items) => items.map((item, idx) => {
      if (idx !== currentQuoteItemIndex) return item;
      return { ...item, services: (item.services || []).filter((s) => s.id !== serviceId) };
    }));
    setLayoutConfirmed(false);
  }

  function ensureTechnicalServiceDrawing(id, serviceKey) {
    setQuoteItems(quoteItems.map(item => {
      if (item.id !== id) return item;
      if (item.serviceDrawings?.some(drawing => drawing.serviceKey === serviceKey)) {
        return item;
      }
      const nextDrawing = {
        id: `svc-${serviceKey}-${Date.now()}-${Math.round(Math.random() * 1000)}`,
        serviceKey,
        x: 40,
        y: 40,
        rotation: 0,
        visible: true,
        locked: false,
        zIndex: (item.canvasElements?.length || 0) + (item.serviceDrawings?.length || 0) + 1,
      };
      return {
        ...item,
        serviceDrawings: [...(item.serviceDrawings || []), nextDrawing],
      };
    }));
    setLayoutConfirmed(false);
  }

  function removeTechnicalServiceDrawing(id, serviceKey) {
    setQuoteItems(quoteItems.map(item => {
      if (item.id !== id) return item;
      return {
        ...item,
        serviceDrawings: (item.serviceDrawings || []).filter(drawing => drawing.serviceKey !== serviceKey),
      };
    }));
    setLayoutConfirmed(false);
  }

  function syncPiecesToLayout() {
    setLayoutPieces((previous) => {
      const previousMap = new Map(previous.map(piece => [piece.quoteItemId, piece]));
      return quoteItems.map((item, index) => ({
        quoteItemId: item.id,
        x: previousMap.get(item.id)?.x ?? (60 + index * 320),
        y: previousMap.get(item.id)?.y ?? 80,
        rotation: previousMap.get(item.id)?.rotation ?? 0,
        arranged: previousMap.get(item.id)?.arranged ?? false,
      }));
    });
    setLayoutConfirmed(false);
  }

  function confirmLayout() {
    setLayoutConfirmed(true);
    toast.success('Layout final das pedras confirmado');
  }

  function handleAddElement(element) {
    const currentItem = quoteItems[currentQuoteItemIndex];
    const newElements = [
      ...currentItem.canvasElements,
      {
        ...element,
        stone_id: element.stone_id ?? currentItem.stone_id ?? '',
        price: element.price ?? '',
        desnivelCm: element.desnivelCm ?? (element.type === 'areaMolhada' || element.type === 'areaSeca' ? 4 : 0),
      },
    ];
    updateQuoteItemElements(currentItem.id, newElements);
  }

  const formatNumber = (value) => {
    const numericValue = Number(value || 0);
    return Number.isInteger(numericValue) ? `${numericValue}` : numericValue.toFixed(2).replace('.', ',');
  };

  const formatMeasure = (value, unit = 'cm') => `${formatNumber(value)} ${unit}`;
  const formatCurrency = (value) => `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

  const getStoneNameById = (stoneId) => {
    if (!stoneId) return 'Sem pedra vinculada';
    return stones.find((stone) => `${stone.id}` === `${stoneId}`)?.name || 'Pedra não encontrada';
  };

  const getStonePrice = (stoneId) => Number(stones.find((stone) => `${stone.id}` === `${stoneId}`)?.price || 0);
  // Valor cobrado de um serviço: manual se preenchido, senão a referência calculada.
  const svcValor = (key, svc) => formatCurrency(effectivePrice(svc.price, serviceReferenceValue(key, svc, getStonePrice(svc.stone_id))));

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

  const getElementSecondMeasureLabel = (type) => {
    switch (type) {
      case 'cuba':
      case 'cooktop':
        return 'Profundidade';
      default:
        return 'Altura';
    }
  };

  const getEnabledTechnicalServices = (item) => {
    if (!item?.technicalServices) return [];

    const ts = item.technicalServices;
    const rows = [];

    if (ts.filete?.enabled) {
      rows.push({
        label: 'Filete',
        details: [
          `Altura: ${formatMeasure(ts.filete.altura)}`,
          `Comprimento: ${formatMeasure(ts.filete.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.filete.stone_id)}`,
          `Valor: ${svcValor('filete', ts.filete)}`,
        ],
      });
    }

    if (ts.borda?.enabled) {
      rows.push({
        label: 'Borda',
        details: [
          `Tipo: ${ts.borda.tipo || 'reta'}`,
          `Comprimento: ${formatMeasure(ts.borda.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.borda.stone_id)}`,
          `Valor: ${svcValor('borda', ts.borda)}`,
        ],
      });
    }

    if (ts.frontao?.enabled) {
      rows.push({
        label: 'Frontão',
        details: [
          `Altura: ${formatMeasure(ts.frontao.altura)}`,
          `Comprimento: ${formatMeasure(ts.frontao.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.frontao.stone_id)}`,
          `Valor: ${svcValor('frontao', ts.frontao)}`,
        ],
      });
    }

    if (ts.saia?.enabled) {
      rows.push({
        label: 'Saia',
        details: [
          `Altura: ${formatMeasure(ts.saia.altura)}`,
          `Comprimento: ${formatMeasure(ts.saia.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.saia.stone_id)}`,
          `Valor: ${svcValor('saia', ts.saia)}`,
        ],
      });
    }

    if (ts.rodapia?.enabled) {
      rows.push({
        label: 'Rodapé',
        details: [
          `Altura: ${formatMeasure(ts.rodapia.altura)}`,
          `Comprimento: ${formatMeasure(ts.rodapia.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.rodapia.stone_id)}`,
          `Valor: ${svcValor('rodapia', ts.rodapia)}`,
        ],
      });
    }

    if (ts.rebaixoItaliano?.enabled) {
      rows.push({
        label: 'Rebaixo Italiano',
        details: [
          `Comprimento: ${formatMeasure(ts.rebaixoItaliano.comprimento)}`,
          `Pedra: ${getStoneNameById(ts.rebaixoItaliano.stone_id)}`,
          `Valor: ${svcValor('rebaixoItaliano', ts.rebaixoItaliano)}`,
        ],
      });
    }

    if (ts.furos?.enabled) {
      rows.push({
        label: 'Furos',
        details: [
          `Quantidade: ${formatNumber(ts.furos.quantidade)}`,
          `Tipo: ${ts.furos.tipo || 'torneira'}`,
          `Valor: ${svcValor('furos', ts.furos)}`,
        ],
      });
    }

    if (ts.recorteCanto?.enabled) {
      rows.push({
        label: 'Recorte de Canto',
        details: [
          `Quantidade: ${formatNumber(ts.recorteCanto.quantidade)}`,
          `Valor: ${svcValor('recorteCanto', ts.recorteCanto)}`,
        ],
      });
    }

    // Novo modelo: uma linha por instância de serviço.
    (item?.services || []).forEach((svc) => {
      const bp = SERVICE_BLUEPRINT[svc.serviceKey] || { label: 'Serviço', fields: [] };
      const details = [];
      if (svc.serviceKey === 'borda') details.push(`Tipo: ${svc.tipo || 'reta'}`);
      if (bp.fields.includes('altura')) details.push(`Altura: ${formatMeasure(svc.altura)}`);
      if (bp.fields.includes('comprimento')) details.push(`Comprimento: ${formatMeasure(svc.comprimento)}`);
      if (bp.fields.includes('quantidade')) details.push(`Quantidade: ${formatNumber(svc.quantidade)}`);
      if (svc.serviceKey === 'furos') details.push(`Tipo: ${svc.tipo || 'torneira'}`);
      details.push(`Pedra: ${getStoneNameById(svc.stone_id)}`);
      details.push(`Valor: ${svcValor(svc.serviceKey, svc)}`);
      rows.push({ label: bp.label, details });
    });

    return rows;
  };

  const calculateTotals = () => {
    let totalArea = 0;
    let totalStone = 0;
    let totalTechnicalServices = 0;

    const stonePrice = (stoneId) => Number(stones.find((s) => `${s.id}` === `${stoneId}`)?.price || 0);

    quoteItems.forEach(item => {
      const stone = stones.find(s => `${s.id}` === `${item.stone_id}`);
      const area = (parseFloat(item.largura || 0) * parseFloat(item.altura || 0)) / 10000;
      totalArea += area;
      if (stone) {
        totalStone += (parseFloat(stone.price) || 0) * area;
      }

      // Valor manual quando preenchido; senão o valor de referência (mesma regra do backend).
      Object.entries(item.technicalServices || {}).forEach(([serviceKey, service]) => {
        if (service?.enabled) {
          const reference = serviceReferenceValue(serviceKey, service, stonePrice(service.stone_id));
          totalTechnicalServices += effectivePrice(service.price, reference);
        }
      });

      // Instâncias de serviço (novo modelo): cada uma com pedra/medidas/valor próprios.
      (item.services || []).forEach((svc) => {
        const reference = serviceReferenceValue(svc.serviceKey, svc, stonePrice(svc.stone_id));
        totalTechnicalServices += effectivePrice(svc.price, reference);
      });

      (item.canvasElements || []).forEach((element) => {
        const reference = elementReferenceValue(element, stonePrice(element.stone_id || item.stone_id));
        totalTechnicalServices += effectivePrice(element.price, reference);
      });
    });
    
    const selectedServices = services.filter(s => formData.service_ids.includes(s.id));
    const additionalServicesTotal = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);

    const subtotal = totalStone + totalTechnicalServices + additionalServicesTotal;
    const total = subtotal - (parseFloat(formData.discount) || 0);

    return { totalArea, totalStone, totalTechnicalServices, additionalServicesTotal, subtotal, total };
  };

  async function handleSubmit() {
    // Já salvo e sem alterações: não duplica — apenas reabre a pré-visualização.
    if (savedQuoteId) {
      setShowFinalPreview(true);
      return;
    }
    try {
      if (!clientData.name?.trim()) {
        toast.error('Informe o nome do cliente');
        return;
      }
      if (quoteItems.length > 1 && (!layoutPieces.length || !layoutConfirmed)) {
        toast.error('Confirme o layout final com todas as pedras antes de gerar o orçamento');
        return;
      }

      setLoading(true);
      const dataToSend = {
        client: clientData.name,
        client_email: clientData.email,
        client_phone: clientData.phone,
        client_address: clientData.address,
        items: quoteItems,
        layoutPieces,
        layoutConfirmed,
        service_ids: formData.service_ids,
        discount: formData.discount,
        payment_term: formData.payment_term
      };
      const res = await api.post('/marmoraria/quotes', dataToSend);
      setSavedQuoteId(res.data?.data?.id || 'saved');
      toast.success('Orçamento gerado com sucesso!');
      setShowFinalPreview(true);
    } catch (error) {
      toast.error('Erro ao salvar orçamento');
    } finally {
      setLoading(false);
    }
  }

  const totals = calculateTotals();
  const selectedExtraServices = services.filter(service => formData.service_ids.includes(service.id));

  const renderMeasureBoard = () => (
    <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Quadro de Medidas e Serviços</h3>
          <p className="text-sm text-muted-foreground">
            Todas as medidas ficam aqui, separadas do desenho técnico.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-md bg-surface-muted text-muted-foreground text-xs font-semibold uppercase tracking-widest">
          {quoteItems.length} peça{quoteItems.length > 1 ? 's' : ''}
        </div>
      </div>

      <div className="space-y-4">
        {quoteItems.map((item, index) => {
          const stone = stones.find(s => s.id === item.stone_id);
          const technicalRows = getEnabledTechnicalServices(item);

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-5 space-y-4 ${
                currentQuoteItemIndex === index
                  ? 'border-accent/40 bg-accent/5'
                  : 'border-border bg-surface-muted'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold">Peça {index + 1}</h4>
                  <p className="text-xs text-muted-foreground">
                    {stone ? stone.name : 'Material não selecionado'}
                  </p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Pedra e recortes
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-card border border-border p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Pedra Principal (chapa)</p>
                  <div className="space-y-1 text-sm text-foreground/80">
                    <p>Material: {stone ? stone.name : '—'}</p>
                    <p>Largura: {formatMeasure(item.largura)}</p>
                    <p>Altura: {formatMeasure(item.altura)}</p>
                    <p className="text-xs text-muted-foreground pt-1">Acabamentos (frontão, saia, tira, borda…) aparecem em Serviços Técnicos.</p>
                  </div>
                </div>

                <div className="rounded-xl bg-card border border-border p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Elementos do Desenho</p>
                  {item.canvasElements?.length ? (
                    <div className="space-y-2">
                      {item.canvasElements.map((element) => (
                        <div key={element.id} className="rounded-lg bg-surface-muted border border-border p-3">
                          <p className="text-sm font-semibold text-foreground">{getElementLabel(element.type)}</p>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                            <span className="text-xs text-muted-foreground">
                              Largura: {formatMeasure(element.widthCm)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {getElementSecondMeasureLabel(element.type)}: {formatMeasure(element.heightCm)}
                            </span>
                            {(element.type === 'areaMolhada' || element.type === 'areaSeca') && (
                              <span className="text-xs text-muted-foreground">
                                Desnível: {formatMeasure(element.desnivelCm)}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              Pedra: {getStoneNameById(element.stone_id)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              Valor: {formatCurrency(effectivePrice(element.price, elementReferenceValue(element, getStonePrice(element.stone_id || item.stone_id))))}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum elemento técnico adicionado.</p>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-card border border-border p-4">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Serviços Técnicos</p>
                {technicalRows.length ? (
                  <div className="space-y-2">
                    {technicalRows.map((row) => (
                      <div key={row.label} className="rounded-lg bg-surface-muted border border-border p-3">
                        <p className="text-sm font-semibold text-foreground">{row.label}</p>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                          {row.details.map((detail) => (
                            <span key={detail} className="text-xs text-muted-foreground">
                              {detail}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhum serviço técnico ativo nesta peça.</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-surface-muted p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h4 className="text-base font-bold">Serviços Extras</h4>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Seleção geral do orçamento
          </span>
        </div>

        {selectedExtraServices.length ? (
          <div className="space-y-2">
            {selectedExtraServices.map((service) => (
              <div key={service.id} className="rounded-lg bg-card border border-border p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{service.name}</p>
                  <p className="text-xs text-muted-foreground">Serviço extra selecionado</p>
                </div>
                <span className="text-sm font-bold text-accent">
                  R$ {parseFloat(service.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum serviço extra selecionado.</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Novo Orçamento</h1>
          <p className="text-muted-foreground">Siga os passos para gerar uma proposta profissional.</p>
        </div>
        <div className="flex gap-2">
          {[1, 2, 3].map(i => (
            <div 
              key={i} 
              className={`w-10 h-2 rounded-full transition-all duration-300 ${step >= i ? 'bg-accent' : 'bg-border'}`}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Area */}
        <div className="lg:col-span-2 space-y-6">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div 
                key="step1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-card p-8 rounded-2xl border border-border shadow-sm space-y-6"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-accent/10 text-accent rounded-xl"><User size={20}/></div>
                  <h3 className="text-xl font-bold">Dados do Cliente</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Nome Completo</label>
                    <input 
                      type="text"
                      value={clientData.name}
                      onChange={e => setClientData({...clientData, name: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none transition-all font-medium"
                      placeholder="Nome do cliente"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">E-mail</label>
                    <input 
                      type="email"
                      value={clientData.email}
                      onChange={e => setClientData({...clientData, email: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none transition-all font-medium"
                      placeholder="email@exemplo.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Telefone / WhatsApp</label>
                    <input 
                      type="text"
                      value={clientData.phone}
                      onChange={e => setClientData({...clientData, phone: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none transition-all font-medium"
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Endereço de Entrega</label>
                    <input 
                      type="text"
                      value={clientData.address}
                      onChange={e => setClientData({...clientData, address: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none transition-all font-medium"
                      placeholder="Rua, número, bairro..."
                    />
                  </div>
                </div>
                <button 
                  onClick={() => setStep(2)}
                  disabled={!clientData.name}
                  className="w-full py-4 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  Continuar para Medidas <ChevronRight size={20}/>
                </button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div 
                key="step2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-card p-8 rounded-2xl border border-border shadow-sm space-y-6"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-accent/10 text-accent rounded-xl"><Ruler size={20}/></div>
                    <h3 className="text-xl font-bold">Peças do Orçamento</h3>
                  </div>
                  <button 
                    onClick={addQuoteItem}
                    className="flex items-center gap-2 px-4 py-2 bg-accent/10 text-accent font-semibold rounded-md hover:bg-accent/20 transition-all"
                  >
                    <Plus size={18}/> Adicionar Peça
                  </button>
                </div>

                {/* Quote Items Tabs */}
                <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                  {quoteItems.map((item, index) => (
                    <button
                      key={item.id}
                      onClick={() => setCurrentQuoteItemIndex(index)}
                      className={`px-4 py-2 rounded-md font-semibold transition-all whitespace-nowrap ${
                        currentQuoteItemIndex === index
                          ? 'bg-accent text-accent-foreground'
                          : 'bg-surface-muted text-muted-foreground hover:bg-surface-muted'
                      }`}
                    >
                      Peça {index + 1}
                    </button>
                  ))}
                </div>

                {/* Current Quote Item Form */}
                <div className="space-y-6">
                  <div className="p-6 bg-surface-muted rounded-2xl border border-border">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="font-bold">Peça {currentQuoteItemIndex + 1}</h4>
                      <button
                        onClick={() => removeQuoteItem(quoteItems[currentQuoteItemIndex].id)}
                        disabled={quoteItems.length === 1}
                        className="p-2 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30"
                      >
                        <Trash2 size={18}/>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Material</label>
                        <select 
                          value={quoteItems[currentQuoteItemIndex].stone_id}
                          onChange={e => updateQuoteItem(quoteItems[currentQuoteItemIndex].id, 'stone_id', e.target.value)}
                          className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none font-medium text-sm"
                        >
                          <option value="">Escolha...</option>
                          {stones.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Largura (cm)</label>
                          <input 
                            type="number"
                            value={quoteItems[currentQuoteItemIndex].largura}
                            onChange={e => updateQuoteItem(quoteItems[currentQuoteItemIndex].id, 'largura', e.target.value)}
                            className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg outline-none font-medium text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Altura (cm)</label>
                          <input 
                            type="number"
                            value={quoteItems[currentQuoteItemIndex].altura}
                            onChange={e => updateQuoteItem(quoteItems[currentQuoteItemIndex].id, 'altura', e.target.value)}
                            className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg outline-none font-medium text-sm"
                          />
                        </div>
                      </div>

                      <div className="md:col-span-2 rounded-lg border border-dashed border-border bg-surface/50 px-4 py-3 text-xs text-muted-foreground">
                        Aqui ficam apenas a <strong>pedra e as medidas da chapa</strong>. Frontão, saia, tira, borda boleada e demais acabamentos são adicionados (e podem repetir) na seção <strong>Serviços Técnicos</strong>, abaixo do desenho.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Technical Canvas and Services */}
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Visualização Técnica</label>
                        <div className="flex rounded-lg bg-surface-muted p-1">
                          <button
                            type="button"
                            onClick={() => setViewMode('2d')}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${viewMode === '2d' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                          >
                            <PencilRuler size={14} /> 2D
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('3d')}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${viewMode === '3d' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                          >
                            <Box size={14} /> 3D
                          </button>
                        </div>
                      </div>
                      {viewMode === '2d' ? (
                        <TechnicalCanvas
                          widthCm={parseFloat(quoteItems[currentQuoteItemIndex].largura) || 0}
                          heightCm={parseFloat(quoteItems[currentQuoteItemIndex].altura) || 0}
                          elements={quoteItems[currentQuoteItemIndex].canvasElements}
                          services={quoteItems[currentQuoteItemIndex].services}
                          stones={stones}
                          defaultStoneId={quoteItems[currentQuoteItemIndex].stone_id}
                          setElements={(elements) => updateQuoteItemElements(quoteItems[currentQuoteItemIndex].id, elements)}
                          onUpdateService={(serviceId, patch) => updateServiceInstance(serviceId, patch)}
                          onRemoveService={(serviceId) => removeServiceInstance(serviceId)}
                          onUpdate={(elements) => updateQuoteItemElements(quoteItems[currentQuoteItemIndex].id, elements)}
                        />
                      ) : (
                        <Suspense fallback={<div className="flex h-[480px] items-center justify-center rounded-xl border border-border bg-surface-muted"><Loader2 className="animate-spin text-muted-foreground" size={32} /></div>}>
                          <Viewer3D item={quoteItems[currentQuoteItemIndex]} stones={stones} />
                        </Suspense>
                      )}
                    </div>
                  </div>
                  
                  <TechnicalServices
                    onAddElement={handleAddElement}
                    currentItem={quoteItems[currentQuoteItemIndex]}
                    stones={stones}
                    onAddService={(serviceKey) => addServiceInstance(serviceKey)}
                    onUpdateService={(serviceId, patch) => updateServiceInstance(serviceId, patch)}
                    onRemoveService={(serviceId) => removeServiceInstance(serviceId)}
                  />
                </div>

                {renderMeasureBoard()}

                <div className="flex gap-4">
                  <button 
                    onClick={() => setStep(1)}
                    className="flex-1 py-4 border border-border bg-surface text-foreground font-semibold rounded-md hover:bg-surface-muted transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft size={20}/> Voltar
                  </button>
                  <button 
                    onClick={() => setStep(3)}
                    disabled={quoteItems.some(i => !i.stone_id || !i.largura || !i.altura)}
                    className="flex-[2] py-4 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    Serviços e Finalização <ChevronRight size={20}/>
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div 
                key="step3"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-card p-8 rounded-2xl border border-border shadow-sm space-y-6"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-accent/10 text-accent rounded-xl"><Layers size={20}/></div>
                  <h3 className="text-xl font-bold">Serviços Adicionais</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {services.map(service => (
                    <button
                      key={service.id}
                      onClick={() => {
                        const ids = formData.service_ids.includes(service.id)
                          ? formData.service_ids.filter(id => id !== service.id)
                          : [...formData.service_ids, service.id];
                        setFormData({...formData, service_ids: ids});
                      }}
                      className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                        formData.service_ids.includes(service.id)
                          ? 'border-accent bg-accent/5'
                          : 'border-border bg-surface-muted hover:border-accent/40'
                      }`}
                    >
                      <div className="text-left">
                        <p className="font-semibold text-sm">{service.name}</p>
                        <p className="text-xs font-semibold text-accent">R$ {parseFloat(service.price).toFixed(2)}</p>
                      </div>
                      {formData.service_ids.includes(service.id) && <CheckCircle2 size={18} className="text-accent" />}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Desconto Especial (R$)</label>
                    <input 
                      type="number"
                      value={formData.discount}
                      onChange={e => setFormData({...formData, discount: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg outline-none font-medium text-destructive"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest ml-1">Condição de Pagamento</label>
                    <select 
                      value={formData.payment_term}
                      onChange={e => setFormData({...formData, payment_term: e.target.value})}
                      className="w-full px-4 py-3 bg-surface-muted border border-border rounded-lg outline-none font-medium"
                    >
                      <option>À vista</option>
                      <option>50% Entrada + 50% Entrega</option>
                      <option>3x sem juros</option>
                      <option>10x no cartão</option>
                    </select>
                  </div>
                </div>

                <StoneLayoutComposer
                  quoteItems={quoteItems}
                  layoutPieces={layoutPieces}
                  onChange={(pieces) => {
                    setLayoutPieces(pieces);
                    setLayoutConfirmed(false);
                  }}
                  onSyncPieces={syncPiecesToLayout}
                  onConfirmLayout={confirmLayout}
                  layoutConfirmed={layoutConfirmed}
                />

                {renderMeasureBoard()}

                <div className="flex gap-4">
                  <button 
                    onClick={() => setStep(2)}
                    className="flex-1 py-4 border border-border bg-surface text-foreground font-semibold rounded-md hover:bg-surface-muted transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft size={20}/> Voltar
                  </button>
                  <button 
                    onClick={handleSubmit}
                    disabled={loading || (quoteItems.length > 1 && (!layoutPieces.length || !layoutConfirmed))}
                    className="flex-[2] py-4 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    {loading ? <Loader2 className="animate-spin" size={20}/> : <><FileText size={20}/> Gerar Orçamento Final</>}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Summary Area */}
        <div className="space-y-6">
          <div className="bg-foreground text-background p-8 rounded-2xl shadow-xl sticky top-8">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Calculator size={20} className="text-accent" /> Resumo da Proposta
            </h3>
            
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-sm">
                <span className="text-background/60 font-semibold uppercase tracking-widest text-[10px]">Peças</span>
                <span className="font-bold">{quoteItems.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-background/60 font-semibold uppercase tracking-widest text-[10px]">Área Total</span>
                <span className="font-bold">{totals.totalArea.toFixed(4)} m²</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-background/60 font-semibold uppercase tracking-widest text-[10px]">Total Pedra</span>
                <span className="font-bold">R$ {totals.totalStone.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-background/60 font-semibold uppercase tracking-widest text-[10px]">Serviços Técnicos</span>
                <span className="font-bold">R$ {totals.totalTechnicalServices.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-background/60 font-semibold uppercase tracking-widest text-[10px]">Serviços Extras</span>
                <span className="font-bold">R$ {totals.additionalServicesTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              {parseFloat(formData.discount) > 0 && (
                <div className="flex justify-between text-sm text-destructive">
                  <span className="font-semibold uppercase tracking-widest text-[10px]">Desconto</span>
                  <span className="font-bold">- R$ {parseFloat(formData.discount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-background/15">
              <p className="text-[10px] font-semibold text-background/60 uppercase tracking-[0.2em] mb-1">Valor Total</p>
              <p className="text-4xl font-bold text-accent tracking-tight">
                R$ {totals.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="mt-8 flex gap-2">
              <button onClick={() => setShowFinalPreview(true)} className="flex-1 p-3 bg-background/10 hover:bg-background/20 rounded-md transition-all flex items-center justify-center text-background/70" title="Pré-visualizar / Imprimir">
                <Printer size={18} />
              </button>
              <button onClick={() => setShowFinalPreview(true)} className="flex-1 p-3 bg-background/10 hover:bg-background/20 rounded-md transition-all flex items-center justify-center text-background/70" title="Pré-visualizar e baixar PDF">
                <Send size={18} />
              </button>
            </div>
          </div>

          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-4 ml-1">Status do Sistema</h4>
            <div className="flex items-center gap-3 p-3 bg-success/10 text-success rounded-xl">
              <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
              <span className="text-xs font-bold uppercase">Backend Online</span>
            </div>
          </div>
        </div>
      </div>

      <QuoteFinalPreview
        open={showFinalPreview}
        onClose={() => {
          setShowFinalPreview(false);
          if (savedQuoteId) onSaved?.();
        }}
        clientData={clientData}
        quoteItems={quoteItems}
        layoutPieces={layoutPieces}
        totals={totals}
        formData={formData}
        selectedExtraServices={selectedExtraServices}
        stones={stones}
      />
    </div>
  );
}
