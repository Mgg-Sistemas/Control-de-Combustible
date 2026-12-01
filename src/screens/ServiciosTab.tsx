// ============================================================================
// 🧰 SERVICIOS Y MANO DE OBRA — Submódulo de Compras conectado con Por Pagar
// ============================================================================
// Permite registrar mano de obra y servicios mecánicos de:
//   - 🚜 Maquinaria pesada y camiones (siempre con Código + PLACA + Serial)
//   - 🚗 Carros, camionetas y motos (siempre con Nombre + PLACA, y alta rápida)
//   - 🧱 Obras civiles / obreros de construcción (Área / Frente / Obra)
//
// Cada renglón separa Mano de Obra vs. Repuesto/Insumo, etiqueta el sistema
// intervenido (Motor, Caja, Cajetín, Cámaras, Inyectores, Filtros…), descuenta
// opcionalmente stock de almacén y sincroniza de forma idempotente (sin duplicar
// al editar) con Cuentas por Pagar (`public.cuentas`), mostrando en vivo el
// estado de pago (Pendiente / Abonado / Pagado).
// ============================================================================
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Image, Linking, Platform } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, Loading, ExpandableCard, AccordionGroup } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import { useConfirm } from '../components/ConfirmProvider';
import { useTable } from '../hooks/useTable';
import {
  Company,
  Cuenta,
  CuentaAbono,
  DestinoServicio,
  ServicioItem,
  ServicioRecord,
  ServiceCategory,
  ServiceKind,
  Supplier,
  TipoGastoServicio,
  Vehicle,
} from '../types/database';
import { generalCompanies } from '../lib/companies';
import { SupplierListPicker } from '../components/SelectoresComprasList';
import { pickAndUploadDocFile, takeAndUploadDocPhoto } from '../lib/photo';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { cmpText, norm, onlyDecimal } from '../lib/text';
import { leerNumero, textoDeCampo } from '../lib/numeros';
import { caracasParts } from '../lib/jornada';
import {
  CONDICIONES_PAGO_CHIPS,
  detectarDiasCreditoChip,
  toggleChipCondicionPago,
  extraerCondicionesPago,
  limpiarCondicionesPagoDeNota,
  inyectarCondicionesPagoEnNota,
  inyectarIvaEnCuentaNota,
} from '../lib/cuentasPago';
import { inyectarEmpresaEnNota } from '../lib/cuentasEmpresa';
import { ComprasViewToggle, useComprasVista } from '../components/compras/ComprasViewToggle';
import { ComprasListaTable } from '../components/compras/ComprasListaTable';
import { ComprasDetalleModal } from '../components/compras/ComprasDetalleModal';
import { OrdenVistaItem, construirFilasLista } from '../lib/comprasVista';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  construirConceptoCxpDeServicio,
  construirDesgloseEquiposDeServicio,
  cuentaEsDeServicio,
  DESTINOS_SERVICIO,
  etiquetaMaquinariaConPlaca,
  etiquetaObraDestino,
  etiquetaVehiculoConPlaca,
  placaVisible,
  SISTEMAS_INTERVENCION,
} from '../lib/serviciosManoObra';

const usd = (n: number) =>
  `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
const parseNum = leerNumero;
const todayISO = () => caracasParts(new Date()).iso;
const itemsSubtotal = (items: ServicioItem[]) =>
  Math.round((items || []).reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0) * 100) / 100;

type Mach = {
  id: string;
  code: string;
  plate: string | null;
  serial: string | null;
  identifier: string | null;
  marca: string | null;
  modelo: string | null;
  tipo: string | null;
  clasificacion: string | null;
  encargado: string | null;
  company_id: string | null;
  company?: { name: string } | null;
};
type Inv = { id: string; name: string; unit: string | null };

const BLANK: ServicioItem = {
  categoria: 'MANTENIMIENTO DE MAQUINARIA',
  tipo: 'MANO DE OBRA MECANICA',
  destino_tipo: 'maquinaria',
  machinery_id: null,
  vehicle_id: null,
  area_obra: null,
  placa: null,
  sistema: 'MOTOR',
  tipo_gasto: 'mano_obra',
  machine_label: '',
  qty: 1,
  price: 0,
  usa_inventario: false,
  item_id: null,
  item_name: '',
  detalle: '',
};

const AREAS_OBRA_SUGERIDAS = [
  'BASE GENERAL',
  'TALLER MECÁNICO',
  'COCINA / COMEDOR',
  'CABAÑAS',
  'GALPÓN / ALMACÉN',
  'CARBOZULIA',
  'FRENTE DE OBRA',
];

const TIPOS_VEHICULO_RAPIDOS = ['MOTO', 'CARRO', 'CAMIONETA', 'CAMIÓN'];

function masDiasISO(iso: string, n: number): string {
  const [y, m, d] = (iso || todayISO()).split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + n);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

function limpiarTagsInternosNotaSrv(nota?: string | null): string {
  return limpiarCondicionesPagoDeNota(String(nota ?? ''))
    .replace(/\[IVA_CUENTA:[^\]]*\]/gi, '')
    .trim();
}

const SIN_PERMISO_CXP =
  'El servicio se guardó, pero tu usuario no tiene permiso de escritura en Cuentas por Pagar. Pide a Administración/Pagos que pulse «💸 Enviar a Por Pagar» en la tarjeta del servicio.';

export function ServiciosTab({
  canWrite,
  onGoToAires,
  onOpenInteligenciaFlota,
}: {
  canWrite: boolean;
  onGoToAires?: () => void;
  onOpenInteligenciaFlota?: () => void;
}) {
  const { colors } = useTheme();
  const { session } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [syncingCxpId, setSyncingCxpId] = useState<string | null>(null);
  const [modoVista, setModoVista] = useComprasVista('servicios', session?.user?.id, ['actual', 'lista']);
  const [qSrv, setQSrv] = useState('');
  const [filtroRubro, setFiltroRubro] = useState<'todos' | 'maquinaria' | 'vehiculo' | 'obra' | 'aires' | 'pendientes_cxp'>('todos');
  const [detalleSrvId, setDetalleSrvId] = useState<string | null>(null);

  const { data: serviciosRaw, loading, refetch } = useTable<ServicioRecord>('servicios', {
    orderBy: 'created_at',
    ascending: false,
    realtimeFrom: 'servicios',
  });
  const servicios = useMemo(() => serviciosRaw.filter((s) => s.code !== 'AC-CATALOG-MASTER'), [serviciosRaw]);
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: suppliers, refetch: refetchSuppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const { data: cats, refetch: refetchCats } = useTable<ServiceCategory>('service_categories', { orderBy: 'name' });
  const { data: kinds, refetch: refetchKinds } = useTable<ServiceKind>('service_kinds', { orderBy: 'name' });
  const { data: machinery } = useTable<Mach>('machinery', {
    select: 'id, code, plate, serial, identifier, marca, modelo, tipo, clasificacion, encargado, company_id, company:company_id(name)',
    orderBy: 'code',
  });
  const { data: vehicles, refetch: refetchVehicles } = useTable<Vehicle>('vehicles', { orderBy: 'plate' });
  const { data: invItems } = useTable<Inv>('inventory_items', { select: 'id, name, unit', orderBy: 'name' });
  const { data: cuentas, refetch: refetchCuentas } = useTable<Cuenta>('cuentas', { orderBy: 'created_at', ascending: false });
  const { data: abonos } = useTable<CuentaAbono>('cuenta_abonos');

  const abonosPorCuenta = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of abonos) {
      m.set(a.cuenta_id, Math.round(((m.get(a.cuenta_id) || 0) + (Number(a.monto) || 0)) * 100) / 100);
    }
    return m;
  }, [abonos]);

  const buscarCuentaDeServicio = (s: Pick<ServicioRecord, 'id' | 'code'>): Cuenta | null =>
    cuentas.find((c) => cuentaEsDeServicio(c, s)) ?? null;

  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa');
  const supplierName = (id: string | null) => (id ? suppliers.find((s) => s.id === id)?.name ?? '—' : '—');

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  const [supplier, setSupplier] = useState('');
  const [serviceDate, setServiceDate] = useState(todayISO());
  const [numeroFactura, setNumeroFactura] = useState('');
  const [alicuotaIva, setAlicuotaIva] = useState<number>(0);
  const [condicionesPago, setCondicionesPago] = useState('');
  const [enviarPorPagar, setEnviarPorPagar] = useState(true);
  const [vencePorPagar, setVencePorPagar] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<ServicioItem[]>([{ ...BLANK }]);
  const [factura, setFactura] = useState<{ url: string; kind: 'image' | 'pdf'; name: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId] = useState(() => (globalThis as any)?.crypto?.randomUUID?.() ?? String(Date.now()));
  const [preview, setPreview] = useState<ServicioRecord | null>(null);

  const [creandoProv, setCreandoProv] = useState(false);

  // Selectores por renglón: Maquinaria, Vehículos/Motos, Repuesto inventario y Categoría/Tipo
  const [pickMachFor, setPickMachFor] = useState<number | null>(null);
  const [machQ, setMachQ] = useState('');
  const [pickVehFor, setPickVehFor] = useState<number | null>(null);
  const [vehQ, setVehQ] = useState('');
  const [nuevoVehOpen, setNuevoVehOpen] = useState(false);
  const [nvNombre, setNvNombre] = useState('');
  const [nvTipo, setNvTipo] = useState('MOTO');
  const [nvPlaca, setNvPlaca] = useState('');
  const [nvMarca, setNvMarca] = useState('');
  const [nvModelo, setNvModelo] = useState('');
  const [creandoVeh, setCreandoVeh] = useState(false);

  const [pickInvFor, setPickInvFor] = useState<number | null>(null);
  const [invQ, setInvQ] = useState('');
  const [catPick, setCatPick] = useState<{ i: number; field: 'categoria' | 'tipo' } | null>(null);
  const [catQ, setCatQ] = useState('');

  const setItem = (i: number, patch: Partial<ServicioItem>) =>
    setItems((prev) => prev.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const [crudo, setCrudo] = useState<Record<string, string>>({});
  const claveCrudo = (i: number, f: 'qty' | 'price') => `${i}:${f}`;
  const onNumero = (i: number, f: 'qty' | 'price', t: string) => {
    const limpio = onlyDecimal(t);
    setCrudo((r) => ({ ...r, [claveCrudo(i, f)]: limpio }));
    setItem(i, { [f]: parseNum(limpio) } as Partial<ServicioItem>);
  };
  const addLine = () => {
    const ultimo = items[items.length - 1];
    setItems((prev) => [
      ...prev,
      {
        ...BLANK,
        destino_tipo: ultimo?.destino_tipo ?? 'maquinaria',
        categoria: ultimo?.categoria || 'MANTENIMIENTO DE MAQUINARIA',
        machinery_id: ultimo?.machinery_id ?? null,
        vehicle_id: ultimo?.vehicle_id ?? null,
        area_obra: ultimo?.area_obra ?? null,
        placa: ultimo?.placa ?? null,
        machine_label: ultimo?.machine_label ?? '',
      },
    ]);
  };
  const removeLine = (i: number) => {
    setCrudo({});
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, k) => k !== i)));
  };

  const subtotalForm = useMemo(() => itemsSubtotal(items), [items]);
  const ivaMontoForm = useMemo(
    () => (alicuotaIva > 0 ? Math.round(subtotalForm * (alicuotaIva / 100) * 100) / 100 : 0),
    [subtotalForm, alicuotaIva],
  );
  const totalConIvaForm = useMemo(
    () => Math.round((subtotalForm + ivaMontoForm) * 100) / 100,
    [subtotalForm, ivaMontoForm],
  );

  const resetForm = () => {
    setOpen(false);
    setEditingId(null);
    setEditingCode(null);
    setCompany(generalCompanies(companies)[0]?.id ?? '');
    setSupplier('');
    setServiceDate(todayISO());
    setNumeroFactura('');
    setAlicuotaIva(0);
    setCondicionesPago('');
    setEnviarPorPagar(true);
    setVencePorPagar('');
    setNote('');
    setItems([{ ...BLANK }]);
    setCrudo({});
    setFactura(null);
  };

  const abrirNueva = () => {
    resetForm();
    setOpen(true);
  };

  const abrirEditar = (s: ServicioRecord) => {
    setDetalleSrvId(null);
    const ctaVinc = buscarCuentaDeServicio(s);
    setEditingId(s.id);
    setEditingCode(s.code);
    setCompany(s.company_id ?? '');
    setSupplier(s.supplier_id ?? ctaVinc?.supplier_id ?? '');
    setServiceDate(String(s.service_date ?? todayISO()).slice(0, 10));
    setNumeroFactura(s.numero_factura ?? '');
    setAlicuotaIva(Number(s.alicuota_iva ?? ctaVinc?.alicuota_iva ?? 0) || 0);
    setCondicionesPago(extraerCondicionesPago(s.note));
    setEnviarPorPagar(ctaVinc ? ctaVinc.estado !== 'anulada' : Boolean(s.supplier_id));
    setVencePorPagar(ctaVinc?.fecha_vencimiento ?? '');
    setNote(limpiarTagsInternosNotaSrv(s.note));
    setItems(
      (s.items && s.items.length ? s.items : [{ ...BLANK }]).map((it) => ({
        ...BLANK,
        ...it,
        destino_tipo:
          it.destino_tipo ||
          (it.vehicle_id ? 'vehiculo' : it.area_obra ? 'obra' : 'maquinaria'),
        tipo_gasto: it.tipo_gasto || 'mano_obra',
        sistema: it.sistema || 'SERVICIO GENERAL',
      })),
    );
    setCrudo({});
    setFactura(
      s.factura_url
        ? { url: s.factura_url, kind: (s.factura_type as 'image' | 'pdf') ?? 'image', name: s.factura_name ?? 'factura' }
        : null,
    );
    setOpen(true);
  };

  const crearProveedorRapido = async (nombreRaw: string) => {
    const nombre = nombreRaw.trim().toUpperCase();
    if (!nombre) return;
    setCreandoProv(true);
    const { data, error } = await supabase.from('suppliers').insert({ name: nombre }).select('id').single();
    setCreandoProv(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data?.id) {
      toast.error('No se pudo crear el proveedor (revisa tus permisos).');
      return;
    }
    await refetchSuppliers();
    setSupplier(data.id);
    setEnviarPorPagar(true);
    toast.success('Proveedor / mecánico creado.');
  };

  const crearVehiculoRapido = async () => {
    const nombre = nvNombre.trim().toUpperCase();
    const placa = nvPlaca.trim().toUpperCase() || 'SIN PLACA';
    if (!nombre) {
      toast.error('Escribe el nombre o descripción del vehículo o moto (ej. MOTO BERA SBR).');
      return;
    }
    setCreandoVeh(true);
    const { data, error } = await supabase
      .from('vehicles')
      .insert({
        name: nombre,
        vehicle_type: nvTipo,
        plate: placa,
        brand: nvMarca.trim().toUpperCase() || null,
        model: nvModelo.trim().toUpperCase() || null,
        encargado: 'FLOTA / TALLER',
        company_id: company || null,
        active: true,
      })
      .select('id, plate, name, brand, model, vehicle_type');
    setCreandoVeh(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data || data.length === 0) {
      toast.error('No se pudo registrar el vehículo: tu usuario no tiene permiso.');
      return;
    }
    const creado = data[0] as Vehicle;
    await refetchVehicles();
    if (pickVehFor !== null) {
      const catAuto = nvTipo === 'MOTO' ? 'MANTENIMIENTO DE MOTOS' : 'MANTENIMIENTO DE VEHICULOS';
      setItem(pickVehFor, {
        destino_tipo: 'vehiculo',
        vehicle_id: creado.id,
        machinery_id: null,
        area_obra: null,
        placa: placaVisible(creado.plate),
        machine_label: etiquetaVehiculoConPlaca(creado),
        categoria: items[pickVehFor]?.categoria || catAuto,
      });
    }
    setNuevoVehOpen(false);
    setNvNombre('');
    setNvPlaca('');
    setNvMarca('');
    setNvModelo('');
    setPickVehFor(null);
    toast.success(`${nvTipo} registrada y seleccionada.`);
  };

  const adjuntarFacturaArchivo = async () => {
    setSubiendo(true);
    try {
      const res = await pickAndUploadDocFile('servicios', editingId || draftId);
      if (res?.url) {
        setFactura({ url: res.url, kind: (res.kind as 'image' | 'pdf') ?? 'image', name: res.name ?? 'factura' });
        toast.success('Factura adjuntada.');
      } else if (res && 'error' in res && res.error) {
        toast.error(String(res.error));
      }
    } finally {
      setSubiendo(false);
    }
  };

  const tomarFotoFacturaCamara = async () => {
    setSubiendo(true);
    try {
      const res = await takeAndUploadDocPhoto('servicios', editingId || draftId);
      if (res?.ok && res.url) {
        setFactura({ url: res.url, kind: 'image', name: res.name ?? 'foto-factura.jpg' });
        toast.success('Foto de factura tomada y adjuntada.');
      } else if (res?.error) {
        toast.error(res.error);
      }
    } finally {
      setSubiendo(false);
    }
  };

  const guardarNuevosCatalogos = async (rows: ServicioItem[]) => {
    const existCats = new Set(cats.map((c) => norm(c.name)));
    const existKinds = new Set(kinds.map((k) => norm(k.name)));
    const nuevasCats = Array.from(new Set(rows.map((r) => r.categoria.trim()).filter((v) => v && !existCats.has(norm(v)))));
    const nuevosKinds = Array.from(new Set(rows.map((r) => r.tipo.trim()).filter((v) => v && !existKinds.has(norm(v)))));
    if (nuevasCats.length) await supabase.from('service_categories').insert(nuevasCats.map((name) => ({ name }))).then(() => {}, () => {});
    if (nuevosKinds.length) await supabase.from('service_kinds').insert(nuevosKinds.map((name) => ({ name }))).then(() => {}, () => {});
    if (nuevasCats.length) refetchCats();
    if (nuevosKinds.length) refetchKinds();
  };

  const elegirOpcion = async (field: 'categoria' | 'tipo', name: string) => {
    const clean = name.trim().toUpperCase();
    if (!clean) return;
    if (catPick) setItem(catPick.i, { [field]: clean } as Partial<ServicioItem>);
    setCatPick(null);
    setCatQ('');
    const tabla = field === 'categoria' ? 'service_categories' : 'service_kinds';
    const existe = (field === 'categoria' ? cats : kinds).some((o) => norm(o.name) === norm(clean));
    if (!existe) {
      await supabase.from(tabla).insert({ name: clean }).then(() => {}, () => {});
      field === 'categoria' ? refetchCats() : refetchKinds();
    }
  };

  /** Sincroniza de forma idempotente un ServicioRecord con `public.cuentas` (`por_pagar`). */
  const sincronizarConCuentasPorPagar = async (
    srv: {
      id: string;
      code: string;
      company_id: string | null;
      supplier_id: string | null;
      service_date: string;
      items: ServicioItem[];
      total: number;
      numero_factura?: string | null;
      alicuota_iva?: number | null;
      factura_url: string | null;
      note: string | null;
    },
    vencimientoOpt?: string | null,
  ): Promise<{ ok: boolean; error?: string; pagada?: boolean }> => {
    const montoTotal = Math.round((Number(srv.total) || 0) * 100) / 100;
    if (!(montoTotal > 0)) return { ok: false, error: 'El monto total debe ser mayor a $0 para enviar a Por Pagar.' };
    if (!srv.supplier_id) return { ok: false, error: 'Debes elegir un proveedor o mecánico para enviar a Por Pagar.' };

    const srvCode = String(srv.code || '').trim().toUpperCase();
    const docFinal = srv.numero_factura?.trim()
      ? `${srvCode} · FACT ${srv.numero_factura.trim().toUpperCase()}`
      : srvCode;
    const conceptoCxp = construirConceptoCxpDeServicio(srvCode, srv.items || [], srv.numero_factura);
    const desgloseEq = construirDesgloseEquiposDeServicio(srv.items || [], montoTotal, srv.numero_factura || srvCode);

    const maqIdsUnicos = Array.from(new Set(desgloseEq.map((d) => d.machinery_id).filter((x): x is string => Boolean(x))));
    const vehIdsUnicos = Array.from(new Set(desgloseEq.map((d) => d.vehicle_id).filter((x): x is string => Boolean(x))));
    const singleMachId = maqIdsUnicos.length === 1 && vehIdsUnicos.length === 0 ? maqIdsUnicos[0] : null;
    const singleVehId = vehIdsUnicos.length === 1 && maqIdsUnicos.length === 0 ? vehIdsUnicos[0] : null;

    let cuentaExistente = buscarCuentaDeServicio({ id: srv.id, code: srvCode });
    if (!cuentaExistente) {
      const { data: rem } = await supabase
        .from('cuentas')
        .select('*')
        .eq('tipo', 'por_pagar')
        .or(`servicio_id.eq.${srv.id},documento.eq.${srvCode}`)
        .limit(1);
      if (rem && rem.length > 0) cuentaExistente = rem[0] as Cuenta;
    }

    const condSrv = extraerCondicionesPago(srv.note);
    const ivaNum = Number(srv.alicuota_iva ?? 0) || 0;
    const notaHumana = limpiarTagsInternosNotaSrv(srv.note);

    let baseNota = notaHumana;
    if (cuentaExistente?.nota) {
      const tagsConservar: string[] = [];
      for (const rx of [
        /\[APROBADO_CXP:[^\]]*\]/gi,
        /\[RECIBO_PAGO:[^\]]*\]/gi,
        /\[FACTURA_CUENTA:[^\]]*\]/gi,
        /\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi,
      ]) {
        const m = cuentaExistente.nota.match(rx);
        if (m) tagsConservar.push(...m);
      }
      baseNota = [notaHumana, ...tagsConservar].filter(Boolean).join('\n');
    }

    let notaCxp = inyectarEmpresaEnNota(baseNota, srv.company_id, companyName(srv.company_id)) || baseNota;
    notaCxp = inyectarCondicionesPagoEnNota(notaCxp, condSrv || null) || notaCxp;
    notaCxp = inyectarIvaEnCuentaNota(notaCxp, ivaNum) || notaCxp;

    const venceFinal =
      vencimientoOpt !== undefined ? vencimientoOpt || null : cuentaExistente?.fecha_vencimiento || null;

    if (cuentaExistente) {
      if (cuentaExistente.estado === 'pagada') {
        const { data: updPag, error } = await supabase
          .from('cuentas')
          .update({
            servicio_id: srv.id,
            machinery_id: singleMachId,
            vehicle_id: singleVehId,
            equipos_desglose: desgloseEq,
            concepto: conceptoCxp,
            factura_url: srv.factura_url || cuentaExistente.factura_url || null,
            nota: notaCxp || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', cuentaExistente.id)
          .select('id');
        if (error) return { ok: false, error: error.message };
        if (!updPag || updPag.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
        return { ok: true, pagada: true };
      }

      const { data: upd, error } = await supabase
        .from('cuentas')
        .update({
          servicio_id: srv.id,
          supplier_id: srv.supplier_id,
          machinery_id: singleMachId,
          vehicle_id: singleVehId,
          equipos_desglose: desgloseEq,
          concepto: conceptoCxp,
          documento: docFinal,
          factura_url: srv.factura_url || cuentaExistente.factura_url || null,
          alicuota_iva: ivaNum > 0 ? ivaNum : null,
          monto: montoTotal,
          fecha_emision: srv.service_date || todayISO(),
          fecha_vencimiento: venceFinal,
          estado: cuentaExistente.estado === 'anulada' ? 'pendiente' : cuentaExistente.estado,
          nota: notaCxp || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cuentaExistente.id)
        .select('id');
      if (error) return { ok: false, error: error.message };
      if (!upd || upd.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
      return { ok: true };
    }

    const { data: ins, error } = await supabase
      .from('cuentas')
      .insert({
        tipo: 'por_pagar',
        servicio_id: srv.id,
        supplier_id: srv.supplier_id,
        company_id: null,
        machinery_id: singleMachId,
        vehicle_id: singleVehId,
        equipos_desglose: desgloseEq,
        concepto: conceptoCxp,
        documento: docFinal,
        factura_url: srv.factura_url || null,
        alicuota_iva: ivaNum > 0 ? ivaNum : null,
        monto: montoTotal,
        fecha_emision: srv.service_date || todayISO(),
        fecha_vencimiento: venceFinal,
        estado: 'pendiente',
        nota: notaCxp || null,
        created_by: session?.user?.id ?? null,
      })
      .select('id');
    if (error) return { ok: false, error: error.message };
    if (!ins || ins.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
    return { ok: true };
  };

  const enviarTarjetaExistenteAPorPagar = async (s: ServicioRecord) => {
    if (!s.supplier_id) {
      toast.error('Edita primero el servicio y elige el Proveedor / Mecánico para poder enviarlo a Por Pagar.');
      return;
    }
    setSyncingCxpId(s.id);
    const res = await sincronizarConCuentasPorPagar(s);
    setSyncingCxpId(null);
    if (!res.ok) {
      toast.error(res.error || 'No se pudo enviar a Por Pagar.');
      return;
    }
    await refetchCuentas();
    toast.success(`Servicio ${s.code} sincronizado con Cuentas por Pagar.`);
  };

  const crear = async () => {
    if (!company) return toast.error('Elige la empresa.');
    const clean: ServicioItem[] = items
      .map((it) => {
        const dest: DestinoServicio = it.destino_tipo || 'maquinaria';
        const catAuto =
          it.categoria.trim() ||
          DESTINOS_SERVICIO.find((d) => d.key === dest)?.categoriaSugerida ||
          'SERVICIO GENERAL';
        const labelFinal =
          dest === 'obra'
            ? etiquetaObraDestino(it.area_obra)
            : it.machine_label.trim();
        return {
          ...it,
          destino_tipo: dest,
          categoria: catAuto.toUpperCase(),
          tipo: (it.tipo.trim() || it.sistema || 'SERVICIO').toUpperCase(),
          sistema: (it.sistema || 'SERVICIO GENERAL').toUpperCase(),
          tipo_gasto: (it.tipo_gasto || 'mano_obra') as TipoGastoServicio,
          machine_label: labelFinal,
          qty: Number(it.qty) || 0,
          price: Number(it.price) || 0,
          detalle: it.detalle.trim(),
        };
      })
      .filter((it) => it.categoria && Number(it.qty) > 0);

    if (!clean.length) return toast.error('Agrega al menos un renglón con cantidad mayor a 0.');
    if (clean.some((it) => it.usa_inventario && !it.item_id)) {
      return toast.error('Elige el repuesto del inventario en los renglones marcados, o desmarca «Usa repuesto de almacén».');
    }
    if (enviarPorPagar && !supplier) {
      return toast.error('Elige el Proveedor / Mecánico para enviar a Cuentas por Pagar (o desmarca el envío si no aplica).');
    }
    const sub = itemsSubtotal(clean);
    const ivaUsd = alicuotaIva > 0 ? Math.round(sub * (alicuotaIva / 100) * 100) / 100 : 0;
    const totalSrv = Math.round((sub + ivaUsd) * 100) / 100;
    if (enviarPorPagar && !(totalSrv > 0)) {
      return toast.error('Para enviar a Cuentas por Pagar el monto total debe ser mayor a $0.');
    }

    setBusy(true);
    let notaFinal = inyectarCondicionesPagoEnNota(
      note.trim().toUpperCase() || null,
      condicionesPago.trim().toUpperCase() || null,
    );
    notaFinal = inyectarIvaEnCuentaNota(notaFinal, alicuotaIva) || notaFinal;

    const payload = {
      company_id: company,
      supplier_id: supplier || null,
      service_date: serviceDate || todayISO(),
      items: clean,
      total: totalSrv,
      numero_factura: numeroFactura.trim().toUpperCase() || null,
      alicuota_iva: alicuotaIva > 0 ? alicuotaIva : null,
      factura_url: factura?.url ?? null,
      factura_type: factura?.kind ?? null,
      factura_name: factura?.name ?? null,
      note: notaFinal,
    };

    await guardarNuevosCatalogos(clean);
    const resSrv = editingId
      ? await supabase
          .from('servicios')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editingId)
          .select('id, code')
      : await supabase
          .from('servicios')
          .insert({ ...payload, created_by: session?.user?.id ?? null })
          .select('id, code');

    if (resSrv.error) {
      setBusy(false);
      return toast.error(resSrv.error.message);
    }
    const filaGuardada = Array.isArray(resSrv.data) ? resSrv.data[0] : null;
    if (!filaGuardada?.id) {
      setBusy(false);
      return toast.error('No se guardó el servicio: tu usuario no tiene permiso de escritura en Compras.');
    }

    let errorCxp: string | undefined;
    if (enviarPorPagar && supplier && totalSrv > 0) {
      const syncRes = await sincronizarConCuentasPorPagar(
        {
          id: filaGuardada.id,
          code: filaGuardada.code || editingCode || 'SRV',
          ...payload,
        },
        vencePorPagar.trim() || null,
      );
      if (!syncRes.ok) errorCxp = syncRes.error;
    }

    setBusy(false);
    const editado = Boolean(editingId);
    const fueCxp = enviarPorPagar && Boolean(supplier) && totalSrv > 0;
    resetForm();
    await Promise.all([refetch(), refetchCuentas()]);

    if (errorCxp) {
      toast.error(errorCxp);
      return;
    }
    toast.success(
      fueCxp
        ? editado
          ? 'Servicio y su Cuenta por Pagar actualizados con el desglose por equipo.'
          : 'Servicio registrado y enviado automáticamente a Cuentas por Pagar.'
        : editado
          ? 'Servicio actualizado.'
          : 'Servicio registrado.',
    );
  };

  const eliminarServicio = async (s: ServicioRecord) => {
    if (!canWrite) return toast.error('No tienes permiso para eliminar servicios.');
    const usaRepuestos = (s.items || []).some((l) => l.usa_inventario && l.item_id);
    const ctaVinc = buscarCuentaDeServicio(s);
    if (ctaVinc && ctaVinc.estado === 'pagada') {
      return toast.error(`No se puede eliminar ${s.code} porque su Cuenta por Pagar ya figura como PAGADA en Tesorería.`);
    }
    const ok = await confirm({
      title: `Eliminar ${s.code}`,
      message: `¿Seguro que deseas eliminar el servicio ${s.code} por ${usd(s.total)}?${usaRepuestos ? ' Los repuestos descontados del inventario se restituirán automáticamente.' : ''}${ctaVinc ? ' Su cuenta pendiente asociada en Por Pagar pasará a estado Anulada para no dejar cobros huérfanos.' : ''}`,
      confirmText: '🗑️ Sí, eliminar',
      danger: true,
    });
    if (!ok) return;
    setDeletingId(s.id);
    if (ctaVinc && ctaVinc.estado !== 'anulada') {
      await supabase
        .from('cuentas')
        .update({ estado: 'anulada', updated_at: new Date().toISOString() })
        .eq('id', ctaVinc.id)
        .select('id');
    }
    const { data: del, error } = await supabase.from('servicios').delete().eq('id', s.id).select('id');
    setDeletingId(null);
    if (error) return toast.error(error.message);
    if (!del || del.length === 0) return toast.error('No se pudo eliminar el servicio (verifica tus permisos).');
    if (editingId === s.id) resetForm();
    await Promise.all([refetch(), refetchCuentas()]);
    toast.success(`Servicio ${s.code} eliminado.`);
  };

  const verFactura = (s: ServicioRecord) => {
    if (!s.factura_url) return;
    if (Platform.OS === 'web') {
      setPreview(s);
      return;
    }
    Linking.openURL(s.factura_url);
  };

  const machFiltradas = useMemo(() => {
    const list = machQ.trim() ? machinery.filter((m) => coincideBusquedaMaquinaria(m, machQ)) : machinery;
    return list.slice(0, 80);
  }, [machinery, machQ]);

  const vehFiltrados = useMemo(() => {
    const list = vehQ.trim() ? vehicles.filter((v) => coincideBusquedaVehiculo(v, vehQ)) : vehicles;
    return list.slice(0, 80);
  }, [vehicles, vehQ]);

  const invFiltrados = useMemo(() => {
    const q = norm(invQ);
    const list = q ? invItems.filter((it) => norm(it.name).includes(q)) : invItems;
    return list.slice(0, 60);
  }, [invItems, invQ]);

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={{
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.brand : colors.border,
        backgroundColor: on ? colors.brand : colors.surfaceAlt,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
      }}
    >
      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </TouchableOpacity>
  );

  const input = (value: string, onChangeText: (t: string) => void, placeholder: string, extra?: Record<string, unknown>) => (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
        color: colors.text,
      }}
      {...(extra as any)}
    />
  );

  return (
    <Screen>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <SectionTitle>🧰 Servicios y Mano de Obra</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {onOpenInteligenciaFlota ? (
            <TouchableOpacity
              onPress={onOpenInteligenciaFlota}
              style={{
                backgroundColor: colors.brand,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                borderRadius: radius.pill,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>
                📊 Historial por Máquina y Marcas
              </Text>
            </TouchableOpacity>
          ) : null}
          {canWrite ? (
            <TouchableOpacity
              onPress={abrirNueva}
              style={{
                backgroundColor: colors.accent,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                borderRadius: radius.pill,
              }}
            >
              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>＋ Registrar Servicio / Mano de Obra</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
        Registra facturas y mano de obra de mecánicos (maquinaria, camiones, carros, motos) y obreros de construcción, enlazadas automáticamente con Cuentas por Pagar y desglosadas por equipo con su placa.
      </Text>

      {onGoToAires ? (
        <TouchableOpacity
          onPress={onGoToAires}
          activeOpacity={0.8}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.infoSoftBg,
            borderWidth: 1,
            borderColor: colors.infoSoftBorder,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            marginBottom: spacing.sm,
            gap: spacing.xs,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 13 }}>
              ❄️ Control Riguroso de Aires Acondicionados
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
              Semáforo de mantenimiento por unidad, historial y envío directo a Cuentas por Pagar
            </Text>
          </View>
          <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 13 }}>Ir →</Text>
        </TouchableOpacity>
      ) : null}

      {/* Filtros rápidos de rubro (flexWrap cómodo con mouse y dedo) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
        {[
          { key: 'todos' as const, label: '📋 Todos' },
          { key: 'maquinaria' as const, label: '🚜 Maquinaria y Camiones' },
          { key: 'vehiculo' as const, label: '🚗 Carros y Motos' },
          { key: 'obra' as const, label: '🧱 Obras / Construcción' },
          { key: 'aires' as const, label: '❄️ Aires A/A' },
          { key: 'pendientes_cxp' as const, label: '🕓 Pendientes de Pago' },
        ].map((f) => {
          const act = filtroRubro === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFiltroRubro(f.key)}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: act ? colors.brand : colors.border,
                backgroundColor: act ? colors.brand : colors.surfaceAlt,
                paddingHorizontal: 11,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Buscador y Selector de Vista */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: spacing.sm }}>
        <TextInput
          value={qSrv}
          onChangeText={setQSrv}
          placeholder="Buscar por código, factura, mecánico/proveedor, máquina, placa, serial o sistema…"
          placeholderTextColor={colors.muted}
          style={{
            flex: 1,
            minWidth: 220,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.sm + 2,
            paddingVertical: 7,
            color: colors.text,
            fontSize: 13,
          }}
        />
        <ComprasViewToggle value={modoVista} onChange={setModoVista} permitidos={['actual', 'lista']} />
      </View>

      {(() => {
        const nq = norm(qSrv);
        const srvFiltrados = servicios.filter((s) => {
          if (filtroRubro !== 'todos') {
            const itemsS = s.items || [];
            const esAire = itemsS.some((l) => norm(l.categoria).includes('AIRE ACONDICIONADO'));
            if (filtroRubro === 'aires' && !esAire) return false;
            if (filtroRubro === 'maquinaria') {
              if (esAire) return false;
              const okM = itemsS.some(
                (l) => l.destino_tipo === 'maquinaria' || Boolean(l.machinery_id) || norm(l.categoria).includes('MAQUINARIA'),
              );
              if (!okM) return false;
            }
            if (filtroRubro === 'vehiculo') {
              const okV = itemsS.some(
                (l) =>
                  l.destino_tipo === 'vehiculo' ||
                  Boolean(l.vehicle_id) ||
                  norm(l.categoria).includes('VEHICULO') ||
                  norm(l.categoria).includes('MOTO'),
              );
              if (!okV) return false;
            }
            if (filtroRubro === 'obra') {
              const okO = itemsS.some(
                (l) =>
                  l.destino_tipo === 'obra' ||
                  Boolean(l.area_obra) ||
                  norm(l.categoria).includes('CONSTRUCCION') ||
                  norm(l.categoria).includes('OBRA'),
              );
              if (!okO) return false;
            }
            if (filtroRubro === 'pendientes_cxp') {
              const c = buscarCuentaDeServicio(s);
              if (!c || c.estado === 'pagada' || c.estado === 'anulada') return false;
            }
          }

          if (!nq) return true;
          const hay = [
            s.code,
            s.numero_factura,
            companyName(s.company_id),
            supplierName(s.supplier_id),
            s.note,
            ...(s.items || []).map(
              (l) => `${l.categoria} ${l.tipo} ${l.sistema || ''} ${l.machine_label || ''} ${l.area_obra || ''} ${l.item_name || ''} ${l.detalle || ''}`,
            ),
          ]
            .filter(Boolean)
            .join(' ');
          return norm(hay).includes(nq);
        });

        if (loading) return <Loading />;
        if (srvFiltrados.length === 0) {
          return (
            <EmptyState
              title="Sin servicios ni mano de obra"
              subtitle={
                qSrv || filtroRubro !== 'todos'
                  ? 'Ningún servicio coincide con el filtro actual.'
                  : 'Pulsa «＋ Registrar Servicio / Mano de Obra» para cargar un mecánico, reparación o frente de obra.'
              }
            />
          );
        }

        const renderTarjetaServicio = (s: ServicioRecord, forzarExpandida = false) => {
          const condSrv = extraerCondicionesPago(s.note);
          const notaSrv = limpiarTagsInternosNotaSrv(s.note);
          const cta = buscarCuentaDeServicio(s);
          const abonadoCta = cta ? abonosPorCuenta.get(cta.id) ?? 0 : 0;
          const saldoCta = cta
            ? cta.estado === 'pagada' || cta.estado === 'anulada'
              ? 0
              : Math.max(0, Math.round(((Number(cta.monto) || 0) - abonadoCta) * 100) / 100)
            : 0;

          const badgeCxp = (() => {
            if (!cta) return { label: 'Sin enviar a Por Pagar', bg: colors.surfaceAlt, fg: colors.muted, border: colors.border };
            if (cta.estado === 'anulada') return { label: '⛔ CXP Anulada', bg: colors.surfaceAlt, fg: colors.danger, border: colors.danger };
            if (cta.estado === 'pagada' || saldoCta <= 0) return { label: '✅ Pagado en Tesorería', bg: colors.successSoftBg, fg: colors.success, border: colors.success };
            if (abonadoCta > 0) return { label: `🟠 Abonado ${usd(abonadoCta)} · Resta ${usd(saldoCta)}`, bg: colors.warningSoftBg, fg: colors.warningSoftText, border: colors.warning };
            return { label: `🕓 Pendiente en Por Pagar (${usd(saldoCta)})`, bg: colors.infoSoftBg, fg: colors.infoSoftText, border: colors.infoSoftBorder };
          })();

          const equiposResumen = Array.from(
            new Set((s.items || []).map((l) => l.machine_label || (l.area_obra ? `OBRA: ${l.area_obra}` : '')).filter(Boolean)),
          );

          return (
            <ExpandableCard
              key={s.id}
              defaultOpen={forzarExpandida}
              summary={
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                    <Text style={{ fontWeight: '800', fontSize: 15, color: colors.brandText, flex: 1 }} numberOfLines={1}>
                      🧰 {s.code}{s.numero_factura ? ` · Fact. ${s.numero_factura}` : ''}
                    </Text>
                    <Text style={{ color: colors.brandText, fontSize: 15, fontWeight: '900' }}>{usd(s.total)}</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    🏭 {supplierName(s.supplier_id)} · 📅 {String(s.service_date).slice(0, 10)} · {(s.items || []).length} trabajo(s)
                  </Text>
                  {equiposResumen.length > 0 ? (
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 3 }} numberOfLines={2}>
                      🚜 {equiposResumen.join('  |  ')}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <View
                      style={{
                        backgroundColor: badgeCxp.bg,
                        borderWidth: 1,
                        borderColor: badgeCxp.border,
                        borderRadius: radius.pill,
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ color: badgeCxp.fg, fontSize: 11, fontWeight: '800' }}>{badgeCxp.label}</Text>
                    </View>
                    {!cta && canWrite && Number(s.total) > 0 && s.supplier_id ? (
                      <TouchableOpacity
                        onPress={() => enviarTarjetaExistenteAPorPagar(s)}
                        disabled={syncingCxpId === s.id}
                        style={{
                          backgroundColor: colors.accent,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.accentContrast, fontSize: 11, fontWeight: '800' }}>
                          {syncingCxpId === s.id ? '⏳ Enviando…' : '💸 Enviar a Por Pagar'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  {condSrv || notaSrv ? (
                    <View style={{ marginTop: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderLeftWidth: 3, borderLeftColor: condSrv ? colors.accent : colors.brand, gap: 2 }}>
                      {condSrv ? (
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>💳 Condiciones: </Text>
                          <Text style={{ fontWeight: '700' }}>{condSrv}</Text>
                        </Text>
                      ) : null}
                      {notaSrv ? (
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>📝 Nota: </Text>
                          {notaSrv}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              }
              detail={
                <>
                  {(s.items || []).map((l, i) => {
                    const rubroIcon = l.tipo_gasto === 'repuesto' ? '🔩 Repuesto' : '👷 Mano de Obra';
                    return (
                      <View key={i} style={{ paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                        <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>
                          {i + 1}. {l.machine_label || (l.area_obra ? `🧱 OBRA: ${l.area_obra}` : l.categoria)}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>
                          {rubroIcon} · {l.sistema || l.categoria}{l.tipo ? ` (${l.tipo})` : ''} — {l.qty} × {usd(l.price)} ={' '}
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>
                            {usd((Number(l.qty) || 0) * (Number(l.price) || 0))}
                          </Text>
                          {l.usa_inventario && l.item_name ? ` · 📦 Almacén: ${l.item_name}` : ''}
                        </Text>
                        {l.detalle ? <Text style={{ color: colors.text, fontSize: 11.5, marginTop: 2 }}>🔧 {l.detalle}</Text> : null}
                      </View>
                    );
                  })}
                  {Number(s.alicuota_iva) > 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>
                      🧾 Incluye IVA ({s.alicuota_iva}%) · Total facturado: {usd(s.total)}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                    {s.factura_url ? (
                      <TouchableOpacity
                        onPress={() => verFactura(s)}
                        style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                          📎 Ver factura{s.factura_type === 'pdf' ? ' (PDF)' : ''}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {canWrite ? (
                      <>
                        <TouchableOpacity
                          onPress={() => abrirEditar(s)}
                          style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>✏️ Editar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => eliminarServicio(s)}
                          disabled={deletingId === s.id}
                          style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center', opacity: deletingId === s.id ? 0.6 : 1 }}
                        >
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>
                            {deletingId === s.id ? '⏳ Eliminando…' : '🗑️ Eliminar'}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : null}
                  </View>
                </>
              }
            />
          );
        };

        const itemsVistaSrv: OrdenVistaItem<ServicioRecord>[] = srvFiltrados.map((s) => {
          const primer = s.items?.[0];
          const cta = buscarCuentaDeServicio(s);
          const fechaIso = s.service_date || s.created_at || '';
          const fechaCorta = fechaIso ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '—';
          const estPagado = cta?.estado === 'pagada';
          return {
            id: s.id,
            origen: 'servicios',
            codigo: s.numero_factura ? `${s.code} · F-${s.numero_factura}` : s.code || 'SRV',
            titulo: primer ? `${primer.sistema || primer.categoria}${primer.tipo ? ` · ${primer.tipo}` : ''}` : 'Servicio',
            empresaNombre: companyName(s.company_id),
            solicitanteNombre: '',
            proveedorNombre: supplierName(s.supplier_id),
            maquinariaTexto: primer?.machine_label || (primer?.area_obra ? `OBRA: ${primer.area_obra}` : null),
            itemsCount: s.items?.length || 0,
            estadoCodigo: estPagado ? 'pagado' : 'recibido',
            estadoLabel: estPagado ? '✅ Pagado' : cta ? '🕓 En Por Pagar' : '🧰 Servicio',
            estadoTono: estPagado ? 'success' : cta ? 'warning' : 'info',
            columnaId: estPagado ? 'pagado' : 'completado',
            montoUsd: Number(s.total) || 0,
            saldoUsd: Number(s.total) || 0,
            monedaBadge: s.factura_url ? '📎 Factura' : null,
            montoBsTexto: null,
            prioridad: null,
            esUrgente: false,
            motivoUrgencia: null,
            fechaIso,
            fechaCorta,
            raw: s,
          };
        });

        const detalleSrv = detalleSrvId ? srvFiltrados.find((x) => x.id === detalleSrvId) ?? null : null;
        const gruposFiltrados = (() => {
          const m = new Map<string, { key: string; name: string; items: ServicioRecord[] }>();
          srvFiltrados.forEach((s) => {
            const k = s.company_id ?? '__none__';
            const g = m.get(k) ?? { key: k, name: companyName(s.company_id), items: [] };
            g.items.push(s);
            m.set(k, g);
          });
          return [...m.values()].sort((a, b) => cmpText(a.name, b.name));
        })();

        return (
          <>
            {modoVista === 'lista' ? (
              <ComprasListaTable filas={construirFilasLista(itemsVistaSrv).filas} onSelectItem={(it) => setDetalleSrvId(it.id)} />
            ) : (
              gruposFiltrados.map((grp) => (
                <AccordionGroup key={grp.key} title={grp.name} count={grp.items.length}>
                  {grp.items.map((s) => renderTarjetaServicio(s, false))}
                </AccordionGroup>
              ))
            )}
            <ComprasDetalleModal
              visible={Boolean(detalleSrv)}
              titulo={detalleSrv ? `🧰 ${detalleSrv.code} · Servicio y Mano de Obra` : ''}
              subtitulo={detalleSrv ? `${companyName(detalleSrv.company_id)} · ${supplierName(detalleSrv.supplier_id)}` : null}
              onClose={() => setDetalleSrvId(null)}
            >
              {detalleSrv ? renderTarjetaServicio(detalleSrv, true) : null}
            </ComprasDetalleModal>
          </>
        );
      })()}

      {/* ── Formulario Nuevo / Editar Servicio y Mano de Obra ── */}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editingId ? `Editar ${editingCode || 'servicio'}` : 'Registrar servicio o mano de obra'}</SectionTitle>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>1. Empresa *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {generalCompanies(companies).map((c) => chip(c.name, company === c.id, () => setCompany(c.id)))}
              </View>
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                2. Mecánico / Proveedor / Maestro de Obra (quien cobra)
              </Text>
              <SupplierListPicker
                items={suppliers}
                value={supplier || null}
                onChange={(id) => {
                  setSupplier(id ?? '');
                  if (id) setEnviarPorPagar(true);
                }}
                allowNone
                noneLabel="— Sin proveedor (taller interno)"
                onCreateNew={canWrite ? crearProveedorRapido : undefined}
                creatingNew={creandoProv}
                createPlaceholder="Nombre del nuevo mecánico o proveedor…"
              />

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 145 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>Fecha del trabajo</Text>
                  {input(serviceDate, setServiceDate, 'AAAA-MM-DD')}
                </View>
                <View style={{ flex: 1, minWidth: 165 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>N° Factura / Talonario (opcional)</Text>
                  {input(numeroFactura, (t) => setNumeroFactura(t.toUpperCase()), 'Ej. FACT-0045', { autoCapitalize: 'characters' })}
                </View>
              </View>
            </Card>

            {/* Renglones por equipo / reparación */}
            {items.map((it, i) => {
              const destinoActual: DestinoServicio =
                it.destino_tipo || (it.vehicle_id ? 'vehiculo' : it.area_obra ? 'obra' : 'maquinaria');
              const rubroActual: TipoGastoServicio = it.tipo_gasto || 'mano_obra';

              return (
                <Card key={i}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 14 }}>
                      Trabajo / Renglón #{i + 1}
                    </Text>
                    {items.length > 1 ? (
                      <TouchableOpacity onPress={() => removeLine(i)}>
                        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Quitar renglón</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Destino del gasto */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    ¿En qué se realizó el trabajo?
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                    {DESTINOS_SERVICIO.map((d) => {
                      const act = destinoActual === d.key;
                      return (
                        <TouchableOpacity
                          key={d.key}
                          onPress={() => {
                            setItem(i, {
                              destino_tipo: d.key,
                              machinery_id: d.key === 'maquinaria' ? it.machinery_id : null,
                              vehicle_id: d.key === 'vehiculo' ? it.vehicle_id : null,
                              area_obra: d.key === 'obra' ? it.area_obra || 'BASE GENERAL' : null,
                              machine_label: d.key === destinoActual ? it.machine_label : '',
                              placa: d.key === destinoActual ? it.placa : null,
                              categoria: d.categoriaSugerida,
                              sistema: d.key === 'obra' ? 'OBRA CIVIL / CONSTRUCCION' : it.sistema || 'MOTOR',
                            });
                          }}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: act ? colors.brand : colors.border,
                            backgroundColor: act ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Selector según el destino */}
                  {destinoActual === 'maquinaria' ? (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        🚜 Maquinaria o Camión (con Placa y Serial) *
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setMachQ('');
                          setPickMachFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: it.machinery_id ? colors.brand : colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                        }}
                      >
                        <Text style={{ color: it.machine_label ? colors.text : colors.muted, fontSize: 13, fontWeight: it.machine_label ? '800' : '400' }}>
                          🚜 {it.machine_label || 'Toca para buscar maquinaria o camión por código, placa o serial…'}
                        </Text>
                      </TouchableOpacity>
                      {it.machine_label ? (
                        <TouchableOpacity onPress={() => setItem(i, { machinery_id: null, placa: null, machine_label: '' })}>
                          <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>✕ Quitar equipo seleccionado</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : destinoActual === 'vehiculo' ? (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        🚗 Carro, Camioneta o Moto (con Placa) *
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setVehQ('');
                          setNuevoVehOpen(false);
                          setPickVehFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: it.vehicle_id ? colors.brand : colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                        }}
                      >
                        <Text style={{ color: it.machine_label ? colors.text : colors.muted, fontSize: 13, fontWeight: it.machine_label ? '800' : '400' }}>
                          🚗 {it.machine_label || 'Toca para elegir o registrar carro / moto (con placa)…'}
                        </Text>
                      </TouchableOpacity>
                      {it.machine_label ? (
                        <TouchableOpacity onPress={() => setItem(i, { vehicle_id: null, placa: null, machine_label: '' })}>
                          <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>✕ Quitar vehículo seleccionado</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                        🧱 Frente de Obra / Área de Construcción *
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                        {AREAS_OBRA_SUGERIDAS.map((ar) => {
                          const on = norm(it.area_obra) === norm(ar);
                          return (
                            <TouchableOpacity
                              key={ar}
                              onPress={() => setItem(i, { area_obra: ar, machine_label: etiquetaObraDestino(ar) })}
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.brand : colors.border,
                                backgroundColor: on ? colors.brand : colors.surfaceAlt,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>{ar}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {input(
                        it.area_obra ?? '',
                        (t) => setItem(i, { area_obra: t.toUpperCase(), machine_label: etiquetaObraDestino(t) }),
                        'Escribe la obra o área (ej. REPARACIÓN DE PARED GALPÓN)…',
                        { autoCapitalize: 'characters' },
                      )}
                    </View>
                  )}

                  {/* Rubro: Mano de Obra vs Repuesto */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    Tipo de gasto en este renglón
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
                    {[
                      { k: 'mano_obra' as const, lbl: '👷 Mano de Obra / Servicio' },
                      { k: 'repuesto' as const, lbl: '🔩 Repuesto / Rectificación / Insumo' },
                    ].map((r) => {
                      const on = rubroActual === r.k;
                      return (
                        <TouchableOpacity
                          key={r.k}
                          onPress={() => setItem(i, { tipo_gasto: r.k })}
                          style={{
                            flex: 1,
                            minWidth: 150,
                            borderRadius: radius.md,
                            borderWidth: 1,
                            borderColor: on ? colors.accent : colors.border,
                            backgroundColor: on ? colors.accent : colors.surfaceAlt,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: on ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                            {r.lbl}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Sistema intervenido (botones rápidos flexWrap) */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    Parte / Sistema reparado (toca uno)
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                    {SISTEMAS_INTERVENCION.filter((s) => (destinoActual === 'obra' ? Boolean(s.aplicaObra) : true)).map((s) => {
                      const on = norm(it.sistema) === norm(s.key);
                      return (
                        <TouchableOpacity
                          key={s.key}
                          onPress={() =>
                            setItem(i, {
                              sistema: s.key,
                              tipo: it.tipo && it.tipo !== 'MANO DE OBRA MECANICA' ? it.tipo : s.key,
                            })
                          }
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {s.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Categoría y Tipo personalizables */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    <View style={{ flex: 1, minWidth: 155 }}>
                      <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 3 }}>Categoría *</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCatQ('');
                          setCatPick({ i, field: 'categoria' });
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: it.categoria ? colors.text : colors.muted, fontSize: 12.5, fontWeight: it.categoria ? '700' : '400', flex: 1 }} numberOfLines={1}>
                          {it.categoria || 'Elegir categoría…'}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>▾</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flex: 1, minWidth: 155 }}>
                      <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 3 }}>Subtipo / Trabajo</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCatQ('');
                          setCatPick({ i, field: 'tipo' });
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: it.tipo ? colors.text : colors.muted, fontSize: 12.5, fontWeight: it.tipo ? '700' : '400', flex: 1 }} numberOfLines={1}>
                          {it.tipo || 'Elegir tipo…'}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>▾</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>Cantidad</Text>
                      {input(
                        textoDeCampo(crudo[claveCrudo(i, 'qty')], it.qty),
                        (t) => onNumero(i, 'qty', t),
                        '1',
                        { keyboardType: 'decimal-pad', inputMode: 'decimal' },
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>Precio unitario (US$)</Text>
                      {input(
                        textoDeCampo(crudo[claveCrudo(i, 'price')], it.price),
                        (t) => onNumero(i, 'price', t),
                        '0,00',
                        { keyboardType: 'decimal-pad', inputMode: 'decimal' },
                      )}
                    </View>
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3, marginTop: spacing.sm }}>
                    ¿Qué se le reparó o hizo exactamente? (detalle para el reporte)
                  </Text>
                  {input(
                    it.detalle,
                    (t) => setItem(i, { detalle: t }),
                    'Ej. Reparación de cajetín de dirección, cambio de estopera y ajuste…',
                    { autoCapitalize: 'sentences' },
                  )}

                  <TouchableOpacity
                    onPress={() => setItem(i, { usa_inventario: !it.usa_inventario, item_id: null, item_name: '' })}
                    activeOpacity={0.8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm }}
                  >
                    <Text style={{ fontSize: 15 }}>{it.usa_inventario ? '☑️' : '⬜'}</Text>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
                      📦 Usa repuesto o filtro de nuestro Almacén (descuenta del stock)
                    </Text>
                  </TouchableOpacity>
                  {it.usa_inventario ? (
                    <>
                      <TouchableOpacity
                        onPress={() => {
                          setInvQ('');
                          setPickInvFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          marginTop: spacing.xs,
                        }}
                      >
                        <Text style={{ color: it.item_name ? colors.text : colors.muted, fontSize: 13, fontWeight: it.item_name ? '700' : '400' }}>
                          📦 {it.item_name || 'Busca el filtro o repuesto del inventario…'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>
                        Se descontará {it.qty || 0} unidad(es) del stock al guardar.
                      </Text>
                    </>
                  ) : null}
                </Card>
              );
            })}

            <TouchableOpacity
              onPress={addLine}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                alignItems: 'center',
                marginBottom: spacing.sm,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                ＋ Agregar otro arreglo o máquina en la misma factura
              </Text>
            </TouchableOpacity>

            {/* IVA y Totales */}
            <Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>🧾 Impuesto (IVA)</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[
                    { v: 0, lbl: 'Sin IVA (0%)' },
                    { v: 16, lbl: '+ IVA 16%' },
                  ].map((opt) => {
                    const act = alicuotaIva === opt.v;
                    return (
                      <TouchableOpacity
                        key={opt.v}
                        onPress={() => setAlicuotaIva(opt.v)}
                        style={{
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: act ? colors.brand : colors.border,
                          backgroundColor: act ? colors.brand : colors.surfaceAlt,
                          paddingHorizontal: 11,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{opt.lbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={{ marginTop: 8, alignItems: 'flex-end' }}>
                {alicuotaIva > 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    Subtotal: {usd(subtotalForm)} · IVA ({alicuotaIva}%): {usd(ivaMontoForm)}
                  </Text>
                ) : null}
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 16, marginTop: 2 }}>
                  Total Servicio: {usd(totalConIvaForm)}
                </Text>
              </View>
            </Card>

            {/* Factura con Cámara Y Galería (Regla 4) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                📎 Foto o archivo de Factura / Talonario (opcional)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <TouchableOpacity
                  onPress={tomarFotoFacturaCamara}
                  disabled={subiendo}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.md,
                    alignItems: 'center',
                    opacity: subiendo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendo ? '⏳ Subiendo…' : '📷 Tomar foto (Cámara)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={adjuntarFacturaArchivo}
                  disabled={subiendo}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.md,
                    alignItems: 'center',
                    opacity: subiendo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendo ? '⏳ Subiendo…' : '🖼️ Galería o PDF'}
                  </Text>
                </TouchableOpacity>
              </View>
              {factura ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    ✓ Adjunto: {factura.name}
                  </Text>
                  <TouchableOpacity onPress={() => setFactura(null)}>
                    <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Quitar</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </Card>

            {/* Enlace automático a Cuentas por Pagar */}
            <Card>
              <TouchableOpacity
                onPress={() => setEnviarPorPagar((v) => !v)}
                activeOpacity={0.8}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm }}
              >
                <Text style={{ fontSize: 18 }}>{enviarPorPagar ? '☑️' : '⬜'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.brandText, fontSize: 13.5, fontWeight: '900' }}>
                    💸 Enviar automáticamente a Cuentas por Pagar
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                    Guarda cada máquina (con placa) y reparación en «Por Pagar» para controlar abonos y emitir el reporte de este mecánico por equipo.
                  </Text>
                </View>
              </TouchableOpacity>

              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginBottom: 4 }}>
                💳 Condiciones de pago (opcional)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {CONDICIONES_PAGO_CHIPS.map((chipLabel) => {
                  const activo = condicionesPago.toUpperCase().includes(chipLabel.toUpperCase());
                  return (
                    <TouchableOpacity
                      key={chipLabel}
                      onPress={() => {
                        const next = toggleChipCondicionPago(condicionesPago, chipLabel);
                        setCondicionesPago(next);
                        const dias = detectarDiasCreditoChip(chipLabel);
                        if (dias !== null && !activo) {
                          setVencePorPagar(masDiasISO(serviceDate || todayISO(), dias));
                        }
                      }}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: activo ? colors.brand : colors.border,
                        backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                        {activo ? `✓ ${chipLabel}` : chipLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {input(condicionesPago, (t) => setCondicionesPago(t.toUpperCase()), 'EJ. CONTADO / BCV / 50% ADELANTO…', {
                autoCapitalize: 'characters',
              })}

              {enviarPorPagar ? (
                <View style={{ marginTop: spacing.xs }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 3 }}>
                    Fecha de vencimiento en Por Pagar (AAAA-MM-DD, opcional)
                  </Text>
                  {input(vencePorPagar, setVencePorPagar, 'Sin fecha = no vence')}
                </View>
              ) : null}
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>📝 Nota adicional para Pagos / Gerencia (opcional)</Text>
              {input(note, (t) => setNote(t.toUpperCase()), 'OBSERVACIÓN…', { autoCapitalize: 'characters' })}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: editingId ? spacing.sm : spacing.xl }}>
              <TouchableOpacity
                onPress={resetForm}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={crear}
                disabled={busy}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {busy ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Guardar servicio'}
                </Text>
              </TouchableOpacity>
            </View>

            {editingId && canWrite ? (
              (() => {
                const srvActual = servicios.find((x) => x.id === editingId);
                if (!srvActual) return null;
                return (
                  <TouchableOpacity
                    onPress={() => eliminarServicio(srvActual)}
                    disabled={deletingId === srvActual.id || busy}
                    style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginBottom: spacing.xl, opacity: deletingId === srvActual.id || busy ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '800' }}>
                      {deletingId === srvActual.id ? '⏳ Eliminando…' : `🗑️ Eliminar servicio ${srvActual.code}`}
                    </Text>
                  </TouchableOpacity>
                );
              })()
            ) : null}
          </ScrollView>

          {/* Selector de MAQUINARIA / CAMIÓN (siempre con PLACA y buscador) */}
          <Modal visible={pickMachFor !== null} animationType="slide" onRequestClose={() => setPickMachFor(null)}>
            <Screen>
              <SectionTitle>🚜 Elegir Maquinaria o Camión</SectionTitle>
              {input(machQ, setMachQ, 'Busca por código (ej. Payloader), placa, serial (ej. 0889), marca o modelo…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {machFiltradas.map((m) => {
                  const lbl = etiquetaMaquinariaConPlaca(m);
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => {
                        if (pickMachFor !== null) {
                          setItem(pickMachFor, {
                            destino_tipo: 'maquinaria',
                            machinery_id: m.id,
                            vehicle_id: null,
                            area_obra: null,
                            placa: placaVisible(m.plate),
                            machine_label: lbl,
                          });
                        }
                        setPickMachFor(null);
                      }}
                      style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                        🚜 {m.code}{m.identifier ? ` #${m.identifier}` : ''} · Placa: {placaVisible(m.plate)}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {[m.serial && `Serial: ${m.serial}`, m.marca, m.modelo, m.company?.name].filter(Boolean).join(' · ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {machFiltradas.length === 0 ? (
                  <Text style={{ color: colors.muted, marginTop: spacing.md }}>Ninguna máquina coincide con «{machQ}».</Text>
                ) : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickMachFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Selector de VEHÍCULO / CARRO / MOTO (con PLACA + Alta rápida) */}
          <Modal visible={pickVehFor !== null} animationType="slide" onRequestClose={() => setPickVehFor(null)}>
            <Screen>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: spacing.xs }}>
                <SectionTitle>🚗 Elegir Carro, Camioneta o Moto</SectionTitle>
                {canWrite ? (
                  <TouchableOpacity
                    onPress={() => setNuevoVehOpen((v) => !v)}
                    style={{ backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill }}
                  >
                    <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>
                      {nuevoVehOpen ? 'Cerrar alta' : '＋ Registrar vehículo / moto'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {nuevoVehOpen ? (
                <Card>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: 6 }}>
                    Registrar rápido nuevo vehículo o moto
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {TIPOS_VEHICULO_RAPIDOS.map((tv) => {
                      const act = nvTipo === tv;
                      return (
                        <TouchableOpacity
                          key={tv}
                          onPress={() => setNvTipo(tv)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: act ? colors.brand : colors.border,
                            backgroundColor: act ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 11,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{tv}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={{ gap: 6 }}>
                    {input(nvNombre, (t) => setNvNombre(t.toUpperCase()), 'Nombre o descripción * (ej. MOTO MENSAJERÍA / COROLLA)', { autoCapitalize: 'characters' })}
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ flex: 1 }}>{input(nvPlaca, (t) => setNvPlaca(t.toUpperCase()), 'Placa (o dejar vacío = SIN PLACA)', { autoCapitalize: 'characters' })}</View>
                      <View style={{ flex: 1 }}>{input(nvMarca, (t) => setNvMarca(t.toUpperCase()), 'Marca (ej. BERA, TOYOTA)', { autoCapitalize: 'characters' })}</View>
                    </View>
                    {input(nvModelo, (t) => setNvModelo(t.toUpperCase()), 'Modelo (opcional, ej. SBR 150, HILUX)', { autoCapitalize: 'characters' })}
                    <TouchableOpacity
                      onPress={crearVehiculoRapido}
                      disabled={creandoVeh}
                      style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', opacity: creandoVeh ? 0.6 : 1 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                        {creandoVeh ? 'Guardando…' : '✓ Guardar y elegir este vehículo'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ) : null}

              {input(vehQ, setVehQ, 'Busca por nombre, placa, tipo (moto/carro), marca o modelo…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {vehFiltrados.map((v) => {
                  const lbl = etiquetaVehiculoConPlaca(v);
                  const esMoto = norm(v.vehicle_type).includes('MOTO') || norm(v.name).includes('MOTO');
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => {
                        if (pickVehFor !== null) {
                          setItem(pickVehFor, {
                            destino_tipo: 'vehiculo',
                            vehicle_id: v.id,
                            machinery_id: null,
                            area_obra: null,
                            placa: placaVisible(v.plate),
                            machine_label: lbl,
                            categoria: esMoto ? 'MANTENIMIENTO DE MOTOS' : 'MANTENIMIENTO DE VEHICULOS',
                          });
                        }
                        setPickVehFor(null);
                      }}
                      style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                        {esMoto ? '🏍️' : '🚗'} {v.name || v.vehicle_type || 'VEHÍCULO'} · Placa: {placaVisible(v.plate)}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {[v.vehicle_type, v.brand, v.model, v.serial && `Serial: ${v.serial}`].filter(Boolean).join(' · ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {vehFiltrados.length === 0 ? (
                  <Text style={{ color: colors.muted, marginTop: spacing.md }}>
                    No se encontraron vehículos. Usa «＋ Registrar vehículo / moto» arriba para agregarlo en 1 paso.
                  </Text>
                ) : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickVehFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Selector de REPUESTO del inventario */}
          <Modal visible={pickInvFor !== null} animationType="slide" onRequestClose={() => setPickInvFor(null)}>
            <Screen>
              <SectionTitle>📦 Elegir repuesto o filtro del inventario</SectionTitle>
              {input(invQ, setInvQ, 'Busca el repuesto…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {invFiltrados.map((it) => (
                  <TouchableOpacity
                    key={it.id}
                    onPress={() => {
                      if (pickInvFor !== null) setItem(pickInvFor, { item_id: it.id, item_name: it.name });
                      setPickInvFor(null);
                    }}
                    style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{it.name}</Text>
                    {it.unit ? <Text style={{ color: colors.muted, fontSize: 12 }}>{it.unit}</Text> : null}
                  </TouchableOpacity>
                ))}
                {invFiltrados.length === 0 ? <Text style={{ color: colors.muted, marginTop: spacing.md }}>Sin resultados.</Text> : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickInvFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Desplegable de CATEGORÍA / TIPO */}
          <Modal visible={catPick !== null} animationType="slide" onRequestClose={() => setCatPick(null)}>
            <Screen>
              <SectionTitle>{catPick?.field === 'tipo' ? 'Tipo de trabajo' : 'Categoría del servicio'}</SectionTitle>
              {input(catQ, (t) => setCatQ(t.toUpperCase()), 'Busca o escribe una nueva…', { autoCapitalize: 'characters' })}
              {(() => {
                const field = catPick?.field ?? 'categoria';
                const opciones = field === 'categoria' ? cats : kinds;
                const q = norm(catQ);
                const lista = q ? opciones.filter((o) => norm(o.name).includes(q)) : opciones;
                const hayExacto = opciones.some((o) => norm(o.name) === q);
                return (
                  <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                    {catQ.trim() && !hayExacto ? (
                      <TouchableOpacity
                        onPress={() => elegirOpcion(field, catQ)}
                        style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      >
                        <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 14 }}>＋ Crear y usar «{catQ.trim()}»</Text>
                      </TouchableOpacity>
                    ) : null}
                    {lista.map((o) => (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => elegirOpcion(field, o.name)}
                        style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{o.name}</Text>
                      </TouchableOpacity>
                    ))}
                    {lista.length === 0 && !catQ.trim() ? (
                      <Text style={{ color: colors.muted, marginTop: spacing.md }}>Aún no hay opciones. Escribe una arriba para crearla.</Text>
                    ) : null}
                  </ScrollView>
                );
              })()}
              <TouchableOpacity
                onPress={() => setCatPick(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>
        </Screen>
      </Modal>

      {/* Ver factura (web) */}
      <Modal visible={!!preview} animationType="slide" transparent onRequestClose={() => setPreview(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>
                📎 {preview?.factura_name || 'Factura'} · {preview?.code}
              </Text>
              <TouchableOpacity
                onPress={() => setPreview(null)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}
              >
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
            {preview?.factura_url ? (
              preview.factura_type === 'pdf' ? (
                Platform.OS === 'web' ? (
                  React.createElement('iframe', {
                    src: preview.factura_url,
                    style: { width: '100%', height: '70vh', border: 'none', borderRadius: 8 },
                  })
                ) : (
                  <Text style={{ color: colors.muted }}>Abriendo PDF…</Text>
                )
              ) : (
                <Image source={{ uri: preview.factura_url }} style={{ width: '100%', height: 460, borderRadius: radius.md }} resizeMode="contain" />
              )
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
