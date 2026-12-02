import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { Card } from './ui';
import {
  FILTROS_MANTENIMIENTO_VACIOS,
  buscarOpcionesFiltro,
  contarFiltrosActivosMantenimiento,
  obtenerChipsFiltrosActivos,
  resumenBotonDimension,
  seleccionarMultiplesFiltro,
  toggleValorFiltro,
  type CatalogoOpcionesMantenimiento,
  type ChipFiltroActivo,
  type FiltrosMantenimientoFlota,
  type OpcionFiltroFlota,
  type OperatividadFiltro,
} from '../lib/mantenimientoFiltros';
import { radius, spacing } from '../theme';
import { useTheme } from '../theme/ThemeContext';

type PanelAbierto =
  | null
  | 'empresas'
  | 'encargados'
  | 'categorias'
  | 'inspectores'
  | 'tipos'
  | 'sectores'
  | 'operatividad'
  | 'todos';

interface SeccionOpcionesWrapProps {
  titulo: string;
  opciones: OpcionFiltroFlota[];
  seleccionados: string[];
  onToggle: (key: string) => void;
  onSelectMany: (keys: string[]) => void;
  onClearDimension: () => void;
  etiquetaTodos?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onChangeSearch?: (q: string) => void;
  initialLimit?: number;
  expanded?: boolean;
  onToggleExpand?: () => void;
  sinBordeSuperior?: boolean;
}

function SeccionOpcionesWrap({
  titulo,
  opciones,
  seleccionados,
  onToggle,
  onSelectMany,
  onClearDimension,
  etiquetaTodos = 'Todas',
  searchable = false,
  searchPlaceholder = '🔎 Buscar…',
  searchValue = '',
  onChangeSearch,
  initialLimit = 18,
  expanded = false,
  onToggleExpand,
  sinBordeSuperior = false,
}: SeccionOpcionesWrapProps) {
  const { colors } = useTheme();

  const filtradas = useMemo(
    () => (searchable ? buscarOpcionesFiltro(opciones, searchValue) : opciones),
    [opciones, searchable, searchValue],
  );

  const hayBusqueda = searchable && searchValue.trim().length > 0;
  const requiereColapso = !hayBusqueda && filtradas.length > initialLimit && !!onToggleExpand;

  const visibles = useMemo(() => {
    if (!requiereColapso || expanded) return filtradas;
    const base = filtradas.slice(0, initialLimit);
    const visiblesSet = new Set(base.map((o) => o.key));
    const extrasSeleccionados = filtradas.filter((o) => seleccionados.includes(o.key) && !visiblesSet.has(o.key));
    return [...extrasSeleccionados, ...base];
  }, [filtradas, requiereColapso, expanded, initialLimit, seleccionados]);

  if (opciones.length === 0) return null;

  const todoActivo = seleccionados.length === 0;
  const todasVisiblesMarcadas = filtradas.length > 0 && filtradas.every((o) => seleccionados.includes(o.key));

  return (
    <View
      style={
        sinBordeSuperior
          ? undefined
          : { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }
      }
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
        <View style={{ flex: 1, minWidth: 180 }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
            {titulo}
            {seleccionados.length > 0 ? (
              <Text style={{ color: colors.brandText, fontWeight: '900' }}>{` · ${seleccionados.length} marcada(s)`}</Text>
            ) : null}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>
            Marca una o varias casillas (puedes combinar varias opciones a la vez).
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {filtradas.length > 1 && !todasVisiblesMarcadas ? (
            <TouchableOpacity
              onPress={() => onSelectMany(filtradas.map((o) => o.key))}
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                {hayBusqueda ? `☑ Marcar encontradas (${filtradas.length})` : '☑ Marcar todas'}
              </Text>
            </TouchableOpacity>
          ) : null}
          {seleccionados.length > 0 ? (
            <TouchableOpacity
              onPress={onClearDimension}
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: colors.dangerSoftBg,
                borderWidth: 1,
                borderColor: colors.danger,
              }}
            >
              <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '800' }}>✕ Limpiar</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {searchable && onChangeSearch ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 8 }}>
          <TextInput
            value={searchValue}
            onChangeText={onChangeSearch}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.muted}
            style={{
              flex: 1,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              paddingHorizontal: spacing.sm,
              paddingVertical: 7,
              color: colors.text,
              fontSize: 12.5,
            }}
          />
          {searchValue.trim().length > 0 ? (
            <TouchableOpacity
              onPress={() => onChangeSearch('')}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: 7,
              }}
            >
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {!hayBusqueda ? (
          <TouchableOpacity
            onPress={onClearDimension}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 7,
              borderRadius: radius.pill,
              borderWidth: 1.5,
              borderColor: todoActivo ? colors.brand : colors.border,
              backgroundColor: todoActivo ? colors.brand : colors.surfaceAlt,
            }}
          >
            <Text style={{ color: todoActivo ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
              {todoActivo ? `✓ ${etiquetaTodos}` : etiquetaTodos}
            </Text>
          </TouchableOpacity>
        ) : null}

        {visibles.map((op) => {
          const on = seleccionados.includes(op.key);
          return (
            <TouchableOpacity
              key={op.key}
              onPress={() => onToggle(op.key)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: on ? colors.brand : colors.border,
                backgroundColor: on ? colors.brand : colors.surface,
              }}
            >
              <Text
                style={{
                  color: on ? colors.brandContrast : op.esSinDato ? colors.muted : colors.text,
                  fontWeight: on ? '800' : '700',
                  fontSize: 12,
                }}
              >
                {`${on ? '☑' : '☐'} ${op.label} (${op.count})`}
              </Text>
            </TouchableOpacity>
          );
        })}

        {requiereColapso && onToggleExpand ? (
          <TouchableOpacity
            onPress={onToggleExpand}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 7,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.brand,
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
              {expanded ? '▴ Ver menos' : `▾ Ver todas (${filtradas.length})`}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {hayBusqueda && visibles.length === 0 ? (
        <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>
          Sin coincidencias para «{searchValue.trim()}».
        </Text>
      ) : null}
    </View>
  );
}

export interface MantenimientoFiltrosBarProps {
  filtros: FiltrosMantenimientoFlota;
  onChange: (next: FiltrosMantenimientoFlota) => void;
  catalogo: CatalogoOpcionesMantenimiento;
  totalMaquinas: number;
  maquinasFiltradas: number;
}

export function MantenimientoFiltrosBar({
  filtros,
  onChange,
  catalogo,
  totalMaquinas,
  maquinasFiltradas,
}: MantenimientoFiltrosBarProps) {
  const { colors } = useTheme();
  const [panel, setPanel] = useState<PanelAbierto>(null);

  // Buscadores internos para encontrar rápido empresas, encargados, categorías, inspectores, modelos o zonas
  const [qEmpresa, setQEmpresa] = useState('');
  const [qCategoria, setQCategoria] = useState('');
  const [qEncargado, setQEncargado] = useState('');
  const [qInspector, setQInspector] = useState('');
  const [qTipo, setQTipo] = useState('');
  const [qSector, setQSector] = useState('');

  // Expansores «Ver todas / Ver menos»
  const [expEmpresas, setExpEmpresas] = useState(false);
  const [expCategorias, setExpCategorias] = useState(false);
  const [expEncargados, setExpEncargados] = useState(false);
  const [expInspectores, setExpInspectores] = useState(false);
  const [expTipos, setExpTipos] = useState(false);
  const [expSectores, setExpSectores] = useState(false);

  const activosCount = contarFiltrosActivosMantenimiento(filtros);
  const chipsActivos = useMemo(() => obtenerChipsFiltrosActivos(filtros, catalogo), [filtros, catalogo]);

  const alternarPanel = (destino: Exclude<PanelAbierto, null>) => {
    setPanel((actual) => (actual === destino ? null : destino));
  };

  const quitarChip = (chip: ChipFiltroActivo) => {
    if (chip.dimension === 'operatividad') {
      onChange({ ...filtros, operatividad: 'all' });
      return;
    }
    onChange({
      ...filtros,
      [chip.dimension]: filtros[chip.dimension].filter((k) => k !== chip.key),
    });
  };

  const limpiarTodo = () => {
    onChange(FILTROS_MANTENIMIENTO_VACIOS);
  };

  const setOperatividad = (op: OperatividadFiltro) => {
    onChange({ ...filtros, operatividad: op });
  };

  const etiquetaOperatividad =
    filtros.operatividad === 'operativa'
      ? 'Solo operativas'
      : filtros.operatividad === 'no_operativa'
      ? 'Solo no operativas'
      : 'Todas';

  const botonesSelector: {
    id: Exclude<PanelAbierto, null | 'todos'>;
    icono: string;
    titulo: string;
    resumen: string;
    tieneSeleccion: boolean;
  }[] = [
    {
      id: 'empresas',
      icono: '🏢',
      titulo: 'Empresa',
      resumen: resumenBotonDimension(filtros.empresas, catalogo.empresas, { genero: 'F' }),
      tieneSeleccion: filtros.empresas.length > 0,
    },
    {
      id: 'encargados',
      icono: '👤',
      titulo: 'Encargado',
      resumen: resumenBotonDimension(filtros.encargados, catalogo.encargados, { genero: 'M' }),
      tieneSeleccion: filtros.encargados.length > 0,
    },
    {
      id: 'categorias',
      icono: '🗂️',
      titulo: 'Categoría maquinaria',
      resumen: resumenBotonDimension(filtros.categorias, catalogo.categorias, { genero: 'F' }),
      tieneSeleccion: filtros.categorias.length > 0,
    },
    {
      id: 'inspectores',
      icono: '👮',
      titulo: 'Inspector',
      resumen: resumenBotonDimension(filtros.inspectores, catalogo.inspectores, { genero: 'M' }),
      tieneSeleccion: filtros.inspectores.length > 0,
    },
    {
      id: 'tipos',
      icono: '🏷️',
      titulo: 'Modelo / Tipo',
      resumen: resumenBotonDimension(filtros.tipos, catalogo.tipos, { genero: 'M' }),
      tieneSeleccion: filtros.tipos.length > 0,
    },
    {
      id: 'sectores',
      icono: '📍',
      titulo: 'Zona / Sector',
      resumen: resumenBotonDimension(filtros.sectores, catalogo.sectores, { genero: 'F' }),
      tieneSeleccion: filtros.sectores.length > 0,
    },
    {
      id: 'operatividad',
      icono: '⚙️',
      titulo: 'Estado',
      resumen: etiquetaOperatividad,
      tieneSeleccion: filtros.operatividad !== 'all',
    },
  ];

  const verTodos = panel === 'todos';

  return (
    <View style={{ marginBottom: spacing.sm }}>
      {/* Cabecera corta + selectores individuales visibles a primera vista (PC y teléfono) */}
      <View
        style={{
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: activosCount > 0 ? colors.brand : colors.border,
          borderRadius: radius.md,
          padding: spacing.sm,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
            🎛️ Filtrar maquinaria (puedes elegir una o varias opciones):
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={{ color: activosCount > 0 ? colors.brandText : colors.muted, fontSize: 11.5, fontWeight: '800' }}>
              {activosCount > 0
                ? `Mostrando ${maquinasFiltradas} de ${totalMaquinas} máquinas`
                : `${totalMaquinas} máquinas activas`}
            </Text>
            <TouchableOpacity
              onPress={() => alternarPanel('todos')}
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: radius.pill,
                backgroundColor: verTodos ? colors.brand : colors.surfaceAlt,
                borderWidth: 1,
                borderColor: verTodos ? colors.brand : colors.border,
              }}
            >
              <Text style={{ color: verTodos ? colors.brandContrast : colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                {verTodos ? '▴ Cerrar panel completo' : '▾ Ver todos juntos'}
              </Text>
            </TouchableOpacity>
            {activosCount > 0 ? (
              <TouchableOpacity
                onPress={limpiarTodo}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.dangerSoftBg,
                  borderWidth: 1,
                  borderColor: colors.danger,
                }}
              >
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>
                  ✕ Quitar filtros ({activosCount})
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Botones seleccionables individuales siempre a la vista */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {botonesSelector.map((b) => {
            const abierto = panel === b.id || verTodos;
            const resaltado = b.tieneSeleccion || panel === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                activeOpacity={0.8}
                onPress={() => alternarPanel(b.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 11,
                  paddingVertical: 7,
                  borderRadius: radius.md,
                  borderWidth: 1.5,
                  borderColor: resaltado ? colors.brand : colors.border,
                  backgroundColor: b.tieneSeleccion
                    ? colors.brand
                    : panel === b.id
                    ? colors.surfaceAlt
                    : colors.surfaceAlt,
                }}
              >
                <Text
                  style={{
                    color: b.tieneSeleccion ? colors.brandContrast : colors.text,
                    fontWeight: '800',
                    fontSize: 12,
                  }}
                  numberOfLines={1}
                >
                  {`${b.icono} ${b.titulo}: `}
                  <Text
                    style={{
                      fontWeight: '900',
                      color: b.tieneSeleccion ? colors.brandContrast : colors.brandText,
                    }}
                  >
                    {b.resumen}
                  </Text>
                  {` ${abierto ? '▴' : '▾'}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Resumen de pastillas activas siempre visible para desmarcar con un clic */}
        {chipsActivos.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
            {chipsActivos.map((chip) => (
              <TouchableOpacity
                key={`${chip.dimension}:${chip.key}`}
                onPress={() => quitarChip(chip)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.brand,
                  borderRadius: radius.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                  {`${chip.prefijo}: `}
                  <Text style={{ fontWeight: '900', color: colors.brandText }}>{chip.label}</Text>
                  {'  ✕'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>

      {/* Panel desplegable del selector elegido (o de todos juntos) */}
      {panel !== null ? (
        <Card style={{ marginTop: spacing.xs, borderWidth: 1, borderColor: colors.brand }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: verTodos ? 2 : 6 }}>
            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12.5 }}>
              {`Resultado actual: ${maquinasFiltradas} de ${totalMaquinas} máquinas`}
            </Text>
            <TouchableOpacity onPress={() => setPanel(null)} style={{ paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>▴ Listo / Cerrar</Text>
            </TouchableOpacity>
          </View>

          {/* 1. Empresa */}
          {(verTodos || panel === 'empresas') ? (
            <SeccionOpcionesWrap
              titulo="🏢 Empresa"
              opciones={catalogo.empresas}
              seleccionados={filtros.empresas}
              onToggle={(key) => onChange({ ...filtros, empresas: toggleValorFiltro(filtros.empresas, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, empresas: seleccionarMultiplesFiltro(filtros.empresas, keys) })}
              onClearDimension={() => onChange({ ...filtros, empresas: [] })}
              etiquetaTodos="Todas las empresas"
              searchable={catalogo.empresas.length > 5}
              searchPlaceholder="🔎 Buscar empresa (ej. Golden Touch, Carbozulia…)"
              searchValue={qEmpresa}
              onChangeSearch={setQEmpresa}
              initialLimit={20}
              expanded={expEmpresas}
              onToggleExpand={() => setExpEmpresas((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 2. Encargado */}
          {(verTodos || panel === 'encargados') ? (
            <SeccionOpcionesWrap
              titulo="👤 Encargado"
              opciones={catalogo.encargados}
              seleccionados={filtros.encargados}
              onToggle={(key) => onChange({ ...filtros, encargados: toggleValorFiltro(filtros.encargados, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, encargados: seleccionarMultiplesFiltro(filtros.encargados, keys) })}
              onClearDimension={() => onChange({ ...filtros, encargados: [] })}
              etiquetaTodos="Todos los encargados"
              searchable={catalogo.encargados.length > 4}
              searchPlaceholder="🔎 Buscar encargado (ej. Alberto, Cheli, Mayker…)"
              searchValue={qEncargado}
              onChangeSearch={setQEncargado}
              initialLimit={20}
              expanded={expEncargados}
              onToggleExpand={() => setExpEncargados((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 3. Categoría de maquinaria (clasificacion) */}
          {(verTodos || panel === 'categorias') ? (
            <SeccionOpcionesWrap
              titulo="🗂️ Categoría de maquinaria"
              opciones={catalogo.categorias}
              seleccionados={filtros.categorias}
              onToggle={(key) => onChange({ ...filtros, categorias: toggleValorFiltro(filtros.categorias, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, categorias: seleccionarMultiplesFiltro(filtros.categorias, keys) })}
              onClearDimension={() => onChange({ ...filtros, categorias: [] })}
              etiquetaTodos="Todas las categorías"
              searchable={catalogo.categorias.length > 5}
              searchPlaceholder="🔎 Buscar categoría de maquinaria…"
              searchValue={qCategoria}
              onChangeSearch={setQCategoria}
              initialLimit={20}
              expanded={expCategorias}
              onToggleExpand={() => setExpCategorias((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 4. Inspector asignado */}
          {(verTodos || panel === 'inspectores') ? (
            <SeccionOpcionesWrap
              titulo="👮 Inspector asignado (☀️ Día / 🌙 Noche)"
              opciones={catalogo.inspectores}
              seleccionados={filtros.inspectores}
              onToggle={(key) => onChange({ ...filtros, inspectores: toggleValorFiltro(filtros.inspectores, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, inspectores: seleccionarMultiplesFiltro(filtros.inspectores, keys) })}
              onClearDimension={() => onChange({ ...filtros, inspectores: [] })}
              etiquetaTodos="Todos los inspectores"
              searchable={catalogo.inspectores.length > 5}
              searchPlaceholder="🔎 Buscar inspector…"
              searchValue={qInspector}
              onChangeSearch={setQInspector}
              initialLimit={18}
              expanded={expInspectores}
              onToggleExpand={() => setExpInspectores((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 5. Modelo / Tipo de equipo */}
          {(verTodos || panel === 'tipos') ? (
            <SeccionOpcionesWrap
              titulo="🏷️ Modelo / Tipo de maquinaria"
              opciones={catalogo.tipos}
              seleccionados={filtros.tipos}
              onToggle={(key) => onChange({ ...filtros, tipos: toggleValorFiltro(filtros.tipos, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, tipos: seleccionarMultiplesFiltro(filtros.tipos, keys) })}
              onClearDimension={() => onChange({ ...filtros, tipos: [] })}
              etiquetaTodos="Todos los modelos"
              searchable={catalogo.tipos.length > 5}
              searchPlaceholder="🔎 Buscar modelo o tipo (ej. Excavadora, Volteo, Payloader…)"
              searchValue={qTipo}
              onChangeSearch={setQTipo}
              initialLimit={18}
              expanded={expTipos}
              onToggleExpand={() => setExpTipos((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 6. Sector / Zona */}
          {(verTodos || panel === 'sectores') ? (
            <SeccionOpcionesWrap
              titulo="📍 Sector / Zona"
              opciones={catalogo.sectores}
              seleccionados={filtros.sectores}
              onToggle={(key) => onChange({ ...filtros, sectores: toggleValorFiltro(filtros.sectores, key) })}
              onSelectMany={(keys) => onChange({ ...filtros, sectores: seleccionarMultiplesFiltro(filtros.sectores, keys) })}
              onClearDimension={() => onChange({ ...filtros, sectores: [] })}
              etiquetaTodos="Todas las zonas"
              searchable={catalogo.sectores.length > 5}
              searchPlaceholder="🔎 Buscar sector o zona…"
              searchValue={qSector}
              onChangeSearch={setQSector}
              initialLimit={18}
              expanded={expSectores}
              onToggleExpand={() => setExpSectores((v) => !v)}
              sinBordeSuperior={!verTodos}
            />
          ) : null}

          {/* 7. Estado operativo */}
          {(verTodos || panel === 'operatividad') ? (
            <View
              style={
                verTodos
                  ? { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }
                  : undefined
              }
            >
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: 6 }}>
                ⚙️ Estado operativo en campo
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {([
                  ['all', 'Todas'],
                  ['operativa', '🟢 Solo operativas'],
                  ['no_operativa', '🔴 Solo no operativas'],
                ] as [OperatividadFiltro, string][]).map(([val, lbl]) => {
                  const on = filtros.operatividad === val;
                  return (
                    <TouchableOpacity
                      key={val}
                      onPress={() => setOperatividad(val)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: radius.pill,
                        borderWidth: 1.5,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.brand : colors.surface,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                        {on ? `✓ ${lbl}` : lbl}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}
