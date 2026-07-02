import React, { useState, Suspense, lazy } from 'react';
import { Download, Printer, X } from 'lucide-react';
import StonePieceFigure from './StonePieceFigure';
import StoneLayoutComposer from './StoneLayoutComposer';
import api from '../services/api';
import { effectivePrice, elementReferenceValue, serviceReferenceValue } from '../utils/pricing';
import { migrateServices, serviceLabel } from '../utils/services';

// Carregado sob demanda só para capturar a imagem 3D que vai para o PDF.
const Viewer3D = lazy(() => import('./Viewer3D'));

// Uma falha de WebGL na captura não pode derrubar a pré-visualização.
class SilentBoundary extends React.Component {
  constructor(props) { super(props); this.state = { dead: false }; }
  static getDerivedStateFromError() { return { dead: true }; }
  componentDidCatch() { /* silencioso */ }
  render() { return this.state.dead ? null : this.props.children; }
}

const formatCurrency = (value) => `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
const formatMeasure = (value) => `${Number(value || 0)} cm`;

function getElementLabel(type) {
  switch (type) {
    case 'cuba': return 'Cuba';
    case 'cooktop': return 'Cooktop';
    case 'areaMolhada': return 'Área Molhada';
    case 'areaSeca': return 'Área Seca';
    default: return 'Elemento';
  }
}

export default function QuoteFinalPreview({
  open, onClose, clientData, quoteItems, layoutPieces, totals, formData, selectedExtraServices, stones,
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadingMarmista, setDownloadingMarmista] = useState(false);
  const [view3dImg, setView3dImg] = useState({}); // { [itemId]: dataURL PNG }
  if (!open) return null;

  // Primeira peça com medidas → usada para o render 3D embutido no PDF.
  const firstPiece = (quoteItems || []).find((it) => Number(it.largura) && Number(it.altura));

  const getStoneName = (stoneId) => stones.find((stone) => `${stone.id}` === `${stoneId}`)?.name || 'Sem pedra vinculada';
  const stonePrice = (stoneId) => Number(stones.find((s) => `${s.id}` === `${stoneId}`)?.price || 0);

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const response = await api.post(
        '/marmoraria/quotes/render-pdf',
        {
          client: clientData.name,
          client_email: clientData.email,
          client_phone: clientData.phone,
          client_address: clientData.address,
          items: quoteItems,
          layoutPieces,
          totals,
          service_ids: selectedExtraServices.map((service) => service.id),
          discount: formData.discount,
          payment_term: formData.payment_term,
          viewer3d: view3dImg,
        },
        { responseType: 'blob' },
      );

      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `orcamento-${Date.now()}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadPdfMarmista = async () => {
    try {
      setDownloadingMarmista(true);
      const response = await api.post(
        '/marmoraria/quotes/render-pdf-marmista',
        {
          client: clientData.name,
          client_email: clientData.email,
          client_phone: clientData.phone,
          client_address: clientData.address,
          items: quoteItems,
          layoutPieces,
          totals,
          notes: formData.notes || '',
          service_ids: selectedExtraServices.map((service) => service.id),
          viewer3d: view3dImg,
        },
        { responseType: 'blob' },
      );

      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `producao-${Date.now()}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } finally {
      setDownloadingMarmista(false);
    }
  };

  const metric = 'rounded-xl border border-border bg-surface p-5 shadow-sm';

  return (
    <>
      {firstPiece && (
        <div aria-hidden className="print:hidden" style={{ position: 'fixed', left: -10000, top: 0, width: 460, height: 320, pointerEvents: 'none' }}>
          <SilentBoundary>
            <Suspense fallback={null}>
              <Viewer3D item={firstPiece} stones={stones} onCapture={(d) => { if (d) setView3dImg((m) => ({ ...m, [firstPiece.id]: d })); }} />
            </Suspense>
          </SilentBoundary>
        </div>
      )}
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-foreground/50 p-4 sm:p-6 backdrop-blur-sm print:bg-white print:p-0">
      <div className="mx-auto max-w-7xl rounded-2xl bg-card shadow-2xl border border-border print:max-w-none print:rounded-none print:shadow-none print:border-0">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card/95 px-6 sm:px-8 py-5 backdrop-blur print:hidden">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Orçamento Final</h2>
            <p className="text-sm text-muted-foreground">Apresentação com desenho técnico individual e layout consolidado.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50"
              title="Baixar PDF para o cliente"
            >
              <Download size={16} /> {downloading ? 'Baixando…' : 'PDF Cliente'}
            </button>
            <button
              onClick={handleDownloadPdfMarmista}
              disabled={downloadingMarmista}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent/90 disabled:opacity-50"
              title="Baixar instruções de produção para o marmorista"
            >
              <Download size={16} /> {downloadingMarmista ? 'Baixando…' : 'PDF Marmorista'}
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold transition-all hover:bg-surface-muted"
            >
              <Printer size={16} /> Imprimir
            </button>
            <button onClick={onClose} className="rounded-md bg-surface-muted p-2 text-muted-foreground transition-all hover:text-foreground">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="space-y-8 px-6 sm:px-8 py-8 print:px-6">
          {/* Hero + cliente */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl bg-foreground p-8 text-background">
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-accent">Proposta Técnica</p>
              <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight">Orçamento Completo de Marmoraria</h1>
              <p className="mt-4 max-w-3xl text-sm leading-6 text-background/80">
                Documento final com detalhamento técnico, composição visual das pedras, serviços aplicados e valores consolidados.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-muted p-6">
              <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">Cliente</h3>
              <div className="mt-4 space-y-2">
                <p className="text-xl font-bold">{clientData.name || 'Cliente não informado'}</p>
                <p className="text-sm text-muted-foreground">{clientData.email || 'Sem e-mail'}</p>
                <p className="text-sm text-muted-foreground">{clientData.phone || 'Sem telefone'}</p>
                <p className="text-sm text-muted-foreground">{clientData.address || 'Sem endereço'}</p>
              </div>
            </div>
          </section>

          {/* Métricas */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className={metric}>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Peças</p>
              <p className="mt-3 text-2xl sm:text-3xl font-bold">{quoteItems.length}</p>
            </div>
            <div className={metric}>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Área Total</p>
              <p className="mt-3 text-2xl sm:text-3xl font-bold">{Number(totals.totalArea || 0).toFixed(4)} m²</p>
            </div>
            <div className={metric}>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Serviços Técnicos</p>
              <p className="mt-3 text-2xl sm:text-3xl font-bold">{formatCurrency(totals.totalTechnicalServices)}</p>
            </div>
            <div className="rounded-xl border border-accent/30 bg-accent/10 p-5 shadow-sm">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">Valor Final</p>
              <p className="mt-3 text-2xl sm:text-3xl font-bold text-accent">{formatCurrency(totals.total)}</p>
            </div>
          </section>

          {/* Resumo financeiro */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h3 className="text-lg font-bold">Resumo Financeiro</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                ['Pedras', formatCurrency(totals.totalStone)],
                ['Serviços Técnicos', formatCurrency(totals.totalTechnicalServices)],
                ['Serviços Extras', formatCurrency(totals.additionalServicesTotal)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-surface-muted p-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</p>
                  <p className="mt-2 text-xl font-bold">{value}</p>
                </div>
              ))}
              <div className="rounded-xl bg-surface-muted p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Pagamento</p>
                <p className="mt-2 text-base font-bold">{formData.payment_term}</p>
                <p className="mt-1 text-xs font-semibold text-destructive">Desconto: {formatCurrency(formData.discount)}</p>
              </div>
            </div>
          </section>

          {/* Desenhos individuais */}
          <section className="space-y-6">
            <div>
              <h3 className="text-lg font-bold">Desenhos Individuais das Pedras</h3>
              <p className="text-sm text-muted-foreground">Cada peça do orçamento com seus elementos internos e serviços técnicos vinculados.</p>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {quoteItems.map((item, index) => (
                <div key={item.id} className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="text-lg font-bold">Peça {index + 1}</h4>
                      <p className="text-sm text-muted-foreground">
                        {getStoneName(item.stone_id)} • {formatMeasure(item.largura)} x {formatMeasure(item.altura)}
                      </p>
                    </div>
                    <div className="rounded-md bg-surface-muted px-3 py-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      Vista técnica
                    </div>
                  </div>

                  <StonePieceFigure item={item} width={420} />

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-surface-muted p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Elementos</p>
                      <div className="mt-3 space-y-2">
                        {(item.canvasElements || []).length ? (
                          item.canvasElements.map((element) => (
                            <div key={element.id} className="rounded-lg border border-border bg-card p-3">
                              <p className="text-sm font-semibold">{getElementLabel(element.type)}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{formatMeasure(element.widthCm)} x {formatMeasure(element.heightCm)}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Valor: {formatCurrency(effectivePrice(element.price, elementReferenceValue(element, stonePrice(element.stone_id || item.stone_id))))}
                              </p>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">Sem elementos vinculados.</p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-surface-muted p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Serviços Técnicos</p>
                      <div className="mt-3 space-y-2">
                        {migrateServices(item).length ? (
                          migrateServices(item).map((svc) => (
                              <div key={svc.id} className="rounded-lg border border-border bg-card p-3">
                                <p className="text-sm font-semibold">{serviceLabel(svc.serviceKey)}</p>
                                <p className="mt-1 text-xs text-muted-foreground">Pedra: {getStoneName(svc.stone_id)}</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Valor: {formatCurrency(effectivePrice(svc.price, serviceReferenceValue(svc.serviceKey, svc, stonePrice(svc.stone_id))))}
                                </p>
                              </div>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">Sem serviços técnicos ativos.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {quoteItems.length > 1 && (
            <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <div>
                <h3 className="text-lg font-bold">Desenho Consolidado do Projeto</h3>
                <p className="text-sm text-muted-foreground">Visual único com todas as pedras posicionadas conforme o layout final montado por você.</p>
              </div>
              <StoneLayoutComposer quoteItems={quoteItems} layoutPieces={layoutPieces} layoutConfirmed readOnly />
            </section>
          )}

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <h3 className="text-lg font-bold">Serviços Extras</h3>
              <div className="mt-4 space-y-3">
                {selectedExtraServices.length ? (
                  selectedExtraServices.map((service) => (
                    <div key={service.id} className="rounded-xl border border-border bg-surface-muted p-4 flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">{service.name}</p>
                      <p className="text-sm font-bold text-accent">{formatCurrency(service.price)}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhum serviço extra selecionado.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
              <h3 className="text-lg font-bold">Observações Comerciais</h3>
              <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                <p>Pagamento: <span className="font-semibold text-foreground">{formData.payment_term}</span></p>
                <p>Desconto aplicado: <span className="font-semibold text-foreground">{formatCurrency(formData.discount)}</span></p>
                <p>Este documento contempla o detalhamento técnico e visual das peças selecionadas.</p>
                <p>Valores dos elementos e serviços técnicos respeitam os valores manuais informados na montagem do orçamento.</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
    </>
  );
}
