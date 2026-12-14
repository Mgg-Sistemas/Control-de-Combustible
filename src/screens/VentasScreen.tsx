// ============================================================================
// 💰 VENTAS — se vende MATERIAL (sale del inventario, con su precio referencial
// editable) y SERVICIOS (catálogo que se va llenando solo).
//
// La pestaña 🧰 VENTAS DE SERVICIO vive en components/VentaServiciosTab.tsx: es
// una venta completa de puros servicios, cada uno atado a una máquina, con su
// histórico por máquina. Escribe en la MISMA tabla `sales` — una segunda tabla
// sería un segundo correlativo de facturas y dos totales que no cuadran.
//
// El selector de a quién se le factura es components/ContactoPicker.tsx, el MISMO
// que usa esa pestaña: dos selectores parecidos se desincronizan y el mismo
// cliente termina escrito de dos maneras.
//
// Cada venta se documenta como FACTURA o NOTA DE ENTREGA —las dos con PRECIO, lo
// elige el usuario— y puede ser de CONTADO (con su método de pago) o a CRÉDITO,
// que genera sola su cuenta por cobrar en el módulo de Cuentas.
//
// El IVA es OPCIONAL por venta. Los montos van en $ y se muestra el equivalente
// en Bs a la tasa del BCV, que queda CONGELADA en la venta: un papel entregado
// ayer no cambia de monto porque hoy cambió el dólar.
//
// ⚠️ Las pestañas son componentes de NIVEL DE MÓDULO (no anidados): declarar un
//    componente con TextInput dentro de otro lo remonta en cada tecla y se pierde
//    el foco al escribir.
//
// Requiere correr `supabase/ventas.sql`.
// ============================================================================
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Linking } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, ExpandableCard, SkeletonList } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import { useConfirm } from '../components/ConfirmProvider';
import { useTable } from '../hooks/useTable';
import { levelMeets } from '../lib/permissions';
import { SalesClient, SalesService, Sale, InventoryLevel } from '../types/database';
import {
  METODOS_PAGO, DOC_KINDS, IVA_PCT, MetodoPago, VentaDocKind, VentaItem,
  metodoLabel, docKindLabel, docCanonico, docTipoLabel,
  buscarClientes, buscarServicios, lineaTotal, cuentaDe, bsDeUsd,
  filtrarVentas, totalesVentas, porCliente, VentaFiltro,
  estadoCobranzaVenta, etiquetaCobranzaVenta, totalesCobranzaVentas,
  resumenSeleccionVentas, FiltroCobranzaVenta,
  EstadoSeleccionableVenta, estadoSeleccionableDeVenta,
  validarEstadoSeleccionableVenta, camposBaseEstadoVenta, contarPorFiltroCobranza,
} from '../lib/ventas';
import { SelectorEstadoVentaInline, VentaEstadoModal } from '../components/VentaEstadoModal';
import { VentaDocOpciones, ventaDocumentoHtml } from '../lib/ventaDocumento';
import { descargarVentasExcel } from '../lib/ventasExcel';
import { ContactoForm } from '../components/ContactoForm';
import { MaquinaPicker } from '../components/MaquinaPicker';
import {
  MaquinaContacto, maquinaDeRenglon,
} from '../lib/contactoMaquinas';
import { ContactoMaquina, Machinery, Company } from '../types/database';
import { ContactoPicker } from '../components/ContactoPicker';
import { useVentaDocOpciones } from '../components/VentaDocOpcionesModal';
import { VentaServiciosTab } from '../components/VentaServiciosTab';
import { PresupuestosTab } from '../components/PresupuestosTab';
import { rolesDe } from '../lib/contactos';
import { useBcvRate, fmtUsd, fmtBs } from '../lib/bcv';
import { exportPdf } from '../lib/pdf';
import { norm } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';


const todayISO = () => new Date().toISOString().slice(0, 10);
const dmy = (iso: string) => { const [y, m, d] = String(iso ?? '').slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : ''; };
const nowISO = () => new Date().toISOString();

// ============================================================================
// PESTAÑA 1 · VENTAS (lista + nueva venta)
// ============================================================================
function VentasTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const { session, fullName } = useAuth();
  // 🖨️ Opciones del papel antes de imprimir (01-nov-2026).
  const docOpciones = useVentaDocOpciones(session?.user?.id ?? null);
  const toast = useToast();
  const confirm = useConfirm();
  const { rate } = useBcvRate();

  const { data: ventas, loading, refetch } = useTable<Sale>('sales', { orderBy: 'created_at', ascending: false, realtimeFrom: 'sales' });
  const { data: clientes, refetch: refetchClientes } = useTable<SalesClient>('contactos', { orderBy: 'name' });
  const { data: servicios, refetch: refetchServicios } = useTable<SalesService>('sales_services', { orderBy: 'name' });
  const { data: inventario } = useTable<InventoryLevel>('inventory_levels', { orderBy: 'name' });
  // 🚜 Para poder decir a qué MÁQUINA se le hizo un servicio. `machinery` se lee
  // SOLO para proponer: lo que se elige se copia a `contacto_maquinas`, que es un
  // catálogo aparte. El de equipos no se toca nunca desde aquí.
  const { data: maquinasContacto, refetch: refetchMaquinas } =
    useTable<ContactoMaquina>('contacto_maquinas', { orderBy: 'codigo' });
  const { data: machinery } = useTable<Machinery>('machinery', { orderBy: 'code' });
  // 🏢 Las empresas internas, para poder enlazar ahí mismo al cliente/proveedor
  // que ES una de ellas y que le salgan SUS máquinas.
  const { data: empresas } = useTable<Company>('companies', { orderBy: 'name' });

  const [open, setOpen] = useState(false);
  const [editVenta, setEditVenta] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [enviandoCxc, setEnviandoCxc] = useState(false);
  // Búsqueda, filtros y selección múltiple en la pestaña principal de Ventas
  const [textoLista, setTextoLista] = useState('');
  const [cobranzaFiltro, setCobranzaFiltro] = useState<FiltroCobranzaVenta>('todas');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [desdeLista, setDesdeLista] = useState('');
  const [hastaLista, setHastaLista] = useState('');
  const [docFiltro, setDocFiltro] = useState<VentaDocKind | 'todas'>('todas');
  const [metodoFiltro, setMetodoFiltro] = useState<MetodoPago | 'todos'>('todos');
  const [clienteFiltro, setClienteFiltro] = useState('');
  const [seleccionadas, setSeleccionadas] = useState<Set<string>>(new Set());
  const [pdfSelBusy, setPdfSelBusy] = useState(false);
  // Formulario
  const [clientId, setClientId] = useState('');
  const [docKind, setDocKind] = useState<VentaDocKind>('nota_entrega');
  const [saleDate, setSaleDate] = useState(todayISO());
  const [items, setItems] = useState<VentaItem[]>([]);
  const [conIva, setConIva] = useState(false);
  const [estadoVenta, setEstadoVenta] = useState<EstadoSeleccionableVenta>('contado');
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo_usd');
  const [abonoForm, setAbonoForm] = useState('');
  const [referenciaForm, setReferenciaForm] = useState('');
  const [note, setNote] = useState('');
  const [ventaEstadoModal, setVentaEstadoModal] = useState<Sale | null>(null);
  const [estadoBusy, setEstadoBusy] = useState(false);
  // Selectores
  const [pickMat, setPickMat] = useState(false);
  const [pickSrv, setPickSrv] = useState(false);
  const [pickCli, setPickCli] = useState(false);
  const [q, setQ] = useState('');
  const [nuevoSrv, setNuevoSrv] = useState('');
  // 🚜 A qué MAQUINA se le hizo el servicio / entrega
  const [pickMaq, setPickMaq] = useState<number | 'libre' | null>(null);

  // 📝 Renglón Libre (no inventariado, no catalogado como servicio)
  const [pickLibre, setPickLibre] = useState(false);
  const [libreName, setLibreName] = useState('');
  const [libreUnit, setLibreUnit] = useState('UND');
  const [libreQty, setLibreQty] = useState('1');
  const [librePrice, setLibrePrice] = useState('0');
  const [libreMachinery, setLibreMachinery] = useState<Machinery | null>(null);
  const [libreMaqItem, setLibreMaqItem] = useState<Partial<VentaItem> | null>(null);
  const [searchLibreMaq, setSearchLibreMaq] = useState('');

  // Resolución de cliente: busca en contactos o en empresas del catálogo (incluye Golden Touch garantizado)
  const cliente = useMemo(() => {
    if (!clientId) return null;
    const c = (clientes || []).find((x) => x.id === clientId);
    if (c) return c;
    const allEmpresas = [
      ...(empresas || []),
      { id: 'golden-touch-1127-ca', name: 'GOLDEN TOUCH 1127 C.A.', rif: 'J-50129993-5' },
    ];
    const cleanId = String(clientId).replace(/^empresa_/, '');
    const emp = allEmpresas.find((e) => e.id === cleanId || e.id === clientId)
      || (/golden/i.test(clientId) ? { id: clientId, name: 'GOLDEN TOUCH 1127 C.A.', rif: 'J-50129993-5' } : null);
    if (emp) {
      const esEmpUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
      return {
        id: emp.id,
        name: emp.name,
        company_id: esEmpUuid ? cleanId : null,
        doc_letter: 'J' as const,
        doc_number: (emp.rif || '50129993-5').replace(/^[JGVEPjgvep]-?/, ''),
        phone: null,
        email: null,
        address: null,
      } as any;
    }
    return null;
  }, [clientId, clientes, empresas]);

  const cuenta = useMemo(() => cuentaDe(items, conIva, IVA_PCT), [items, conIva]);
  const tasaForm = editVenta && Number(editVenta.rate_bs) > 0 ? Number(editVenta.rate_bs) : (rate || 0);
  const totalBs = bsDeUsd(cuenta.total, tasaForm);

  const ventasFiltradas = useMemo(
    () => filtrarVentas(ventas, {
      desde: desdeLista,
      hasta: hastaLista,
      texto: textoLista,
      docKind: docFiltro,
      cobranza: cobranzaFiltro,
      metodo: metodoFiltro,
      clientId: clienteFiltro || null,
    }),
    [ventas, desdeLista, hastaLista, textoLista, docFiltro, cobranzaFiltro, metodoFiltro, clienteFiltro],
  );
  const totFiltradas = useMemo(() => totalesVentas(ventasFiltradas), [ventasFiltradas]);
  const cxcTotFiltradas = useMemo(() => totalesCobranzaVentas(ventasFiltradas), [ventasFiltradas]);
  const cxcTotGlobal = useMemo(() => totalesCobranzaVentas(ventas), [ventas]);
  const conteosEstado = useMemo(() => contarPorFiltroCobranza(ventas), [ventas]);
  const ventasVisibles = useMemo(() => ventasFiltradas.slice(0, 80), [ventasFiltradas]);
  const resumenSel = useMemo(() => resumenSeleccionVentas(ventas, seleccionadas), [ventas, seleccionadas]);
  const hayFiltrosExtra = Boolean(desdeLista || hastaLista || docFiltro !== 'todas' || metodoFiltro !== 'todos' || clienteFiltro);

  const limpiarFiltrosLista = () => {
    setTextoLista('');
    setCobranzaFiltro('todas');
    setDesdeLista('');
    setHastaLista('');
    setDocFiltro('todas');
    setMetodoFiltro('todos');
    setClienteFiltro('');
  };

  const toggleSeleccion = (id: string) => {
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const todasVisiblesMarcadas = ventasVisibles.length > 0 && ventasVisibles.every((v) => seleccionadas.has(v.id));
  const toggleSeleccionarVisibles = () => {
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      if (todasVisiblesMarcadas) ventasVisibles.forEach((v) => next.delete(v.id));
      else ventasVisibles.forEach((v) => next.add(v.id));
      return next;
    });
  };

  const reset = () => {
    setOpen(false); setEditVenta(null); setClientId(''); setDocKind('nota_entrega'); setSaleDate(todayISO());
    setItems([]); setConIva(false); setEstadoVenta('contado'); setMetodo('efectivo_usd');
    setAbonoForm(''); setReferenciaForm(''); setNote('');
    setPickLibre(false); setLibreName(''); setLibreUnit('UND'); setLibreQty('1'); setLibrePrice('0');
    setLibreMachinery(null); setSearchLibreMaq('');
  };

  const abrirNueva = () => {
    reset();
    setOpen(true);
  };

  const abrirEditar = (v: Sale) => {
    setEditVenta(v);
    const idDirecto = v.client_id
      || (clientes || []).find((c) => norm(c.name) === norm(v.client_name))?.id
      || '';
    setClientId(idDirecto);
    setDocKind(v.doc_kind);
    setSaleDate(String(v.sale_date || todayISO()).slice(0, 10));
    setItems((v.items ?? []).map((it) => ({ ...it })));
    setConIva(Boolean(v.con_iva));
    setEstadoVenta(estadoSeleccionableDeVenta(v));
    setMetodo(v.payment_method ?? 'efectivo_usd');
    setAbonoForm(Number(v.cxc_abonado || 0) > 0 ? String(v.cxc_abonado) : '');
    setReferenciaForm('');
    setNote(v.note ?? '');
    setPickLibre(false);
    setOpen(true);
  };

  const setItem = (i: number, patch: Partial<VentaItem>) =>
    setItems((prev) => prev.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const removeItem = (i: number) => setItems((prev) => prev.filter((_, k) => k !== i));

  const addMaterial = (m: InventoryLevel) => {
    setItems((prev) => [...prev, {
      kind: 'material', item_id: m.id, service_id: null,
      name: m.name, unit: m.unit ?? '', qty: 1, price: Number(m.avg_cost) || 0,
    }]);
    setPickMat(false); setQ('');
  };

  const addServicio = (s: SalesService) => {
    setItems((prev) => [...prev, {
      kind: 'servicio', item_id: null, service_id: s.id,
      name: s.name, unit: 'SERV', qty: 1, price: Number(s.price) || 0,
    }]);
    setPickSrv(false); setQ(''); setNuevoSrv('');
  };

  // Agregar renglón libre (NO descuenta inventario, NO se cataloga como servicio)
  const addRenglonLibre = () => {
    const n = libreName.trim();
    if (!n) {
      toast.error('Escribe la descripción o concepto del artículo.');
      return;
    }
    const qNum = leerNumero(libreQty) || 1;
    const pNum = leerNumero(librePrice) || 0;

    setItems((prev) => [
      ...prev,
      {
        kind: 'material', // Se clasifica como material (NO servicio)
        item_id: null,    // Sin item_id: NO descuenta del almacén
        service_id: null, // Sin service_id: NO contamina el catálogo de servicios
        name: n,
        unit: libreUnit.trim().toUpperCase() || 'UND',
        qty: qNum,
        price: pNum,
        maquina_id: libreMaqItem?.maquina_id ?? libreMachinery?.id ?? null,
        maquina: libreMaqItem?.maquina ?? (libreMachinery ? `${libreMachinery.code}${libreMachinery.tipo ? ` · ${libreMachinery.tipo}` : ''}` : null),
        maquina_serial: libreMaqItem?.maquina_serial ?? libreMachinery?.serial ?? null,
        maquina_placa: libreMaqItem?.maquina_placa ?? libreMachinery?.plate ?? null,
      },
    ]);

    setPickLibre(false);
    setLibreName('');
    setLibreUnit('UND');
    setLibreQty('1');
    setLibrePrice('0');
    setLibreMachinery(null);
    setLibreMaqItem(null);
    setSearchLibreMaq('');
    toast.success('Renglón libre agregado (sin afectar inventario).');
  };

  // Abre el selector de máquina para cualquier renglón (+ Material, + Servicio o + Renglón libre).
  // Si el cliente proviene del catálogo de empresas (`empresa_<id>`), garantiza su UUID de contacto.
  const abrirSelectorMaquina = async (target: number | 'libre') => {
    if (!clientId) {
      toast.error('Elige primero el cliente o proveedor: las máquinas son suyas.');
      return;
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId);
    if (!isUuid || !(clientes || []).some((c) => c.id === clientId)) {
      const resolvedId = await resolverClienteUuid();
      if (!resolvedId) {
        toast.error('No se pudo preparar la ficha del cliente para asignarle máquinas.');
        return;
      }
      setClientId(resolvedId);
    }
    setPickMaq(target);
  };

  // Un servicio nuevo se guarda en el catálogo la PRIMERA vez y luego se elige.
  const crearServicio = async () => {
    const name = nuevoSrv.trim();
    if (!name) return;
    const { data, error } = await supabase.from('sales_services').insert({ name }).select().single();
    if (error) { toast.error(/duplicate|unique/i.test(error.message) ? 'Ese servicio ya está en el catálogo.' : error.message); return; }
    await refetchServicios();
    addServicio(data as SalesService);
    toast.success('Servicio agregado al catálogo.');
  };

  // Garantiza un UUID de `contactos` cuando el cliente viene del respaldo `empresa_<id>`.
  const resolverClienteUuid = async (): Promise<string | null> => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId);
    if (isUuid && (clientes || []).some((c) => c.id === clientId)) return clientId;
    if (!cliente) return isUuid ? clientId : null;
    const cleanEmpId = String(clientId).replace(/^empresa_/, '');
    const esEmpUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanEmpId);
    const existente = (clientes || []).find((c) =>
      (esEmpUuid && c.company_id === cleanEmpId) || norm(c.name) === norm(cliente.name),
    );
    if (existente) return existente.id;
    const { data: creado, error: errCli } = await supabase
      .from('contactos')
      .insert({
        name: cliente.name,
        razon_social: cliente.name,
        es_cliente: true,
        es_proveedor: false,
        active: true,
        company_id: esEmpUuid ? cleanEmpId : null,
        created_by: session?.user?.id ?? null,
      })
      .select('id')
      .single();
    if (errCli || !creado?.id) return null;
    await refetchClientes();
    return String(creado.id);
  };

  const guardar = async () => {
    if (!items.length) return toast.error('Agrega al menos un material, artículo o servicio.');
    const abonoNum = estadoVenta === 'abonada' ? leerNumero(abonoForm) : null;
    const errEstado = validarEstadoSeleccionableVenta({
      estado: estadoVenta,
      tieneCliente: Boolean(clientId || (editVenta && editVenta.client_name)),
      totalUsd: cuenta.total,
      montoAbono: abonoNum,
    });
    if (errEstado) return toast.error(errEstado);

    if (editVenta && editVenta.condicion === 'credito' && (estadoVenta === 'contado' || (estadoVenta === 'credito' && editVenta.cuenta_id))) {
      const tieneCobro = Number(editVenta.cxc_abonado) > 0 || editVenta.cxc_estado === 'pagada';
      const okCambio = await confirm({
        title: estadoVenta === 'contado' ? 'Cambiar venta a contado' : 'Quitar de Por cobrar',
        message: tieneCobro
          ? `Esta venta ya registra cobro en Cuentas por Cobrar (${etiquetaCobranzaVenta(editVenta)}).\n\nSi cambias su estado a ${estadoVenta === 'contado' ? 'CONTADO' : 'CRÉDITO (sin enviar)'}, su cuenta actual en Por cobrar quedará anulada. ¿Deseas continuar?`
          : `Al cambiar el estado a ${estadoVenta === 'contado' ? 'CONTADO' : 'CRÉDITO (sin enviar)'}, su cuenta activa en Por cobrar se marcará como anulada. ¿Continuar?`,
        confirmText: 'Sí, continuar',
        danger: tieneCobro,
      });
      if (!okCambio) return;
    }

    setBusy(true);
    const resolvedClientId = clientId
      ? await resolverClienteUuid()
      : (editVenta?.client_id
        ?? (editVenta?.client_name ? (clientes || []).find((c) => norm(c.name) === norm(editVenta.client_name))?.id ?? null : null));
    if (estadoVenta !== 'contado' && !resolvedClientId) {
      setBusy(false);
      return toast.error('Elige un cliente válido del catálogo para registrar esta venta.');
    }

    const nombreCliente = cliente?.name ?? editVenta?.client_name ?? 'Cliente';
    const docCliente = cliente
      ? docCanonico(cliente.doc_letter, cliente.doc_number)
      : (editVenta?.client_doc ?? null);
    const baseEstado = camposBaseEstadoVenta(estadoVenta, metodo);

    if (editVenta) {
      const patch: Record<string, any> = {
        doc_kind: docKind,
        client_id: resolvedClientId,
        client_name: nombreCliente,
        client_doc: docCliente,
        sale_date: saleDate,
        items,
        subtotal: cuenta.subtotal,
        con_iva: conIva,
        iva_pct: conIva ? IVA_PCT : 0,
        iva_monto: cuenta.iva,
        total: cuenta.total,
        condicion: baseEstado.condicion,
        payment_method: baseEstado.payment_method,
        ...(baseEstado.cxc_estado ? { cxc_estado: baseEstado.cxc_estado } : {}),
        rate_bs: tasaForm,
        total_bs: totalBs,
        note: note.trim() || null,
        updated_at: nowISO(),
      };
      const { data, error } = await supabase
        .from('sales')
        .update(patch)
        .eq('id', editVenta.id)
        .select()
        .single();
      if (error) {
        setBusy(false);
        return toast.error(error.message);
      }
      if (!data) {
        setBusy(false);
        return toast.error('No se guardó la edición: verifica tus permisos de escritura en Ventas.');
      }
      const necesitaRpc = baseEstado.requiereSyncEstadoRpc || (estadoVenta === 'credito' && Boolean(editVenta.cuenta_id));
      if (necesitaRpc) {
        const { error: errRpc } = await supabase.rpc('aplicar_estado_venta', {
          p_sale_id: editVenta.id,
          p_estado: estadoVenta,
          p_monto_abono: estadoVenta === 'abonada' ? abonoNum : estadoVenta === 'por_cobrar' ? 0 : null,
          p_metodo: metodo,
          p_referencia: referenciaForm.trim() || null,
        });
        if (errRpc) {
          setBusy(false);
          await refetch();
          return toast.error(errRpc.message);
        }
      }
      setBusy(false);
      reset();
      await refetch();
      toast.success(
        estadoVenta === 'por_cobrar' || estadoVenta === 'abonada' || estadoVenta === 'cobrada'
          ? `Venta ${(data as Sale).code} actualizada y sincronizada con Por cobrar.`
          : `Venta ${(data as Sale).code} actualizada.`,
      );
      return;
    }

    const payload: Record<string, any> = {
      doc_kind: docKind,
      client_id: resolvedClientId,
      client_name: nombreCliente,
      client_doc: docCliente,
      sale_date: saleDate,
      items,
      subtotal: cuenta.subtotal,
      con_iva: conIva,
      iva_pct: conIva ? IVA_PCT : 0,
      iva_monto: cuenta.iva,
      total: cuenta.total,
      condicion: baseEstado.condicion,
      payment_method: baseEstado.payment_method,
      ...(baseEstado.cxc_estado ? { cxc_estado: baseEstado.cxc_estado } : {}),
      rate_bs: rate || 0,
      total_bs: totalBs,
      note: note.trim() || null,
      created_by: session?.user?.id ?? null,
      created_by_name: fullName ?? null,
    };
    const { data, error } = await supabase.from('sales').insert(payload).select().single();
    if (error) {
      setBusy(false);
      if (/sales|relation|does not exist|column/i.test(error.message)) return toast.error('Corre "ventas.sql" en Supabase para habilitar Ventas.');
      return toast.error(error.message);
    }
    if (!data) {
      setBusy(false);
      return toast.error('No se guardó: verifica tus permisos de escritura en Ventas.');
    }
    if (baseEstado.requiereSyncEstadoRpc) {
      const { error: errRpc } = await supabase.rpc('aplicar_estado_venta', {
        p_sale_id: (data as Sale).id,
        p_estado: estadoVenta,
        p_monto_abono: estadoVenta === 'abonada' ? abonoNum : null,
        p_metodo: metodo,
        p_referencia: referenciaForm.trim() || null,
      });
      if (errRpc) {
        setBusy(false);
        reset();
        await refetch();
        return toast.error(`La venta ${(data as Sale).code} se registró, pero no se pudo aplicar su estado en Por cobrar: ${errRpc.message}`);
      }
    }
    setBusy(false);
    reset();
    await refetch();
    toast.success(
      estadoVenta === 'por_cobrar' || estadoVenta === 'abonada' || estadoVenta === 'cobrada'
        ? `Venta ${(data as Sale).code} registrada y sincronizada con Por cobrar.`
        : estadoVenta === 'credito'
          ? `Venta ${(data as Sale).code} registrada a crédito (puedes enviarla a Por cobrar cuando decidas).`
          : `Venta ${(data as Sale).code} registrada.`,
    );
    const quiere = await confirm({ title: 'Venta registrada', message: `¿Imprimir la ${docKindLabel(docKind).toLowerCase()} ${(data as Sale).doc_number}?`, confirmText: 'Imprimir' });
    if (quiere) imprimir(data as Sale, clientes);
  };

  const confirmarCambioEstadoRapido = async (datos: {
    saleId: string;
    estado: EstadoSeleccionableVenta;
    montoAbono: number | null;
    metodo: MetodoPago;
    referencia: string;
  }) => {
    const vActual = ventas.find((x) => x.id === datos.saleId);
    if (!vActual) return;
    if (
      vActual.condicion === 'credito' &&
      (datos.estado === 'contado' || (datos.estado === 'credito' && vActual.cuenta_id)) &&
      (Number(vActual.cxc_abonado) > 0 || vActual.cxc_estado === 'pagada')
    ) {
      const ok = await confirm({
        title: 'Confirmar cambio de estado',
        message: `Esta venta ya registra cobro en Por cobrar (${etiquetaCobranzaVenta(vActual)}).\n\nAl cambiarla a ${datos.estado === 'contado' ? 'CONTADO' : 'CRÉDITO (sin enviar)'}, su cuenta actual en Por cobrar se anulará. ¿Continuar?`,
        confirmText: 'Sí, cambiar estado',
        danger: true,
      });
      if (!ok) return;
    }

    setEstadoBusy(true);
    try {
      if (datos.estado !== 'contado' && !vActual.client_id && vActual.client_name) {
        const match = (clientes || []).find((c) => norm(c.name) === norm(vActual.client_name));
        if (match) {
          await supabase.from('sales').update({ client_id: match.id }).eq('id', vActual.id).select('id');
        }
      }
      const { error } = await supabase.rpc('aplicar_estado_venta', {
        p_sale_id: datos.saleId,
        p_estado: datos.estado,
        p_monto_abono: datos.montoAbono,
        p_metodo: datos.metodo,
        p_referencia: datos.referencia || null,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setVentaEstadoModal(null);
      await refetch();
      toast.success(
        datos.estado === 'por_cobrar' || datos.estado === 'abonada' || datos.estado === 'cobrada'
          ? 'Estado actualizado y sincronizado con Por cobrar.'
          : 'Estado de la venta actualizado.',
      );
    } finally {
      setEstadoBusy(false);
    }
  };

  const enviarAPorCobrar = async (saleIds: string[]) => {
    const res = resumenSeleccionVentas(ventas, saleIds);
    if (res.cantidad === 0) return toast.info('Selecciona al menos una venta.');
    if (res.creditoSinEnviarIds.length === 0 && res.contadoIds.length === 0) {
      return toast.info('Las ventas elegidas ya están activas en Cuentas por Cobrar.');
    }

    let convertirContado = false;
    let idsAEnviar = [...res.creditoSinEnviarIds];

    if (res.contadoIds.length > 0) {
      if (res.creditoSinEnviarIds.length === 0) {
        const ok = await confirm({
          title: 'Pasar a Crédito y enviar a Por cobrar',
          message: res.contadoIds.length === 1
            ? 'Esta venta está registrada de CONTADO.\n\n¿Deseas cambiarla a CRÉDITO y enviarla a Cuentas por Cobrar?'
            : `Seleccionaste ${res.contadoIds.length} ventas de CONTADO (${fmtUsd(res.totalUsd)}).\n\n¿Deseas cambiarlas a CRÉDITO y enviarlas a Cuentas por Cobrar?`,
          confirmText: 'Sí, enviar a Por cobrar',
        });
        if (!ok) return;
        convertirContado = true;
        idsAEnviar = [...res.contadoIds];
      } else {
        const okTodas = await confirm({
          title: 'Enviar ventas a Por cobrar',
          message: `Hay ${res.creditoSinEnviarIds.length} venta(s) a crédito sin enviar y ${res.contadoIds.length} venta(s) de contado.\n\n¿Quieres pasar también las de contado a CRÉDITO y enviar todas (${res.creditoSinEnviarIds.length + res.contadoIds.length}) a Por cobrar?`,
          confirmText: 'Enviar todas',
        });
        if (okTodas) {
          convertirContado = true;
          idsAEnviar = [...res.creditoSinEnviarIds, ...res.contadoIds];
        } else {
          const okSoloCredito = await confirm({
            title: 'Enviar solo las de crédito',
            message: `¿Enviar únicamente las ${res.creditoSinEnviarIds.length} venta(s) que ya están a crédito?`,
            confirmText: 'Sí, solo crédito',
          });
          if (!okSoloCredito) return;
          idsAEnviar = [...res.creditoSinEnviarIds];
        }
      }
    }

    setEnviandoCxc(true);
    try {
      // Si alguna venta seleccionada no tenía client_id pero su nombre coincide en contactos, enlazarla antes
      for (const v of res.seleccionadas) {
        if (idsAEnviar.includes(v.id) && !v.client_id && v.client_name) {
          const match = (clientes || []).find((c) => norm(c.name) === norm(v.client_name));
          if (match) {
            await supabase.from('sales').update({ client_id: match.id }).eq('id', v.id).select('id');
          }
        }
      }
      const { data: rpcData, error: rpcErr } = await supabase.rpc('enviar_ventas_a_por_cobrar', {
        p_sale_ids: idsAEnviar,
        p_convertir_contado: convertirContado,
      });
      if (rpcErr) {
        toast.error(rpcErr.message);
        return;
      }
      await refetch();
      setSeleccionadas(new Set());
      const env = Number((rpcData as any)?.enviadas) || 0;
      const ya = Number((rpcData as any)?.ya_activas) || 0;
      const sinCli = Number((rpcData as any)?.sin_cliente) || 0;
      if (sinCli > 0) {
        toast.error(
          `${env} enviada(s). ${sinCli} venta(s) no tenían cliente en el catálogo: toca "✏️ Editar" en esa venta, elige el cliente y vuelve a enviarla.`,
        );
      } else if (env > 0) {
        toast.success(
          `✅ ${env} venta(s) enviada(s) a Cuentas por Cobrar${ya > 0 ? ` (${ya} ya estaban activas)` : ''}.`,
        );
      } else {
        toast.info('Las ventas seleccionadas ya estaban registradas en Cuentas por Cobrar.');
      }
    } finally {
      setEnviandoCxc(false);
    }
  };

  const exportarPdfSeleccionadas = async () => {
    if (resumenSel.seleccionadas.length === 0) return;
    setPdfSelBusy(true);
    try {
      const esc = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => (
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)
      ));
      const cxcSel = totalesCobranzaVentas(resumenSel.seleccionadas);
      const filas = resumenSel.seleccionadas.map((v) => {
        const saldo = v.condicion === 'credito'
          ? (v.cxc_saldo != null ? Number(v.cxc_saldo) : Math.max(0, Number(v.total || 0) - Number(v.cxc_abonado || 0)))
          : 0;
        return `<tr>
          <td>${esc(dmy(v.sale_date))}</td>
          <td>${esc(v.doc_number || v.code || '—')}</td>
          <td class="l">${esc(v.client_name)}</td>
          <td>${esc(v.client_doc ?? '—')}</td>
          <td class="l">${esc(etiquetaCobranzaVenta(v))}</td>
          <td class="r">${esc(fmtUsd(v.cxc_abonado || 0))}</td>
          <td class="r">${esc(fmtUsd(saldo))}</td>
          <td class="r">${esc(fmtUsd(v.total || 0))}</td>
        </tr>`;
      }).join('');
      await exportPdf(`
        <style>
          *{font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
          h1{font-size:18px;margin:0;color:#16324F} .sub{color:#555;font-size:12px;margin:2px 0 12px}
          table{border-collapse:collapse;width:100%;font-size:11px;margin-bottom:14px}
          th,td{border:1px solid #ccc;padding:5px 6px;text-align:center}
          th{background:#16324F;color:#fff} td.l{text-align:left} td.r{text-align:right;font-weight:700}
          .kpis{display:flex;gap:10px;margin-bottom:12px}
          .kpi{flex:1;border:1px solid #E2E8F0;border-radius:8px;padding:8px;text-align:center}
          .kpi b{display:block;font-size:15px;color:#16324F}
        </style>
        <h1>💰 Relación de ventas seleccionadas</h1>
        <div class="sub">${resumenSel.cantidad} venta(s) · Generado el ${esc(dmy(todayISO()))}</div>
        <div class="kpis">
          <div class="kpi"><b>${resumenSel.cantidad}</b>Ventas</div>
          <div class="kpi"><b>${esc(fmtUsd(resumenSel.totalUsd))}</b>Total facturado</div>
          <div class="kpi"><b>${esc(fmtUsd(cxcSel.porCobrarSaldo))}</b>Saldo por cobrar</div>
          <div class="kpi"><b>${esc(fmtUsd(cxcSel.cobradoCredito))}</b>Cobrado en CxC</div>
        </div>
        <table>
          <thead><tr><th>Fecha</th><th>Documento</th><th class="l">Cliente</th><th>C.I./RIF</th><th class="l">Estado / Cobranza</th><th>Abonado $</th><th>Saldo $</th><th>Total $</th></tr></thead>
          <tbody>${filas}</tbody>
        </table>
      `, `Ventas seleccionadas (${resumenSel.cantidad}) - ${todayISO()}`);
    } catch (e: any) {
      toast.error('No se pudo generar el PDF: ' + (e?.message ?? e));
    } finally {
      setPdfSelBusy(false);
    }
  };

  const imprimir = (v: Sale, lista: SalesClient[]) => docOpciones.pedir({
    hayServicio: (v.items ?? []).some((it: any) => it?.kind === 'servicio'),
    imprimir: (op) => imprimirCon(v, lista, op),
  });
  const imprimirCon = async (v: Sale, lista: SalesClient[], op: VentaDocOpciones) => {
    const c = lista.find((x) => x.id === v.client_id);
    await exportPdf(ventaDocumentoHtml({
      docKind: v.doc_kind, numero: v.doc_number ?? '', codigo: v.code, fecha: dmy(v.sale_date),
      cliente: {
        nombre: v.client_name, documento: v.client_doc,
        telefono: c?.phone ?? null, direccion: c?.address ?? null, email: c?.email ?? null,
      },
      items: (v.items ?? []) as VentaItem[],
      subtotal: Number(v.subtotal) || 0, conIva: !!v.con_iva, ivaPct: Number(v.iva_pct) || 0,
      ivaMonto: Number(v.iva_monto) || 0, total: Number(v.total) || 0,
      tasaBs: Number(v.rate_bs) || 0, totalBs: Number(v.total_bs) || 0,
      condicion: v.condicion, metodo: v.payment_method, vendedor: v.created_by_name, nota: v.note,
    }, op), `${docKindLabel(v.doc_kind)} ${v.doc_number} - ${v.client_name}`);
  };

  const anular = async (v: Sale) => {
    const ok = await confirm({ title: 'Borrar venta', message: `¿Borrar ${v.code} (${v.doc_number})?\n\nSe devuelve el material al inventario. Si fue a crédito, su cuenta por cobrar queda sin enlace.`, confirmText: 'Borrar', danger: true });
    if (!ok) return;
    const { error } = await supabase.from('sales').delete().eq('id', v.id);
    if (error) return toast.error(error.message);
    await refetch();
    toast.success('Venta borrada.');
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;
  const matFiltrado = useMemo(() => {
    const t = norm(q);
    return inventario.filter((m) => !t || norm(`${m.name} ${m.unit ?? ''} ${m.sku ?? ''} ${m.category ?? ''}`).includes(t)).slice(0, 80);
  }, [inventario, q]);
  const srvFiltrado = useMemo(() => buscarServicios(servicios, q).slice(0, 80), [servicios, q]);
  // La lista buscable de la venta: primero el rol elegido, después el texto.

  return (
    <Screen>
      <ConfigBanner />
      {canWrite ? (
        <TouchableOpacity onPress={abrirNueva} style={{ backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginBottom: spacing.sm }}>
          <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 15 }}>＋ Nueva venta</Text>
        </TouchableOpacity>
      ) : null}

      {/* ── Búsqueda rápida y pastillas de estado / Por cobrar ───────────── */}
      <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs, alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm }}>
          <TextInput
            value={textoLista}
            onChangeText={setTextoLista}
            placeholder="🔎 Buscar cliente, NE/FAC/VTA, artículo, máquina, método…"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, paddingVertical: spacing.sm, color: colors.text }}
          />
          {textoLista ? (
            <TouchableOpacity onPress={() => setTextoLista('')} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
              <Text style={{ color: colors.muted, fontWeight: '900', fontSize: 13 }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={() => setFiltrosAbiertos((v) => !v)}
          style={{
            backgroundColor: filtrosAbiertos || hayFiltrosExtra ? colors.brand : colors.surfaceAlt,
            borderWidth: 1,
            borderColor: filtrosAbiertos || hayFiltrosExtra ? colors.brand : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          }}
        >
          <Text style={{ color: filtrosAbiertos || hayFiltrosExtra ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
            ⚙️ Filtros{hayFiltrosExtra ? ' •' : ''}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
        {([
          { k: 'todas' as FiltroCobranzaVenta, l: `Todas (${conteosEstado.todas})` },
          { k: 'contado' as FiltroCobranzaVenta, l: `🟢 Contado (${conteosEstado.contado})` },
          { k: 'credito' as FiltroCobranzaVenta, l: `🟠 Crédito (${conteosEstado.credito})` },
          { k: 'por_cobrar_abierta' as FiltroCobranzaVenta, l: `🕓 Por cobrar (${conteosEstado.por_cobrar_abierta})` },
          { k: 'abonada' as FiltroCobranzaVenta, l: `🟡 Abonadas (${conteosEstado.abonada})` },
          { k: 'cobrada' as FiltroCobranzaVenta, l: `✅ Cobradas (${conteosEstado.cobrada})` },
          ...(cxcTotGlobal.sinEnviarCount > 0 || cobranzaFiltro === 'sin_enviar'
            ? [{ k: 'sin_enviar' as FiltroCobranzaVenta, l: `⚠️ Sin enviar (${cxcTotGlobal.sinEnviarCount})` }]
            : []),
        ]).map((f) => {
          const on = cobranzaFiltro === f.k;
          return (
            <TouchableOpacity
              key={f.k}
              onPress={() => setCobranzaFiltro(f.k)}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? colors.brand : colors.border,
                backgroundColor: on ? colors.brand : colors.surfaceAlt,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              }}
            >
              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{f.l}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {filtrosAbiertos ? (
        <Card style={{ marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Desde</Text>
              <DateField value={desdeLista} onChange={setDesdeLista} placeholder="Inicio" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Hasta</Text>
              <DateField value={hastaLista} onChange={setHastaLista} placeholder="Hoy" />
            </View>
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs, marginBottom: 2 }}>Documento</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {([['todas', 'Todas'], ...DOC_KINDS.map((d) => [d.key, `${d.icon} ${d.label}`])] as [VentaDocKind | 'todas', string][]).map(([k, l]) => {
              const on = docFiltro === k;
              return (
                <TouchableOpacity key={k} onPress={() => setDocFiltro(k)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{l}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs, marginBottom: 2 }}>Método de pago</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {([['todos', 'Todos'], ...METODOS_PAGO.map((m) => [m.key, `${m.icon} ${m.label}`])] as [MetodoPago | 'todos', string][]).map(([k, l]) => {
              const on = metodoFiltro === k;
              return (
                <TouchableOpacity key={k} onPress={() => setMetodoFiltro(k)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{l}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs, marginBottom: 2 }}>Cliente</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            <TouchableOpacity onPress={() => setClienteFiltro('')} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: !clienteFiltro ? colors.brand : colors.border, backgroundColor: !clienteFiltro ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
              <Text style={{ color: !clienteFiltro ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>Todos</Text>
            </TouchableOpacity>
            {clientes.slice(0, 25).map((c) => {
              const on = clienteFiltro === c.id;
              return (
                <TouchableOpacity key={c.id} onPress={() => setClienteFiltro(c.id)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{c.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity onPress={limpiarFiltrosLista} style={{ marginTop: spacing.xs, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕ Limpiar todos los filtros</Text>
          </TouchableOpacity>
        </Card>
      ) : null}

      {/* ── Resumen compacto del filtro actual ───────────────────────────── */}
      {ventas.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
          {[
            { k: 'Ventas', v: String(totFiltradas.ventas), c: colors.text },
            { k: 'Facturado', v: fmtUsd(totFiltradas.usd), c: colors.brandText },
            { k: 'Saldo Por cobrar', v: fmtUsd(cxcTotFiltradas.porCobrarSaldo), c: colors.warning },
            { k: 'Cobrado en CxC', v: fmtUsd(cxcTotFiltradas.cobradoCredito), c: colors.success },
          ].map((x) => (
            <Card key={x.k} style={{ flex: 1, minWidth: 110, alignItems: 'center', paddingVertical: spacing.xs, paddingHorizontal: spacing.xs }}>
              <Text style={{ color: x.c, fontWeight: '900', fontSize: 14 }}>{x.v}</Text>
              <Text style={{ color: colors.muted, fontSize: 10 }}>{x.k}</Text>
            </Card>
          ))}
        </View>
      ) : null}

      {/* ── Barra de acciones para selección múltiple ────────────────────── */}
      {resumenSel.cantidad > 0 ? (
        <Card style={{ marginBottom: spacing.sm, borderColor: colors.brand, backgroundColor: colors.surfaceAlt }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
              ☑️ {resumenSel.cantidad} seleccionada(s) · {fmtUsd(resumenSel.totalUsd)}
            </Text>
            <TouchableOpacity onPress={() => setSeleccionadas(new Set())}>
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>✕ Desmarcar</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
            {canWrite && (resumenSel.creditoSinEnviarIds.length > 0 || resumenSel.contadoIds.length > 0) ? (
              <TouchableOpacity
                onPress={() => enviarAPorCobrar([...seleccionadas])}
                disabled={enviandoCxc}
                style={{ flexGrow: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center', opacity: enviandoCxc ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 13 }}>
                  {enviandoCxc
                    ? 'Enviando…'
                    : resumenSel.creditoSinEnviarIds.length > 0 && resumenSel.contadoIds.length === 0
                      ? `📤 Enviar a Por cobrar (${resumenSel.creditoSinEnviarIds.length})`
                      : `📤 Enviar a Por cobrar (${resumenSel.creditoSinEnviarIds.length + resumenSel.contadoIds.length})`}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={exportarPdfSeleccionadas}
              disabled={pdfSelBusy}
              style={{ flexGrow: 1, backgroundColor: '#B91C1C', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center', opacity: pdfSelBusy ? 0.6 : 1 }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
                {pdfSelBusy ? 'Generando…' : '📄 PDF seleccionadas'}
              </Text>
            </TouchableOpacity>
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs, flexWrap: 'wrap', gap: spacing.xs }}>
        <SectionTitle>{textoLista || cobranzaFiltro !== 'todas' || hayFiltrosExtra ? `Ventas filtradas (${ventasFiltradas.length})` : 'Últimas ventas'}</SectionTitle>
        {ventasVisibles.length > 0 ? (
          <TouchableOpacity
            onPress={toggleSeleccionarVisibles}
            style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 5 }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
              {todasVisiblesMarcadas ? '✕ Quitar visibles' : '☑️ Seleccionar visibles'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <SkeletonList />
      ) : ventasFiltradas.length === 0 ? (
        <EmptyState
          title={ventas.length === 0 ? 'Sin ventas' : 'Sin coincidencias'}
          subtitle={ventas.length === 0 ? 'Registra la primera venta con el botón de arriba.' : 'Prueba con otro texto o limpia los filtros.'}
        />
      ) : ventasVisibles.map((v) => {
        const marcada = seleccionadas.has(v.id);
        const estCxc = estadoCobranzaVenta(v);
        const montoCxc = v.cxc_monto != null ? Number(v.cxc_monto) : Number(v.total || 0);
        const abonadoCxc = Number(v.cxc_abonado || 0);
        const saldoCxc = v.cxc_saldo != null ? Number(v.cxc_saldo) : Math.max(0, montoCxc - abonadoCxc);
        return (
          <View key={v.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginBottom: spacing.xs }}>
            <TouchableOpacity
              onPress={() => toggleSeleccion(v.id)}
              accessibilityLabel={`Seleccionar venta ${v.doc_number || v.code}`}
              style={{
                paddingTop: spacing.md,
                paddingHorizontal: 6,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 17 }}>{marcada ? '☑️' : '⬜'}</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <ExpandableCard
                style={marcada ? { borderColor: colors.brand } : undefined}
                summary={
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={1}>
                        {v.doc_kind === 'factura' ? '🧾' : '📄'} {v.doc_number} · {v.client_name}
                      </Text>
                      <Text style={{ color: colors.brandText, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>{fmtUsd(v.total)}</Text>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                      {dmy(v.sale_date)} · {etiquetaCobranzaVenta(v)} · {(v.items ?? []).length} renglón(es)
                    </Text>
                  </View>
                }
                detail={
                  <View style={{ gap: 4 }}>
                    {(v.items ?? []).map((it, i) => (
                      <Text key={i} style={{ color: colors.muted, fontSize: 12 }}>
                        {it.kind === 'servicio' ? '🧰' : '📦'} {it.name}
                        {it.maquina ? ` (🚜 ${it.maquina}${it.maquina_placa ? ` · Placa ${it.maquina_placa}` : ''}${it.maquina_serial ? ` · Serial ${it.maquina_serial}` : ''})` : ''} · {it.qty} {it.unit ?? ''} × {fmtUsd(it.price)} = {fmtUsd(lineaTotal(it))}
                      </Text>
                    ))}
                    <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>
                      Subtotal {fmtUsd(v.subtotal)}{v.con_iva ? ` · IVA ${v.iva_pct}% ${fmtUsd(v.iva_monto)}` : ' · exento de IVA'} · TOTAL {fmtUsd(v.total)}
                      {Number(v.total_bs) > 0 ? ` · ${fmtBs(v.total_bs)}` : ''}
                    </Text>

                    {v.condicion === 'credito' ? (
                      <View style={{ marginTop: 4, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 2 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                          💳 Cuentas por Cobrar: {etiquetaCobranzaVenta(v)}
                        </Text>
                        {v.cuenta_id ? (
                          <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                            Cuenta {fmtUsd(montoCxc)} · Abonado {fmtUsd(abonadoCxc)} · Saldo pendiente {fmtUsd(saldoCxc)}
                            {v.cxc_vencimiento ? ` · Vence ${dmy(v.cxc_vencimiento)}` : ''}
                            {v.cxc_settled_at ? ` · Cobrada ${dmy(v.cxc_settled_at)}` : ''}
                          </Text>
                        ) : (
                          <Text style={{ color: colors.warning, fontSize: 11.5 }}>
                            Esta venta a crédito aún no tiene cuenta activa en Por cobrar.
                          </Text>
                        )}
                        {v.factura_url ? (
                          <TouchableOpacity onPress={() => Linking.openURL(v.factura_url!)} style={{ marginTop: 2 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>📎 Ver soporte / factura en Por cobrar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}

                    {v.note ? <Text style={{ color: colors.muted, fontSize: 12 }}>📝 {v.note}</Text> : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                      <TouchableOpacity onPress={() => imprimir(v, clientes)} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>🖨️ Imprimir {docKindLabel(v.doc_kind)}</Text>
                      </TouchableOpacity>
                      {canWrite ? (
                        <TouchableOpacity onPress={() => abrirEditar(v)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>✏️ Editar</Text>
                        </TouchableOpacity>
                      ) : null}
                      {canWrite ? (
                        <TouchableOpacity onPress={() => setVentaEstadoModal(v)} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>🔄 Cambiar estado</Text>
                        </TouchableOpacity>
                      ) : null}
                      {canWrite && (estCxc === 'sin_enviar' || estCxc === 'anulada' || estCxc === 'contado') ? (
                        <TouchableOpacity
                          onPress={() => enviarAPorCobrar([v.id])}
                          disabled={enviandoCxc}
                          style={{ flexGrow: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: enviandoCxc ? 0.6 : 1 }}
                        >
                          <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>
                            {estCxc === 'contado' ? '📤 Pasar a Por cobrar' : '📤 Enviar a Por cobrar'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      {canWrite ? (
                        <TouchableOpacity onPress={() => anular(v)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, justifyContent: 'center' }}>
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️ Borrar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                }
              />
            </View>
          </View>
        );
      })}

      {/* ── Formulario de nueva / editar venta ────────────────────────────── */}
      <Modal visible={open} animationType="slide" onRequestClose={reset}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editVenta ? `Editar venta · ${editVenta.code}` : 'Nueva venta'}</SectionTitle>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Cliente o proveedor</Text>
              <TouchableOpacity onPress={() => { setQ(''); setPickCli(true); }} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm }}>
                <Text style={{ color: cliente ? colors.text : colors.muted, fontSize: 14, fontWeight: cliente ? '700' : '400' }}>
                  {cliente
                    ? `${cliente.es_proveedor && !cliente.es_cliente ? '🏭' : '👤'} ${cliente.name} · ${docCanonico(cliente.doc_letter, cliente.doc_number)}`
                    : 'Busca el cliente o proveedor (nombre, cédula, RIF, teléfono…)'}
                </Text>
                {cliente ? (
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    {rolesDe(cliente as any)}
                    {(cliente as any).company_id ? ' · 🏢 empresa interna' : ''}
                  </Text>
                ) : null}
              </TouchableOpacity>
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>¿Qué documento se emite?</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                {DOC_KINDS.map((d) => {
                  const on = docKind === d.key;
                  return (
                    <TouchableOpacity key={d.key} onPress={() => setDocKind(d.key)} style={{ flex: 1, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingVertical: spacing.sm, alignItems: 'center' }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 13 }}>{on ? '☑' : '☐'} {d.icon} {d.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>Las dos llevan precio. La nota de entrega no es documento fiscal.</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Fecha</Text>
              <DateField value={saleDate} onChange={setSaleDate} />
            </Card>

            {/* Renglones */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Renglones (material del inventario y/o servicios)</Text>
              {items.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 12, fontStyle: 'italic' }}>Todavía no hay renglones. Agrega abajo.</Text>
              ) : items.map((it, i) => (
                <View key={i} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }}>
                      {it.kind === 'servicio' ? '🧰' : '📦'} {it.name}
                    </Text>
                    <TouchableOpacity onPress={() => removeItem(i)}><Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕</Text></TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: 4, alignItems: 'flex-end' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>Cantidad</Text>
                      <TextInput value={String(it.qty)} onChangeText={(t) => setItem(i, { qty: leerNumero(t) })} keyboardType="decimal-pad" inputMode="decimal" style={input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>Precio $ (referencial, editable)</Text>
                      <TextInput value={String(it.price)} onChangeText={(t) => setItem(i, { price: leerNumero(t) })} keyboardType="decimal-pad" inputMode="decimal" style={input} />
                    </View>
                    <View style={{ minWidth: 78, alignItems: 'flex-end', paddingBottom: spacing.sm }}>
                      <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>{fmtUsd(lineaTotal(it))}</Text>
                    </View>
                  </View>

                  {/* 🚜 A QUÉ MÁQUINA se asignó este renglón (+ Material, + Servicio o + Renglón libre).
                      El nombre, serial y placa quedan CONGELADOS en el renglón y salen en el papel. */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 4 }}>
                    <TouchableOpacity
                      onPress={() => abrirSelectorMaquina(i)}
                      style={{ flex: 1, paddingVertical: 6, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderStyle: it.maquina ? 'solid' : 'dashed', borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
                    >
                      <Text style={{ color: it.maquina ? colors.text : colors.brandText, fontSize: 12, fontWeight: '700' }}>
                        {it.maquina ? `🚜 ${it.maquina}` : '🚜 ¿A cuál máquina? (opcional)'}
                      </Text>
                      {it.maquina && (it.maquina_serial || it.maquina_placa) ? (
                        <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                          {[it.maquina_serial ? `Serial ${it.maquina_serial}` : '', it.maquina_placa ? `Placa ${it.maquina_placa}` : ''].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                    {it.maquina ? (
                      <TouchableOpacity onPress={() => setItem(i, { maquina_id: null, maquina: null, maquina_serial: null, maquina_placa: null })}>
                        <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>quitar</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
                <TouchableOpacity onPress={() => { setQ(''); setPickMat(true); }} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>＋ 📦 Material</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setQ(''); setNuevoSrv(''); setPickSrv(true); }} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>＋ 🧰 Servicio</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPickLibre(true)} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>＋ 📝 Renglón libre</Text>
                </TouchableOpacity>
              </View>
            </Card>

            {/* Totales */}
            <Card>
              <TouchableOpacity onPress={() => setConIva((v) => !v)} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 15 }}>{conIva ? '☑️' : '⬜'}</Text>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 }}>Cobrar IVA ({IVA_PCT}%)</Text>
              </TouchableOpacity>
              <View style={{ marginTop: spacing.sm, gap: 3 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>Subtotal</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{fmtUsd(cuenta.subtotal)}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>{conIva ? `IVA ${IVA_PCT}%` : 'Exento de IVA'}</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{conIva ? fmtUsd(cuenta.iva) : '—'}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 4 }}>
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>TOTAL</Text>
                  <Text style={{ color: colors.brandText, fontSize: 16, fontWeight: '900' }}>{fmtUsd(cuenta.total)}</Text>
                </View>
                <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'right' }}>
                  {tasaForm > 0 ? `${fmtBs(totalBs)} · tasa BCV Bs ${tasaForm}/$` : 'Sin tasa BCV: no se puede mostrar el equivalente en Bs'}
                </Text>
              </View>
            </Card>

            {/* Estado, cobro y sincronización con Por cobrar */}
            <SelectorEstadoVentaInline
              estado={estadoVenta}
              onChangeEstado={setEstadoVenta}
              metodo={metodo}
              onChangeMetodo={setMetodo}
              abonoTexto={abonoForm}
              onChangeAbonoTexto={setAbonoForm}
              referencia={referenciaForm}
              onChangeReferencia={setReferenciaForm}
              totalUsd={cuenta.total}
              tasaBs={tasaForm}
              clienteNombre={cliente?.name ?? editVenta?.client_name ?? null}
            />

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Nota (opcional)</Text>
              <TextInput value={note} onChangeText={setNote} placeholder="Observación…" placeholderTextColor={colors.muted} style={input} />
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity onPress={reset} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardar} disabled={busy} style={{ flex: 2, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>
                  {busy ? 'Guardando…' : editVenta ? `💾 Guardar cambios · ${fmtUsd(cuenta.total)}` : `💰 Registrar venta · ${fmtUsd(cuenta.total)}`}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* A quién se le factura. Es el MISMO componente que usa 🧰 Ventas de
              servicio: dos selectores parecidos se desincronizan —a uno le agregan
              las empresas y al otro no— y el mismo cliente termina escrito de dos
              maneras distintas. Ver components/ContactoPicker.tsx. */}
          <ContactoPicker
            visible={pickCli}
            contactos={clientes as any}
            empresas={empresas}
            machinery={machinery}
            canWrite={canWrite}
            usuarioId={session?.user?.id ?? null}
            onCerrar={() => setPickCli(false)}
            onCambio={refetchClientes}
            onElegir={(id: string) => { setClientId(id); setPickCli(false); }}
          />

          {/* Selector de MATERIAL del inventario */}
          <Modal visible={pickMat} animationType="slide" onRequestClose={() => setPickMat(false)}>
            <Screen>
              <SectionTitle>Material del inventario</SectionTitle>
              <TextInput value={q} onChangeText={setQ} placeholder="Busca el material…" placeholderTextColor={colors.muted} style={input} />
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {matFiltrado.map((m) => (
                  <TouchableOpacity key={m.id} onPress={() => addMaterial(m)} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{m.name}</Text>
                    <Text style={{ color: (Number(m.stock) || 0) > 0 ? colors.muted : colors.danger, fontSize: 12 }}>
                      Existencia {Number(m.stock) || 0} {m.unit ?? ''} · precio referencial {fmtUsd(m.avg_cost)}
                    </Text>
                  </TouchableOpacity>
                ))}
                {matFiltrado.length === 0 ? <Text style={{ color: colors.muted, marginTop: spacing.md }}>Sin resultados.</Text> : null}
              </ScrollView>
              <TouchableOpacity onPress={() => setPickMat(false)} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text></TouchableOpacity>
            </Screen>
          </Modal>

          {/* Selector de SERVICIO (catálogo que se va llenando solo) */}
          <Modal visible={pickSrv} animationType="slide" onRequestClose={() => setPickSrv(false)}>
            <Screen>
              <SectionTitle>Servicio</SectionTitle>
              <TextInput value={q} onChangeText={setQ} placeholder="Busca el servicio…" placeholderTextColor={colors.muted} style={input} />
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {srvFiltrado.map((s) => (
                  <TouchableOpacity key={s.id} onPress={() => addServicio(s)} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{s.name}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{s.description ? `${s.description} · ` : ''}{fmtUsd(s.price)}</Text>
                  </TouchableOpacity>
                ))}
                {srvFiltrado.length === 0 ? <Text style={{ color: colors.muted, marginTop: spacing.md }}>Sin resultados: escribe el servicio abajo y quedará guardado.</Text> : null}
              </ScrollView>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>¿Es un servicio nuevo? Escríbelo y queda en el catálogo:</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4 }}>
                <TextInput value={nuevoSrv} onChangeText={setNuevoSrv} placeholder="Ej. Traslado de maquinaria" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} />
                <TouchableOpacity onPress={crearServicio} disabled={!nuevoSrv.trim()} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center', opacity: nuevoSrv.trim() ? 1 : 0.5 }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>＋ Crear</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => setPickSrv(false)} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text></TouchableOpacity>
            </Screen>
          </Modal>

          {/* Modal para renglón libre (concepto no inventariado) */}
          <Modal visible={pickLibre} animationType="slide" onRequestClose={() => setPickLibre(false)}>
            <Screen>
              <ScrollView keyboardShouldPersistTaps="handled">
                <SectionTitle>Renglón libre (sin descontar almacén)</SectionTitle>
                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Descripción / concepto</Text>
                  <TextInput value={libreName} onChangeText={setLibreName} placeholder="Ej. Suministro especial / flete…" placeholderTextColor={colors.muted} style={input} />
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Unidad</Text>
                      <TextInput value={libreUnit} onChangeText={setLibreUnit} placeholder="UND" placeholderTextColor={colors.muted} style={input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Cantidad</Text>
                      <TextInput value={libreQty} onChangeText={setLibreQty} keyboardType="decimal-pad" inputMode="decimal" style={input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Precio $</Text>
                      <TextInput value={librePrice} onChangeText={setLibrePrice} keyboardType="decimal-pad" inputMode="decimal" style={input} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }}>
                    <TouchableOpacity
                      onPress={() => abrirSelectorMaquina('libre')}
                      style={{ flex: 1, paddingVertical: 8, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderStyle: libreMaqItem?.maquina ? 'solid' : 'dashed', borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
                    >
                      <Text style={{ color: libreMaqItem?.maquina ? colors.text : colors.brandText, fontSize: 12, fontWeight: '700' }}>
                        {libreMaqItem?.maquina ? `🚜 ${libreMaqItem.maquina}` : '🚜 ¿A cuál máquina? (opcional)'}
                      </Text>
                      {libreMaqItem?.maquina && (libreMaqItem.maquina_serial || libreMaqItem.maquina_placa) ? (
                        <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                          {[libreMaqItem.maquina_serial ? `Serial ${libreMaqItem.maquina_serial}` : '', libreMaqItem.maquina_placa ? `Placa ${libreMaqItem.maquina_placa}` : ''].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                    {libreMaqItem?.maquina ? (
                      <TouchableOpacity onPress={() => setLibreMaqItem(null)}>
                        <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>quitar</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </Card>
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                  <TouchableOpacity onPress={() => { setPickLibre(false); setLibreMaqItem(null); }} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={addRenglonLibre} style={{ flex: 2, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                    <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>＋ Agregar renglón</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </Screen>
          </Modal>

          {/* 🚜 Selector de MÁQUINA para cualquier renglón (+ Material, + Servicio o + Renglón libre).
              Va al final para quedar siempre por encima de otros modales (incluido Renglón libre). */}
          <MaquinaPicker
            visible={pickMaq !== null}
            contactoId={clientId || null}
            contactoNombre={cliente?.name ?? null}
            companyId={(cliente as any)?.company_id ?? null}
            companies={empresas as any}
            maquinas={maquinasContacto.filter((m) => m.contacto_id === clientId)}
            machinery={machinery as any}
            usuarioId={session?.user?.id ?? null}
            onCerrar={() => setPickMaq(null)}
            onCambio={refetchMaquinas}
            onEmpresaEnlazada={refetchClientes}
            onElegir={(m: MaquinaContacto) => {
              const seg = maquinaDeRenglon(m) ?? {};
              if (pickMaq === 'libre') setLibreMaqItem(seg);
              else if (typeof pickMaq === 'number') setItem(pickMaq, seg);
              setPickMaq(null);
            }}
          />
        </Screen>
      </Modal>
      {/* Al final: en web gana el último modal montado. */}
      <VentaEstadoModal
        venta={ventaEstadoModal}
        tasaBs={rate || 0}
        busy={estadoBusy}
        onClose={() => setVentaEstadoModal(null)}
        onConfirmar={confirmarCambioEstadoRapido}
      />
      {docOpciones.modal}
    </Screen>
  );
}

// ============================================================================
// PESTAÑA 2 · HISTORIAL (filtrable por fechas y por todas las características)
// ============================================================================
function HistorialTab() {
  const { colors } = useTheme();
  const toast = useToast();
  const { data: ventas, loading } = useTable<Sale>('sales', { orderBy: 'sale_date', ascending: false, realtimeFrom: 'sales' });
  const { data: clientes } = useTable<SalesClient>('contactos', { orderBy: 'name' });

  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [texto, setTexto] = useState('');
  const [docKind, setDocKind] = useState<VentaDocKind | 'todas'>('todas');
  const [cobranza, setCobranza] = useState<FiltroCobranzaVenta>('todas');
  const [metodo, setMetodo] = useState<MetodoPago | 'todos'>('todos');
  const [clientId, setClientId] = useState<string>('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);

  const filtro: VentaFiltro = { desde, hasta, texto, docKind, cobranza, metodo, clientId: clientId || null };
  const rows = useMemo(() => filtrarVentas(ventas, filtro), [ventas, desde, hasta, texto, docKind, cobranza, metodo, clientId]);
  const tot = useMemo(() => totalesVentas(rows), [rows]);
  const grupos = useMemo(() => porCliente(rows), [rows]);

  const limpiar = () => { setDesde(''); setHasta(''); setTexto(''); setDocKind('todas'); setCobranza('todas'); setMetodo('todos'); setClientId(''); };

  const pdf = async () => {
    setPdfBusy(true);
    try {
      const esc = (s: any) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
      const filas = rows.map((v) => `<tr>
        <td>${esc(dmy(v.sale_date))}</td><td>${esc(v.doc_number)}</td><td>${esc(docKindLabel(v.doc_kind))}</td>
        <td class="l">${esc(v.client_name)}</td><td>${esc(v.client_doc ?? '')}</td>
        <td class="l">${esc(etiquetaCobranzaVenta(v))}</td><td>${esc(v.condicion === 'contado' ? metodoLabel(v.payment_method) : '—')}</td>
        <td class="r">${esc(fmtUsd(v.total))}</td><td class="r">${esc(fmtBs(v.total_bs))}</td></tr>`).join('');
      const porCli = grupos.map((g) => `<tr><td class="l">${esc(g.name)}</td><td>${esc(g.doc)}</td><td class="c">${g.ventas.length}</td><td class="r">${esc(fmtUsd(g.usd))}</td><td class="r">${esc(fmtUsd(g.credito))}</td></tr>`).join('');
      const rango = desde || hasta ? `${desde ? dmy(desde) : '…'} a ${hasta ? dmy(hasta) : '…'}` : 'Todo el histórico';
      await exportPdf(`
        <style>
          *{font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
          h1{font-size:18px;margin:0;color:#16324F} .sub{color:#555;font-size:12px;margin:2px 0 12px}
          table{border-collapse:collapse;width:100%;font-size:11px;margin-bottom:14px}
          th,td{border:1px solid #ccc;padding:5px 6px;text-align:center}
          th{background:#16324F;color:#fff} td.l{text-align:left} td.r{text-align:right;font-weight:700} td.c{text-align:center}
          .sect{font-size:13px;font-weight:800;color:#16324F;margin:14px 0 6px}
          .kpis{display:flex;gap:10px;margin-bottom:12px}
          .kpi{flex:1;border:1px solid #E2E8F0;border-radius:8px;padding:8px;text-align:center}
          .kpi b{display:block;font-size:16px;color:#16324F}
        </style>
        <h1>💰 Historial de ventas</h1>
        <div class="sub">${esc(rango)} · ${rows.length} venta(s)</div>
        <div class="kpis">
          <div class="kpi"><b>${rows.length}</b>Ventas</div>
          <div class="kpi"><b>${esc(fmtUsd(tot.usd))}</b>Total</div>
          <div class="kpi"><b>${esc(fmtUsd(tot.contado))}</b>Contado</div>
          <div class="kpi"><b>${esc(fmtUsd(tot.credito))}</b>Crédito</div>
        </div>
        <div class="sect">Ventas</div>
        <table><thead><tr><th>Fecha</th><th>Documento</th><th>Tipo</th><th class="l">Cliente</th><th>C.I./RIF</th><th>Condición</th><th>Método</th><th>Total $</th><th>Total Bs</th></tr></thead>
        <tbody>${filas || '<tr><td colspan="9">Sin ventas en el filtro.</td></tr>'}</tbody></table>
        <div class="sect">Resumen por cliente</div>
        <table><thead><tr><th class="l">Cliente</th><th>C.I./RIF</th><th>Ventas</th><th>Total $</th><th>A crédito $</th></tr></thead>
        <tbody>${porCli || '<tr><td colspan="5">—</td></tr>'}</tbody></table>
      `, `Historial de ventas (${desde || 'inicio'} a ${hasta || 'hoy'})`);
    } catch (e: any) { toast.error('No se pudo generar el PDF: ' + (e?.message ?? e)); }
    finally { setPdfBusy(false); }
  };

  const excel = () => {
    if (rows.length === 0) {
      toast.info('No hay ventas para exportar con los filtros actuales.');
      return;
    }
    setExcelBusy(true);
    try {
      const clienteNombre = clientId ? (clientes.find((c) => c.id === clientId)?.name ?? null) : null;
      const res = descargarVentasExcel(rows, { filtro, clienteNombre });
      if (res.ok) {
        toast.success(`Excel descargado (${res.count} venta(s)).`);
      } else {
        toast.error('La descarga directa de Excel está disponible desde el navegador web.');
      }
    } catch (e: any) {
      toast.error('No se pudo generar el Excel: ' + (e?.message ?? e));
    } finally {
      setExcelBusy(false);
    }
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;
  const chip = (label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity key={label} onPress={onPress} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </TouchableOpacity>
  );

  if (loading) return <Screen><ConfigBanner /><SkeletonList /></Screen>;

  return (
    <Screen>
      <ConfigBanner />
      <Card>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '800', marginBottom: spacing.xs }}>FILTROS</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Desde</Text>
            <DateField value={desde} onChange={setDesde} placeholder="Inicio" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Hasta</Text>
            <DateField value={hasta} onChange={setHasta} placeholder="Hoy" />
          </View>
        </View>
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm, marginBottom: 2 }}>Buscar (cliente, documento, renglón, método…)</Text>
        <TextInput value={texto} onChangeText={setTexto} placeholder="🔎 Escribe cualquier característica…" placeholderTextColor={colors.muted} style={input} />

        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm, marginBottom: 2 }}>Documento</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {chip('Todas', docKind === 'todas', () => setDocKind('todas'))}
          {DOC_KINDS.map((d) => chip(`${d.icon} ${d.label}`, docKind === d.key, () => setDocKind(d.key)))}
        </View>

        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm, marginBottom: 2 }}>Estado / Cobranza</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {chip('Todas', cobranza === 'todas', () => setCobranza('todas'))}
          {chip('🟢 Contado', cobranza === 'contado', () => setCobranza('contado'))}
          {chip('🟠 Crédito', cobranza === 'credito', () => setCobranza('credito'))}
          {chip('🕓 Por cobrar', cobranza === 'por_cobrar_abierta', () => setCobranza('por_cobrar_abierta'))}
          {chip('🟡 Abonadas', cobranza === 'abonada', () => setCobranza('abonada'))}
          {chip('✅ Cobradas', cobranza === 'cobrada', () => setCobranza('cobrada'))}
          {chip('⚠️ Sin enviar', cobranza === 'sin_enviar', () => setCobranza('sin_enviar'))}
        </View>

        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm, marginBottom: 2 }}>Método de pago</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {chip('Todos', metodo === 'todos', () => setMetodo('todos'))}
          {METODOS_PAGO.map((m) => chip(`${m.icon} ${m.label}`, metodo === m.key, () => setMetodo(m.key)))}
        </View>

        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm, marginBottom: 2 }}>Cliente</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {chip('Todos', !clientId, () => setClientId(''))}
          {clientes.slice(0, 30).map((c) => chip(c.name, clientId === c.id, () => setClientId(c.id)))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
          <TouchableOpacity onPress={limpiar} style={{ flexGrow: 1, minWidth: 100, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>✕ Limpiar</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={pdf} disabled={pdfBusy} style={{ flexGrow: 2, minWidth: 150, backgroundColor: '#B91C1C', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: pdfBusy ? 0.6 : 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{pdfBusy ? 'Generando…' : '📄 Descargar PDF'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={excel} disabled={excelBusy} style={{ flexGrow: 2, minWidth: 155, backgroundColor: '#15803D', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: excelBusy ? 0.6 : 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{excelBusy ? 'Generando…' : '📥 Descargar Excel'}</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Totales */}
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
        {[
          { k: 'Ventas', v: String(tot.ventas), c: colors.text },
          { k: 'Total', v: fmtUsd(tot.usd), c: colors.brandText },
          { k: 'Contado', v: fmtUsd(tot.contado), c: colors.success },
          { k: 'Crédito', v: fmtUsd(tot.credito), c: colors.warning },
        ].map((x) => (
          <Card key={x.k} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.sm }}>
            <Text style={{ color: x.c, fontWeight: '900', fontSize: 15 }}>{x.v}</Text>
            <Text style={{ color: colors.muted, fontSize: 10 }}>{x.k}</Text>
          </Card>
        ))}
      </View>

      <SectionTitle>Por cliente</SectionTitle>
      {grupos.length === 0 ? (
        <EmptyState title="Sin ventas" subtitle="Ajusta los filtros o registra una venta." />
      ) : grupos.map((g) => (
        <ExpandableCard
          key={g.key}
          summary={
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>👤 {g.name}</Text>
                <Text style={{ color: colors.brandText, fontWeight: '900' }}>{fmtUsd(g.usd)}</Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {g.doc ? `${g.doc} · ` : ''}{g.ventas.length} venta(s){g.credito > 0 ? ` · 🟠 a crédito ${fmtUsd(g.credito)}` : ''}
              </Text>
            </View>
          }
          detail={
            <View style={{ gap: 4 }}>
              {g.ventas.map((v) => (
                <Text key={v.id} style={{ color: colors.muted, fontSize: 12 }}>
                  {dmy(v.sale_date)} · {v.doc_number} · {docKindLabel(v.doc_kind)} · {etiquetaCobranzaVenta(v)} · <Text style={{ fontWeight: '800', color: colors.text }}>{fmtUsd(v.total)}</Text>
                </Text>
              ))}
            </View>
          }
        />
      ))}
      <View style={{ height: spacing.xl }} />
    </Screen>
  );
}

// ============================================================================
// PESTAÑA 3 · CLIENTES (catálogo amarrado a CÉDULA o RIF, sin duplicados)
// ============================================================================
function ClientesTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const { session } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: clientes, loading, refetch } = useTable<SalesClient>('contactos', { orderBy: 'name', realtimeFrom: 'contactos' });

  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  // El cliente que se está editando (null = uno nuevo). El formulario —campos,
  // validación y guardado— vive en <ContactoForm>, compartido con NUEVA VENTA.
  const [editando, setEditando] = useState<SalesClient | null>(null);

  const lista = useMemo(() => buscarClientes(clientes, q), [clientes, q]);

  const abrirNuevo = () => { setEditando(null); setOpen(true); };
  const abrirEditar = (c: SalesClient) => { setEditando(c); setOpen(true); };

  const borrar = async (c: SalesClient) => {
    const ok = await confirm({ title: 'Eliminar cliente', message: `¿Eliminar a "${c.name}"?\n\nNo se puede si tiene ventas o cuentas registradas.`, confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    const { error } = await supabase.from('contactos').delete().eq('id', c.id);
    if (error) return toast.error(/foreign key|violates/i.test(error.message) ? 'No se puede: ese cliente ya tiene ventas o cuentas.' : error.message);
    await refetch(); toast.success('Cliente eliminado.');
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;
  if (loading) return <Screen><ConfigBanner /><SkeletonList /></Screen>;

  return (
    <Screen>
      <ConfigBanner />
      <TextInput value={q} onChangeText={setQ} placeholder="🔎 Busca por nombre, apellido, cédula, RIF, teléfono, correo, dirección…" placeholderTextColor={colors.muted} style={[input, { marginBottom: spacing.sm }]} />
      {canWrite ? (
        <TouchableOpacity onPress={abrirNuevo} style={{ backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginBottom: spacing.sm }}>
          <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>＋ Agregar persona o proveedor</Text>
        </TouchableOpacity>
      ) : null}

      {lista.length === 0 ? (
        <EmptyState title={q ? 'Sin resultados' : 'Sin clientes'} subtitle={q ? 'Prueba con otro dato.' : 'Registra a quién le vendes y a quién le compras.'} />
      ) : lista.map((c) => (
        <Card key={c.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{c.name}{c.es_proveedor ? ' · 🏭' : ''}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                {docTipoLabel(c.doc_letter)} {docCanonico(c.doc_letter, c.doc_number)}
                {c.phone ? ` · 📞 ${c.phone}` : ''}{c.email ? ` · ✉️ ${c.email}` : ''}
              </Text>
              {c.address ? <Text style={{ color: colors.muted, fontSize: 12 }}>📍 {c.address}</Text> : null}
            </View>
            {canWrite ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TouchableOpacity onPress={() => abrirEditar(c)}><Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => borrar(c)}><Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️</Text></TouchableOpacity>
              </View>
            ) : null}
          </View>
        </Card>
      ))}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editando ? 'Editar cliente' : 'Nuevo cliente o proveedor'}</SectionTitle>
            {/* EL MISMO formulario que sale dentro de NUEVA VENTA (23-sep-2026).
                Antes esta pestaña tenía el suyo propio, copiado: el mismo cliente
                quedaba escrito distinto según por dónde se hubiera creado. */}
            <ContactoForm
              contacto={editando}
              contactos={clientes}
              usuarioId={session?.user?.id ?? null}
              onCancelar={() => setOpen(false)}
              onGuardado={async (c: SalesClient) => {
                setOpen(false);
                await refetch();
                toast.success(editando ? `${c.name} actualizado.` : `${c.name} quedó registrado.`);
              }}
            />
            <View style={{ height: spacing.xl }} />
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

// ============================================================================
// PANTALLA
// ============================================================================
const TABS = [
  { key: 'ventas', label: 'Ventas', icon: '💰' },
  { key: 'historial', label: 'Historial', icon: '📊' },
  { key: 'clientes', label: 'Clientes', icon: '👥' },
  { key: 'servicios', label: 'Ventas de servicio', icon: '🧰' },
  { key: 'presupuestos', label: 'Presupuestos de maquinaria', icon: '💼' },
];

export default function VentasScreen() {
  const { colors } = useTheme();
  const { moduleLevel } = useAuth();
  const canWrite = levelMeets(moduleLevel('ventas'), 'escritura');
  const [active, setActive] = useState('ventas');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {TABS.map((t) => {
            const on = t.key === active;
            return (
              <TouchableOpacity key={t.key} onPress={() => setActive(t.key)} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}>
                <Text style={{ fontSize: 15 }}>{t.icon}</Text>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 13 }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      <View style={{ flex: 1 }}>
        {active === 'ventas' ? <VentasTab canWrite={canWrite} />
          : active === 'historial' ? <HistorialTab />
          : active === 'clientes' ? <ClientesTab canWrite={canWrite} />
          : active === 'presupuestos' ? <PresupuestosTab canWrite={canWrite} />
          : <VentaServiciosTab canWrite={canWrite} />}
      </View>
    </View>
  );
}
