// Ficha COMPLETA imprimible (PDF): TODOS los datos de un trabajador o de un aliado,
// organizados por secciones (identificación, contacto, laborales, banco, uniformes…).
// El botón "🪪 PDF" de la ficha usa esto; la IMAGEN sigue siendo el carnet (carnet.ts).
import { pdfDocument } from './pdf';
import { Employee, Aliado } from '../types/database';
import { leerContactos, tituloContacto } from './contactosEmergencia';
import { leerHabilidadesEmpleado } from './empleadosHabilidades';
import {
  FamiliarEmpleado,
  etiquetaParentescoFamiliar,
  formatearEdadFamiliar,
  leerCargaFamiliarEmpleado,
} from './empleadosCargaFamiliar';
import { formatearSalarioSemanalReporte, leerSalarioSemanalEmpleado } from './empleadosReporte';
import { estadoCartaBancoTercero } from './cartaBancoTercero';
import {
  CONDICIONES_INMUEBLE_RRHH,
  ExpedienteRrhhData,
  TIPOS_METODO_PAGO_RRHH,
  TIPOS_VIVIENDA_RRHH,
  componerDireccionCompleta,
  etiquetaGradoInstruccionRrhh,
  leerExpedienteRrhhEmpleado,
  soportesActivosExpediente,
  textoCondicionSalud,
} from './expedienteRrhh';

const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nombre = (e: { first_name?: string | null; last_name?: string | null }) => `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim() || 'Sin nombre';
const fmtDMY = (iso?: string | null) => { const [y, m, d] = String(iso || '').split('-'); return y && m && d ? `${d}/${m}/${y}` : (iso || ''); };
function edad(birth?: string | null): string {
  if (!birth) return '';
  const b = new Date(birth); if (isNaN(b.getTime())) return '';
  const now = new Date(); let a = now.getFullYear() - b.getFullYear();
  const md = now.getMonth() - b.getMonth(); if (md < 0 || (md === 0 && now.getDate() < b.getDate())) a--;
  return a >= 0 && a < 130 ? `${a} años` : '';
}
const STATUS_LABEL: Record<string, string> = { activo: 'Activo', inactivo: 'Inactivo', suspendido: 'Suspendido' };

const FICHA_CSS = `
  .fx-head{display:flex;gap:18px;align-items:center;margin:6px 0 4px}
  .fx-photo{width:120px;height:140px;object-fit:cover;border:3px solid #1E3A5F;border-radius:10px;background:#EEF2F7}
  .fx-name{font-size:22px;font-weight:800;color:#1E3A5F;line-height:1.1}
  .fx-cargo{font-size:13px;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:.5px;margin-top:2px}
  .fx-meta .m{font-size:12px;color:#6B7280;margin-top:3px}
  h3.sec{margin:16px 0 4px;font-size:13px;color:#1E3A5F;border-top:2px solid #1E3A5F;padding-top:8px}
  table.ft{width:100%;border-collapse:collapse;font-size:12px}
  table.ft td{border:1px solid #D7E3F4;padding:5px 9px;vertical-align:top}
  table.ft td.k{background:#EAF1FB;color:#374151;width:42%;font-weight:700}
  table.ft td.v{color:#1F2937;font-weight:600}
  .note{border:1px solid #D7E3F4;border-radius:6px;padding:8px 10px;font-size:12px;color:#1F2937;background:#F8FBFF}
`;

function rowsHtml(pairs: [string, any][]): string {
  return pairs
    .filter(([, v]) => v != null && String(v).trim() !== '')
    .map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(v)}</td></tr>`)
    .join('');
}
function section(title: string, pairs: [string, any][]): string {
  const body = rowsHtml(pairs);
  return body ? `<h3 class="sec">${title}</h3><table class="ft"><tbody>${body}</tbody></table>` : '';
}

type FichaOpts = {
  companyName?: string | null;
  photoDataUri?: string | null;
  habilidades?: string[];
  cargaFamiliar?: FamiliarEmpleado[];
  expedienteRrhh?: ExpedienteRrhhData | null;
};

/** Ficha COMPLETA de un trabajador (todos los datos) en PDF. */
export function fichaEmpleadoHtml(e: Employee & { companyName?: string }, opts?: FichaOpts): string {
  const photo = opts?.photoDataUri || e.photo_url || '';
  const habs = opts?.habilidades?.length ? opts.habilidades : leerHabilidadesEmpleado(e);
  const cargaFam = opts?.cargaFamiliar?.length ? opts.cargaFamiliar : leerCargaFamiliarEmpleado(e);
  const exp = opts?.expedienteRrhh ?? leerExpedienteRrhhEmpleado(e);
  const dom = exp.domicilio;
  const dirDetallada = componerDireccionCompleta(dom);
  const condInm = CONDICIONES_INMUEBLE_RRHH.find((c) => c.key === dom.condicionInmueble)?.label || '';
  const tipoViv = TIPOS_VIVIENDA_RRHH.find((t) => t.key === dom.tipoVivienda)?.label || '';
  const sopsActivos = soportesActivosExpediente(exp);
  const header = `<div class="fx-head">
      ${photo ? `<img class="fx-photo" src="${photo}"/>` : ''}
      <div class="fx-meta">
        <div class="fx-name">${esc(nombre(e))}</div>
        <div class="fx-cargo">${esc(e.cargo || 'Trabajador')}</div>
        ${e.ficha_number ? `<div class="m">N° de ficha: <b>${esc(e.ficha_number)}</b></div>` : ''}
        <div class="m">Estado: <b>${esc(STATUS_LABEL[e.status] ?? e.status ?? '')}</b></div>
      </div>
    </div>`;
  const body = header
    + section('🪪 Identificación', [
        ['Cédula', e.cedula],
        ['RIF personal', exp.rif || null],
        ['Grupo sanguíneo', e.blood_type],
        ['Fecha de nacimiento', fmtDMY(e.birth_date)],
        ['Edad', edad(e.birth_date)],
        ['Género', e.gender],
        ['Nacionalidad', e.nationality],
        ['País de nacimiento', exp.paisNacimiento || null],
        ['Estado civil', e.marital_status],
        ['Vigencia del carnet', exp.carnetVence ? fmtDMY(exp.carnetVence) : null],
      ])
    + section('💼 Datos laborales', [
        ['Empresa', opts?.companyName ?? e.companyName], ['Cargo', e.cargo], ['Departamento', e.department],
        ['Grupo / zona', e.grupo], ['Fecha de ingreso', fmtDMY(e.hire_date)],
        ['Fecha hasta cuando trabajó', fmtDMY(e.fecha_egreso)],
      ])
    + section('🎓 Instrucción y experiencia previa', [
        ['Grado de instrucción', etiquetaGradoInstruccionRrhh(exp.gradoInstruccion) || null],
        ['Título obtenido', exp.tituloObtenido || null],
        ['Última empresa donde trabajó', exp.ultimoTrabajo.empresa || null],
        ['Cargo desempeñado', exp.ultimoTrabajo.cargo || null],
        ['Duración', exp.ultimoTrabajo.duracion || null],
        [
          'Último sueldo devengado',
          exp.ultimoTrabajo.sueldo !== null
            ? `${exp.ultimoTrabajo.moneda === 'Bs' ? 'Bs.' : '$'} ${exp.ultimoTrabajo.sueldo.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : null,
        ],
      ])
    + section('🩺 Salud', [
        ['Alergias', exp.salud.tieneAlergias !== null ? textoCondicionSalud(exp.salud.tieneAlergias, exp.salud.alergiasDetalle) : null],
        ['Condición o enfermedad médica', exp.salud.tieneEnfermedad !== null ? textoCondicionSalud(exp.salud.tieneEnfermedad, exp.salud.enfermedadDetalle) : null],
      ])
    + (habs.length ? section('🛠️ Habilidades', habs.map((h, i) => [`Habilidad ${i + 1}`, h] as [string, any])) : '')
    + section('📞 Contacto y vivienda', [
        ['Teléfono móvil', e.phone],
        ['Teléfono de habitación', exp.telefonoHabitacion || null],
        ['Correo', e.email],
        ['Dirección', dirDetallada || e.address],
        ['Ciudad', dom.ciudad || e.city],
        ['Municipio / Parroquia', [dom.municipio, dom.parroquia].filter(Boolean).join(' / ') || null],
        ['Estado / Región', [dom.estado || e.state, dom.region].filter(Boolean).join(' · ') || null],
        ['Zona postal', dom.zonaPostal || null],
        ['Tipo y condición de vivienda', [tipoViv, condInm, dom.tiempoResidencia ? `Reside hace: ${dom.tiempoResidencia}` : ''].filter(Boolean).join(' · ') || null],
      ])
    + (cargaFam.length
        ? section(
            `👨‍👩‍👧‍👦 Carga familiar / Hijos (${cargaFam.length})`,
            cargaFam.map((f) => {
              const par = etiquetaParentescoFamiliar(f);
              const edadTxt = formatearEdadFamiliar(f);
              const nacTxt = f.fechaNacimiento ? `Nac.: ${fmtDMY(f.fechaNacimiento)}` : '';
              const sexoTxt = f.sexo === 'M' ? 'Masculino' : f.sexo === 'F' ? 'Femenino' : '';
              const ciTxt = f.cedula ? `C.I. ${f.cedula}` : '';
              const flags = [f.estudia ? 'Estudia' : '', f.condicionMedica ? 'Condición médica' : ''].filter(Boolean).join(', ');
              const obsTxt = f.observacion ? `(${f.observacion})` : '';
              const detalle = [f.nombre, ciTxt, edadTxt, nacTxt, sexoTxt, flags, obsTxt].filter(Boolean).join(' · ');
              return [par, detalle] as [string, any];
            })
          )
        : '')
    // Varios contactos por persona (08-sep-2026): una sección por contacto, en orden.
    // `leerContactos` reconstruye el nº 1 desde las columnas viejas si la lista viene
    // vacía, así que las fichas de antes salen igual que siempre.
    + leerContactos(e).map((c, i, todos) => section('🚑 ' + tituloContacto(i, todos.length), [
        ['Nombre', c.nombre], ['Teléfono', c.telefono], ['Parentesco', c.parentesco],
      ])).join('')
    + (() => {
      const estBco = estadoCartaBancoTercero(e);
      const metodosExtra: [string, any][] = exp.metodosPago.map((m, idx) => {
        const meta = TIPOS_METODO_PAGO_RRHH.find((t) => t.tipo === m.tipo);
        const titulo = `${meta?.icono ?? '💳'} ${meta?.label ?? m.tipo} (${meta?.moneda ?? ''})${m.principal ? ' · Principal' : ''} #${idx + 1}`;
        const valor =
          m.tipo === 'pago_movil'
            ? [m.banco, m.telefono, m.cedula ? `C.I. ${m.cedula}` : ''].filter(Boolean).join(' · ')
            : m.tipo === 'transferencia'
            ? [m.banco, m.cuenta ? `Cta. ${m.cuenta}` : '', m.titular, m.cedula ? `C.I. ${m.cedula}` : ''].filter(Boolean).join(' · ')
            : m.tipo === 'binance'
            ? `Usuario/ID: ${m.binanceUsuario || '—'}`
            : `Dirección TRC20: ${m.trc20Direccion || '—'}`;
        return [titulo, valor];
      });
      return section('🏦 Datos bancarios y métodos de pago', [
        ['Salario Semanal', leerSalarioSemanalEmpleado(e) !== null ? formatearSalarioSemanalReporte(e) : null],
        ['Banco', e.bank_name || estBco.bancoNombre || null],
        ['N° de cuenta', e.bank_account || estBco.numeroCuenta || null],
        ['Titular', e.bank_holder || estBco.titularNombre || null],
        ['Cédula del titular', e.bank_cedula || estBco.titularCedula || null],
        ...(estBco.esTercero
          ? ([
              ['Titularidad de cuenta', estBco.etiqueta],
              ['Parentesco / Vínculo del titular', estBco.parentesco || null],
              ['Pago Móvil autorizado', estBco.pagoMovilTelefono || null],
            ] as [string, any][])
          : []),
        ...metodosExtra,
      ]);
    })()
    + section('👕 Uniformes (tallas)', [
        ['Camisa', e.talla_camisa], ['Pantalón', e.talla_pantalon], ['Zapatos', e.talla_zapatos],
        ['Braga', e.talla_braga], ['Chaqueta', e.talla_chaqueta],
      ])
    + (sopsActivos.length
        ? section(
            `📎 Soportes digitales en expediente (${sopsActivos.length})`,
            sopsActivos.map((s) => [s.etiqueta, `${s.nombreArchivo}${s.fecha ? ` · ${fmtDMY(s.fecha)}` : ''}`] as [string, any])
          )
        : '')
    + (e.notes ? `<h3 class="sec">📝 Notas</h3><div class="note">${esc(e.notes)}</div>` : '');
  return pdfDocument({ title: 'Ficha del trabajador', subtitle: nombre(e), body, extraCss: FICHA_CSS });
}

/** Ficha COMPLETA de un aliado (todos los datos) en PDF. */
export function fichaAliadoHtml(a: Aliado, opts?: FichaOpts): string {
  const photo = opts?.photoDataUri || a.photo_url || '';
  const esInvitado = a.tipo === 'invitado';
  const header = `<div class="fx-head">
      ${photo ? `<img class="fx-photo" src="${photo}"/>` : ''}
      <div class="fx-meta">
        <div class="fx-name">${esc(nombre(a))}</div>
        <div class="fx-cargo">${esc(a.rol || (esInvitado ? 'Invitado' : 'Aliado'))}</div>
        ${a.ficha_number ? `<div class="m">N° de ficha: <b>${esc(a.ficha_number)}</b></div>` : ''}
        <div class="m">Estado: <b>${esc(STATUS_LABEL[a.status] ?? a.status ?? '')}</b></div>
      </div>
    </div>`;
  const body = header
    + section('🪪 Identificación', [
        ['Cédula', a.cedula], ['Grupo sanguíneo', a.blood_type],
      ])
    + section('🤝 Organización', [
        ['Organización / institución', a.organizacion], ['Rol / cargo', a.rol],
      ])
    + section('📞 Contacto', [
        ['Teléfono', a.phone], ['Correo', a.email], ['Dirección', a.address], ['Ciudad', a.city], ['Estado', a.state],
      ])
    + (a.notes ? `<h3 class="sec">📝 Notas</h3><div class="note">${esc(a.notes)}</div>` : '');
  return pdfDocument({ title: esInvitado ? 'Ficha de invitado' : 'Ficha de aliado', subtitle: nombre(a), body, extraCss: FICHA_CSS });
}
