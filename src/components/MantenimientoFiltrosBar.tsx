import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { Card } from './ui';
import {
  FILTROS_MANTENIMIENTO_VACIOS,
  buscarOpcionesFiltro,
  contarFiltrosActivosMantenimiento,
  obtenerChipsFiltrosActivos,
  toggleValorFiltro,
  type CatalogoOpcionesMantenimiento,
  type ChipFiltroActivo,
  type FiltrosMantenimientoFlota,
  type OpcionFiltroFlota,
  type OperatividadFiltro,
} from '../lib/mantenimientoFiltros';
import { radius, spacing } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface SeccionOpcionesWrapProps {
  titulo: string;
  opciones: OpcionFiltroFlota[];
  seleccionados: string[];
  onToggle: (key: string) => void;
  onClearDimension: () => void;
  etiquetaTodos?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onChangeSearch?: (q: string) => void;
  initialLimit?: number;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

function SeccionOpcionesWrap({
  titulo,
  opciones,
  seleccionados,
  onToggle,
  onClearDimension,
  etiquetaTodos = 'Todas',
  searchable = false,
  searchPlaceholder = '🔎 Buscar…',
  searchValue = '',
  onChangeSearch,
  initialLimit = 14,
  expanded = false,
  onToggleExpand,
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

  return (
    <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
          {titulo}
          {seleccionados.length > 0 ? (
            <Text style={{ color: colors.brand, fontWeight: '900' }}>{` · ${seleccionados.length} seleccionada(s)`}</Text>
          ) : null}
        </Text>
        {seleccionados.length > 0 ? (
          <TouchableOpacity onPress={onClearDimension} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
            <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '800' }}>✕ Limpiar</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {searchable && onChangeSearch ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 6 }}>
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
              paddingVertical: 6,
              color: colors.text,
              fontSize: 12,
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
                paddingVertical: 6,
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
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: todoActivo ? colors.brand : colors.border,
              backgroundColor: todoActivo ? colors.brand : colors.surfaceAlt,
            }}
          >
            <Text style={{ color: todoActivo ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
              {etiquetaTodos}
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
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? colors.brand : colors.border,
                backgroundColor: on ? colors.brand : colors.surface,
              }}
            >
              <Text style={{ color: on ? colors.brandContrast : (op.esSinDato ? colors.muted : colors.text), fontWeight: on ? '800' : '700', fontSize: 11.5 }}>
                {`${op.label} (${op.count})`}
              </Text>
            </TouchableOpacity>
          );
        })}

        {requiereColapso && onToggleExpand ? (
          <TouchableOpacity
            onPress={onToggleExpand}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.brand,
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
              {expanded ? '▴ Ver menos' : `▾ Ver todos (${filtradas.length})`}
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
  const [abierto, setAbierto] = useState(false);

  // Buscadores internos para dimensiones con muchas opciones (Encargado, Inspector, Modelo/Tipo, Zona)
  const [qEncargado, setQEncargado] = useState('');
  const [qInspector, setQInspector] = useState('');
  const [qTipo, setQTipo] = useState('');
  const [qSector, setQSector] = useState('');

  // Expansores «Ver todos / Ver menos»
  const [expEmpresas, setExpEmpresas] = useState(false);
  const [expEncargados, setExpEncargados] = useState(false);
  const [expInspectores, setExpInspectores] = useState(false);
  const [expTipos, setExpTipos] = useState(false);
  const [expSectores, setExpSectores] = useState(false);

  const activosCount = contarFiltrosActivosMantenimiento(filtros);
  const chipsActivos = useMemo(() => obtenerChipsFiltrosActivos(filtros, catalogo), [filtros, catalogo]);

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

  return (
    <View style={{ marginBottom: spacing.sm }}>
      {/* Botón principal para abrir/cerrar filtros de flota */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setAbierto((v) => !v)}
          style={{
            flex: 1,
            minWidth: 240,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: activosCount > 0 ? colors.brand : colors.surface,
            borderWidth: 1.5,
            borderColor: activosCount > 0 ? colors.brand : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            gap: spacing.xs,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: activosCount > 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 13 }}>
              {`🎛️ Filtrar por empresa, categoría, encargado…${activosCount > 0 ? ` (${activosCount})` : ''}`}
            </Text>
            <Text style={{ color: activosCount > 0 ? colors.brandContrast : colors.muted, opacity: activosCount > 0 ? 0.9 : 1, fontSize: 11 }}>
              {activosCount > 0
                ? `Mostrando ${maquinasFiltradas} de ${totalMaquinas} máquinas activas`
                : 'Empresa · Categoría · Encargado · Inspector · Modelo · Zona · Estado'}
            </Text>
          </View>
          <Text style={{ color: activosCount > 0 ? colors.brandContrast : colors.text, fontWeight: '900', fontSize: 14 }}>
            {abierto ? '▴ Cerrar' : '▾ Filtrar'}
          </Text>
        </TouchableOpacity>

        {activosCount > 0 ? (
          <TouchableOpacity
            onPress={limpiarTodo}
            style={{
              backgroundColor: colors.dangerSoftBg,
              borderWidth: 1,
              borderColor: colors.danger,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Quitar filtros</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Resumen de pastillas activas siempre visible (incluso con el panel cerrado) */}
      {chipsActivos.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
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

      {/* Panel desplegable con TODAS las opciones en filas envolventes (flexWrap) para PC y teléfono */}
      {abierto ? (
        <Card style={{ marginTop: spacing.xs, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5 }}>
              🎛️ Filtros combinables de maquinaria
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>
              {`Resultado: ${maquinasFiltradas} de ${totalMaquinas} máquinas`}
            </Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
            Puedes marcar una o varias opciones en cada grupo. Toca una opción activa para desmarcarla.
          </Text>

          {/* 1. Empresa */}
          <SeccionOpcionesWrap
            titulo="🏢 Empresa"
            opciones={catalogo.empresas}
            seleccionados={filtros.empresas}
            onToggle={(key) => onChange({ ...filtros, empresas: toggleValorFiltro(filtros.empresas, key) })}
            onClearDimension={() => onChange({ ...filtros, empresas: [] })}
            etiquetaTodos="Todas las empresas"
            initialLimit={16}
            expanded={expEmpresas}
            onToggleExpand={() => setExpEmpresas((v) => !v)}
          />

          {/* 2. Categoría de maquinaria (clasificacion) */}
          <SeccionOpcionesWrap
            titulo="🗂️ Categoría de maquinaria"
            opciones={catalogo.categorias}
            seleccionados={filtros.categorias}
            onToggle={(key) => onChange({ ...filtros, categorias: toggleValorFiltro(filtros.categorias, key) })}
            onClearDimension={() => onChange({ ...filtros, categorias: [] })}
            etiquetaTodos="Todas las categorías"
            initialLimit={12}
          />

          {/* 3. Encargado */}
          <SeccionOpcionesWrap
            titulo="👤 Encargado"
            opciones={catalogo.encargados}
            seleccionados={filtros.encargados}
            onToggle={(key) => onChange({ ...filtros, encargados: toggleValorFiltro(filtros.encargados, key) })}
            onClearDimension={() => onChange({ ...filtros, encargados: [] })}
            etiquetaTodos="Todos los encargados"
            searchable={catalogo.encargados.length > 8}
            searchPlaceholder="🔎 Buscar encargado (ej. Alberto, Cheli, Mayker…)"
            searchValue={qEncargado}
            onChangeSearch={setQEncargado}
            initialLimit={14}
            expanded={expEncargados}
            onToggleExpand={() => setExpEncargados((v) => !v)}
          />

          {/* 4. Inspector asignado */}
          <SeccionOpcionesWrap
            titulo="👮 Inspector asignado (☀️ Día / 🌙 Noche)"
            opciones={catalogo.inspectores}
            seleccionados={filtros.inspectores}
            onToggle={(key) => onChange({ ...filtros, inspectores: toggleValorFiltro(filtros.inspectores, key) })}
            onClearDimension={() => onChange({ ...filtros, inspectores: [] })}
            etiquetaTodos="Todos los inspectores"
            searchable={catalogo.inspectores.length > 10}
            searchPlaceholder="🔎 Buscar inspector…"
            searchValue={qInspector}
            onChangeSearch={setQInspector}
            initialLimit={12}
            expanded={expInspectores}
            onToggleExpand={() => setExpInspectores((v) => !v)}
          />

          {/* 5. Modelo / Tipo de equipo */}
          <SeccionOpcionesWrap
            titulo="🏷️ Modelo / Tipo de maquinaria"
            opciones={catalogo.tipos}
            seleccionados={filtros.tipos}
            onToggle={(key) => onChange({ ...filtros, tipos: toggleValorFiltro(filtros.tipos, key) })}
            onClearDimension={() => onChange({ ...filtros, tipos: [] })}
            etiquetaTodos="Todos los modelos"
            searchable={catalogo.tipos.length > 8}
            searchPlaceholder="🔎 Buscar modelo o tipo (ej. Excavadora, Volteo, Payloader…)"
            searchValue={qTipo}
            onChangeSearch={setQTipo}
            initialLimit={12}
            expanded={expTipos}
            onToggleExpand={() => setExpTipos((v) => !v)}
          />

          {/* 6. Sector / Zona */}
          <SeccionOpcionesWrap
            titulo="📍 Sector / Zona"
            opciones={catalogo.sectores}
            seleccionados={filtros.sectores}
            onToggle={(key) => onChange({ ...filtros, sectores: toggleValorFiltro(filtros.sectores, key) })}
            onClearDimension={() => onChange({ ...filtros, sectores: [] })}
            etiquetaTodos="Todas las zonas"
            searchable={catalogo.sectores.length > 10}
            searchPlaceholder="🔎 Buscar sector o zona…"
            searchValue={qSector}
            onChangeSearch={setQSector}
            initialLimit={12}
            expanded={expSectores}
            onToggleExpand={() => setExpSectores((v) => !v)}
          />

          {/* 7. Estado operativo */}
          <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5, marginBottom: 6 }}>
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
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Card>
      ) : null}
    </View>
  );
}
