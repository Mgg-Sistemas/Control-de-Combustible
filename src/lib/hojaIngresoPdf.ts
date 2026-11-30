// HOJA DE INGRESO DEL TRABAJADOR + LISTA DE DOCUMENTOS A CONSIGNAR (2 PÁGINAS PDF · 30-nov-2026)
//
// Alineada con Mineral (MGG) y Golden Touch:
// - Página 1: Planilla formal de Hoja de Ingreso (con membrete elegible, foto, identificación, RIF,
//   domicilio exacto y vivienda, nivel de instrucción, último trabajo, condiciones de salud,
//   contacto de emergencia, carga familiar y recuadro de firma + huella dactilar).
//   Soporta modo lleno (con datos del trabajador) y modo planilla en blanco para llenar a mano.
// - Página 2: Checklist oficial de «Documentos a Consignar (Solo Copias)» agrupado por segmentos,
//   marcando automáticamente los recaudos digitales que ya estén subidos en el expediente.

import { Employee } from '../types/database';
import { MEMBRETES_CONSTANCIA, MEMBRETE_POR_DEFECTO, MembreteConstancia } from './constancia';
import { leerContactos } from './contactosEmergencia';
import {
  FamiliarEmpleado,
  etiquetaParentescoFamiliar,
  formatearEdadFamiliar,
} from './empleadosCargaFamiliar';
import {
  CONDICIONES_INMUEBLE_RRHH,
  ExpedienteRrhhData,
  TIPOS_VIVIENDA_RRHH,
  etiquetaGradoInstruccionRrhh,
  soportesActivosExpediente,
  textoCondicionSalud,
} from './expedienteRrhh';

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDMY(iso?: string | null): string {
  const s = String(iso ?? '').trim().slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export interface GrupoDocumentosConsignar {
  titulo: string;
  items: { texto: string; tipoSoporteAuto?: string }[];
}

/** Lista oficial de copias a consignar en RRHH (alineada con Golden Touch y Mineral, solo copias). */
export const DOCUMENTOS_A_CONSIGNAR_RRHH: readonly GrupoDocumentosConsignar[] = [
  {
    titulo: '1. Documentos personales',
    items: [
      { texto: 'Copia de la cédula de identidad (legible y ampliada)', tipoSoporteAuto: 'cedula' },
      { texto: 'Copia del RIF personal vigente (SENIAT)', tipoSoporteAuto: 'rif' },
      { texto: 'Dos (2) fotografías tipo carnet, fondo blanco' },
      { texto: 'Copia de la partida de nacimiento' },
      { texto: 'Copia de la constancia de residencia o carta de domicilio' },
      { texto: 'Copia de la licencia de conducir y certificado médico vial (si aplica)' },
      { texto: 'Copia de carta de buena conducta o no antecedentes (si aplica)' },
    ],
  },
  {
    titulo: '2. Documentos académicos y laborales',
    items: [
      { texto: 'Resumen curricular (CV) actualizado', tipoSoporteAuto: 'cv' },
      { texto: 'Copia del título o certificado del grado de instrucción declarado' },
      { texto: 'Copia de certificados de cursos, talleres y capacitaciones (si aplica)' },
      { texto: 'Copia de constancias de trabajo de empleos anteriores (si aplica)' },
      { texto: 'Copia de dos (2) referencias personales con número telefónico' },
    ],
  },
  {
    titulo: '3. Documentos de salud',
    items: [
      { texto: 'Copia de la constancia o examen de tipo de sangre y factor RH (Tipiaje)', tipoSoporteAuto: 'tipiaje' },
      { texto: 'Copia del certificado médico de salud pre-empleo' },
      { texto: 'Copia del informe médico de alergia o enfermedad declarada (si aplica)', tipoSoporteAuto: 'informe_medico' },
      { texto: 'Copia de tarjeta o constancia de vacunación (si aplica)' },
    ],
  },
  {
    titulo: '4. Documentos de matrimonio y carga familiar',
    items: [
      { texto: 'Copia de la partida de nacimiento de cada hijo(a) (si aplica)' },
      { texto: 'Copia de la cédula de los hijos cedulados y del cónyuge/pareja (si aplica)' },
      { texto: 'Copia de constancia de estudios de los hijos en edad escolar (si aplica)' },
      { texto: 'Copia de acta de matrimonio o constancia de unión estable de hecho (si aplica)' },
      { texto: 'Copia de informe médico de carga familiar con condición de salud (si aplica)' },
    ],
  },
];

export interface OpcionesHojaIngresoPdf {
  membreteKey?: string | null;
  modoEnBlanco?: boolean;
  incluirSegundaHojaChecklist?: boolean;
  photoDataUri?: string | null;
}

export function generarHojaIngresoHtml(params: {
  emp: Employee;
  exp: ExpedienteRrhhData;
  cargaFamiliar: readonly FamiliarEmpleado[];
  companyName?: string | null;
  opciones?: OpcionesHojaIngresoPdf;
}): string {
  const { emp, exp, cargaFamiliar, opciones } = params;
  const blanco = Boolean(opciones?.modoEnBlanco);
  const incluirChecklist = opciones?.incluirSegundaHojaChecklist !== false;
  const mb: MembreteConstancia =
    MEMBRETES_CONSTANCIA.find((m) => m.key === opciones?.membreteKey) ?? MEMBRETE_POR_DEFECTO;

  const val = (v?: string | number | null) => (blanco ? '&nbsp;' : esc(String(v ?? '').trim()) || '—');
  const nombreCompleto = `${emp.first_name ?? ''} ${emp.last_name ?? ''}`.trim();
  const contactos = blanco ? [] : leerContactos(emp);
  const c1 = contactos[0];
  const photo = !blanco ? opciones?.photoDataUri || emp.photo_url || '' : '';

  const condVivLbl =
    CONDICIONES_INMUEBLE_RRHH.find((x) => x.key === exp.domicilio.condicionInmueble)?.label || '';
  const tipoVivLbl =
    TIPOS_VIVIENDA_RRHH.find((x) => x.key === exp.domicilio.tipoVivienda)?.label || '';
  const gradoLbl = etiquetaGradoInstruccionRrhh(exp.gradoInstruccion);

  const famsParaTabla: (FamiliarEmpleado | null)[] = blanco
    ? [null, null, null, null]
    : cargaFamiliar.length > 0
    ? [...cargaFamiliar]
    : [];

  const tiposSubidos = new Set<string>(
    blanco ? [] : soportesActivosExpediente(exp).map((s) => s.tipo)
  );

  const filasFamilia =
    famsParaTabla.length > 0
      ? famsParaTabla
          .map((f) => {
            if (!f) {
              return '<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';
            }
            const obs = [
              f.estudia ? 'Estudia' : '',
              f.condicionMedica ? 'Condición médica' : '',
              f.observacion || '',
            ]
              .filter(Boolean)
              .join(' · ');
            return `<tr>
              <td><b>${esc(f.nombre)}</b></td>
              <td>${esc(etiquetaParentescoFamiliar(f))}</td>
              <td class="c">${esc(formatearEdadFamiliar(f) || fmtDMY(f.fechaNacimiento) || '—')}</td>
              <td class="c">${esc(f.cedula || '—')}</td>
              <td>${esc(obs || '—')}</td>
            </tr>`;
          })
          .join('')
      : '<tr><td colspan="5" class="c muted">Sin carga familiar declarada</td></tr>';

  const checklistHtml = incluirChecklist
    ? `<div class="page-break"></div>
      <div class="head">
        <img class="logo" src="${mb.logo}" alt="Logo"/>
        <div class="head-txt">
          <div class="org">${esc(mb.cabecera)}</div>
          <div class="doc-title">LISTA DE DOCUMENTOS A CONSIGNAR (SOLO COPIAS)</div>
          <div class="doc-sub">Trabajador: <b>${blanco ? '____________________________________' : esc(nombreCompleto)}</b> &nbsp;·&nbsp; C.I.: <b>${blanco ? '________________' : esc(emp.cedula || '—')}</b></div>
        </div>
      </div>
      <div class="note-top">
        <b>Nota importante:</b> Recursos Humanos recibe únicamente <b>COPIAS</b> legibles para el expediente; los documentos originales permanecen en poder del trabajador.
      </div>
      ${DOCUMENTOS_A_CONSIGNAR_RRHH.map(
        (g) => `<div class="chk-group">
          <div class="sec-hdr">${esc(g.titulo)}</div>
          <table class="chk-tbl">
            <tbody>
              ${g.items
                .map((it) => {
                  const marcado = Boolean(it.tipoSoporteAuto && tiposSubidos.has(it.tipoSoporteAuto));
                  return `<tr>
                    <td class="chk-box">${marcado ? '☑' : '☐'}</td>
                    <td>${esc(it.texto)}${marcado ? ' <span class="tag-ok">(Cargado en digital)</span>' : ''}</td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>`
      ).join('')}
      <div class="firmas">
        <div class="firma-col">
          <div class="linea"></div>
          <div class="f-lbl">Entregado por el Trabajador</div>
          <div class="f-sub">Fecha: ____ / ____ / 20____</div>
        </div>
        <div class="firma-col">
          <div class="linea"></div>
          <div class="f-lbl">Recibido por Recursos Humanos / Administración</div>
          <div class="f-sub">${esc(mb.nombre)}</div>
        </div>
      </div>`
    : '';

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Hoja de Ingreso - ${esc(nombreCompleto)}</title>
  <style>
    @page { size: letter; margin: 1.3cm 1.4cm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1F2937; font-size: 9.5pt; margin: 0; line-height: 1.32; }
    .head { display: flex; align-items: center; gap: 14px; border-bottom: 2.5px solid #1E3A5F; padding-bottom: 8px; margin-bottom: 8px; }
    .logo { height: 50px; width: auto; object-fit: contain; }
    .head-txt { flex: 1; }
    .org { font-size: 11pt; font-weight: 800; color: #1E3A5F; letter-spacing: 0.3px; }
    .doc-title { font-size: 12.5pt; font-weight: 900; color: #111827; margin-top: 1px; }
    .doc-sub { font-size: 8.5pt; color: #4B5563; margin-top: 2px; }
    .photo-box { width: 72px; height: 86px; border: 1.5px solid #1E3A5F; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; font-size: 8pt; color: #6B7280; background: #F8FAFC; text-align: center; }
    .photo-box img { width: 100%; height: 100%; object-fit: cover; }
    .sec-hdr { background: #1E3A5F; color: #fff; font-weight: 800; font-size: 8.8pt; padding: 3.5px 8px; border-radius: 3px; margin-top: 7px; margin-bottom: 3px; text-transform: uppercase; letter-spacing: 0.4px; }
    table.grid { width: 100%; border-collapse: collapse; margin-bottom: 2px; }
    table.grid td, table.grid th { border: 1px solid #CBD5E1; padding: 3.5px 6px; vertical-align: top; font-size: 8.8pt; }
    table.grid th { background: #EEF2F7; color: #1E3A5F; font-weight: 800; text-align: left; font-size: 8pt; }
    .lbl { display: block; font-size: 7.2pt; font-weight: 800; color: #475569; text-transform: uppercase; margin-bottom: 1px; }
    .val { font-weight: 700; color: #111827; min-height: 13px; }
    .c { text-align: center; }
    .muted { color: #6B7280; font-style: italic; }
    .sign-row { display: flex; gap: 16px; align-items: flex-end; margin-top: 12px; page-break-inside: avoid; }
    .firma-col { flex: 1; text-align: center; padding-top: 28px; }
    .linea { border-top: 1.5px solid #1E3A5F; margin: 0 12px 4px; }
    .f-lbl { font-weight: 800; font-size: 8.5pt; color: #1E3A5F; text-transform: uppercase; }
    .f-sub { font-size: 7.8pt; color: #4B5563; }
    .huella { width: 76px; height: 88px; border: 1.5px dashed #475569; border-radius: 6px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 4px; font-size: 7pt; color: #475569; font-weight: 700; }
    .page-break { page-break-before: always; break-before: page; }
    .note-top { background: #F1F5F9; border: 1px solid #CBD5E1; border-left: 4px solid #1E3A5F; padding: 6px 10px; border-radius: 4px; font-size: 8.8pt; margin-bottom: 8px; }
    .chk-group { margin-bottom: 8px; }
    table.chk-tbl { width: 100%; border-collapse: collapse; }
    table.chk-tbl td { border: 1px solid #CBD5E1; padding: 4.5px 8px; font-size: 9pt; }
    table.chk-tbl td.chk-box { width: 32px; text-align: center; font-size: 11pt; font-weight: 800; color: #1E3A5F; }
    .tag-ok { color: #15803D; font-weight: 800; font-size: 8pt; }
    .firmas { display: flex; gap: 28px; margin-top: 26px; page-break-inside: avoid; }
  </style></head><body>
    <div class="head">
      <img class="logo" src="${mb.logo}" alt="Logo"/>
      <div class="head-txt">
        <div class="org">${esc(mb.cabecera)}</div>
        <div class="doc-title">PLANILLA DE INGRESO Y FICHA DE PERSONAL</div>
        <div class="doc-sub">N° de Ficha: <b>${val(emp.ficha_number)}</b> &nbsp;·&nbsp; Fecha de Ingreso: <b>${val(fmtDMY(emp.hire_date))}</b></div>
      </div>
      <div class="photo-box">
        ${photo ? `<img src="${esc(photo)}" alt="Foto"/>` : 'FOTO<br/>CARNET'}
      </div>
    </div>

    <div class="sec-hdr">1. Datos Personales e Identificación</div>
    <table class="grid">
      <tr>
        <td style="width:36%"><span class="lbl">Nombres y Apellidos</span><div class="val">${val(nombreCompleto)}</div></td>
        <td style="width:20%"><span class="lbl">Cédula de Identidad</span><div class="val">${val(emp.cedula)}</div></td>
        <td style="width:22%"><span class="lbl">RIF Personal</span><div class="val">${val(exp.rif)}</div></td>
        <td style="width:22%"><span class="lbl">Fecha de Nacimiento</span><div class="val">${val(fmtDMY(emp.birth_date))}</div></td>
      </tr>
      <tr>
        <td><span class="lbl">Nacionalidad / País Nac.</span><div class="val">${blanco ? '&nbsp;' : esc([emp.nationality, exp.paisNacimiento].filter(Boolean).join(' / ') || '—')}</div></td>
        <td><span class="lbl">Género</span><div class="val">${val(emp.gender)}</div></td>
        <td><span class="lbl">Estado Civil</span><div class="val">${val(emp.marital_status)}</div></td>
        <td><span class="lbl">Grupo Sanguíneo</span><div class="val">${val(emp.blood_type)}</div></td>
      </tr>
      <tr>
        <td><span class="lbl">Cargo a Desempeñar</span><div class="val">${val(emp.cargo)}</div></td>
        <td><span class="lbl">Departamento / Área</span><div class="val">${val(emp.department)}</div></td>
        <td><span class="lbl">Teléfono Móvil / Habitación</span><div class="val">${blanco ? '&nbsp;' : esc([emp.phone, exp.telefonoHabitacion].filter(Boolean).join(' / ') || '—')}</div></td>
        <td><span class="lbl">Correo Electrónico</span><div class="val">${val(emp.email)}</div></td>
      </tr>
    </table>

    <div class="sec-hdr">2. Dirección Exacta y Datos de Vivienda</div>
    <table class="grid">
      <tr>
        <td style="width:34%"><span class="lbl">Calle / Avenida / Manzana</span><div class="val">${val(exp.domicilio.calleAvenida || emp.address)}</div></td>
        <td style="width:28%"><span class="lbl">Casa / Edificio / Quinta</span><div class="val">${val(exp.domicilio.casaEdificio)}</div></td>
        <td style="width:18%"><span class="lbl">Piso / Nivel</span><div class="val">${val(exp.domicilio.pisoNivel)}</div></td>
        <td style="width:20%"><span class="lbl">N° Casa / Apto / Local</span><div class="val">${val(exp.domicilio.numeroInmueble)}</div></td>
      </tr>
      <tr>
        <td colspan="2"><span class="lbl">Punto de Referencia</span><div class="val">${val(exp.domicilio.puntoReferencia)}</div></td>
        <td><span class="lbl">Estado / Ciudad</span><div class="val">${blanco ? '&nbsp;' : esc([exp.domicilio.estado || emp.state, exp.domicilio.ciudad || emp.city].filter(Boolean).join(' · ') || '—')}</div></td>
        <td><span class="lbl">Municipio / Parroquia</span><div class="val">${blanco ? '&nbsp;' : esc([exp.domicilio.municipio, exp.domicilio.parroquia].filter(Boolean).join(' · ') || '—')}</div></td>
      </tr>
      <tr>
        <td><span class="lbl">Condición del Inmueble</span><div class="val">${val(condVivLbl)}</div></td>
        <td><span class="lbl">Tipo de Vivienda</span><div class="val">${val(tipoVivLbl)}</div></td>
        <td><span class="lbl">Tiempo Viviendo Allí</span><div class="val">${val(exp.domicilio.tiempoResidencia)}</div></td>
        <td><span class="lbl">Región / Zona Postal</span><div class="val">${blanco ? '&nbsp;' : esc([exp.domicilio.region, exp.domicilio.zonaPostal].filter(Boolean).join(' · ') || '—')}</div></td>
      </tr>
    </table>

    <div class="sec-hdr">3. Nivel Académico, Experiencia Previa y Salud</div>
    <table class="grid">
      <tr>
        <td style="width:35%"><span class="lbl">Grado de Instrucción</span><div class="val">${val(gradoLbl)}</div></td>
        <td style="width:65%" colspan="3"><span class="lbl">Título Obtenido</span><div class="val">${val(exp.tituloObtenido)}</div></td>
      </tr>
      <tr>
        <td><span class="lbl">Última Empresa donde Trabajó</span><div class="val">${val(exp.ultimoTrabajo.empresa)}</div></td>
        <td><span class="lbl">Último Cargo</span><div class="val">${val(exp.ultimoTrabajo.cargo)}</div></td>
        <td><span class="lbl">Tiempo que Duró</span><div class="val">${val(exp.ultimoTrabajo.duracion)}</div></td>
        <td><span class="lbl">Último Sueldo</span><div class="val">${blanco ? '&nbsp;' : exp.ultimoTrabajo.sueldo != null ? `${exp.ultimoTrabajo.moneda === 'Bs' ? 'Bs ' : '$'}${exp.ultimoTrabajo.sueldo.toFixed(2)}` : '—'}</div></td>
      </tr>
      <tr>
        <td colspan="2"><span class="lbl">¿Padece alguna alergia? (Indicar cuál)</span><div class="val">${blanco ? '☐ No &nbsp;&nbsp; ☐ Sí: _________________________' : esc(textoCondicionSalud(exp.salud.tieneAlergias, exp.salud.alergiasDetalle))}</div></td>
        <td colspan="2"><span class="lbl">¿Padece alguna enfermedad? (Indicar cuál)</span><div class="val">${blanco ? '☐ No &nbsp;&nbsp; ☐ Sí: _________________________' : esc(textoCondicionSalud(exp.salud.tieneEnfermedad, exp.salud.enfermedadDetalle))}</div></td>
      </tr>
    </table>

    <div class="sec-hdr">4. Contacto de Emergencia</div>
    <table class="grid">
      <tr>
        <td style="width:45%"><span class="lbl">Nombre y Apellido</span><div class="val">${val(c1?.nombre)}</div></td>
        <td style="width:27%"><span class="lbl">Parentesco</span><div class="val">${val(c1?.parentesco)}</div></td>
        <td style="width:28%"><span class="lbl">Teléfono de Contacto</span><div class="val">${val(c1?.telefono)}</div></td>
      </tr>
    </table>

    <div class="sec-hdr">5. Carga Familiar / Hijos</div>
    <table class="grid">
      <thead>
        <tr>
          <th style="width:34%">Nombre y Apellido</th>
          <th style="width:18%">Parentesco</th>
          <th style="width:14%" class="c">Edad / Nac.</th>
          <th style="width:14%" class="c">Cédula</th>
          <th style="width:20%">Observación</th>
        </tr>
      </thead>
      <tbody>${filasFamilia}</tbody>
    </table>

    <div class="sign-row">
      <div class="firma-col">
        <div class="linea"></div>
        <div class="f-lbl">Firma del Trabajador</div>
        <div class="f-sub">Declaro que los datos suministrados son verdaderos</div>
      </div>
      <div class="firma-col">
        <div class="linea"></div>
        <div class="f-lbl">Revisado por Administración / RRHH</div>
        <div class="f-sub">${esc(mb.nombre)}</div>
      </div>
      <div class="huella">HUELLA</div>
    </div>

    ${checklistHtml}
  </body></html>`;
}
