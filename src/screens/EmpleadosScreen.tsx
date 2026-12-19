import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, Image, ScrollView, Modal, Alert, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, Card, SectionTitle, EmptyState, Loading, ExpandableCard, Badge } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import { RecordForm, Field } from '../components/RecordForm';
import { useTable } from '../hooks/useTable';
import { supabase, selectAllRows } from '../lib/supabase';
import {
  construirIndiceAsistenciaEfectiva,
  diasTrabajadosEmpleado,
  etiquetaFiltroAsistenciaEfectiva,
  filtrarEmpleadosAsistenciaEfectiva,
  type IndiceAsistenciaEfectiva,
} from '../lib/empleadosAsistenciaFiltro';
import { norm, cmpText, onlyDecimal } from '../lib/text';
import { coincideEmpleado } from '../lib/empleadosBuscar';
import { validarCuentaBancaria20Digitos } from '../lib/empleadoFormularioValidacion';
import { canonicalCargo } from '../lib/cargos';
import { coincideGrupo, grupoApartado, pasaFiltroEstado, toggleFiltroEstado, etiquetaFiltrosEstado, esInactivoEstado, GrupoApartadoConfig, DEFAULT_GRUPOS_APARTADOS } from '../lib/nominaGrupos';
import { leerGruposApartados, guardarGruposApartados } from '../lib/nominaGruposStorage';
import { leerHabilidadesEmpleado, extraerMapaHabilidadesDeEmpresas, MapaHabilidades } from '../lib/empleadosHabilidades';
import { leerMapaHabilidades } from '../lib/empleadosHabilidadesStorage';
import {
  CriterioFiltroFamilia,
  FiltroCargaFamiliar,
  FiltroHijos,
  MapaCargaFamiliar,
  SexoCargaFamiliar,
  agruparPorCargaFamiliarOHijos,
  contarResumenCargaFamiliar,
  cumpleFiltroCargaFamiliarEHijos,
  etiquetaFiltroCargaFamiliar,
  extraerMapaCargaFamiliarDeEmpresas,
  formatearDetalleFamiliar,
  hayFiltroFamiliaActivo,
  leerCargaFamiliarEmpleado,
  resumenConteoCargaFamiliar,
} from '../lib/empleadosCargaFamiliar';
import { leerMapaCargaFamiliar } from '../lib/empleadosCargaFamiliarStorage';
import {
  OpcionesReporteEmpleados,
  OPCIONES_REPORTE_EMPLEADOS_DEFECTO,
  FirmanteReporteEmpleados,
  FIRMANTE_EMPLEADOS_DEFECTO,
  cuerpoReporteEmpleados,
  contarColumnasActivasEmpleados,
  limpiarSoloDepartamento,
  calcularSalariosEmpleadoReporte,
  formatearMontoSalarioReporte,
  leerSalarioSemanalEmpleado,
  leerSalarioMensualEmpleado,
  formatearSalarioSemanalReporte,
  pasaFiltroFechaIngreso,
  fmtFechaCortaDMY,
} from '../lib/empleadosReporte';
import {
  toggleSeleccionEmpleado,
  marcarVisiblesEnSeleccion,
  desmarcarVisiblesDeSeleccion,
  resolverEmpleadosParaReporte,
  etiquetaSeleccionManualReporte,
} from '../lib/empleadosSeleccionReporte';
import { LOGOS_POR_DEFECTO, type LogosReporte } from '../lib/cubicaje';
import { agruparPorCargo } from '../lib/empleadosAgrupar';
import { captureAndUploadEmployeePhoto, removePhoto } from '../lib/photo';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { qrSvg, employeeQrUrl } from '../lib/qr';
import { carnetHtml, fullName } from '../lib/carnet';
import { constanciaCarnetHtml, constanciaTrabajoHtml, MEMBRETES_CONSTANCIA, MEMBRETE_POR_DEFECTO } from '../lib/constancia';
import { amonestacionHtml, GRADO_LABEL, GradoAmonestacion } from '../lib/amonestacion';
import {
  listarAmonestacionesEmpleado,
  contarAmonestacionesPorEmpleado,
  guardarAmonestacion,
  anularAmonestacion,
  generarCodigoAmonestacion,
  esAmonestacionConDatos,
  type EmployeeAmonestacionRow,
} from '../lib/amonestacionesDb';
import { ActaCompromisoModal } from '../components/ActaCompromisoModal';
import { contarActasPorEmpleado } from '../lib/actasCompromisoDb';
import { CartaBancoTerceroModal } from '../components/CartaBancoTerceroModal';
import {
  MapaCartasBancoTercero,
  extraerMapaCartasDeEmpresas,
  estadoCartaBancoTercero,
} from '../lib/cartaBancoTercero';
import { leerMapaCartasBancoTercero } from '../lib/cartaBancoTerceroStorage';
import { ExpedienteRrhhModal, TabExpedienteRrhh } from '../components/ExpedienteRrhhModal';
import {
  MapaExpedienteRrhh,
  etiquetaGradoInstruccionRrhh,
  extraerMapaExpedienteDeEmpresas,
  leerExpedienteRrhhEmpleado,
  obtenerCumpleanerosHoy,
  resumenRecaudosExpediente,
} from '../lib/expedienteRrhh';
import { leerMapaExpedienteRrhh } from '../lib/expedienteRrhhStorage';
import { useAuth } from '../context/AuthContext';
import { montoQuincenal, montoQuincenalTexto } from '../lib/montoQuincenal';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { Employee, Company } from '../types/database';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { EMPLOYEE_STATUS_COLOR, employeeStatusTone } from '../lib/statusMeta';

const BLOOD = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((v) => ({ label: v, value: v }));
const GENDER = [{ label: 'Masculino', value: 'Masculino' }, { label: 'Femenino', value: 'Femenino' }, { label: 'Otro', value: 'Otro' }];
const MARITAL = ['Soltero/a', 'Casado/a', 'Divorciado/a', 'Viudo/a', 'Unión libre'].map((v) => ({ label: v, value: v }));
const STATUS_OPTS = [{ label: 'Activo', value: 'activo' }, { label: 'Inactivo', value: 'inactivo' }, { label: 'Suspendido', value: 'suspendido' }, { label: 'Otro', value: 'otro' }];
// "Otro" = no entra al control de pago (nómina). Se excluye de la precarga y del ledger.

// Bancos de Venezuela (código · nombre). El valor guardado es "código - NOMBRE".
const BANCOS_VE = [
  '0102 - BANCO DE VENEZUELA', '0104 - VENEZOLANO DE CRÉDITO', '0105 - MERCANTIL', '0108 - BBVA PROVINCIAL',
  '0114 - BANCARIBE', '0115 - BANCO EXTERIOR', '0128 - BANCO CARONÍ', '0134 - BANESCO', '0137 - SOFITASA',
  '0138 - BANCO PLAZA', '0146 - BANGENTE', '0151 - BFC BANCO FONDO COMÚN', '0156 - 100% BANCO', '0157 - DELSUR',
  '0163 - BANCO DEL TESORO', '0166 - BANCO AGRÍCOLA DE VENEZUELA', '0168 - BANCRECER', '0169 - MI BANCO',
  '0171 - BANCO ACTIVO', '0172 - BANCAMIGA', '0173 - BANCO INTERNACIONAL DE DESARROLLO', '0174 - BANPLUS',
  '0175 - BANCO BICENTENARIO', '0177 - BANFANB', '0178 - N58 BANCO DIGITAL', '0191 - BANCO NACIONAL DE CRÉDITO (BNC)',
].map((v) => ({ label: v, value: v }));

// Todos los campos de la ficha del trabajador.
const FIELDS: Field[] = [
  // El N° de ficha es AUTOMÁTICO (correlativo de 4 dígitos que asigna la BD al crear).
  { key: 'first_name', label: 'Nombre', type: 'text', required: true },
  { key: 'last_name', label: 'Apellido', type: 'text', required: true },
  { key: 'cedula', label: 'Cédula', type: 'text' },
  { key: 'company_id', label: 'Empresa', type: 'lookup', table: 'companies', labelCol: 'name', dropdown: true, filter: { hidden: false } },
  // EMPRESA FILTRO NÓMINA — lista PROPIA de Nómina (`payroll_companies`), aparte del
  // catálogo general. `createColumn` deja escribir una empresa nueva sin salir del
  // formulario, y esa empresa NO aparece en maquinaria, reportes, compras ni comidas:
  // el resto del sistema ni conoce esa tabla. Ver supabase/nomina_empresa_filtro.sql.
  // `filter: { active: true }` = las empresas QUITADAS de la lista ya no se pueden
  // elegir para gente nueva. La fila NO se borra (ver más abajo `quitarEmpresaNomina`).
  { key: 'payroll_company_id', label: '🏢 Empresa filtro nómina (solo agrupa acá — escribe para crear una nueva)', type: 'lookup', table: 'payroll_companies', labelCol: 'name', createColumn: 'name', dropdown: true, filter: { active: true } },
  { key: 'cargo', label: 'Cargo', type: 'suggest', table: 'employees', column: 'cargo', dropdown: true, placeholder: 'Elegir cargo…' },
  { key: 'department', label: 'Departamento', type: 'suggest', table: 'employees', column: 'department' },
  { key: 'grupo', label: 'Grupo / zona', type: 'suggest', table: 'employees', column: 'grupo' },
  { key: '__sec_habilidades', label: '🛠️ Habilidades / Destrezas', type: 'section' },
  { key: 'habilidades', label: 'Habilidades (puedes agregar 1 o varias manualmente)', type: 'habilidades' },
  { key: 'blood_type', label: 'Grupo sanguíneo', type: 'select', options: BLOOD },
  { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date' },
  { key: 'gender', label: 'Género', type: 'select', options: GENDER },
  { key: 'nationality', label: 'Nacionalidad', type: 'text', defaultValue: 'Venezolana' },
  { key: 'marital_status', label: 'Estado civil', type: 'select', options: MARITAL },
  { key: '__sec_carga_familiar', label: '👨‍👩‍👧‍👦 Carga Familiar / Hijos', type: 'section' },
  { key: 'carga_familiar', label: '¿Tiene hijos o carga familiar?', type: 'carga_familiar' },
  { key: 'phone', label: 'Teléfono', type: 'text' },
  { key: 'email', label: 'Correo', type: 'text' },
  { key: 'address', label: 'Dirección (dónde vive)', type: 'text' },
  { key: 'city', label: 'Ciudad', type: 'text' },
  { key: 'state', label: 'Estado', type: 'text' },
  // Contactos de emergencia: VARIOS por persona (08-sep-2026). Antes eran tres campos
  // planos para uno solo. El primero se sigue guardando en esas tres columnas viejas,
  // que leen la vista de nómina y el PDF de la ficha. Ver src/lib/contactosEmergencia.ts.
  { key: '__sec_emergencia', label: '🚑 Contactos de emergencia', type: 'section' },
  { key: 'emergency_contacts', label: 'Se pueden agregar varios (el primero es el principal)', type: 'contactos' },
  { key: 'hire_date', label: 'Fecha de ingreso', type: 'date' },
  { key: 'fecha_egreso', label: 'Fecha hasta cuando trabajó (si está inactivo)', type: 'date', defaultValue: '' },
  { key: 'status', label: 'Estado', type: 'select', options: STATUS_OPTS },
  // Datos bancarios y Salario Semanal / Turnos (para pagos).
  { key: '__sec_banco', label: '🏦 Datos bancarios', type: 'section' },
  { key: 'base_salary', label: 'Salario Semanal', type: 'number' },
  { key: 'precio_dia', label: '☀️ Turno Diurno (Por Día $)', type: 'number' },
  { key: 'precio_noche', label: '🌙 Turno Nocturno (Por Noche $)', type: 'number' },
  { key: 'bank_name', label: 'Banco', type: 'select', options: BANCOS_VE, dropdown: true, placeholder: 'Elegir banco…' },
  {
    key: 'bank_account',
    label: 'N° de cuenta',
    type: 'text',
    placeholder: '20 dígitos (ej. 01020000000000000000)',
    inlineError: (v) => validarCuentaBancaria20Digitos(v),
  },
  { key: 'bank_holder', label: 'Titular (nombre del trabajador o del tercero autorizado)', type: 'text' },
  { key: 'bank_cedula', label: 'Cédula del titular (C.I. del trabajador o del tercero)', type: 'text' },
  { key: 'notes', label: 'Notas', type: 'text' },
];

/** Clave de los empleados SIN contratista asignado: son de SOS LA GUAIRA. */
const SIN_EMPRESA = '__none__';

export default function EmpleadosScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  const { session, fullName: authFullName } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const [actaFor, setActaFor] = useState<Employee | null>(null);
  const [actaTipoInicial, setActaTipoInicial] = useState<'entrega' | 'recepcion'>('entrega');
  const [actasCounts, setActasCounts] = useState<Record<string, number>>({});
  const [amonestCounts, setAmonestCounts] = useState<Record<string, number>>({});
  const [cartaBancoFor, setCartaBancoFor] = useState<Employee | null>(null);
  const [mapaCartasLocal, setMapaCartasLocal] = useState<MapaCartasBancoTercero>({});
  const { data: employees, loading, refetch } = useTable<Employee>('employees', { orderBy: 'first_name' });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  // Lista PROPIA de Nómina. Si todavía no se corrió supabase/nomina_empresa_filtro.sql
  // la consulta falla y `data` queda vacío: los chips caen a "Sin empresa de filtro"
  // y nada se rompe.
  const { data: payrollCompanies, refetch: refetchPayroll } = useTable<{ id: string; name: string; active?: boolean }>('payroll_companies', { orderBy: 'name' });
  const nominaCompanies = useMemo(
    () => (payrollCompanies || []).filter((c) => !c.name.startsWith('__')),
    [payrollCompanies]
  );
  const [query, setQuery] = useState('');
  const [personasSelIds, setPersonasSelIds] = useState<Set<string>>(() => new Set());
  const [sortDir, setSortDir] = useState<'az' | 'za'>('az'); // orden alfabético por nombre
  const [statusFilter, setStatusFilter] = useState<Set<string>>(() =>
    route?.params?.initialFilter === 'inactivo' ? new Set(['inactivo']) : new Set(['todos'])
  ); // multi-selección de estados vigentes y pestañas aparte, o apartado exclusivo 'inactivo'
  const [inactivoGrupoSel, setInactivoGrupoSel] = useState<string>('todos'); // dentro de 🚫 Inactivos: 'todos' | '__ninguno__' | id de grupo aparte
  const [hireDesde, setHireDesde] = useState('');
  const [hireHasta, setHireHasta] = useState('');
  const [inactivarTarget, setInactivarTarget] = useState<Employee | null>(null);
  const [fechaEgresoInput, setFechaEgresoInput] = useState('');
  const enVistaInactivos = statusFilter.has('inactivo');
  const toggleStatus = (key: string) => {
    setInactivoGrupoSel('todos');
    setStatusFilter((prev) => toggleFiltroEstado(prev, key));
  };
  useEffect(() => {
    if (route?.params?.initialFilter === 'inactivo') {
      setInactivoGrupoSel('todos');
      setStatusFilter(new Set(['inactivo']));
    }
  }, [route?.params?.initialFilter]);
  const [gruposConfig, setGruposConfig] = useState<GrupoApartadoConfig[]>(DEFAULT_GRUPOS_APARTADOS);
  const [modalGruposOpen, setModalGruposOpen] = useState(false);
  const [editingGrupoId, setEditingGrupoId] = useState<string | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTipo, setNuevoTipo] = useState<'empresa' | 'cargo' | 'departamento'>('empresa');
  const [nuevoValor, setNuevoValor] = useState('');
  const [nuevoColor, setNuevoColor] = useState('#D97706');
  const [mapaHabsLocal, setMapaHabsLocal] = useState<MapaHabilidades>({});
  const [mapaCargaLocal, setMapaCargaLocal] = useState<MapaCargaFamiliar>({});
  const [mapaExpLocal, setMapaExpLocal] = useState<MapaExpedienteRrhh>({});
  const [docsFor, setDocsFor] = useState<Employee | null>(null);
  const [photoFor, setPhotoFor] = useState<Employee | null>(null);
  const [expedienteFor, setExpedienteFor] = useState<Employee | null>(null);
  const [expedienteTabInicial, setExpedienteTabInicial] = useState<TabExpedienteRrhh>('identificacion');

  // Configuración modificable del 📊 Reporte (persistida en AsyncStorage)
  const CLAVE_REPORTE_EMPLEADOS = 'reporteEmpleados.opciones.v1';
  const [reporteConfigOpen, setReporteConfigOpen] = useState(false);
  const [opReporte, setOpReporte] = useState<OpcionesReporteEmpleados>(OPCIONES_REPORTE_EMPLEADOS_DEFECTO);
  const [logosReporte, setLogosReporte] = useState<LogosReporte>(LOGOS_POR_DEFECTO);
  const [firmantesReporte, setFirmantesReporte] = useState<FirmanteReporteEmpleados[]>([FIRMANTE_EMPLEADOS_DEFECTO]);
  const [busqFirmanteIdx, setBusqFirmanteIdx] = useState<number | null>(null);
  const [busqFirmanteQ, setBusqFirmanteQ] = useState('');

  useEffect(() => {
    leerGruposApartados().then(setGruposConfig);
    leerMapaHabilidades().then(setMapaHabsLocal);
    leerMapaCargaFamiliar().then(setMapaCargaLocal);
    leerMapaCartasBancoTercero().then(setMapaCartasLocal);
    leerMapaExpedienteRrhh().then(setMapaExpLocal);
    contarActasPorEmpleado().then(setActasCounts);
    contarAmonestacionesPorEmpleado().then(setAmonestCounts);
    AsyncStorage.getItem(CLAVE_REPORTE_EMPLEADOS)
      .then((raw) => {
        if (!raw) return;
        const g = JSON.parse(raw);
        if (g?.op) setOpReporte({ ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, ...g.op });
        if (g?.logos) setLogosReporte({ ...LOGOS_POR_DEFECTO, ...g.logos });
        if (Array.isArray(g?.firmantes) && g.firmantes.length > 0) {
          setFirmantesReporte(g.firmantes);
        }
      })
      .catch(() => { });
  }, []);

  const guardarConfigReporte = (
    nextOp: OpcionesReporteEmpleados,
    nextLogos: LogosReporte,
    nextFirmantes: FirmanteReporteEmpleados[] = firmantesReporte
  ) => {
    setOpReporte(nextOp);
    setLogosReporte(nextLogos);
    setFirmantesReporte(nextFirmantes);
    AsyncStorage.setItem(
      CLAVE_REPORTE_EMPLEADOS,
      JSON.stringify({ op: nextOp, logos: nextLogos, firmantes: nextFirmantes })
    ).catch(() => { });
  };
  const cambiarOpReporte = <K extends keyof OpcionesReporteEmpleados>(k: K, v: OpcionesReporteEmpleados[K]) => {
    guardarConfigReporte({ ...opReporte, [k]: v }, logosReporte, firmantesReporte);
  };
  const cambiarLogoReporte = <K extends keyof LogosReporte>(k: K, v: boolean) => {
    guardarConfigReporte(opReporte, { ...logosReporte, [k]: v }, firmantesReporte);
  };
  const actualizarFirmantesReporte = (nextFirmantes: FirmanteReporteEmpleados[], activar = true) => {
    const nextOp = activar ? { ...opReporte, firmas: true } : opReporte;
    guardarConfigReporte(nextOp, logosReporte, nextFirmantes);
  };

  useRealtimeRefresh(['payroll_companies', 'employee_commitment_acts', 'employee_amonestaciones'], () => {
    leerGruposApartados().then(setGruposConfig);
    leerMapaHabilidades().then(setMapaHabsLocal);
    leerMapaCargaFamiliar().then(setMapaCargaLocal);
    leerMapaCartasBancoTercero().then(setMapaCartasLocal);
    leerMapaExpedienteRrhh().then(setMapaExpLocal);
    contarActasPorEmpleado().then(setActasCounts);
    contarAmonestacionesPorEmpleado().then(setAmonestCounts);
    refetchPayroll();
  });

  const mapaHabilidades = useMemo(
    () => ({ ...mapaHabsLocal, ...extraerMapaHabilidadesDeEmpresas(payrollCompanies) }),
    [mapaHabsLocal, payrollCompanies]
  );
  const habilidadesDe = (e: Employee) => leerHabilidadesEmpleado(e, mapaHabilidades);

  const mapaCargaFamiliar = useMemo(
    () => ({ ...mapaCargaLocal, ...extraerMapaCargaFamiliarDeEmpresas(payrollCompanies) }),
    [mapaCargaLocal, payrollCompanies]
  );
  const cargaFamiliarDe = (e: Employee) => leerCargaFamiliarEmpleado(e, mapaCargaFamiliar);

  const mapaCartasTercero = useMemo(
    () => ({ ...mapaCartasLocal, ...extraerMapaCartasDeEmpresas(payrollCompanies) }),
    [mapaCartasLocal, payrollCompanies]
  );

  const mapaExpedienteRrhh = useMemo(
    () => ({ ...mapaExpLocal, ...extraerMapaExpedienteDeEmpresas(payrollCompanies) }),
    [mapaExpLocal, payrollCompanies]
  );
  const expedienteDe = (e: Employee) => leerExpedienteRrhhEmpleado(e, mapaExpedienteRrhh);
  const cumpleanerosHoy = useMemo(() => obtenerCumpleanerosHoy(employees), [employees]);

  const [cargoSel, setCargoSel] = useState<Set<string>>(new Set()); // vacío = todos los cargos
  const [cargosOpen, setCargosOpen] = useState(false);
  const [agrupar, setAgrupar] = useState<'no' | 'cargo' | 'hijos' | 'carga'>('no'); // ver la plantilla repartida por cargo / hijos / carga
  const [cargoQ, setCargoQ] = useState(''); // buscador dentro de la lista de cargos
  // Filtro por CARGA FAMILIAR E HIJOS (01-dic-2026, adaptado de Golden / Mineral / La Cantera):
  const [familiaOpen, setFamiliaOpen] = useState(false);
  const [filtroCargaFam, setFiltroCargaFam] = useState<FiltroCargaFamiliar>('todos');
  const [filtroHijos, setFiltroHijos] = useState<FiltroHijos>('todos');
  const [filtroSexoHijo, setFiltroSexoHijo] = useState<SexoCargaFamiliar>('');
  const [edadHijoMinTxt, setEdadHijoMinTxt] = useState('');
  const [edadHijoMaxTxt, setEdadHijoMaxTxt] = useState('');
  // Filtro por DEPARTAMENTO (solo `department`, sin `grupo` ni dirección):
  const [deptoSel, setDeptoSel] = useState<Set<string>>(new Set()); // vacío = todos los departamentos
  const [deptosOpen, setDeptosOpen] = useState(false);
  const [deptoQ, setDeptoQ] = useState('');
  // Filtro por EMPRESA (pedido del cliente 20-ago-2026). La clave es el `company_id`;
  // los que no tienen contratista van bajo SIN_EMPRESA = SOS LA GUAIRA (el empleador).
  const [empresaSel, setEmpresaSel] = useState<Set<string>>(new Set()); // vacío = todas
  const [empresasOpen, setEmpresasOpen] = useState(false);
  const [empresaQ, setEmpresaQ] = useState(''); // buscador dentro de la lista de empresas
  // ✅ Filtro de asistencia efectiva (17-dic-2026 — RRHH Agatha):
  // muestra y exporta únicamente empleados que registraron asistencia o jornada en el período.
  const hoyAsistIso = useMemo(() => {
    const ve = new Date(Date.now() - 4 * 60 * 60 * 1000);
    return `${ve.getUTCFullYear()}-${String(ve.getUTCMonth() + 1).padStart(2, '0')}-${String(ve.getUTCDate()).padStart(2, '0')}`;
  }, []);
  const [soloAsistenciaEfectiva, setSoloAsistenciaEfectiva] = useState(false);
  const [asistDesde, setAsistDesde] = useState(() => {
    const ve = new Date(Date.now() - 4 * 60 * 60 * 1000);
    return `${ve.getUTCFullYear()}-${String(ve.getUTCMonth() + 1).padStart(2, '0')}-01`;
  });
  const [asistHasta, setAsistHasta] = useState(() => {
    const ve = new Date(Date.now() - 4 * 60 * 60 * 1000);
    return `${ve.getUTCFullYear()}-${String(ve.getUTCMonth() + 1).padStart(2, '0')}-${String(ve.getUTCDate()).padStart(2, '0')}`;
  });
  const [cargandoAsist, setCargandoAsist] = useState(false);
  const [indiceAsist, setIndiceAsist] = useState<IndiceAsistenciaEfectiva | null>(null);

  useEffect(() => {
    if (!soloAsistenciaEfectiva) {
      setCargandoAsist(false);
      return;
    }
    let d1 = (asistDesde || '').slice(0, 10);
    let d2 = (asistHasta || '').slice(0, 10);
    if (!d1 && !d2) { d1 = `${hoyAsistIso.slice(0, 7)}-01`; d2 = hoyAsistIso; }
    if (!d1) d1 = d2;
    if (!d2) d2 = d1;
    if (d1 > d2) { const tmp = d1; d1 = d2; d2 = tmp; }

    let cancelado = false;
    setCargandoAsist(true);
    Promise.all([
      selectAllRows('attendance', 'employee_id, work_date', (q) => q.gte('work_date', d1).lte('work_date', d2)).catch(() => []),
      selectAllRows('operator_assignments', 'cedula, work_date', (q) => q.gte('work_date', d1).lte('work_date', d2)).catch(() => []),
    ])
      .then(([attRows, asgRows]) => {
        if (cancelado) return;
        setIndiceAsist(construirIndiceAsistenciaEfectiva({
          attendanceRows: attRows as any[],
          assignmentRows: asgRows as any[],
        }));
      })
      .finally(() => {
        if (!cancelado) setCargandoAsist(false);
      });
    return () => { cancelado = true; };
  }, [soloAsistenciaEfectiva, asistDesde, asistHasta, hoyAsistIso]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);

  // El personal es de la organización dueña: SOS LA GUAIRA. Sin empresa-contratista
  // (company_id null) = SOS LA GUAIRA (el empleador). Si a alguien se le asigna un
  // contratista, se muestra ese, pero por defecto todos son SOS LA GUAIRA.
  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'SOS LA GUAIRA');
  // Nombre de la EMPRESA FILTRO NÓMINA. Sin asignar se muestra aparte, para que se
  // vea a quién le falta: después de correr el SQL de arranque no debería quedar
  // nadie ahí. NO se le pone "SOS LA GUAIRA" por descarte como en `companyName`,
  // porque entonces se mezclaría con la empresa de filtro que SÍ se llama así y
  // saldrían dos grupos iguales partiendo a la plantilla en dos.
  const nominaName = (id: string | null) => (id ? nominaCompanies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa de filtro');
  // Etiqueta del cargo UNIFICADA y en MAYÚSCULA (junta variantes: plurales, typos…).
  const cargoLabel = (e: Employee) => canonicalCargo(e.cargo);
  // Etiqueta del DEPARTAMENTO limpia (SOLO `department`, nunca `grupo` ni dirección).
  const deptoLabel = (e: Employee) =>
    limpiarSoloDepartamento((e as any).department, (e as any).grupo).toUpperCase() || 'SIN DEPARTAMENTO';

  const q = norm(query.trim());
  const estadoDe = (e: Employee) => (e.status || '').toLowerCase();
  const esActivo = (e: Employee) => estadoDe(e) === 'activo' || estadoDe(e) === '';
  const esOtro = (e: Employee) => estadoDe(e) === 'otro';
  const esInactivo = (e: Employee) => esInactivoEstado(e.status);
  // GRUPO APARTADO del empleado (Carbozulia, Seguridad o personalizados) o null si va en las
  // pestañas normales. Se evalúan según la configuración activa.
  const grupoDe = (e: Employee) => grupoApartado(nominaName((e as any).payroll_company_id), e.cargo, (e as any).department, gruposConfig);
  const grupoLabelDe = (id: string | null) => (id ? gruposConfig.find((g) => g.id === id)?.label ?? id : null);
  // ¿El empleado pasa el filtro de estado elegido?
  // Los INACTIVOS viven únicamente en el apartado "🚫 Inactivos" y NUNCA se mezclan
  // en Todos, Activos, Otro ni en las pestañas APARTE (CDT, Carbozulia, Seguridad, etc.).
  const pasaEstado = (e: Employee) => {
    if (!pasaFiltroEstado(statusFilter, grupoDe(e), e.status)) return false;
    if (enVistaInactivos && inactivoGrupoSel !== 'todos') {
      const g = grupoDe(e);
      if (inactivoGrupoSel === '__ninguno__') return !g;
      return g === inactivoGrupoSel;
    }
    return true;
  };
  // Clave de empresa de un empleado: su `company_id`, o SIN_EMPRESA si no tiene
  // contratista asignado (esos son de SOS LA GUAIRA, ver `companyName`).
  // Agrupa por la EMPRESA FILTRO NÓMINA, no por la empresa real: es exactamente el
  // punto del campo nuevo. La empresa real (`company_id`) sigue intacta y la usan
  // los períodos de nómina, comidas y el carnet.
  const empresaKey = (e: Employee) => (e as any).payroll_company_id ?? SIN_EMPRESA;

  // Empleados que pasan la BÚSQUEDA de texto + FILTRO de estado. Es la base para
  // contar por EMPRESA: los conteos se calculan ANTES de aplicar el filtro de
  // empresa, si no, al marcar una empresa las demás mostrarían 0 y no se podrían
  // sumar a la selección.
  const estadoFiltered = useMemo(
    () => employees.filter((e) =>
      pasaEstado(e) &&
      pasaFiltroFechaIngreso(e.hire_date, hireDesde, hireHasta) &&
      // La regla vive en `src/lib/empleadosBuscar.ts` para poder probarla; acá
      // solo se le pasan los dos nombres de empresa ya resueltos, habilidades, carga familiar y RIF.
      coincideEmpleado({ ...(e as any), rif: expedienteDe(e).rif, habilidades: habilidadesDe(e), carga_familiar: cargaFamiliarDe(e) }, query, [companyName(e.company_id), nominaName((e as any).payroll_company_id)])
    ),
    [employees, q, statusFilter, inactivoGrupoSel, enVistaInactivos, hireDesde, hireHasta, companies, payrollCompanies, mapaHabilidades, mapaCargaFamiliar, mapaExpedienteRrhh, gruposConfig]
  );

  // Coincidencias en el Apartado de Inactivos cuando el usuario busca un nombre/cédula desde las listas activas
  const coincidenciasEnInactivos = useMemo(() => {
    if (!query.trim() || enVistaInactivos) return 0;
    return employees.filter(
      (e) =>
        esInactivo(e) &&
        coincideEmpleado({ ...(e as any), rif: expedienteDe(e).rif, habilidades: habilidadesDe(e), carga_familiar: cargaFamiliarDe(e) }, query, [
          companyName(e.company_id),
          nominaName((e as any).payroll_company_id),
        ])
    ).length;
  }, [employees, query, enVistaInactivos, companies, payrollCompanies, mapaHabilidades, mapaCargaFamiliar, mapaExpedienteRrhh]);

  // Conteo por empresa (para los chips-filtro): [clave, nombre, cantidad].
  const empresaCounts = useMemo(() => {
    const map = new Map<string, { key: string; name: string; n: number }>();
    estadoFiltered.forEach((e) => {
      const k = empresaKey(e);
      const g = map.get(k) ?? { key: k, name: nominaName((e as any).payroll_company_id), n: 0 };
      g.n += 1;
      map.set(k, g);
    });
    // Y TAMBIÉN las empresas de nómina que todavía no tienen a nadie asignado.
    // Antes la lista se armaba SOLO con los empleados, así que una empresa recién
    // creada no aparecía por ningún lado hasta tener su primer empleado: se creaba
    // bien pero parecía que no se había creado. Salen con "· 0" para que se vea
    // que existen y que les falta gente.
    // Las DESACTIVADAS (quitadas de la lista) no se re-agregan acá: si tienen 0
    // personas desaparecen, que es justo lo que se busca al quitar una empresa
    // creada por error. Si todavía tuvieran gente, el `forEach` de arriba ya las
    // metió y siguen viéndose — hay que poder filtrar a esa gente.
    nominaCompanies.forEach((c) => { if (c.active !== false && !map.has(c.id)) map.set(c.id, { key: c.id, name: c.name, n: 0 }); });
    // "Sin empresa de filtro" siempre de primera; el resto alfabético.
    return Array.from(map.values()).sort((a, b) =>
      a.key === SIN_EMPRESA ? -1 : b.key === SIN_EMPRESA ? 1 : cmpText(a.name, b.name));
  }, [estadoFiltered, companies, nominaCompanies]);

  // Base con empresa aplicada (para contar departamentos disponibles):
  const empresaFiltered = useMemo(
    () => estadoFiltered.filter((e) => empresaSel.size === 0 || empresaSel.has(empresaKey(e))),
    [estadoFiltered, empresaSel]
  );

  // Conteo por departamento (SOLO `department`, nunca `grupo` ni dirección):
  const deptoCounts = useMemo(() => {
    const map = new Map<string, number>();
    empresaFiltered.forEach((e) => {
      const k = deptoLabel(e);
      map.set(k, (map.get(k) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === 'SIN DEPARTAMENTO') return 1;
      if (b[0] === 'SIN DEPARTAMENTO') return -1;
      return b[1] - a[1] || cmpText(a[0], b[0]);
    });
  }, [empresaFiltered]);

  // Base con departamento aplicado (antes del filtro de carga familiar e hijos, para mantener vivos sus contadores):
  const deptoFiltered = useMemo(
    () => empresaFiltered.filter((e) => deptoSel.size === 0 || deptoSel.has(deptoLabel(e))),
    [empresaFiltered, deptoSel]
  );

  const criterioFamilia = useMemo<CriterioFiltroFamilia>(
    () => ({
      carga: filtroCargaFam,
      hijos: filtroHijos,
      sexoHijo: filtroSexoHijo,
      edadHijoMin: edadHijoMinTxt.trim() || null,
      edadHijoMax: edadHijoMaxTxt.trim() || null,
    }),
    [filtroCargaFam, filtroHijos, filtroSexoHijo, edadHijoMinTxt, edadHijoMaxTxt]
  );
  const tieneFiltroFamilia = useMemo(() => hayFiltroFamiliaActivo(criterioFamilia), [criterioFamilia]);
  const resumenFamilia = useMemo(
    () => contarResumenCargaFamiliar(deptoFiltered, cargaFamiliarDe),
    [deptoFiltered, mapaCargaFamiliar]
  );
  const limpiarFiltroFamilia = () => {
    setFiltroCargaFam('todos');
    setFiltroHijos('todos');
    setFiltroSexoHijo('');
    setEdadHijoMinTxt('');
    setEdadHijoMaxTxt('');
  };

  // Base final para el listado y el reporte por cargo: ya con empresa, departamento, carga familiar/hijos y asistencia efectiva aplicados.
  const baseFiltered = useMemo(() => {
    const fam = deptoFiltered.filter((e) => cumpleFiltroCargaFamiliarEHijos(cargaFamiliarDe(e), criterioFamilia));
    if (soloAsistenciaEfectiva && indiceAsist) {
      return filtrarEmpleadosAsistenciaEfectiva(fam, indiceAsist);
    }
    return fam;
  }, [deptoFiltered, criterioFamilia, mapaCargaFamiliar, soloAsistenciaEfectiva, indiceAsist]);

  // Totales salariales por departamento (monto mensual) para mostrar en los chips y selector
  const deptoSalariosStats = useMemo(() => {
    const mapSalMes = new Map<string, number>();
    let totalMesEmpresa = 0;
    empresaFiltered.forEach((e) => {
      const k = deptoLabel(e);
      const salMes = leerSalarioMensualEmpleado(e as any) ?? 0;
      mapSalMes.set(k, (mapSalMes.get(k) ?? 0) + salMes);
      totalMesEmpresa += salMes;
    });
    let totalMesBase = 0;
    baseFiltered.forEach((e) => {
      totalMesBase += (leerSalarioMensualEmpleado(e as any) ?? 0);
    });
    return {
      mapSalMes,
      totalMesEmpresa: Math.round(totalMesEmpresa * 100) / 100,
      totalMesBase: Math.round(totalMesBase * 100) / 100,
    };
  }, [empresaFiltered, baseFiltered]);

  // Conteo total por estado (independiente del filtro, para las etiquetas de los chips).
  // REGLA DE AISLAMIENTO: Los empleados INACTIVOS se descuentan SIEMPRE primero
  // (tanto si eran de la plantilla general como si pertenecían a una pestaña APARTE
  // como Carbozulia, Seguridad, CDT, Operadores, Alimentación, etc.). Así NUNCA inflan
  // los contadores de Todos, Activos ni de las pestañas APARTE, y viven todos en `inactivo`.
  const statusCounts = useMemo(() => {
    let act = 0, otr = 0, inact = 0, carb = 0, seg = 0, base = 0;
    const porGrupo: Record<string, number> = {};
    const inactivoPorGrupo: Record<string, number> = {};
    let inactivoSinGrupo = 0;
    gruposConfig.forEach((g) => {
      porGrupo[g.id] = 0;
      inactivoPorGrupo[g.id] = 0;
    });

    employees.forEach((e) => {
      const g = grupoDe(e);
      if (esInactivo(e)) {
        inact++;
        if (g && inactivoPorGrupo[g] !== undefined) {
          inactivoPorGrupo[g]++;
        } else {
          inactivoSinGrupo++;
        }
        return;
      }
      if (g && porGrupo[g] !== undefined) {
        porGrupo[g]++;
        if (g === 'carbozulia') carb++;
        if (g === 'seguridad') seg++;
        return;
      }
      base++;
      if (esActivo(e)) act++; else if (esOtro(e)) otr++;
    });
    return {
      activo: act,
      otro: otr,
      inactivo: inact,
      todos: base,
      carbozulia: carb,
      seguridad: seg,
      porGrupo,
      inactivoPorGrupo,
      inactivoSinGrupo,
    };
  }, [employees, payrollCompanies, gruposConfig]);

  // Conteo por cargo (para los chips-filtro y el reporte): [cargo, cantidad], de mayor a menor.
  const cargoCounts = useMemo(() => {
    const map = new Map<string, number>();
    baseFiltered.forEach((e) => { const k = cargoLabel(e); map.set(k, (map.get(k) ?? 0) + 1); });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || cmpText(a[0], b[0]));
  }, [baseFiltered]);

  const shown = useMemo(
    () => baseFiltered
      .filter((e) => cargoSel.size === 0 || cargoSel.has(cargoLabel(e)))
      .sort((a, b) => {
        const cmp = cmpText(fullName(a), fullName(b));
        return sortDir === 'az' ? cmp : -cmp;
      }),
    [baseFiltered, cargoSel, sortDir]
  );

  // Los grupos salen de `shown`, o sea DESPUÉS de todos los filtros: lo que se ve
  // agrupado es exactamente lo que se ve en lista, repartido.
  const gruposCargo = useMemo(() => agruparPorCargo(shown, cargoLabel, cmpText), [shown]);
  const bloquesMostrados = useMemo(() => {
    if (agrupar === 'cargo') {
      return gruposCargo.map((g) => ({ key: `cargo:${g.cargo}`, titulo: `🏷️ ${g.cargo}`, mostrarCabecera: true, empleados: g.empleados }));
    }
    if (agrupar === 'hijos' || agrupar === 'carga') {
      return agruparPorCargaFamiliarOHijos(shown, agrupar, cargaFamiliarDe).map((g) => ({
        key: `fam:${g.key}`,
        titulo: `${g.icono} ${g.titulo}`,
        mostrarCabecera: true,
        empleados: g.empleados,
      }));
    }
    return [{ key: '__lista__', titulo: '', mostrarCabecera: false, empleados: shown }];
  }, [agrupar, gruposCargo, shown, mapaCargaFamiliar]);

  const openNew = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (e: Employee) => {
    setEditing({
      ...e,
      base_salary: e.base_salary ?? e.precio_semana ?? null,
      habilidades: habilidadesDe(e),
      carga_familiar: cargaFamiliarDe(e),
    });
    setFormOpen(true);
  };

  const subirFoto = async (e: Employee, mode: 'auto' | 'camera' | 'gallery' = 'auto') => {
    setPhotoFor(null);
    setBusy(e.id + '-photo');
    const r = await captureAndUploadEmployeePhoto(e.id, 'empleados', mode);
    if (r.ok && r.url) {
      const { error } = await supabase.from('employees').update({ photo_url: r.url }).eq('id', e.id);
      if (error) toast.error(error.message); else refetch();
    } else if (r.error) {
      toast.error(r.error);
    }
    setBusy(null);
  };

  const borrarFoto = async (e: Employee) => {
    setPhotoFor(null);
    const ok = await confirm({ title: 'Quitar foto', message: `¿Quitar la foto de ${fullName(e)}?`, confirmText: 'Quitar', cancelText: 'Cancelar', danger: true });
    if (!ok) return;
    setBusy(e.id + '-photo');
    const r = await removePhoto('employees', e.id);
    if (!r.ok && r.error) toast.error(r.error); else refetch();
    setBusy(null);
  };

  const hoyCaracas = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  };

  // Cambio rápido de estado (Activo <-> Inactivo) desde la tarjeta del empleado.
  // Al pasar a INACTIVO, pide la fecha hasta cuando trabajó (`fecha_egreso`), sale
  // inmediatamente de las listas activas y pasa al Apartado de Inactivos.
  const cambiarEstadoEmpleado = async (e: Employee, nuevoEstado: 'activo' | 'inactivo') => {
    if (nuevoEstado === 'inactivo') {
      setFechaEgresoInput(String(e.fecha_egreso ?? '').slice(0, 10) || hoyCaracas());
      setInactivarTarget(e);
      return;
    }
    const grpLbl = grupoLabelDe(grupoDe(e));
    const ok = await confirm({
      title: 'Reactivar empleado a Activo',
      message: `¿Reactivar a ${fullName(e)} como ACTIVO?\n\nSaldrá del Apartado de Inactivos y volverá a su lista activa${grpLbl ? ` (${grpLbl})` : ''}.`,
      confirmText: '✅ Reactivar',
      cancelText: 'Cancelar',
      danger: false,
    });
    if (!ok) return;
    setBusy(e.id + '-status');
    let { error } = await supabase.from('employees').update({ status: 'activo', fecha_egreso: null } as any).eq('id', e.id);
    if (error && /fecha_egreso|column/i.test(error.message)) {
      ({ error } = await supabase.from('employees').update({ status: 'activo' }).eq('id', e.id));
    }
    setBusy(null);
    if (error) {
      toast.error(`No se pudo cambiar el estado: ${error.message}`);
      return;
    }
    await refetch();
    toast.success(`✅ ${fullName(e)} reactivado en nómina activa${grpLbl ? ` (${grpLbl})` : ''}.`);
  };

  const confirmarInactivarConFecha = async () => {
    if (!inactivarTarget) return;
    const f = fechaEgresoInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) {
      toast.error('Indica una fecha válida (AAAA-MM-DD) de hasta cuando trabajó.');
      return;
    }
    const e = inactivarTarget;
    setBusy(e.id + '-status');
    let faltaCol = false;
    let { error } = await supabase.from('employees').update({ status: 'inactivo', fecha_egreso: f } as any).eq('id', e.id);
    if (error && /fecha_egreso|column/i.test(error.message)) {
      faltaCol = true;
      ({ error } = await supabase.from('employees').update({ status: 'inactivo' }).eq('id', e.id));
    }
    setBusy(null);
    if (error) {
      toast.error(`No se pudo pasar a inactivo: ${error.message}`);
      return;
    }
    setInactivarTarget(null);
    await refetch();
    if (faltaCol) {
      toast.success(`🚫 ${fullName(e)} pasó a Inactivo (falta agregar la columna fecha_egreso en la base para guardar la fecha).`);
    } else {
      toast.success(`🚫 ${fullName(e)} pasó a Inactivo (trabajó hasta ${fmtFechaCortaDMY(f)}).`);
    }
  };

  const imprimirCarnet = async (e: Employee) => {
    setBusy(e.id + '-carnet');
    let svg = '';
    try { svg = await qrSvg(employeeQrUrl(e.id), 220); } catch { }
    const exp = expedienteDe(e);
    const html = carnetHtml(e, { companyName: companyName(e.company_id), qrSvg: svg, carnetVence: exp.carnetVence || null });
    await exportPdf(html, `Carnet - ${fullName(e)}`);
    setBusy(null);
  };

  // Constancia de ENTREGA DE CARNET (trabajo a destajo) para imprimir y firmar.
  const imprimirConstancia = async (e: Employee) => {
    setBusy(e.id + '-const');
    const html = constanciaCarnetHtml({
      fullName: fullName(e),
      cedula: e.cedula,
      companyName: companyName(e.company_id),
      city: e.city,
      state: e.state,
    });
    await exportPdf(html, `Constancia entrega carnet - ${fullName(e)}`);
    setBusy(null);
  };

  // CONSTANCIA DE TRABAJO (formato estándar, "A quien pueda interesar"): hace constar
  // cargo y fecha de ingreso; firma centrada de la Jefa de Administración.
  // A quién se le está haciendo la constancia (abre el cuadro con la casilla del
  // sueldo). null = cerrado. `conMonto` recuerda la casilla mientras está abierto.
  const [constanciaFor, setConstanciaFor] = useState<Employee | null>(null);
  const [constanciaConMonto, setConstanciaConMonto] = useState(false);
  const [constanciaConCondiciones, setConstanciaConCondiciones] = useState(false);
  const [constanciaConUbicacion, setConstanciaConUbicacion] = useState(false);
  const [constanciaLugarTrabajo, setConstanciaLugarTrabajo] = useState('');
  const [constanciaTelefono, setConstanciaTelefono] = useState('0416-5658832');
  // 🏢 Con qué MEMBRETE sale la constancia (15-oct-2026, a pedido: «poder
  //    sacarla con cualquier información o logo de todos los que tenemos, y que
  //    automáticamente modifique el pie de página»). Nace en SOS: sin tocar la
  //    pastilla, el papel sale idéntico al de siempre.
  const [constanciaMembrete, setConstanciaMembrete] = useState(MEMBRETE_POR_DEFECTO.key);

  const imprimirConstanciaTrabajo = async (
    e: Employee,
    conMonto: boolean,
    conCondiciones: boolean = false,
    conUbicacion: boolean = false,
    lugarTrabajo: string = '',
    telefono: string = ''
  ) => {
    setBusy(e.id + '-const-trab');
    const memb = MEMBRETES_CONSTANCIA.find((x) => x.key === constanciaMembrete) ?? MEMBRETE_POR_DEFECTO;
    const html = constanciaTrabajoHtml({
      fullName: fullName(e),
      cedula: e.cedula,
      cargo: e.cargo ? canonicalCargo(e.cargo) : null,
      hireDate: e.hire_date,
      city: e.city,
      state: e.state,
      // Sin la casilla marcada va `null` y la constancia sale IDÉNTICA a la de
      // siempre, sin mencionar sueldo.
      montoQuincenal: conMonto ? montoQuincenalTexto(e as any) : null,
      // El membrete elegido cambia solo el PAPEL (logo, nombre, firma y pie).
      membrete: memb,
      incluirCondiciones: conCondiciones,
      lugarTrabajo: conUbicacion && lugarTrabajo.trim() ? lugarTrabajo.trim() : null,
      telefonoContacto: conUbicacion && telefono.trim() ? telefono.trim() : null,
    });
    await exportPdf(html, `Constancia de trabajo - ${fullName(e)}${memb.key === MEMBRETE_POR_DEFECTO.key ? '' : ` - ${memb.nombre}`}`);
    setBusy(null);
    setConstanciaFor(null);
  };

  // AMONESTACIÓN ESCRITA (llamado de atención). Igual que las constancias, el
  // documento SOLO SE IMPRIME: no se guarda historial. Ver `src/lib/amonestacion.ts`.
  // Todos los campos son OPCIONALES a propósito: si se generan en blanco, el PDF
  // sale como PLANILLA con renglones para llenar a mano, que es como se usa cuando
  // hay que amonestar a alguien en el sitio y no hay computadora cerca.
  const [amonestFor, setAmonestFor] = useState<Employee | null>(null);
  const [amFalta, setAmFalta] = useState('');
  const [amFecha, setAmFecha] = useState('');
  const [amHora, setAmHora] = useState('');
  const [amDesc, setAmDesc] = useState('');
  const [amGrado, setAmGrado] = useState<GradoAmonestacion | null>(null);
  const [amTestigo, setAmTestigo] = useState('');
  const [amHist, setAmHist] = useState<EmployeeAmonestacionRow[]>([]);
  const [amHistLoading, setAmHistLoading] = useState(false);
  const [amFaltaSql, setAmFaltaSql] = useState(false);
  const [amAnulandoId, setAmAnulandoId] = useState<string | null>(null);
  const [amMotivoAnulacion, setAmMotivoAnulacion] = useState('');

  // Estilos del cuadro de la amonestación. Van acá y no en un StyleSheet porque
  // dependen del tema (claro/oscuro) y este archivo no usa StyleSheet en ningún lado.
  const amLbl = { color: colors.muted, fontSize: 12, fontWeight: '700' as const, marginTop: spacing.sm, marginBottom: 2 };
  const amInput = {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, color: colors.text, fontSize: 14,
  };

  // QUITAR una empresa de la lista de filtro de nómina.
  //
  // NO la borra: la marca `active = false`. Es a propósito y la tabla ni siquiera
  // tiene permiso de DELETE. Si se borrara de verdad, los empleados que la tuvieran
  // quedarían con la casilla vacía y sin forma de saber a cuál pertenecían.
  //
  // Solo se ofrece para las que tienen CERO personas, que es el caso real: una
  // empresa creada por error o con el nombre mal escrito. Para sacar una que sí
  // tiene gente, primero hay que reasignar a esa gente — si no, quedarían
  // agrupados bajo una empresa que ya no se puede elegir.
  const quitarEmpresaNomina = async (id: string, name: string) => {
    const ok = await confirm({
      title: `¿Quitar "${name}" de la lista?`,
      message: 'No tiene a nadie asignado, así que no se pierde información. Deja de aparecer en el filtro y ya no se podrá elegir en la ficha de un empleado. No se borra de la base de datos.',
      confirmText: 'Quitar',
      danger: true,
    });
    if (!ok) return;
    setBusy('quitar-emp-' + id);
    const { error } = await supabase.from('payroll_companies').update({ active: false }).eq('id', id);
    setBusy(null);
    if (error) { toast.error(`No se pudo quitar: ${error.message}`); return; }
    // Se quita también de la selección: si estaba marcada, el filtro quedaría
    // apuntando a una empresa que ya no se ve y la lista saldría vacía sin motivo.
    setEmpresaSel((prev) => { const s = new Set(prev); s.delete(id); return s; });
    await refetchPayroll();
    toast.success(`"${name}" ya no aparece en el filtro`);
  };

  const cargarHistorialAmonestaciones = async (employeeId: string) => {
    setAmHistLoading(true);
    const res = await listarAmonestacionesEmpleado(employeeId);
    setAmHist(res.amonestaciones);
    setAmFaltaSql(res.faltaSql);
    setAmHistLoading(false);
  };

  const abrirAmonestacion = (e: Employee) => {
    // Se limpia SIEMPRE al abrir: si no, la falta del trabajador anterior queda
    // escrita en el cuadro del siguiente, y eso en un papel disciplinario es grave.
    setAmFalta(''); setAmFecha(''); setAmHora(''); setAmDesc(''); setAmGrado(null); setAmTestigo('');
    setAmAnulandoId(null);
    setAmMotivoAnulacion('');
    setAmHist([]);
    setAmFaltaSql(false);
    setAmonestFor(e);
    void cargarHistorialAmonestaciones(e.id);
  };

  const imprimirAmonestacion = async (e: Employee) => {
    setBusy(e.id + '-amonest');
    const previasVigentes = amHist.filter((a) => !a.anulado).length;
    const tieneDatos = esAmonestacionConDatos({
      grado: amGrado,
      tipoFalta: amFalta,
      fechaHecho: amFecha,
      horaHecho: amHora,
      descripcion: amDesc,
      testigoNombre: amTestigo,
    });

    let previasParaPdf = previasVigentes;
    if (tieneDatos) {
      const codigo = generarCodigoAmonestacion(amHist.length + 1);
      const saved = await guardarAmonestacion({
        employee_id: e.id,
        grado: amGrado,
        tipo_falta: amFalta.trim() || null,
        fecha_hecho: amFecha.trim() || null,
        hora_hecho: amHora.trim() || null,
        descripcion: amDesc.trim() || null,
        testigo_nombre: amTestigo.trim() || null,
        previas_count: previasVigentes,
        codigo,
        emitido_por: session?.user?.id ?? null,
        emitido_por_nombre: session?.user?.email ?? null,
      });
      if (!saved.ok && !saved.faltaSql) {
        Alert.alert('Aviso', `Se imprimirá el PDF, pero no se pudo guardar en el historial: ${saved.error ?? 'Error'}`);
      } else {
        if (saved.faltaSql) setAmFaltaSql(true);
        const counts = await contarAmonestacionesPorEmpleado();
        setAmonestCounts(counts);
        await cargarHistorialAmonestaciones(e.id);
      }
      previasParaPdf = previasVigentes;
    }

    const html = amonestacionHtml({
      fullName: fullName(e),
      cedula: e.cedula,
      cargo: e.cargo ? canonicalCargo(e.cargo) : null,
      department: e.department,
      fichaNumber: e.ficha_number,
      hireDate: e.hire_date,
      city: e.city,
      state: e.state,
      tipoFalta: amFalta,
      fechaHecho: amFecha,
      horaHecho: amHora,
      descripcion: amDesc,
      grado: amGrado,
      testigoNombre: amTestigo,
      previas: previasParaPdf,
    });
    await exportPdf(html, `Amonestacion - ${fullName(e)}`);
    setBusy(null);
    if (!tieneDatos) {
      setAmonestFor(null);
    } else {
      setAmFalta(''); setAmFecha(''); setAmHora(''); setAmDesc(''); setAmGrado(null); setAmTestigo('');
    }
  };

  const reimprimirAmonestacion = async (e: Employee, item: EmployeeAmonestacionRow) => {
    setBusy(`reimp-am-${item.id}`);
    const html = amonestacionHtml({
      fullName: fullName(e),
      cedula: e.cedula,
      cargo: e.cargo ? canonicalCargo(e.cargo) : null,
      department: e.department,
      fichaNumber: e.ficha_number,
      hireDate: e.hire_date,
      city: e.city,
      state: e.state,
      tipoFalta: item.tipo_falta,
      fechaHecho: item.fecha_hecho,
      horaHecho: item.hora_hecho,
      descripcion: item.descripcion,
      grado: item.grado,
      testigoNombre: item.testigo_nombre,
      previas: item.previas_count,
    });
    await exportPdf(html, `Amonestacion - ${fullName(e)} - ${item.codigo}`);
    setBusy(null);
  };

  const confirmarAnulacionAmonestacion = async (id: string) => {
    const motivo = amMotivoAnulacion.trim();
    if (!motivo) {
      Alert.alert('Motivo requerido', 'Escribe el motivo de la anulación (ninguna amonestación se borra, solo se anula con registro).');
      return;
    }
    setBusy(`anular-am-${id}`);
    const res = await anularAmonestacion({
      id,
      motivo,
      uid: session?.user?.id ?? null,
      nombreUsuario: session?.user?.email ?? null,
    });
    setBusy(null);
    if (!res.ok) {
      Alert.alert('Error', res.error ?? 'No se pudo anular la amonestación.');
      return;
    }
    setAmAnulandoId(null);
    setAmMotivoAnulacion('');
    if (amonestFor) await cargarHistorialAmonestaciones(amonestFor.id);
    const counts = await contarAmonestacionesPorEmpleado();
    setAmonestCounts(counts);
  };

  // Reporte PDF de LO SELECCIONADO: lista las personas del filtro actual (estado +
  // empresa + departamento + cargos elegidos + búsqueda) con sus datos (incluyendo habilidades)
  // y las columnas / secciones modificables elegidas por el usuario.
  const reporteSeleccion = async () => {
    if (!opReporte.resumenCargo && !opReporte.resumenDepartamento && !opReporte.listadoPersonas && !opReporte.cuadrosResumen) {
      toast.error('Activa al menos una sección (Cuadros superiores, Resumen por cargo, Resumen por departamento o Listado de personas) en "🖨️ Qué sale".');
      return;
    }
    const { lista: list, esSeleccionManual } = resolverEmpleadosParaReporte(
      employees,
      shown,
      personasSelIds,
      (a, b) => {
        const cmp = fullName(a).localeCompare(fullName(b), 'es', { sensitivity: 'base' });
        return sortDir === 'az' ? cmp : -cmp;
      },
    );
    if (list.length === 0) {
      toast.error('No hay empleados seleccionados para generar el reporte.');
      return;
    }
    setBusy('reporte-cargo');
    const seleccionManualTxt = esSeleccionManual ? etiquetaSeleccionManualReporte(list.length) : null;
    const estadoTxt = esSeleccionManual ? seleccionManualTxt! : etiquetaFiltrosEstado(statusFilter, gruposConfig);
    const empresaTxt =
      empresaSel.size === 0
        ? 'Todas'
        : empresaCounts
          .filter((c) => empresaSel.has(c.key))
          .map((c) => c.name)
          .join(', ');
    const departamentoTxt = deptoSel.size === 0 ? 'Todos' : Array.from(deptoSel).sort().join(', ');
    const cargoTxt = cargoSel.size === 0 ? 'Todos los cargos' : Array.from(cargoSel).sort().join(', ');

    const fechaIngresoTxt = (hireDesde || hireHasta)
      ? `${hireDesde ? `Desde ${fmtFechaCortaDMY(hireDesde)}` : ''}${hireDesde && hireHasta ? ' · ' : ''}${hireHasta ? `Hasta ${fmtFechaCortaDMY(hireHasta)}` : ''}`
      : null;
    const asistenciaEfectivaTxt = etiquetaFiltroAsistenciaEfectiva(soloAsistenciaEfectiva, asistDesde, asistHasta);
    const cargaFamiliarTxt = etiquetaFiltroCargaFamiliar(criterioFamilia) || null;
    const opcionesEfectivas: OpcionesReporteEmpleados =
      tieneFiltroFamilia || agrupar === 'hijos' || agrupar === 'carga'
        ? { ...opReporte, cargaFamiliar: true }
        : opReporte;

    const { body, extraCss, totalCargos } = cuerpoReporteEmpleados({
      empleados: list.map((e) => {
        const exp = expedienteDe(e);
        return {
          ...e,
          rif: exp.rif || null,
          cargo: e.cargo ? canonicalCargo(e.cargo) : 'Sin cargo',
          grado_instruccion: etiquetaGradoInstruccionRrhh(exp.gradoInstruccion) || null,
          empresaNomina: nominaName((e as any).payroll_company_id),
          empresaContratista: companyName(e.company_id),
          habilidades: habilidadesDe(e),
          carta_banco_tercero: mapaCartasTercero[e.id] ?? (e as any).carta_banco_tercero ?? null,
          carga_familiar: cargaFamiliarDe(e),
        };
      }),
      estadoTxt,
      empresaTxt,
      departamentoTxt,
      cargoTxt,
      fechaIngresoTxt,
      asistenciaEfectivaTxt,
      cargaFamiliarTxt,
      busquedaTxt: query.trim() || null,
      opciones: opcionesEfectivas,
      firmantes: firmantesReporte,
    });

    const html = pdfDocument({
      title: 'Reporte de empleados',
      subtitle: `${list.length} empleado(s)${seleccionManualTxt ? ` · ${seleccionManualTxt}` : ''}${asistenciaEfectivaTxt ? ` · ${asistenciaEfectivaTxt}` : ''}${!esSeleccionManual && deptoSel.size ? ` · Dpto: ${departamentoTxt}` : ''}${!esSeleccionManual && cargoSel.size ? ` · ${cargoSel.size} cargo(s) seleccionado(s)` : ` · ${totalCargos} cargo(s)`}${!esSeleccionManual && cargaFamiliarTxt ? ` · ${cargaFamiliarTxt}` : ''}`,
      body,
      extraCss,
      logos: logosReporte,
      marcaTexto: opReporte.marcaTexto,
    });
    const sufijoSel = esSeleccionManual ? ` - ${list.length} seleccionados` : '';
    const sufijoDpto = !esSeleccionManual && deptoSel.size ? ` - ${departamentoTxt}` : '';
    const sufijoCargo = !esSeleccionManual && cargoSel.size ? ` - ${cargoTxt}` : '';
    const sufijoFamilia = !esSeleccionManual && cargaFamiliarTxt ? ` - ${cargaFamiliarTxt}` : '';
    await exportPdf(html, `Reporte de empleados${sufijoSel}${sufijoDpto}${sufijoCargo}${sufijoFamilia}`);
    setBusy(null);
  };

  const listaSugerencias = useMemo(() => {
    if (nuevoTipo === 'empresa') {
      return nominaCompanies.map((c) => c.name).filter(Boolean);
    }
    if (nuevoTipo === 'cargo') {
      const set = new Set<string>();
      employees.forEach((e) => { if (e.cargo) set.add(canonicalCargo(e.cargo)); });
      return Array.from(set).sort();
    }
    if (nuevoTipo === 'departamento') {
      const set = new Set<string>();
      employees.forEach((e) => { if ((e as any).department) set.add(String((e as any).department).toUpperCase().trim()); });
      return Array.from(set).sort();
    }
    return [];
  }, [nuevoTipo, nominaCompanies, employees]);

  const iniciarEdicionGrupo = (g: GrupoApartadoConfig) => {
    setEditingGrupoId(g.id);
    setNuevoNombre(g.label);
    setNuevoTipo(g.tipo);
    setNuevoValor(g.valor);
    setNuevoColor(g.color || '#D97706');
  };

  const cancelarEdicionGrupo = () => {
    setEditingGrupoId(null);
    setNuevoNombre('');
    setNuevoValor('');
    setNuevoTipo('empresa');
    setNuevoColor('#D97706');
  };

  const asegurarEmpresaNominaEnCatalogo = async (valorTexto: string) => {
    const valUp = valorTexto.trim().toUpperCase();
    if (!valUp || valUp.startsWith('__')) return;
    try {
      const yaActiva = nominaCompanies.some((c) => norm(c.name) === norm(valUp) && c.active !== false);
      if (yaActiva) return;
      const existente = nominaCompanies.find((c) => norm(c.name) === norm(valUp));
      if (existente) {
        await supabase.from('payroll_companies').update({ active: true }).eq('id', existente.id);
      } else {
        await supabase.from('payroll_companies').insert({ name: valUp, active: true });
      }
      await refetchPayroll();
    } catch {}
  };

  const conteoPreviaGrupo = useMemo(() => {
    const val = nuevoValor.trim();
    if (!val) return 0;
    const tempGrupo: GrupoApartadoConfig = {
      id: editingGrupoId || '__preview__',
      label: nuevoNombre.trim() || val,
      color: nuevoColor || '#D97706',
      tipo: nuevoTipo,
      valor: val,
      builtin: false,
    };
    return employees.filter(
      (e) =>
        !esInactivo(e) &&
        coincideGrupo(tempGrupo, nominaName((e as any).payroll_company_id), e.cargo, (e as any).department)
    ).length;
  }, [nuevoValor, nuevoNombre, nuevoColor, nuevoTipo, editingGrupoId, employees, payrollCompanies]);

  const agregarGrupoApartado = async () => {
    const nombre = nuevoNombre.trim();
    const valor = nuevoValor.trim();
    if (!nombre) {
      toast.error('Indica el nombre de la pestaña / grupo.');
      return;
    }
    if (!valor) {
      toast.error('Indica el valor a coincidir.');
      return;
    }

    if (editingGrupoId) {
      const nuevaLista = gruposConfig.map((g) =>
        g.id === editingGrupoId
          ? {
              ...g,
              label: nombre,
              color: nuevoColor || '#D97706',
              tipo: nuevoTipo,
              valor,
            }
          : g
      );
      setGruposConfig(nuevaLista);
      await guardarGruposApartados(nuevaLista);
      if (nuevoTipo === 'empresa') {
        await asegurarEmpresaNominaEnCatalogo(valor);
      }
      toast.success(`✓ Pestaña "${nombre}" actualizada.`);
      cancelarEdicionGrupo();
      return;
    }

    const slug = norm(nombre).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `grupo_${Date.now()}`;
    if (gruposConfig.some((g) => g.id === slug)) {
      toast.error('Ya existe un grupo con ese identificador o nombre.');
      return;
    }
    const nuevo: GrupoApartadoConfig = {
      id: slug,
      label: nombre,
      color: nuevoColor || '#D97706',
      tipo: nuevoTipo,
      valor,
      builtin: false,
    };
    const nuevaLista = [...gruposConfig, nuevo];
    setGruposConfig(nuevaLista);
    await guardarGruposApartados(nuevaLista);
    if (nuevoTipo === 'empresa') {
      await asegurarEmpresaNominaEnCatalogo(valor);
    }
    toast.success(`✓ Pestaña "${nombre}" creada.`);
    setNuevoNombre('');
    setNuevoValor('');
  };

  const eliminarGrupoApartado = async (id: string, label: string) => {
    const ok = await confirm({
      title: 'Eliminar pestaña apartada',
      message: `¿Eliminar la pestaña "${label}"? Los empleados volverán a verse en las pestañas normales.`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (!ok) return;
    const nuevaLista = gruposConfig.filter((g) => g.id !== id || g.builtin);
    setGruposConfig(nuevaLista);
    setStatusFilter((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next.size === 0 ? new Set(['todos']) : next;
    });
    await guardarGruposApartados(nuevaLista);
    toast.success(`Pestaña "${label}" eliminada.`);
  };

  // Botón de acción de la tarjeta del empleado.
  //
  // RESPONSIVO: `flexBasis` fija el ancho al que ASPIRA cada botón y `flexGrow`
  // reparte lo que sobre, así que en el teléfono caen de dos en dos y en pantalla
  // ancha se acomodan en una o dos filas parejas. Las tres piezas que importan:
  //  · `maxWidth` — sin él, el último botón de una fila se estira solo y queda
  //    desproporcionado al lado de los demás.
  //  · `minHeight` + `justifyContent` — todos con la MISMA altura aunque a uno le
  //    entre una palabra más. Antes "Constancia de trabajo" partía en dos líneas y
  //    dejaba toda la fila despareja (se ve en la captura del cliente 21-ago-2026).
  //  · `numberOfLines={1}` — el texto no parte NUNCA; si no cabe, se recorta.
  const Btn = ({ label, onPress, color, disabled }: { label: string; onPress: () => void; color: string; disabled?: boolean }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{
        flexGrow: 1, flexBasis: 128, minWidth: 104, maxWidth: 235, minHeight: 40,
        paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: color, opacity: disabled ? 0.6 : 1,
      }}
    >
      <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '700', fontSize: 12, textAlign: 'center' }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Screen>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
        <SectionTitle>{enVistaInactivos ? '🚫 Empleados — Apartado de Inactivos' : 'Empleados'}</SectionTitle>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
          <TouchableOpacity
            onPress={() => toggleStatus('inactivo')}
            style={{
              backgroundColor: enVistaInactivos ? (EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger) : 'rgba(220,38,38,0.1)',
              borderWidth: 1.5,
              borderColor: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radius.pill,
            }}
          >
            <Text style={{ color: enVistaInactivos ? '#fff' : (EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger), fontWeight: '900', fontSize: 12 }}>
              {enVistaInactivos ? '← Volver a Nómina Activa' : `🚫 Apartado de Inactivos · ${statusCounts.inactivo}`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={openNew} style={{ backgroundColor: colors.brand, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
            <Text style={{ color: colors.brandContrast, fontWeight: '700' }}>+ Nuevo</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="🔎 Nombre, cédula, ficha, cargo, teléfono, empresa…"
        placeholderTextColor={colors.muted}
        style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
      />

      {/* Aviso inteligente si el usuario busca desde las listas activas y hay coincidencias en el Apartado de Inactivos */}
      {coincidenciasEnInactivos > 0 && !enVistaInactivos ? (
        <TouchableOpacity
          onPress={() => {
            setInactivoGrupoSel('todos');
            setStatusFilter(new Set(['inactivo']));
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: spacing.xs,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            marginBottom: spacing.sm,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger,
            backgroundColor: 'rgba(220,38,38,0.08)',
          }}
        >
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
            💡 Hay <Text style={{ color: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger, fontWeight: '900' }}>{coincidenciasEnInactivos} coincidencia(s)</Text> para "{query.trim()}" en el <Text style={{ fontWeight: '900' }}>🚫 Apartado de Inactivos</Text>.
          </Text>
          <Text style={{ color: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger, fontSize: 12, fontWeight: '900' }}>
            Ver en Inactivos →
          </Text>
        </TouchableOpacity>
      ) : null}

      {/* Filtro por ESTADO (solo personal vigente: Todos / Activos / Otro) y pestañas APARTE — libres al 100% de inactivos */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
        <Text style={{ color: colors.muted, fontSize: 12, marginRight: spacing.xs }}>Estado:</Text>
        {([['todos', 'Todos', statusCounts.todos], ['activo', 'Activos', statusCounts.activo], ['otro', 'Otro', statusCounts.otro]] as const).map(([key, label, n]) => {
          const on = statusFilter.has(key);
          const tint = key === 'todos' ? colors.brand : (EMPLOYEE_STATUS_COLOR[key] ?? colors.brand);
          return (
            <TouchableOpacity
              key={key}
              onPress={() => toggleStatus(key)}
              style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? tint : colors.border, backgroundColor: on ? tint : colors.surface }}
            >
              <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>
                {on && key !== 'todos' ? '✓ ' : ''}{label} · {n}
              </Text>
            </TouchableOpacity>
          );
        })}

        <Text key="aparte" style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginLeft: spacing.xs }}>
          · aparte:
        </Text>

        {gruposConfig.map((g) => {
          const on = statusFilter.has(g.id);
          const n = statusCounts.porGrupo?.[g.id] ?? 0;
          return (
            <TouchableOpacity
              key={g.id}
              onPress={() => toggleStatus(g.id)}
              style={{
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? g.color : colors.border,
                backgroundColor: on ? g.color : colors.surface,
              }}
            >
              <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>
                {on ? '✓ ' : ''}{g.label} · {n}
              </Text>
            </TouchableOpacity>
          );
        })}

        {!(statusFilter.size === 1 && statusFilter.has('todos')) && !enVistaInactivos ? (
          <TouchableOpacity
            onPress={() => { setInactivoGrupoSel('todos'); setStatusFilter(new Set(['todos'])); }}
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: 5,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.danger,
              backgroundColor: 'rgba(220,38,38,0.08)',
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>
              ✕ Limpiar ({statusFilter.size})
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Botón para crear o gestionar grupos apartados */}
        <TouchableOpacity
          onPress={() => setModalGruposOpen(true)}
          style={{
            paddingHorizontal: spacing.sm,
            paddingVertical: 5,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.brand,
            backgroundColor: colors.surfaceAlt,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>⚙️ + Pestaña aparte</Text>
        </TouchableOpacity>

        {/* APARTADO SEPARADO DE INACTIVOS (🚫 Inactivos) */}
        <TouchableOpacity
          onPress={() => toggleStatus('inactivo')}
          style={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.pill,
            borderWidth: 1.5,
            borderColor: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger,
            backgroundColor: enVistaInactivos ? (EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger) : 'rgba(220,38,38,0.08)',
            marginLeft: spacing.xs,
          }}
        >
          <Text style={{ color: enVistaInactivos ? '#fff' : (EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger), fontWeight: '900', fontSize: 12 }}>
            🚫 Inactivos · {statusCounts.inactivo}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Banner y sub-filtros exclusivos cuando se está dentro del Apartado de Inactivos */}
      {enVistaInactivos ? (
        <Card style={{ borderColor: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger, borderWidth: 1.5, marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
            <View style={{ flex: 1, minWidth: 200 }}>
              <Text style={{ color: EMPLOYEE_STATUS_COLOR.inactivo ?? colors.danger, fontWeight: '900', fontSize: 14 }}>
                🚫 Apartado de Personal Inactivo ({statusCounts.inactivo})
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                Los empleados inactivos se quitan automáticamente de todas las listas activas (Todos, Activos, CDT, Carbozulia, Seguridad, etc.) y se concentran únicamente en este apartado. Puedes filtrarlos por su pestaña/empresa de origen o reactivarlos con 1 toque.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => { setInactivoGrupoSel('todos'); setStatusFilter(new Set(['todos'])); }}
              style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.brand }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>← Volver a personal activo</Text>
            </TouchableOpacity>
          </View>
          {/* Sub-filtro por grupo/pestaña original dentro de Inactivos */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm, alignItems: 'center' }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Pestaña / grupo de origen:</Text>
            {([
              { id: 'todos', label: 'Todos los inactivos', count: statusCounts.inactivo },
              { id: '__ninguno__', label: 'Plantilla general', count: statusCounts.inactivoSinGrupo },
              ...gruposConfig.map((g) => ({ id: g.id, label: g.label, count: statusCounts.inactivoPorGrupo?.[g.id] ?? 0 })),
            ]).filter((item) => item.id === 'todos' || item.count > 0).map((item) => {
              const on = inactivoGrupoSel === item.id;
              return (
                <TouchableOpacity
                  key={'inact-grp-' + item.id}
                  onPress={() => setInactivoGrupoSel(item.id)}
                  style={{
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? colors.danger : colors.border,
                    backgroundColor: on ? colors.danger : colors.surface,
                  }}
                >
                  <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11 }}>
                    {on ? '✓ ' : ''}{item.label} · {item.count}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      ) : null}

      {/* Filtro por EMPRESA (pedido del cliente 20-ago-2026). Va plegado y ocupa una
          línea, para no empujar el listado hacia abajo; se despliega al tocarlo.
          Mismo patrón que el filtro de CARGO de abajo (buscador + selección múltiple),
          porque la lista de contratistas es larga y no cabe en chips sueltos. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
        {/* Dice "Empresa nómina", no "Empresa" a secas: la ficha del empleado tiene
            DOS empresas y con el rótulo genérico no se sabía cuál filtra esta línea. */}
        <Text style={{ color: colors.muted, fontSize: 12, marginRight: spacing.xs }}>Empresa nómina:</Text>
        <TouchableOpacity
          onPress={() => setEmpresasOpen((v) => !v)}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: empresaSel.size ? colors.brand : colors.border, backgroundColor: colors.surface }}
        >
          <Text style={{ color: empresaSel.size ? colors.brandText : colors.text, fontWeight: '800', fontSize: 12, flex: 1 }} numberOfLines={1}>
            🏢 {empresaSel.size === 0
              ? `Todas · ${estadoFiltered.length}`
              : empresaCounts.filter((c) => empresaSel.has(c.key)).map((c) => c.name).join(', ')}
          </Text>
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{empresasOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {empresaSel.size > 0 ? (
          <TouchableOpacity onPress={() => setEmpresaSel(new Set())} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {empresasOpen ? (
        <Card>
          <TextInput
            value={empresaQ}
            onChangeText={setEmpresaQ}
            placeholder="🔎 Buscar empresa…"
            placeholderTextColor={colors.muted}
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
          />
          <ScrollView style={{ maxHeight: 240 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => setEmpresaSel(new Set())}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: empresaSel.size === 0 ? colors.brand : colors.border, backgroundColor: empresaSel.size === 0 ? colors.brand : colors.surface }}
              >
                <Text style={{ color: empresaSel.size === 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>Todas · {estadoFiltered.length}</Text>
              </TouchableOpacity>
              {empresaCounts.filter((c) => !empresaQ.trim() || norm(c.name).includes(norm(empresaQ))).map((c) => {
                const on = empresaSel.has(c.key);
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setEmpresaSel((prev) => { const s = new Set(prev); if (s.has(c.key)) s.delete(c.key); else s.add(c.key); return s; })}
                    style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{on ? '✓ ' : ''}{c.name} · {c.n}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
            Marca una o varias empresas. El filtro se combina con el estado y el cargo, y el 📊 Reporte sale con lo seleccionado.
          </Text>
          {/* QUITAR una empresa creada por error. Solo salen las que tienen CERO
              personas: si tiene gente, primero hay que reasignarla (si no, quedaría
              agrupada bajo una empresa que ya no se puede elegir). */}
          {empresaCounts.some((c) => c.n === 0) ? (
            <View style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
                Sin nadie asignado — tócalas para quitarlas de la lista:
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {empresaCounts.filter((c) => c.n === 0).map((c) => (
                  <TouchableOpacity
                    key={'del-' + c.key}
                    disabled={busy === 'quitar-emp-' + c.key}
                    onPress={() => quitarEmpresaNomina(c.key, c.name)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, opacity: busy === 'quitar-emp-' + c.key ? 0.5 : 1 }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>🗑️ {c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
            Para quitar una empresa que SÍ tiene gente, primero cámbiale la empresa a esas personas en su ficha.
            {'\n\n'}Esta lista es SOLO de Nómina y no toca el catálogo general: no aparece en Catálogo, Maquinaria, Compras ni Comidas.
            {'\n'}Para crear una empresa nueva: ✎ Editar un empleado → campo «🏢 Empresa filtro nómina» → escribe el nombre y toca «➕ Agregar». Queda disponible aquí de una vez.
            {'\n'}Las que salen con «· 0» ya existen pero todavía no tienen a nadie asignado.
          </Text>
        </Card>
      ) : null}

      {/* Filtro por DEPARTAMENTO (exclusivo de departamento, sin mezclar grupo ni dirección) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
        <Text style={{ color: colors.muted, fontSize: 12, marginRight: spacing.xs }}>Departamento:</Text>
        <TouchableOpacity
          onPress={() => setDeptosOpen((v) => !v)}
          style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: deptoSel.size ? colors.brand : colors.border, backgroundColor: deptoSel.size ? colors.brand : colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
        >
          <Text style={{ color: deptoSel.size ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
            🗂️ {deptoSel.size === 0
              ? `Todos · ${empresaFiltered.length}${deptoSalariosStats.totalMesEmpresa > 0 ? ` · ${formatearMontoSalarioReporte(deptoSalariosStats.totalMesEmpresa)}/mes` : ''}`
              : `${deptoSel.size} depto(s): ${Array.from(deptoSel).sort().join(', ')} · ${baseFiltered.length}${deptoSalariosStats.totalMesBase > 0 ? ` · ${formatearMontoSalarioReporte(deptoSalariosStats.totalMesBase)}/mes` : ''}`}
          </Text>
          <Text style={{ color: deptoSel.size ? colors.brandContrast : colors.brandText, fontWeight: '800', fontSize: 11 }}>{deptosOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {deptoSel.size > 0 ? (
          <TouchableOpacity onPress={() => setDeptoSel(new Set())} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>✕ Quitar filtro de departamento</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {deptosOpen ? (
        <Card>
          <TextInput
            value={deptoQ}
            onChangeText={setDeptoQ}
            placeholder="🔎 Buscar departamento (ej. ADMINISTRATIVO, SOPORTE Y SERVICIO)…"
            placeholderTextColor={colors.muted}
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            <TouchableOpacity
              onPress={() => setDeptoSel(new Set())}
              style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: deptoSel.size === 0 ? colors.brand : colors.border, backgroundColor: deptoSel.size === 0 ? colors.brand : colors.surface }}
            >
              <Text style={{ color: deptoSel.size === 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                Todos ({empresaFiltered.length}){deptoSalariosStats.totalMesEmpresa > 0 ? ` · ${formatearMontoSalarioReporte(deptoSalariosStats.totalMesEmpresa)}/mes` : ''}
              </Text>
            </TouchableOpacity>
            {deptoCounts
              .filter(([d]) => !deptoQ.trim() || d.toLowerCase().includes(deptoQ.trim().toLowerCase()))
              .map(([d, n]) => {
                const on = deptoSel.has(d);
                const mMes = deptoSalariosStats.mapSalMes.get(d) ?? 0;
                const mTxt = mMes > 0 ? ` · ${formatearMontoSalarioReporte(mMes)}/mes` : '';
                return (
                  <TouchableOpacity
                    key={d}
                    onPress={() => {
                      const next = new Set(deptoSel);
                      if (on) next.delete(d);
                      else next.add(d);
                      setDeptoSel(next);
                    }}
                    style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{on ? '✓ ' : ''}{d} · {n}{mTxt}</Text>
                  </TouchableOpacity>
                );
              })}
          </View>
        </Card>
      ) : null}

      {/* Orden alfabético por nombre · y si la lista se reparte por cargo */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
        <Text style={{ color: colors.muted, fontSize: 12, marginRight: spacing.xs }}>Orden:</Text>
        {([['az', 'A → Z'], ['za', 'Z → A']] as const).map(([key, label]) => {
          const on = sortDir === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => setSortDir(key)}
              style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
            >
              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
        <Text style={{ color: colors.muted, fontSize: 12, marginLeft: spacing.sm, marginRight: spacing.xs }}>Ver:</Text>
        {([
          ['no', '📋 Lista'],
          ['cargo', '🏷️ Por cargo'],
          ['hijos', '👶 Por hijos'],
          ['carga', '👨‍👩‍👧‍👦 Por carga'],
        ] as const).map(([key, label]) => {
          const on = agrupar === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => setAgrupar(key)}
              style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
            >
              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Filtro por Carga Familiar e Hijos (adaptado de Golden Touch / Mineral / La Cantera) */}
      <Card style={{ marginBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginBottom: 6 }}>
          <TouchableOpacity
            onPress={() => setFamiliaOpen((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}
          >
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>
              👨‍👩‍👧‍👦 Carga familiar e hijos
            </Text>
            <Text style={{ color: tieneFiltroFamilia ? colors.brandText : colors.muted, fontWeight: '700', fontSize: 12, flex: 1 }} numberOfLines={1}>
              {tieneFiltroFamilia
                ? `· ${etiquetaFiltroCargaFamiliar(criterioFamilia)} (${shown.length})`
                : `· ${resumenFamilia.conHijos} con hijos (${resumenFamilia.totalHijos} hijos) · ${resumenFamilia.conCarga} con carga`}
            </Text>
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{familiaOpen ? '▲' : '▼'}</Text>
          </TouchableOpacity>
          {tieneFiltroFamilia ? (
            <TouchableOpacity
              onPress={limpiarFiltroFamilia}
              style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
            >
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>✕ Limpiar filtro familiar</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Atajos rápidos siempre visibles en filas envolventes (PC + teléfono) */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          <TouchableOpacity
            onPress={limpiarFiltroFamilia}
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: !tieneFiltroFamilia ? colors.brand : colors.border,
              backgroundColor: !tieneFiltroFamilia ? colors.brand : colors.surface,
            }}
          >
            <Text style={{ color: !tieneFiltroFamilia ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
              Todos ({resumenFamilia.totalPersonas})
            </Text>
          </TouchableOpacity>
          {(
            [
              { k: 'con_hijos' as const, lbl: `👶 Con hijos (${resumenFamilia.conHijos})` },
              { k: 'menores_18' as const, lbl: `🧒 Hijos < 18 años (${resumenFamilia.conHijosMenores})` },
              { k: 'sin_hijos' as const, lbl: `🚫 Sin hijos (${resumenFamilia.sinHijos})` },
            ]
          ).map((op) => {
            const on = filtroHijos === op.k;
            return (
              <TouchableOpacity
                key={op.k}
                onPress={() => setFiltroHijos(on ? 'todos' : op.k)}
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : colors.surface,
                }}
              >
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                  {on ? '✓ ' : ''}{op.lbl}
                </Text>
              </TouchableOpacity>
            );
          })}
          {(
            [
              { k: 'con_carga' as const, lbl: `👨‍👩‍👧‍👦 Con carga familiar (${resumenFamilia.conCarga})` },
              { k: 'sin_carga' as const, lbl: `👤 Sin carga (${resumenFamilia.sinCarga})` },
            ]
          ).map((op) => {
            const on = filtroCargaFam === op.k;
            return (
              <TouchableOpacity
                key={op.k}
                onPress={() => setFiltroCargaFam(on ? 'todos' : op.k)}
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : colors.surface,
                }}
              >
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                  {on ? '✓ ' : ''}{op.lbl}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => setFamiliaOpen((v) => !v)}
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.xs,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: familiaOpen || filtroSexoHijo || edadHijoMinTxt || edadHijoMaxTxt || filtroCargaFam === 'con_pareja' || filtroCargaFam === 'con_padres' ? colors.brand : colors.border,
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
              {familiaOpen ? '▲ Menos opciones' : '⚙️ Edad / sexo / parentesco'}
            </Text>
          </TouchableOpacity>
        </View>

        {familiaOpen ? (
          <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>OTROS PARENTESCOS Y SEXO DE HIJOS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {(
                [
                  { k: 'con_pareja' as const, lbl: `💑 Con pareja (${resumenFamilia.conPareja})` },
                  { k: 'con_padres' as const, lbl: `👵 Padres a cargo (${resumenFamilia.conPadres})` },
                ]
              ).map((op) => {
                const on = filtroCargaFam === op.k;
                return (
                  <TouchableOpacity
                    key={op.k}
                    onPress={() => setFiltroCargaFam(on ? 'todos' : op.k)}
                    style={{
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                      {on ? '✓ ' : ''}{op.lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {(
                [
                  { k: 'M' as const, lbl: `👦 Con niños varones (${resumenFamilia.personasConNinos})` },
                  { k: 'F' as const, lbl: `👧 Con niñas hembras (${resumenFamilia.personasConNinas})` },
                ]
              ).map((op) => {
                const on = filtroSexoHijo === op.k;
                return (
                  <TouchableOpacity
                    key={op.k}
                    onPress={() => setFiltroSexoHijo(on ? '' : op.k)}
                    style={{
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                      {on ? '✓ ' : ''}{op.lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>EDAD DE HIJO DESDE (AÑOS)</Text>
                <TextInput
                  value={edadHijoMinTxt}
                  onChangeText={(t) => setEdadHijoMinTxt(onlyDecimal(t))}
                  keyboardType="numeric"
                  placeholder="Ej. 0"
                  placeholderTextColor={colors.muted}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 7, color: colors.text, fontSize: 13 }}
                />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>EDAD DE HIJO HASTA (AÑOS)</Text>
                <TextInput
                  value={edadHijoMaxTxt}
                  onChangeText={(t) => setEdadHijoMaxTxt(onlyDecimal(t))}
                  keyboardType="numeric"
                  placeholder="Ej. 12"
                  placeholderTextColor={colors.muted}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 7, color: colors.text, fontSize: 13 }}
                />
              </View>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Filtro por Fecha de ingreso (Desde / Hasta) */}
      <Card style={{ marginBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginBottom: 6 }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
            📅 Fecha de ingreso {(hireDesde || hireHasta) ? `· ${shown.length} empleado(s)` : '(todas)'}
          </Text>
          {(hireDesde || hireHasta) ? (
            <TouchableOpacity
              onPress={() => { setHireDesde(''); setHireHasta(''); }}
              style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
            >
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>✕ Limpiar fechas</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>DESDE</Text>
            <DateField value={hireDesde} onChange={setHireDesde} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>HASTA</Text>
            <DateField value={hireHasta} onChange={setHireHasta} />
          </View>
        </View>
      </Card>

      {/* ✅ Filtro de Asistencia Efectiva (solo personal que trabajó en el período) */}
      <Card style={{ marginBottom: spacing.sm }}>
        <TouchableOpacity
          onPress={() => setSoloAsistenciaEfectiva((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 200 }}>
            <Text style={{ fontSize: 16 }}>{soloAsistenciaEfectiva ? '☑️' : '⬜'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: soloAsistenciaEfectiva ? colors.brandText : colors.text, fontWeight: '800', fontSize: 13 }}>
                Solo empleados con asistencia efectiva (trabajaron en el período)
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                {soloAsistenciaEfectiva
                  ? (cargandoAsist ? '⏳ Consultando asistencias y jornadas del período…' : `Excluye activos sin asistencias ni jornadas en el rango · ${shown.length} empleado(s)`)
                  : 'Actívalo para depurar el listado y el 📊 Reporte PDF dejando solo a quienes trabajaron.'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {soloAsistenciaEfectiva ? (
          <View style={{ marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <TouchableOpacity
                onPress={() => { setAsistDesde(hoyAsistIso); setAsistHasta(hoyAsistIso); }}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: asistDesde === hoyAsistIso && asistHasta === hoyAsistIso ? colors.brand : colors.border, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Hoy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  const dt = new Date(hoyAsistIso + 'T12:00:00Z');
                  dt.setUTCDate(dt.getUTCDate() - 6);
                  setAsistDesde(dt.toISOString().slice(0, 10));
                  setAsistHasta(hoyAsistIso);
                }}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Últimos 7 días</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setAsistDesde(`${hoyAsistIso.slice(0, 7)}-01`); setAsistHasta(hoyAsistIso); }}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: asistDesde === `${hoyAsistIso.slice(0, 7)}-01` && asistHasta === hoyAsistIso ? colors.brand : colors.border, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Este mes</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>PERÍODO DESDE</Text>
                <DateField value={asistDesde} onChange={setAsistDesde} maxISO={hoyAsistIso} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>PERÍODO HASTA</Text>
                <DateField value={asistHasta} onChange={setAsistHasta} maxISO={hoyAsistIso} />
              </View>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Filtro por CARGO (tipo) + reporte por cargo modificable */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, flexWrap: 'wrap' }}>
          <TouchableOpacity onPress={() => setCargosOpen((v) => !v)} style={{ flex: 1, minWidth: 180, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>🏷️ Cargo: </Text>
            <Text style={{ color: cargoSel.size ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={1}>
              {cargoSel.size === 0 ? `Todos · ${cargoCounts.length} cargo(s)` : `${cargoSel.size} cargo(s): ${Array.from(cargoSel).sort().join(', ')}`}
            </Text>
            <Text style={{ color: colors.brandText, fontWeight: '800' }}>{cargosOpen ? '▲' : '▼'}</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
            <TouchableOpacity
              onPress={() => setReporteConfigOpen((v) => !v)}
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: reporteConfigOpen ? colors.brand : colors.border,
                backgroundColor: reporteConfigOpen ? colors.surfaceAlt : colors.surface,
              }}
            >
              <Text style={{ color: reporteConfigOpen ? colors.brandText : colors.text, fontWeight: '800', fontSize: 12 }}>
                🖨️ Qué sale ({contarColumnasActivasEmpleados(opReporte)} col.) {reporteConfigOpen ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={reporteSeleccion} disabled={busy === 'reporte-cargo'} style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, opacity: busy === 'reporte-cargo' ? 0.6 : 1 }}>
              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>
                {busy === 'reporte-cargo' ? 'Generando…' : personasSelIds.size > 0 ? `📊 Reporte (${personasSelIds.size})` : '📊 Reporte'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {reporteConfigOpen ? (
          <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                🖨️ Personalizar qué sale y qué no sale en el 📊 Reporte PDF
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                <TouchableOpacity
                  onPress={() =>
                    guardarConfigReporte(
                      {
                        numeracion: true,
                        empleado: true,
                        cedula: true,
                        rif: true,
                        ficha: true,
                        cargo: true,
                        gradoInstruccion: true,
                        habilidades: true,
                        cargaFamiliar: true,
                        empresa: true,
                        empresaReal: true,
                        departamento: true,
                        estado: true,
                        fechaIngreso: true,
                        fechaEgreso: true,
                        telefono: true,
                        salarioDiario: true,
                        salarioNocturno: true,
                        salarioSemanal: true,
                        salarioQuincenal: true,
                        salarioMensual: true,
                        datosBancarios: true,
                        cabeceraFiltros: true,
                        cuadrosResumen: true,
                        resumenCargo: true,
                        resumenDepartamento: true,
                        salarioPorDepartamento: true,
                        listadoPersonas: true,
                        marcaTexto: true,
                        firmas: opReporte.firmas,
                        ordenarPor: opReporte.ordenarPor ?? 'nombre_az',
                      },
                      logosReporte
                    )
                  }
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>✓ Marcar todo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => guardarConfigReporte(OPCIONES_REPORTE_EMPLEADOS_DEFECTO, LOGOS_POR_DEFECTO)}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11 }}>↺ Por defecto</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 2 }}>
              COLUMNAS DE LA TABLA DE EMPLEADOS (toca para ocultar o mostrar):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {(
                [
                  ['numeracion', '1️⃣ Numeración (#)'],
                  ['empleado', '👤 Empleado'],
                  ['cedula', '🪪 Cédula'],
                  ['rif', '🆔 RIF'],
                  ['ficha', '🔢 N° de Ficha'],
                  ['cargo', '🏷️ Cargo'],
                  ['gradoInstruccion', '🎓 Grado de instrucción'],
                  ['habilidades', '🛠️ Habilidades'],
                  ['cargaFamiliar', '👨‍👩‍👧‍👦 Hijos / Carga familiar'],
                  ['empresa', '🏢 Empresa filtro nómina'],
                  ['empresaReal', '🏛️ Empresa contratista'],
                  ['departamento', '🗂️ Departamento'],
                  ['estado', '● Estado'],
                  ['fechaIngreso', '📅 Fecha de ingreso'],
                  ['fechaEgreso', '📅 Trabajó hasta'],
                  ['telefono', '📞 Teléfono'],
                  ['salarioDiario', '☀️ Por Día (Diurno)'],
                  ['salarioNocturno', '🌙 Por Noche (Nocturno)'],
                  ['salarioSemanal', '💵 Por Semana'],
                  ['salarioQuincenal', '💵 Quincenal'],
                  ['salarioMensual', '💵 Mensual'],
                  ['datosBancarios', '🏦 Datos bancarios'],
                ] as const
              ).map(([k, lbl]) => {
                const on = opReporte[k] !== false;
                return (
                  <TouchableOpacity
                    key={k}
                    onPress={() => cambiarOpReporte(k, !on)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {on ? '☑ ' : '☐ '}{lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
              ORDEN DEL LISTADO EN EL REPORTE (toca para elegir):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {(
                [
                  ['nombre_az', '🔤 Nombre (A → Z)'],
                  ['nombre_za', '🔤 Nombre (Z → A)'],
                  ['cargo_az', '🏷️ Por Cargo (A → Z)'],
                  ['departamento_az', '🗂️ Por Departamento'],
                  ['cedula', '🪪 Por Cédula'],
                  ['ficha', '🔢 Por N° Ficha'],
                  ['salario_desc', '💵 Por Salario (mayor → menor)'],
                ] as const
              ).map(([okKey, okLbl]) => {
                const on = (opReporte.ordenarPor ?? 'nombre_az') === okKey;
                return (
                  <TouchableOpacity
                    key={okKey}
                    onPress={() => guardarConfigReporte({ ...opReporte, ordenarPor: okKey }, logosReporte)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {on ? '● ' : '○ '}{okLbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
              CUADROS Y SECCIONES DEL DOCUMENTO:
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {(
                [
                  ['cuadrosResumen', '🧱 Cuadros superiores de resumen'],
                  ['resumenCargo', '📊 Cuadro resumen por cargo'],
                  ['resumenDepartamento', '🗂️ Cuadro resumen por departamento'],
                  ['salarioPorDepartamento', '💵 Monto mensual en resumen por departamento'],
                  ['listadoPersonas', '👥 Tabla de listado de personas'],
                  ['cabeceraFiltros', '🔎 Cabecera de filtros aplicados'],
                  ['marcaTexto', '📝 Marca de empresa en texto y pie'],
                  ['firmas', '✍️ Firmas al final del reporte'],
                ] as const
              ).map(([k, lbl]) => {
                const on = opReporte[k] !== false;
                return (
                  <TouchableOpacity
                    key={k}
                    onPress={() => cambiarOpReporte(k, !on)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {on ? '☑ ' : '☐ '}{lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                🏷️ LOGOS DEL MEMBRETE (colocar u ocultar):
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                <TouchableOpacity
                  onPress={() =>
                    guardarConfigReporte(opReporte, {
                      bcv: true,
                      sos: true,
                      golden: true,
                      renace: true,
                      jhenzaen: true,
                    })
                  }
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 10.5 }}>✓ Todos los logos</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => guardarConfigReporte(opReporte, LOGOS_POR_DEFECTO)}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 10.5 }}>↺ Logos por defecto</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    guardarConfigReporte(opReporte, {
                      bcv: false,
                      sos: false,
                      golden: false,
                      renace: false,
                      jhenzaen: false,
                    })
                  }
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 10.5 }}>🚫 Sin logos</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {(
                [
                  ['bcv', '🏛️ BCV'],
                  ['sos', '🛟 SOS La Guaira'],
                  ['golden', '✨ Golden Touch'],
                  ['renace', '🇻🇪 Plan Venezuela Renace'],
                  ['jhenzaen', '🏗️ Jhenzaen 2.012 C.A'],
                ] as const
              ).map(([k, lbl]) => {
                const on = !!logosReporte[k];
                return (
                  <TouchableOpacity
                    key={k}
                    onPress={() => cambiarLogoReporte(k, !on)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {on ? '☑ ' : '☐ '}{lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* ✍️ FIRMAS AL FINAL DEL REPORTE (1 o más personas) */}
            <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => cambiarOpReporte('firmas', !opReporte.firmas)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                    {opReporte.firmas ? '☑' : '☐'} ✍️ FIRMAS AL FINAL DEL REPORTE ({firmantesReporte.length} persona{firmantesReporte.length === 1 ? '' : 's'}):
                  </Text>
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                  <TouchableOpacity
                    onPress={() =>
                      actualizarFirmantesReporte([
                        ...firmantesReporte,
                        { nombre: '', cargo: '', cedula: '' },
                      ], true)
                    }
                    style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brand }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 11 }}>➕ Agregar firmante</Text>
                  </TouchableOpacity>
                  {!opReporte.firmas ? (
                    <TouchableOpacity
                      onPress={() => cambiarOpReporte('firmas', true)}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>✓ Activar firmas</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => cambiarOpReporte('firmas', false)}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
                    >
                      <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>🚫 Ocultar firmas</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {opReporte.firmas ? (
                <View style={{ gap: spacing.xs, marginTop: 2 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    Escribe quiénes van a firmar al final del PDF (o déjalo solo con el cargo para que firmen y pongan su nombre a mano):
                  </Text>
                  {firmantesReporte.map((f, idx) => (
                    <View
                      key={idx}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs,
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                        <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, minWidth: 74 }}>
                          ✍️ Firma #{idx + 1}
                        </Text>
                        <TextInput
                          value={f.nombre}
                          onChangeText={(txt) => {
                            const next = firmantesReporte.map((item, j) => (j === idx ? { ...item, nombre: txt } : item));
                            actualizarFirmantesReporte(next, true);
                          }}
                          placeholder="Nombre y Apellido (ej. DORIANNE PEREZ)"
                          placeholderTextColor={colors.muted}
                          style={{
                            flex: 1,
                            minWidth: 170,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.sm,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                            color: colors.text,
                            fontSize: 12,
                          }}
                        />
                        <TextInput
                          value={f.cargo ?? ''}
                          onChangeText={(txt) => {
                            const next = firmantesReporte.map((item, j) => (j === idx ? { ...item, cargo: txt } : item));
                            actualizarFirmantesReporte(next, true);
                          }}
                          placeholder="Cargo o título (ej. JEFE DE ADMINISTRACIÓN / ELABORADO POR)"
                          placeholderTextColor={colors.muted}
                          style={{
                            flex: 1,
                            minWidth: 170,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.sm,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                            color: colors.text,
                            fontSize: 12,
                          }}
                        />
                        <TextInput
                          value={f.cedula ?? ''}
                          onChangeText={(txt) => {
                            const next = firmantesReporte.map((item, j) => (j === idx ? { ...item, cedula: txt } : item));
                            actualizarFirmantesReporte(next, true);
                          }}
                          placeholder="Cédula (opcional)"
                          placeholderTextColor={colors.muted}
                          style={{
                            width: 125,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.sm,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                            color: colors.text,
                            fontSize: 12,
                          }}
                        />
                        <TouchableOpacity
                          onPress={() => {
                            setBusqFirmanteIdx(busqFirmanteIdx === idx ? null : idx);
                            setBusqFirmanteQ('');
                          }}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 5,
                            borderRadius: radius.sm,
                            borderWidth: 1,
                            borderColor: colors.brand,
                            backgroundColor: busqFirmanteIdx === idx ? colors.brand : colors.surfaceAlt,
                          }}
                        >
                          <Text style={{ color: busqFirmanteIdx === idx ? colors.brandContrast : colors.brandText, fontWeight: '800', fontSize: 11 }}>
                            👤 Elegir de la lista
                          </Text>
                        </TouchableOpacity>
                        {firmantesReporte.length > 1 ? (
                          <TouchableOpacity
                            onPress={() => {
                              const next = firmantesReporte.filter((_, j) => j !== idx);
                              actualizarFirmantesReporte(next, true);
                            }}
                            style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.danger }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>🗑️ Quitar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>

                      {/* Selector rápido desde empleados registrados */}
                      {busqFirmanteIdx === idx ? (
                        <View style={{ marginTop: 4, padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                          <TextInput
                            value={busqFirmanteQ}
                            onChangeText={setBusqFirmanteQ}
                            placeholder="🔎 Buscar trabajador por nombre, cargo o cédula para ponerlo como firmante…"
                            placeholderTextColor={colors.muted}
                            style={{
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: colors.border,
                              borderRadius: radius.sm,
                              paddingHorizontal: spacing.sm,
                              paddingVertical: 5,
                              color: colors.text,
                              fontSize: 12,
                              marginBottom: 6,
                            }}
                          />
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                            {employees
                              .filter((emp) => {
                                const qf = norm(busqFirmanteQ);
                                if (!qf) return true;
                                return (
                                  norm(fullName(emp)).includes(qf) ||
                                  norm(emp.cargo ?? '').includes(qf) ||
                                  norm(emp.cedula ?? '').includes(qf)
                                );
                              })
                              .slice(0, 15)
                              .map((emp) => (
                                <TouchableOpacity
                                  key={emp.id}
                                  onPress={() => {
                                    const next = firmantesReporte.map((item, j) =>
                                      j === idx
                                        ? {
                                          nombre: fullName(emp),
                                          cargo: emp.cargo ? canonicalCargo(emp.cargo) : item.cargo,
                                          cedula: emp.cedula ?? '',
                                        }
                                        : item
                                    );
                                    actualizarFirmantesReporte(next, true);
                                    setBusqFirmanteIdx(null);
                                  }}
                                  style={{
                                    paddingHorizontal: 8,
                                    paddingVertical: 4,
                                    borderRadius: radius.pill,
                                    backgroundColor: colors.surface,
                                    borderWidth: 1,
                                    borderColor: colors.brand,
                                  }}
                                >
                                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>
                                    {fullName(emp)}{emp.cargo ? ` · ${canonicalCargo(emp.cargo)}` : ''}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                          </ScrollView>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
        {cargosOpen ? (
          <View style={{ marginTop: spacing.sm }}>
            <TextInput value={cargoQ} onChangeText={setCargoQ} placeholder="🔎 Buscar cargo…" placeholderTextColor={colors.muted} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }} />
            {/* ⭐ LISTA, no pastillas (17-sep-2026). Los cargos son nombres largos
                («AUXILIAR ADMINISTRATIVO DE ALMACEN») y en pastillas envueltas no se
                podía recorrer la lista con la vista ni ver de un golpe cuáles hay.
                Una fila por cargo, con su marca y su cantidad a la derecha. */}
            <ScrollView style={{ maxHeight: 320 }} keyboardShouldPersistTaps="handled">
              <TouchableOpacity
                onPress={() => setCargoSel(new Set())}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 9, paddingHorizontal: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: cargoSel.size === 0 ? colors.surfaceAlt : 'transparent', borderRadius: radius.sm }}
              >
                <Text style={{ color: cargoSel.size === 0 ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 13 }}>{cargoSel.size === 0 ? '◉' : '○'}</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, flex: 1 }}>Todos los cargos</Text>
                <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>{baseFiltered.length}</Text>
              </TouchableOpacity>
              {cargoCounts.filter(([cargo]) => !cargoQ.trim() || norm(cargo).includes(norm(cargoQ))).map(([cargo, n]) => {
                const on = cargoSel.has(cargo);
                return (
                  <TouchableOpacity
                    key={cargo}
                    onPress={() => setCargoSel((prev) => { const s = new Set(prev); if (s.has(cargo)) s.delete(cargo); else s.add(cargo); return s; })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 9, paddingHorizontal: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: on ? colors.surfaceAlt : 'transparent', borderRadius: radius.sm }}
                  >
                    <Text style={{ color: on ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 13 }}>{on ? '☑' : '☐'}</Text>
                    <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: on ? '800' : '600', fontSize: 13, flex: 1 }} numberOfLines={2}>{cargo}</Text>
                    <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>{n}</Text>
                  </TouchableOpacity>
                );
              })}
              {cargoQ.trim() && cargoCounts.filter(([cargo]) => norm(cargo).includes(norm(cargoQ))).length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 12, paddingVertical: spacing.sm }}>Ningún cargo se llama así.</Text>
              ) : null}
            </ScrollView>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
              {cargoSel.size > 0 ? (
                <TouchableOpacity onPress={() => setCargoSel(new Set())} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger }}>
                  <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Quitar los {cargoSel.size} cargo(s)</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => { setAgrupar('cargo'); setCargosOpen(false); }} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand }}>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>🏷️ Ver la lista agrupada por cargo</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
              Marca uno o varios cargos (operadores, obreros…). El botón 📊 Reporte genera el listado de lo seleccionado + resumen por cargo.
            </Text>
          </View>
        ) : (
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
            Toca para filtrar por uno o varios cargos. El 📊 Reporte genera el listado de las personas seleccionadas y un resumen por cargo.
          </Text>
        )}
      </Card>

      {!enVistaInactivos && cumpleanerosHoy.length > 0 ? (
        <Card
          style={{
            borderColor: '#F59E0B',
            backgroundColor: colors.surfaceAlt,
            paddingVertical: spacing.sm,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
              🎂 Cumpleañero{cumpleanerosHoy.length === 1 ? '' : 's'} de hoy ({cumpleanerosHoy.length}):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
              {cumpleanerosHoy.map((c) => (
                <TouchableOpacity
                  key={`bday-${c.id}`}
                  onPress={() => navigation.navigate('Ficha', { employeeId: c.id })}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: '#F59E0B',
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                    🎉 {fullName(c)}
                    {c.edadCumplida !== null ? ` (${c.edadCumplida} años)` : ''}
                    {c.cargo ? ` · ${canonicalCargo(c.cargo)}` : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Card>
      ) : null}

      {personasSelIds.size > 0 ? (
        <Card style={{ marginBottom: spacing.sm, borderWidth: 1.5, borderColor: colors.brand, backgroundColor: colors.surfaceAlt }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}>
            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
              ☑️ {personasSelIds.size} persona{personasSelIds.size === 1 ? '' : 's'} seleccionada{personasSelIds.size === 1 ? '' : 's'} para el 📊 Reporte
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              {shown.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setPersonasSelIds((prev) => marcarVisiblesEnSeleccion(prev, shown))}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>☑️ Marcar visibles ({shown.length})</Text>
                </TouchableOpacity>
              ) : null}
              {shown.some((e) => personasSelIds.has(e.id)) ? (
                <TouchableOpacity
                  onPress={() => setPersonasSelIds((prev) => desmarcarVisiblesDeSeleccion(prev, shown))}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 11.5 }}>⬜ Quitar visibles</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setPersonasSelIds(new Set())}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>✕ Limpiar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={reporteSeleccion}
                disabled={busy === 'reporte-cargo'}
                style={{ paddingHorizontal: spacing.md, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.accent, opacity: busy === 'reporte-cargo' ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 12 }}>
                  {busy === 'reporte-cargo' ? 'Generando…' : `📊 Reporte (${personasSelIds.size})`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
            Puedes usar el buscador o cambiar de filtro para seguir marcando personas; tu selección se conserva hasta que toques «✕ Limpiar».
          </Text>
        </Card>
      ) : null}

      {loading && employees.length === 0 ? (
        <Loading />
      ) : shown.length === 0 ? (
        <EmptyState title={q ? 'Sin resultados' : 'Sin empleados'} subtitle={q ? 'Prueba con otra búsqueda.' : 'Toca "+ Nuevo" para registrar el primero.'} />
      ) : (
        bloquesMostrados.map((g) => (
          <View key={g.key}>
            {/* Cabecera del grupo. La suma de las cabeceras es el total de arriba:
                reparte la lista (por cargo, hijos o carga familiar), no la filtra. */}
            {g.mostrarCabecera ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={2}>{g.titulo}</Text>
                <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>{g.empleados.length}</Text>
              </View>
            ) : null}
            {g.empleados.map((e) => {
              const habsEmp = habilidadesDe(e);
              const cargaEmp = cargaFamiliarDe(e);
              return (
                <ExpandableCard
                  key={e.id}
                  summary={
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={(ev: any) => {
                          ev?.stopPropagation?.();
                          setPersonasSelIds((prev) => toggleSeleccionEmpleado(prev, e.id));
                        }}
                        accessibilityLabel={`Seleccionar a ${fullName(e)} para reporte`}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 6,
                          borderWidth: 2,
                          borderColor: personasSelIds.has(e.id) ? colors.brand : colors.border,
                          backgroundColor: personasSelIds.has(e.id) ? colors.brand : colors.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {personasSelIds.has(e.id) ? (
                          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>✓</Text>
                        ) : null}
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        disabled={busy === e.id + '-photo'}
                        onPress={(ev: any) => {
                          ev?.stopPropagation?.();
                          setPhotoFor(e);
                        }}
                        accessibilityLabel={`Foto de ${fullName(e)}`}
                        style={{ position: 'relative' }}
                      >
                        {e.photo_url ? (
                          <Image source={{ uri: e.photo_url }} style={{ width: 46, height: 54, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }} resizeMode="cover" />
                        ) : (
                          <View style={{ width: 46, height: 54, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={{ fontSize: 23 }}>👤</Text>
                          </View>
                        )}
                        <View
                          style={{
                            position: 'absolute',
                            right: -4,
                            bottom: -4,
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 10 }}>{busy === e.id + '-photo' ? '⏳' : '📷'}</Text>
                        </View>
                      </TouchableOpacity>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1, minWidth: 120 }} numberOfLines={1}>{fullName(e)}</Text>
                          {esInactivo(e) ? (
                            <TouchableOpacity
                              onPress={() => cambiarEstadoEmpleado(e, 'activo')}
                              style={{
                                backgroundColor: '#16A34A',
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: radius.pill,
                              }}
                            >
                              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>✅ Reactivar</Text>
                            </TouchableOpacity>
                          ) : null}
                          <Badge label={e.status} tone={employeeStatusTone(e.status)} />
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{[e.cargo ? canonicalCargo(e.cargo) : '', e.ficha_number ? `Ficha ${e.ficha_number}` : ''].filter(Boolean).join(' · ')}</Text>
                        {/* La EMPRESA FILTRO NÓMINA y la pestaña APARTE a la vista en cada tarjeta. */}
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }} numberOfLines={1}>
                          🏢 {nominaName((e as any).payroll_company_id)}{grupoDe(e) ? ` · 📌 ${grupoLabelDe(grupoDe(e))}` : ''}
                        </Text>
                        {soloAsistenciaEfectiva && indiceAsist ? (
                          <Text style={{ color: colors.success, fontSize: 11, fontWeight: '800', marginTop: 2 }}>
                            ✅ {diasTrabajadosEmpleado(e, indiceAsist)} día(s) trabajado(s) en el período
                          </Text>
                        ) : null}
                        {(() => {
                          const estBco = estadoCartaBancoTercero(e, mapaCartasTercero);
                          if (!estBco.esTercero) return null;
                          const esOk = estBco.tieneSoporteFirmado;
                          return (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                              <TouchableOpacity
                                onPress={() => setCartaBancoFor(e)}
                                style={{
                                  paddingHorizontal: 8,
                                  paddingVertical: 2,
                                  borderRadius: radius.pill,
                                  backgroundColor: esOk ? 'rgba(22, 163, 74, 0.14)' : 'rgba(217, 119, 6, 0.14)',
                                  borderWidth: 1,
                                  borderColor: esOk ? '#16A34A' : '#D97706',
                                }}
                              >
                                <Text style={{ color: esOk ? '#15803D' : '#B45309', fontSize: 10.5, fontWeight: '800' }}>
                                  {estBco.etiquetaCorta}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          );
                        })()}
                        {(cargaEmp.length > 0 || habsEmp.length > 0) ? (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                            {cargaEmp.length > 0 ? (
                              <View
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: radius.pill,
                                  backgroundColor: 'rgba(14, 116, 144, 0.12)',
                                  borderWidth: 1,
                                  borderColor: '#0E7490',
                                }}
                              >
                                <Text style={{ color: '#0E7490', fontSize: 10.5, fontWeight: '800' }}>
                                  👨‍👩‍👧‍👦 {resumenConteoCargaFamiliar(cargaEmp)}
                                </Text>
                              </View>
                            ) : null}
                            {habsEmp.slice(0, 3).map((hab, idx) => (
                              <View
                                key={`${hab}-${idx}`}
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: radius.pill,
                                  backgroundColor: colors.surfaceAlt,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                }}
                              >
                                <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>🛠️ {hab}</Text>
                              </View>
                            ))}
                            {habsEmp.length > 3 ? (
                              <View
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: radius.pill,
                                  backgroundColor: colors.surfaceAlt,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                }}
                              >
                                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>+{habsEmp.length - 3} más</Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    </View>
                  }
                  detail={
                    <>
                      <Text style={{ color: colors.muted, fontSize: 13 }}>
                        {[e.cedula ? `C.I ${e.cedula}` : '', e.blood_type ? `🩸 ${e.blood_type}` : '', e.phone || ''].filter(Boolean).join(' · ') || 'Sin datos adicionales'}
                      </Text>
                      {(e.hire_date || e.fecha_egreso) ? (
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                          {e.hire_date ? `📅 Ingreso: ${fmtFechaCortaDMY(e.hire_date)}` : ''}
                          {e.hire_date && e.fecha_egreso ? ' · ' : ''}
                          {e.fecha_egreso ? `🚫 Trabajó hasta: ${fmtFechaCortaDMY(e.fecha_egreso)}` : ''}
                        </Text>
                      ) : null}
                      {(() => {
                        const sals = calcularSalariosEmpleadoReporte(e);
                        if (sals.semanal === null && sals.diario === null && sals.quincenal === null && sals.mensual === null) return null;
                        return (
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: 2 }}>
                            💵 {[
                              sals.diario !== null ? `Día: ${formatearMontoSalarioReporte(sals.diario)}` : '',
                              sals.semanal !== null ? `Semana: ${formatearMontoSalarioReporte(sals.semanal)}` : '',
                              sals.quincenal !== null ? `Quincenal: ${formatearMontoSalarioReporte(sals.quincenal)}` : '',
                              sals.mensual !== null ? `Mensual: ${formatearMontoSalarioReporte(sals.mensual)}` : '',
                            ].filter(Boolean).join(' · ')}
                          </Text>
                        );
                      })()}
                      {e.bank_name || e.bank_account || estadoCartaBancoTercero(e, mapaCartasTercero).esTercero ? (
                        <View style={{ marginTop: 2 }}>
                          <Text style={{ color: colors.muted, fontSize: 12 }}>
                            🏦 {[e.bank_name, e.bank_account ? `Cta. ${e.bank_account}` : '', e.bank_holder || '', e.bank_cedula ? `C.I ${e.bank_cedula}` : ''].filter(Boolean).join(' · ')}
                          </Text>
                          {(() => {
                            const estBco = estadoCartaBancoTercero(e, mapaCartasTercero);
                            if (!estBco.esTercero) return null;
                            return (
                              <Text
                                style={{
                                  color: estBco.tieneSoporteFirmado ? '#15803D' : '#B45309',
                                  fontSize: 11.5,
                                  fontWeight: '800',
                                  marginTop: 1,
                                }}
                              >
                                {estBco.etiqueta}
                                {estBco.pagoMovilTelefono ? ` · 📲 Pago Móvil: ${estBco.pagoMovilTelefono}` : ''}
                              </Text>
                            );
                          })()}
                        </View>
                      ) : null}
                      {habsEmp.length > 0 ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, alignItems: 'center' }}>
                          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>🛠️ Habilidades:</Text>
                          {habsEmp.map((hab, idx) => (
                            <View
                              key={`det-${hab}-${idx}`}
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: radius.pill,
                                backgroundColor: colors.surfaceAlt,
                                borderWidth: 1,
                                borderColor: colors.border,
                              }}
                            >
                              <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>{hab}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                      {cargaEmp.length > 0 ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, alignItems: 'center' }}>
                          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>
                            👨‍👩‍👧‍👦 Carga familiar ({resumenConteoCargaFamiliar(cargaEmp)}):
                          </Text>
                          {cargaEmp.map((fam, idx) => (
                            <View
                              key={`fam-${idx}`}
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: radius.pill,
                                backgroundColor: colors.surfaceAlt,
                                borderWidth: 1,
                                borderColor: colors.border,
                              }}
                            >
                              <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
                                {formatearDetalleFamiliar(fam)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                        <Btn label="✎ Editar" color="#475569" onPress={() => openEdit(e)} />
                        <Btn label="🪪 Ficha" color="#2563EB" onPress={() => navigation.navigate('EmployeeCard', { employeeId: e.id })} />
                        <Btn
                          label={(() => {
                            const estBco = estadoCartaBancoTercero(e, mapaCartasTercero);
                            const nDocs = (actasCounts[e.id] ?? 0) + (amonestCounts[e.id] ?? 0);
                            const alertaBco = estBco.esTercero && !estBco.tieneSoporteFirmado ? ' ⚠️' : '';
                            const badgeCnt = nDocs > 0 ? ` (${nDocs})` : '';
                            return `📂 Documentos y Actas${badgeCnt}${alertaBco} ▾`;
                          })()}
                          color="#1E3A5F"
                          onPress={() => setDocsFor(e)}
                        />
                        {esInactivo(e) ? (
                          <Btn
                            label={busy === e.id + '-status' ? 'Reactivando…' : '✅ Reactivar (Pasar a Activo)'}
                            color="#16A34A"
                            disabled={busy === e.id + '-status'}
                            onPress={() => cambiarEstadoEmpleado(e, 'activo')}
                          />
                        ) : (
                          <Btn
                            label={busy === e.id + '-status' ? 'Moviendo…' : '🚫 Pasar a Inactivo'}
                            color="#DC2626"
                            disabled={busy === e.id + '-status'}
                            onPress={() => cambiarEstadoEmpleado(e, 'inactivo')}
                          />
                        )}
                      </View>
                    </>
                  }
                />
              );
            })}
          </View>
        ))
      )}

      <ActaCompromisoModal
        visible={!!actaFor}
        emp={actaFor}
        companies={companies}
        allEmployees={employees}
        currentUserId={session?.user?.id || null}
        currentUserName={authFullName || null}
        initialTipoActa={actaTipoInicial}
        onClose={() => setActaFor(null)}
        onSaved={() => {
          contarActasPorEmpleado().then(setActasCounts);
    contarAmonestacionesPorEmpleado().then(setAmonestCounts);
        }}
      />

      <CartaBancoTerceroModal
        visible={!!cartaBancoFor}
        emp={cartaBancoFor}
        cartaActual={cartaBancoFor ? mapaCartasTercero[cartaBancoFor.id] ?? null : null}
        currentUserName={authFullName || null}
        onClose={() => setCartaBancoFor(null)}
        onSaved={({ mapa }) => {
          setMapaCartasLocal(mapa);
          refetch();
          refetchPayroll();
        }}
      />

      <ExpedienteRrhhModal
        visible={!!expedienteFor}
        emp={expedienteFor}
        expedienteActual={expedienteFor ? expedienteDe(expedienteFor) : null}
        cargaFamiliarActual={expedienteFor ? cargaFamiliarDe(expedienteFor) : []}
        companyName={expedienteFor ? companyName(expedienteFor.company_id) : null}
        currentUserName={authFullName || null}
        initialTab={expedienteTabInicial}
        onClose={() => setExpedienteFor(null)}
        onSaved={({ mapaExpediente }) => {
          setMapaExpLocal(mapaExpediente);
          leerMapaCargaFamiliar().then(setMapaCargaLocal);
          refetch();
          refetchPayroll();
        }}
      />

      <RecordForm
        visible={formOpen}
        title={editing ? `Editar: ${fullName(editing)}` : 'Nuevo empleado'}
        table="employees"
        fields={FIELDS}
        record={editing as any}
        autoUserField="created_by"
        uniqueField={{ key: 'cedula', labelCol: 'cedula', labelName: 'cédula' }}
        allowDelete
        onClose={() => setFormOpen(false)}
        // ⚠️ HAY QUE REFRESCAR LAS DOS TABLAS, no solo `employees`. Al crear una
        // empresa nueva desde el campo "Empresa filtro nómina", `RecordForm` la
        // inserta en `payroll_companies` y solo actualiza su lista INTERNA. Si acá
        // no se relee, `nominaName` no encuentra el id y el chip sale rotulado
        // "Empresa" en vez del nombre que la persona acababa de escribir — y solo
        // se arreglaba recargando la app entera. (Reporte del cliente 21-ago-2026:
        // «ni me muestra el nombre de la empresa que creé».)
        onSaved={() => { refetch(); refetchPayroll(); leerMapaHabilidades().then(setMapaHabsLocal); leerMapaCargaFamiliar().then(setMapaCargaLocal); leerMapaCartasBancoTercero().then(setMapaCartasLocal); leerMapaExpedienteRrhh().then(setMapaExpLocal); }}
      />

      {/* CONSTANCIA DE TRABAJO — ¿lleva el sueldo o no?
          Arranca SIN marcar: la constancia por defecto sigue siendo la de
          siempre, sin mencionar el monto. Se marca cuando el trámite lo pide
          (banco, crédito, alquiler). Ver `src/lib/montoQuincenal.ts`. */}
      <Modal visible={!!constanciaFor} transparent animationType="fade" onRequestClose={() => setConstanciaFor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>📃 Constancia de trabajo</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2, marginBottom: spacing.md }}>
              {constanciaFor ? fullName(constanciaFor) : ''}
            </Text>

            {/* 🏢 El membrete: logo e identidad con que sale el papel. El nombre,
                la firma y el PIE cambian solos con la pastilla elegida. */}
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>🏢 Membrete (logo e información del papel):</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
              {MEMBRETES_CONSTANCIA.map((mb) => {
                const on = constanciaMembrete === mb.key;
                return (
                  <TouchableOpacity key={mb.key} onPress={() => setConstanciaMembrete(mb.key)}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface, paddingHorizontal: spacing.md, paddingVertical: 6 }}>
                    <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{mb.chip}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {(() => {
              const m = constanciaFor ? montoQuincenal(constanciaFor as any) : null;
              const hay = !!m;
              return (
                <>
                  <TouchableOpacity
                    onPress={() => hay && setConstanciaConMonto((v) => !v)}
                    activeOpacity={hay ? 0.7 : 1}
                    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, opacity: hay ? 1 : 0.55 }}
                  >
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: constanciaConMonto && hay ? colors.primary : colors.border, backgroundColor: constanciaConMonto && hay ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                      {constanciaConMonto && hay ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>💵 Incluir el monto quincenal</Text>
                      {hay ? (
                        <>
                          <Text style={{ color: colors.primary, fontWeight: '900', fontSize: 18, marginTop: 2 }}>
                            {montoQuincenalTexto(constanciaFor as any)}
                          </Text>
                          {/* De dónde salió el número. Va SOLO en pantalla: el PDF
                              dice "remuneración quincenal" y nada más. */}
                          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{m!.detalle}</Text>
                        </>
                      ) : (
                        <Text style={{ color: colors.danger, fontSize: 12, marginTop: 2, fontWeight: '700' }}>
                          Esta persona no tiene sueldo cargado (ni quincenal, ni semanal, ni mensual), así que no hay monto que poner. Cárgaselo en su ficha y vuelve a intentarlo.
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>

                  {/* 🤝 Declaraciones y condiciones del servicio (Destajo / Conformidad) */}
                  <TouchableOpacity
                    onPress={() => setConstanciaConCondiciones((v) => !v)}
                    activeOpacity={0.7}
                    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.md }}
                  >
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: constanciaConCondiciones ? colors.primary : colors.border, backgroundColor: constanciaConCondiciones ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                      {constanciaConCondiciones ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>🤝 Incluir declaraciones y condiciones del servicio</Text>
                      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                        Agrega las 3 cláusulas de modalidad a destajo, cálculo de remuneración y uso de carnet, con firma de conformidad del colaborador.
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* 📍 Dirección / Lugar de trabajo y teléfono de contacto */}
                  <TouchableOpacity
                    onPress={() => setConstanciaConUbicacion((v) => !v)}
                    activeOpacity={0.7}
                    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.md }}
                  >
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: constanciaConUbicacion ? colors.primary : colors.border, backgroundColor: constanciaConUbicacion ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                      {constanciaConUbicacion ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>📍 Incluir dirección / lugar de trabajo y teléfono de contacto</Text>
                      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                        Permite indicar en qué frente, sede o dirección está laborando y el número telefónico de contacto para verificaciones.
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {constanciaConUbicacion ? (
                    <View style={{ marginTop: spacing.sm, marginLeft: 32, gap: spacing.xs, backgroundColor: colors.surface, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                        📍 DIRECCIÓN O FRENTE DE TRABAJO (MANUAL):
                      </Text>
                      <TextInput
                        value={constanciaLugarTrabajo}
                        onChangeText={setConstanciaLugarTrabajo}
                        placeholder="Ej: Frente Auraima, Residencia Parque Azul / Cantera Naiguatá…"
                        placeholderTextColor={colors.muted}
                        style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.xs, color: colors.text, fontSize: 13 }}
                      />

                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
                        📞 TELÉFONO DE CONTACTO / JEFA ADMINISTRATIVA (EDITABLE):
                      </Text>
                      <TextInput
                        value={constanciaTelefono}
                        onChangeText={setConstanciaTelefono}
                        placeholder="Ej: 0416-5658832"
                        placeholderTextColor={colors.muted}
                        style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.xs, color: colors.text, fontSize: 13 }}
                      />
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                    <TouchableOpacity onPress={() => setConstanciaFor(null)} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={!!busy}
                      onPress={() => constanciaFor && imprimirConstanciaTrabajo(
                        constanciaFor,
                        constanciaConMonto && hay,
                        constanciaConCondiciones,
                        constanciaConUbicacion,
                        constanciaLugarTrabajo,
                        constanciaTelefono
                      )}
                      style={{ flex: 2, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: '#1E3A5F', opacity: busy ? 0.6 : 1 }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800' }}>
                        {busy
                          ? 'Generando…'
                          : (() => {
                              const extras: string[] = [];
                              if (constanciaConMonto && hay) extras.push('monto');
                              if (constanciaConCondiciones) extras.push('condiciones');
                              if (constanciaConUbicacion && (constanciaLugarTrabajo.trim() || constanciaTelefono.trim())) extras.push('lugar/contacto');
                              return extras.length > 0
                                ? `📄 Generar CON ${extras.join(' + ')}`
                                : '📄 Generar sin monto';
                            })()}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* AMONESTACIÓN ESCRITA. Todo es opcional: en blanco sale como planilla con
          renglones para llenar a mano. Ver `src/lib/amonestacion.ts` para las tres
          decisiones del documento (sin firma escaneada, con descargos y con la
          casilla "se negó a firmar"). */}
      <Modal visible={!!amonestFor} transparent animationType="fade" onRequestClose={() => setAmonestFor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, maxHeight: '90%' }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>⚠️ Amonestación escrita</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{amonestFor ? fullName(amonestFor) : ''}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs, marginBottom: spacing.sm }}>
              Puedes dejar todo en blanco: sale la planilla con renglones para llenarla a mano.
            </Text>

            <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
              <Text style={amLbl}>Tipo de falta</Text>
              <TextInput
                value={amFalta} onChangeText={setAmFalta} placeholder="Inasistencia injustificada, retardo reiterado…"
                placeholderTextColor={colors.muted} style={amInput}
              />

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text style={amLbl}>Fecha del hecho</Text>
                  <TextInput
                    value={amFecha} onChangeText={setAmFecha} placeholder="AAAA-MM-DD"
                    placeholderTextColor={colors.muted} style={amInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={amLbl}>Hora (opcional)</Text>
                  <TextInput
                    value={amHora} onChangeText={setAmHora} placeholder="7:30 a. m."
                    placeholderTextColor={colors.muted} style={amInput}
                  />
                </View>
              </View>

              <Text style={amLbl}>Qué pasó</Text>
              <TextInput
                value={amDesc} onChangeText={setAmDesc} multiline numberOfLines={4}
                placeholder="Cuenta el hecho con detalle: dónde, a qué hora, qué consecuencia tuvo…"
                placeholderTextColor={colors.muted}
                style={[amInput, { height: 92, textAlignVertical: 'top' }]}
              />

              <Text style={amLbl}>Grado (opcional)</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                {([null, 'primera', 'segunda', 'tercera'] as const).map((g) => {
                  const on = amGrado === g;
                  return (
                    <TouchableOpacity
                      key={String(g)} onPress={() => setAmGrado(g as GradoAmonestacion | null)}
                      style={{ paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: on ? '#B45309' : colors.border, backgroundColor: on ? '#B45309' : colors.surface }}
                    >
                      <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 12 }}>
                        {g ? GRADO_LABEL[g] : 'No indicar'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={amLbl}>Testigo (opcional)</Text>
              <TextInput
                value={amTestigo} onChangeText={setAmTestigo} placeholder="Nombre de quien da fe"
                placeholderTextColor={colors.muted} style={amInput}
              />
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                El testigo importa sobre todo si el trabajador se niega a firmar — el documento trae esa casilla.
              </Text>

              <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                  📋 Historial de amonestaciones ({amHist.length})
                </Text>
                {amFaltaSql ? (
                  <Text style={{ color: '#F59E0B', fontSize: 11, marginBottom: spacing.xs }}>
                    ⚠️ Falta crear la tabla `employee_amonestaciones` en Supabase; mostrando respaldo local de este dispositivo.
                  </Text>
                ) : null}
                {amHistLoading ? (
                  <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: spacing.sm }} />
                ) : amHist.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    Sin amonestaciones registradas aún para este trabajador.
                  </Text>
                ) : (
                  amHist.map((item) => {
                    const anulada = item.anulado;
                    return (
                      <View
                        key={item.id}
                        style={{
                          marginTop: spacing.xs,
                          padding: spacing.sm,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: anulada ? '#7F1D1D' : colors.border,
                          backgroundColor: colors.surface,
                          opacity: anulada ? 0.78 : 1,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                            {item.codigo} · {item.grado ? item.grado.toUpperCase() : 'SIN GRADO'}
                          </Text>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '800',
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 4,
                              overflow: 'hidden',
                              backgroundColor: anulada ? '#7F1D1D' : '#14532D',
                              color: '#FFFFFF',
                            }}
                          >
                            {anulada ? 'ANULADO' : 'VIGENTE'}
                          </Text>
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                          Fecha: {item.fecha_hecho || item.created_at.slice(0, 10)}{item.hora_hecho ? ` · ${item.hora_hecho}` : ''}
                          {item.tipo_falta ? ` · ${item.tipo_falta}` : ''}
                        </Text>
                        {item.descripcion ? (
                          <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }} numberOfLines={3}>
                            {item.descripcion}
                          </Text>
                        ) : null}
                        {anulada && item.motivo_anulacion ? (
                          <Text style={{ color: '#FCA5A5', fontSize: 11, marginTop: 4 }}>
                            Anulada: {item.motivo_anulacion}
                          </Text>
                        ) : null}

                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.xs }}>
                          <Btn
                            label="🖨️ Reimprimir PDF"
                            color="#1E40AF"
                            onPress={() => amonestFor && reimprimirAmonestacion(amonestFor, item)}
                          />
                          {!anulada ? (
                            <Btn
                              label="🚫 Anular"
                              color="#991B1B"
                              onPress={() => {
                                setAmAnulandoId(amAnulandoId === item.id ? null : item.id);
                                setAmMotivoAnulacion('');
                              }}
                            />
                          ) : null}
                        </View>

                        {amAnulandoId === item.id ? (
                          <View style={{ marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border }}>
                            <TextInput
                              value={amMotivoAnulacion}
                              onChangeText={setAmMotivoAnulacion}
                              placeholder="Motivo obligatorio de anulación..."
                              placeholderTextColor={colors.muted}
                              style={[amInput, { marginBottom: spacing.xs }]}
                            />
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <Btn
                                label="Confirmar anulación"
                                color="#DC2626"
                                onPress={() => confirmarAnulacionAmonestacion(item.id)}
                              />
                              <Btn
                                label="Cancelar"
                                color={colors.border}
                                onPress={() => { setAmAnulandoId(null); setAmMotivoAnulacion(''); }}
                              />
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
              <TouchableOpacity onPress={() => setAmonestFor(null)} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={!!busy}
                onPress={() => amonestFor && imprimirAmonestacion(amonestFor)}
                style={{ flex: 2, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: '#B45309', opacity: busy ? 0.6 : 1 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>{busy ? 'Generando…' : '⚠️ Generar amonestación'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL PARA GESTIONAR O CREAR GRUPOS APARTADOS */}
      <Modal visible={modalGruposOpen} transparent animationType="fade" onRequestClose={() => setModalGruposOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, maxHeight: '92%' }}>

            {/* Cabecera */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>🏢 Pestañas y Grupos Apartados</Text>
              <TouchableOpacity onPress={() => setModalGruposOpen(false)} style={{ padding: spacing.xs }}>
                <Text style={{ color: colors.muted, fontSize: 16, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.md }}>
              Las personas que coincidan con estos grupos se apartan de la lista general (Todos/Activos/Inactivos) y tienen su propia pestaña con su propio conteo.
            </Text>

            <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
              {/* Lista de grupos actuales */}
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6 }}>
                Pestañas activas ({gruposConfig.length})
              </Text>
              <View style={{ gap: spacing.xs, marginBottom: spacing.lg }}>
                {gruposConfig.map((g) => {
                  const n = statusCounts.porGrupo?.[g.id] ?? 0;
                  return (
                    <View
                      key={g.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: colors.surfaceAlt,
                        borderLeftWidth: 4,
                        borderLeftColor: g.color,
                      }}
                    >
                      <View style={{ flex: 1, marginRight: spacing.sm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{g.label}</Text>
                          <Badge label={`${n} pers.`} tone={n > 0 ? 'success' : 'muted'} />
                          {g.builtin ? (
                            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>[Sistema]</Text>
                          ) : null}
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                          {g.tipo === 'empresa' ? '🏢 Empresa de nómina' : g.tipo === 'cargo' ? '🏷️ Cargo' : '🗂️ Departamento'}: «{g.valor}»
                        </Text>
                        {n === 0 && !g.builtin ? (
                          <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2, fontStyle: 'italic' }}>
                            💡 Para pasar empleados aquí, ponles «{g.valor}» en su ficha (🏢 Empresa filtro nómina{g.tipo !== 'empresa' ? ` o ${g.tipo === 'cargo' ? '🏷️ Cargo' : '🗂️ Departamento'}` : ''}).
                          </Text>
                        ) : null}
                      </View>

                      {!g.builtin ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TouchableOpacity
                            onPress={() => iniciarEdicionGrupo(g)}
                            style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                          >
                            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>✏️ Editar</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => eliminarGrupoApartado(g.id, g.label)}
                            style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: 'rgba(220, 38, 38, 0.1)' }}
                          >
                            <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>🗑️ Eliminar</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              {/* Formulario nuevo grupo / editar grupo */}
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    {editingGrupoId ? `✏️ Editando pestaña` : `➕ Crear nueva pestaña apartada`}
                  </Text>
                  {editingGrupoId ? (
                    <TouchableOpacity onPress={cancelarEdicionGrupo} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>✕ Cancelar edición</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 2 }}>
                  Nombre que saldrá en la pestaña
                </Text>
                <TextInput
                  value={nuevoNombre}
                  onChangeText={setNuevoNombre}
                  placeholder="Ej. Taller, Administración, Obras..."
                  placeholderTextColor={colors.muted}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, fontSize: 13, marginBottom: spacing.sm }}
                />

                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
                  Filtrar a los empleados por:
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
                  {([
                    { k: 'empresa', label: '🏢 Empresa nómina' },
                    { k: 'cargo', label: '🏷️ Cargo' },
                    { k: 'departamento', label: '🗂️ Departamento' },
                  ] as const).map((t) => {
                    const sel = nuevoTipo === t.k;
                    return (
                      <TouchableOpacity
                        key={t.k}
                        onPress={() => setNuevoTipo(t.k)}
                        style={{
                          flex: 1,
                          minWidth: 95,
                          paddingVertical: 6,
                          alignItems: 'center',
                          borderRadius: radius.md,
                          borderWidth: 1,
                          borderColor: sel ? colors.brand : colors.border,
                          backgroundColor: sel ? colors.brand : colors.surface,
                        }}
                      >
                        <Text style={{ color: sel ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                          {t.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 2 }}>
                  Texto o valor a coincidir
                </Text>
                <TextInput
                  value={nuevoValor}
                  onChangeText={setNuevoValor}
                  placeholder={nuevoTipo === 'empresa' ? 'Ej. Liscioni, Carbozulia...' : nuevoTipo === 'cargo' ? 'Ej. CHOFER, MECÁNICO...' : 'Ej. TALLER, PLANTA...'}
                  placeholderTextColor={colors.muted}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, fontSize: 13, marginBottom: spacing.xs }}
                />

                {/* Sugerencias rápidas para tocar y autocompletar */}
                {listaSugerencias.length > 0 ? (
                  <View style={{ marginBottom: spacing.sm }}>
                    <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 3 }}>
                      Toca para autocompletar desde lo que ya existe:
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {listaSugerencias.slice(0, 10).map((sug) => (
                        <TouchableOpacity
                          key={sug}
                          onPress={() => { setNuevoValor(sug); if (!nuevoNombre) setNuevoNombre(sug); }}
                          style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                        >
                          <Text style={{ color: colors.text, fontSize: 10.5, fontWeight: '600' }}>{sug}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ) : null}

                {/* Color del botón */}
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
                  Color del botón:
                </Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: spacing.md }}>
                  {['#7C3AED', '#2563EB', '#0891B2', '#059669', '#D97706', '#EA580C', '#DC2626', '#DB2777', '#475569'].map((c) => {
                    const sel = nuevoColor === c;
                    return (
                      <TouchableOpacity
                        key={c}
                        onPress={() => setNuevoColor(c)}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: c,
                          borderWidth: sel ? 3 : 1,
                          borderColor: sel ? '#fff' : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {sel ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>✓</Text> : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {nuevoValor.trim() ? (
                  <View style={{ padding: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm }}>
                    <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                      🔎 Coinciden ahora mismo: {conteoPreviaGrupo} empleado(s) activo(s)
                    </Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  onPress={agregarGrupoApartado}
                  style={{
                    backgroundColor: colors.brand,
                    paddingVertical: 10,
                    borderRadius: radius.md,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                    {editingGrupoId ? '💾 Guardar cambios en pestaña' : '💾 Guardar y Crear Pestaña'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={{ marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setModalGruposOpen(false)}
                style={{ paddingVertical: spacing.sm, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Listo / Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Pedir fecha hasta cuando trabajó al pasar a Inactivo */}
      <Modal visible={Boolean(inactivarTarget)} transparent animationType="fade" onRequestClose={() => setInactivarTarget(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
          <View style={{ width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
              🚫 Pasar empleado a Inactivo
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              {inactivarTarget ? `Indica la fecha hasta cuando trabajó ${fullName(inactivarTarget)} para dejarla registrada en su ficha.` : ''}
            </Text>
            <View>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 4 }}>
                📅 Fecha hasta cuando trabajó
              </Text>
              <DateField value={fechaEgresoInput} onChange={setFechaEgresoInput} />
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
              <TouchableOpacity
                onPress={() => setInactivarTarget(null)}
                style={{ flex: 1, paddingVertical: spacing.sm + 2, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmarInactivarConFecha}
                disabled={Boolean(inactivarTarget && busy === inactivarTarget.id + '-status')}
                style={{ flex: 1.5, paddingVertical: spacing.sm + 2, borderRadius: radius.md, backgroundColor: '#DC2626', alignItems: 'center', opacity: (inactivarTarget && busy === inactivarTarget.id + '-status') ? 0.6 : 1 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>🚫 Confirmar Inactivo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: 📷 Foto del trabajador (tocar avatar de la tarjeta → Cámara, Galería o Quitar foto) */}
      <Modal visible={Boolean(photoFor)} transparent animationType="fade" onRequestClose={() => setPhotoFor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
          <View style={{ width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15, flex: 1 }} numberOfLines={1}>
                📷 Foto del trabajador
              </Text>
              <TouchableOpacity onPress={() => setPhotoFor(null)} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: colors.muted, fontWeight: '900', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>
            {photoFor ? (
              <>
                <View style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs }}>
                  {photoFor.photo_url ? (
                    <Image
                      source={{ uri: photoFor.photo_url }}
                      style={{ width: 110, height: 132, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: colors.brand }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ width: 110, height: 132, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 44 }}>👤</Text>
                    </View>
                  )}
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, textAlign: 'center' }}>
                    {fullName(photoFor)}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, textAlign: 'center' }}>
                    Elige si deseas tomar la foto con la cámara o seleccionarla desde la galería / archivo.
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <TouchableOpacity
                    disabled={busy === photoFor.id + '-photo'}
                    onPress={() => subirFoto(photoFor, 'camera')}
                    style={{
                      flex: 1,
                      minWidth: 150,
                      paddingVertical: 11,
                      paddingHorizontal: spacing.sm,
                      borderRadius: radius.md,
                      backgroundColor: colors.success,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: busy === photoFor.id + '-photo' ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>📷 Tomar foto (Cámara)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={busy === photoFor.id + '-photo'}
                    onPress={() => subirFoto(photoFor, 'gallery')}
                    style={{
                      flex: 1,
                      minWidth: 150,
                      paddingVertical: 11,
                      paddingHorizontal: spacing.sm,
                      borderRadius: radius.md,
                      backgroundColor: '#2563EB',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: busy === photoFor.id + '-photo' ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>🖼️ Elegir de galería</Text>
                  </TouchableOpacity>
                </View>

                {photoFor.photo_url ? (
                  <TouchableOpacity
                    disabled={busy === photoFor.id + '-photo'}
                    onPress={() => borrarFoto(photoFor)}
                    style={{
                      paddingVertical: 10,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.danger,
                      backgroundColor: 'rgba(220,38,38,0.08)',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>🗑️ Quitar foto actual</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={() => setPhotoFor(null)}
                  style={{ paddingVertical: 9, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cerrar</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Modal: 📂 Documentos y Actas del trabajador (agrupa los 6 documentos/actas sin saturar la tarjeta) */}
      <Modal visible={Boolean(docsFor)} transparent animationType="fade" onRequestClose={() => setDocsFor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
          <View style={{ width: '100%', maxWidth: 540, maxHeight: '90%', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: 4 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
                  📂 Documentos y Actas
                </Text>
                {docsFor ? (
                  <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 1 }} numberOfLines={2}>
                    {fullName(docsFor)}
                    {docsFor.cedula ? ` · C.I. ${docsFor.cedula}` : ''}
                    {docsFor.cargo ? ` · ${canonicalCargo(docsFor.cargo)}` : ''}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity onPress={() => setDocsFor(null)} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: colors.muted, fontWeight: '900', fontSize: 17 }}>✕</Text>
              </TouchableOpacity>
            </View>

            {docsFor ? (
              <ScrollView style={{ marginTop: spacing.xs }} contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xs }}>
                {/* GRUPO 0: Expediente Integral RRHH y Soportes Digitales */}
                {(() => {
                  const expDoc = expedienteDe(docsFor);
                  const recDoc = resumenRecaudosExpediente(expDoc);
                  return (
                    <View style={{ gap: spacing.xs }}>
                      <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 }}>
                        📋 EXPEDIENTE RRHH Y SOPORTES DIGITALES
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                        <TouchableOpacity
                          onPress={() => {
                            const target = docsFor;
                            setDocsFor(null);
                            setExpedienteTabInicial('identificacion');
                            setExpedienteFor(target);
                          }}
                          style={{
                            flexGrow: 1,
                            flexBasis: 210,
                            minWidth: 180,
                            padding: spacing.sm + 2,
                            borderRadius: radius.md,
                            backgroundColor: '#0284C7',
                            gap: 2,
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>
                            📋 Expediente RRHH y Soportes ({recDoc.cargadosBasicos}/{recDoc.totalBasicos})
                          </Text>
                          <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 11 }}>
                            RIF, Pago Móvil / Binance / TRC20, Salud, Estudios, Vivienda, Familia y Soportes (Cédula, RIF, CV, Tipiaje)
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            const target = docsFor;
                            setDocsFor(null);
                            setExpedienteTabInicial('soportes');
                            setExpedienteFor(target);
                          }}
                          style={{
                            flexGrow: 1,
                            flexBasis: 210,
                            minWidth: 180,
                            padding: spacing.sm + 2,
                            borderRadius: radius.md,
                            backgroundColor: '#0D9488',
                            gap: 2,
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>
                            📄 Hoja de Ingreso + Checklist (PDF)
                          </Text>
                          <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 11 }}>
                            Planilla imprimible de 2 páginas llena o en blanco + lista de recaudos a consignar
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })()}

                {/* GRUPO 1: Constancias y Autorización Bancaria */}
                <View style={{ gap: spacing.xs }}>
                  <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 }}>
                    📄 CONSTANCIAS Y BANCO
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <TouchableOpacity
                      disabled={busy === docsFor.id + '-const-trab'}
                      onPress={() => {
                        const target = docsFor;
                        setDocsFor(null);
                        setConstanciaFor(target);
                        setConstanciaConMonto(false);
                        setConstanciaConCondiciones(false);
                        setConstanciaConUbicacion(false);
                        setConstanciaLugarTrabajo('');
                        setConstanciaTelefono('0416-5658832');
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 210,
                        minWidth: 180,
                        padding: spacing.sm + 2,
                        borderRadius: radius.md,
                        backgroundColor: '#1E3A5F',
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>📃 Constancia de trabajo</Text>
                      <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11 }}>
                        Membrete, monto opcional, condiciones y ubicación
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={busy === docsFor.id + '-const'}
                      onPress={() => {
                        const target = docsFor;
                        setDocsFor(null);
                        imprimirConstancia(target);
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 210,
                        minWidth: 180,
                        padding: spacing.sm + 2,
                        borderRadius: radius.md,
                        backgroundColor: '#0F766E',
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>
                        {busy === docsFor.id + '-const' ? 'Generando…' : '📄 Const. carnet'}
                      </Text>
                      <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11 }}>
                        Constancia de entrega y uso personal del carnet
                      </Text>
                    </TouchableOpacity>

                    {(() => {
                      const estBco = estadoCartaBancoTercero(docsFor, mapaCartasTercero);
                      const tituloBco =
                        estBco.esTercero && estBco.tieneSoporteFirmado
                          ? '🤝 Carta Banco Tercero (✅)'
                          : estBco.esTercero
                          ? '🤝 Carta Banco Tercero (⚠️)'
                          : '🤝 Carta Banco Tercero';
                      const subBco = estBco.esTercero
                        ? estBco.etiqueta
                        : 'Autorización para pago de nómina en cuenta de tercero';
                      return (
                        <TouchableOpacity
                          onPress={() => {
                            const target = docsFor;
                            setDocsFor(null);
                            setCartaBancoFor(target);
                          }}
                          style={{
                            flexGrow: 1,
                            flexBasis: 210,
                            minWidth: 180,
                            padding: spacing.sm + 2,
                            borderRadius: radius.md,
                            backgroundColor: '#7C3AED',
                            gap: 2,
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>{tituloBco}</Text>
                          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>{subBco}</Text>
                        </TouchableOpacity>
                      );
                    })()}
                  </View>
                </View>

                {/* GRUPO 2: Custodia de Equipos y Disciplina */}
                <View style={{ gap: spacing.xs, marginTop: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 }}>
                    🛠️ CUSTODIA DE EQUIPOS Y DISCIPLINA
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <TouchableOpacity
                      onPress={() => {
                        const target = docsFor;
                        setDocsFor(null);
                        setActaTipoInicial('entrega');
                        setActaFor(target);
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 210,
                        minWidth: 180,
                        padding: spacing.sm + 2,
                        borderRadius: radius.md,
                        backgroundColor: '#0369A1',
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>
                        {actasCounts[docsFor.id] ? `🤝 Acta de compromiso (${actasCounts[docsFor.id]})` : '🤝 Acta de compromiso'}
                      </Text>
                      <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11 }}>
                        Entrega y resguardo de herramientas o equipos
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        const target = docsFor;
                        setDocsFor(null);
                        setActaTipoInicial('recepcion');
                        setActaFor(target);
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 210,
                        minWidth: 180,
                        padding: spacing.sm + 2,
                        borderRadius: radius.md,
                        backgroundColor: '#0F766E',
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>📥 Acta de recepción</Text>
                      <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11 }}>
                        Devolución y solvencia de herramientas entregadas
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        const target = docsFor;
                        setDocsFor(null);
                        abrirAmonestacion(target);
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 210,
                        minWidth: 180,
                        padding: spacing.sm + 2,
                        borderRadius: radius.md,
                        backgroundColor: '#B45309',
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5 }}>
                        {amonestCounts[docsFor.id] ? `⚠️ Amonestación (${amonestCounts[docsFor.id]})` : '⚠️ Amonestación'}
                      </Text>
                      <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11 }}>
                        Emitir llamado de atención o ver historial
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            ) : null}

            <TouchableOpacity
              onPress={() => setDocsFor(null)}
              style={{ marginTop: spacing.sm, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
