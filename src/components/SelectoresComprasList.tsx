import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import {
  ContraparteItem,
  OrdenCompraMin,
  RequerimientoMin,
  filtrarAreasAutocompletar,
  filtrarContrapartesLista,
  prepararOrdenesVinculables,
} from '../lib/selectoresCompras';

// ============================================================================
// 1. SELECTOR DE ÁREA / DEPARTAMENTO CON AUTOCOMPLETADO Y CREACIÓN AL INSTANTE
// ============================================================================
export function AreaDepartmentPicker({
  value,
  onChange,
  areas,
  placeholder = 'Ej: CDT, TALLER MECÁNICO, PLANTA, ADMINISTRACIÓN…',
  allowClear = false,
  clearLabel = '— Sin área específica',
}: {
  value: string;
  onChange: (v: string) => void;
  areas: readonly string[];
  placeholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const { opciones, nuevaPropuesta } = useMemo(
    () => filtrarAreasAutocompletar(areas, value),
    [areas, value]
  );

  const seleccionar = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: open ? colors.brand : colors.border,
          borderRadius: radius.md,
          paddingRight: 6,
        }}
      >
        <TextInput
          value={value}
          onFocus={() => setOpen(true)}
          onChangeText={(t) => {
            onChange(t.toUpperCase());
            if (!open) setOpen(true);
          }}
          autoCapitalize="characters"
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={{
            flex: 1,
            paddingHorizontal: spacing.sm,
            paddingVertical: spacing.sm,
            color: colors.text,
            fontSize: 14,
          }}
        />
        {value.trim().length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              onChange('');
              setOpen(true);
            }}
            style={{ paddingHorizontal: 8, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 13 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          onPress={() => setOpen((o) => !o)}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
            {open ? '▲ Cerrar' : `▼ Opciones (${areas.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      {open ? (
        <View
          style={{
            marginTop: 4,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            style={{ maxHeight: 220 }}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {allowClear ? (
              <TouchableOpacity
                onPress={() => seleccionar('')}
                style={{
                  paddingVertical: 9,
                  paddingHorizontal: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  backgroundColor: !value.trim() ? colors.brand : 'transparent',
                }}
              >
                <Text
                  style={{
                    color: !value.trim() ? colors.brandContrast : colors.muted,
                    fontSize: 13,
                    fontWeight: '700',
                    fontStyle: 'italic',
                  }}
                >
                  {clearLabel}
                </Text>
              </TouchableOpacity>
            ) : null}

            {nuevaPropuesta ? (
              <TouchableOpacity
                onPress={() => seleccionar(nuevaPropuesta)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800' }}>
                  ➕ Usar / crear nueva área: «{nuevaPropuesta}»
                </Text>
              </TouchableOpacity>
            ) : null}

            {opciones.map((area) => {
              const activa = value.trim().toUpperCase() === area.toUpperCase();
              return (
                <TouchableOpacity
                  key={area}
                  onPress={() => seleccionar(area)}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: spacing.md,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    backgroundColor: activa ? colors.brand : 'transparent',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      color: activa ? colors.brandContrast : colors.text,
                      fontSize: 13,
                      fontWeight: activa ? '800' : '600',
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    🏢 {area}
                  </Text>
                  {activa ? (
                    <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>✓</Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}

            {opciones.length === 0 && !nuevaPropuesta ? (
              <Text style={{ color: colors.muted, fontSize: 12.5, padding: spacing.md }}>
                Escribe el nombre del área o departamento para usarlo.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>
          Escribe para filtrar (ej. CDT, TALLER) o toca «▼ Opciones» para elegir de la lista o crear una nueva.
        </Text>
      )}
    </View>
  );
}

// ============================================================================
// 2. SELECTOR DE PROVEEDORES / CONTRAPARTES EN FORMATO LISTA CON BUSCADOR
// ============================================================================
export function SupplierListPicker({
  items,
  value,
  onChange,
  disabled = false,
  placeholder = '🔎 Toca para buscar y seleccionar proveedor…',
  allowNone = false,
  noneLabel = '— Ninguno / Sin proveedor',
  icon = '🏭',
  emptyMessage = 'No hay proveedores registrados.',
  onCreateNew,
  creatingNew = false,
  createPlaceholder = 'Nombre del nuevo proveedor…',
}: {
  items: readonly ContraparteItem[];
  value: string | null;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
  allowNone?: boolean;
  noneLabel?: string;
  icon?: string;
  emptyMessage?: string;
  onCreateNew?: (name: string) => Promise<void> | void;
  creatingNew?: boolean;
  createPlaceholder?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [nuevoNombre, setNuevoNombre] = useState('');

  const seleccionado = useMemo(
    () => (value ? items.find((x) => x.id === value) ?? null : null),
    [items, value]
  );

  const filtrados = useMemo(
    () => filtrarContrapartesLista(items, search),
    [items, search]
  );

  const handleSelect = (id: string | null) => {
    onChange(id);
    setOpen(false);
    setSearch('');
  };

  return (
    <View>
      <TouchableOpacity
        disabled={disabled}
        activeOpacity={0.75}
        onPress={() => setOpen((o) => !o)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: colors.surface,
          borderWidth: 1.5,
          borderColor: open ? colors.brand : seleccionado ? colors.brand : colors.border,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: 11,
          opacity: disabled ? 0.65 : 1,
          gap: 8,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              color: seleccionado ? colors.text : colors.muted,
              fontWeight: seleccionado ? '800' : '600',
              fontSize: 14,
            }}
            numberOfLines={1}
          >
            {seleccionado
              ? `${icon} ${seleccionado.name}${seleccionado.rif ? ` · ${seleccionado.rif}` : ''}`
              : allowNone && !value
              ? noneLabel
              : placeholder}
          </Text>
        </View>
        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
          {disabled ? '🔒' : open ? '▲ Cerrar' : `▼ Lista (${items.length})`}
        </Text>
      </TouchableOpacity>

      {open && !disabled ? (
        <View
          style={{
            marginTop: 6,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          }}
        >
          {/* Barra de búsqueda */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
              backgroundColor: colors.surfaceAlt,
              paddingHorizontal: spacing.sm,
            }}
          >
            <Text style={{ fontSize: 14, marginRight: 6 }}>🔎</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={`Buscar entre ${items.length} por nombre o RIF…`}
              placeholderTextColor={colors.muted}
              style={{
                flex: 1,
                paddingVertical: 9,
                color: colors.text,
                fontSize: 13.5,
              }}
            />
            {search.trim().length > 0 ? (
              <TouchableOpacity onPress={() => setSearch('')} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
                <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 13 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Lista vertical con scroll propio */}
          <ScrollView
            style={{ maxHeight: 250 }}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {allowNone ? (
              <TouchableOpacity
                onPress={() => handleSelect(null)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: spacing.md,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  backgroundColor: !value ? colors.brand : 'transparent',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    color: !value ? colors.brandContrast : colors.muted,
                    fontSize: 13,
                    fontWeight: '700',
                    fontStyle: 'italic',
                  }}
                >
                  {noneLabel}
                </Text>
                {!value ? (
                  <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>✓</Text>
                ) : null}
              </TouchableOpacity>
            ) : null}

            {items.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 13, padding: spacing.md }}>{emptyMessage}</Text>
            ) : filtrados.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 13, padding: spacing.md }}>
                No se encontró ningún resultado para «{search.trim()}».
              </Text>
            ) : (
              filtrados.map((item) => {
                const activo = value === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleSelect(item.id)}
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: spacing.md,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      backgroundColor: activo ? colors.brand : 'transparent',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          color: activo ? colors.brandContrast : colors.text,
                          fontSize: 13.5,
                          fontWeight: activo ? '800' : '600',
                        }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      {item.rif ? (
                        <Text
                          style={{
                            color: activo ? 'rgba(255,255,255,0.85)' : colors.muted,
                            fontSize: 11,
                            marginTop: 1,
                          }}
                          numberOfLines={1}
                        >
                          RIF: {item.rif}
                        </Text>
                      ) : null}
                    </View>
                    {activo ? (
                      <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 14 }}>✓</Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          {/* Creación rápida opcional sin salir de la ventana */}
          {onCreateNew ? (
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                padding: spacing.xs,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                backgroundColor: colors.surfaceAlt,
              }}
            >
              <TextInput
                value={nuevoNombre}
                onChangeText={setNuevoNombre}
                autoCapitalize="characters"
                placeholder={createPlaceholder}
                placeholderTextColor={colors.muted}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 7,
                  color: colors.text,
                  fontSize: 13,
                }}
              />
              <TouchableOpacity
                disabled={creatingNew || !nuevoNombre.trim()}
                onPress={async () => {
                  const nom = nuevoNombre.trim();
                  if (!nom) return;
                  await onCreateNew(nom);
                  setNuevoNombre('');
                  setOpen(false);
                }}
                style={{
                  backgroundColor: colors.brand,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.md,
                  justifyContent: 'center',
                  opacity: creatingNew || !nuevoNombre.trim() ? 0.5 : 1,
                }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>
                  {creatingNew ? '…' : '＋ Crear'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ============================================================================
// 3. SELECTOR DESPLEGABLE COMPACTO PARA VINCULAR ORDEN / SOLICITUD EN POR PAGAR
// ============================================================================
export function OrderLinkPicker({
  orders,
  requirements,
  suppliers,
  companies,
  contraparteId,
  value,
  onChange,
}: {
  orders: readonly OrdenCompraMin[];
  requirements?: readonly RequerimientoMin[];
  suppliers?: readonly { id: string; name: string }[];
  companies?: readonly { id: string; name: string }[];
  contraparteId?: string | null;
  value: string | null;
  onChange: (orderId: string | null) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [soloDelProveedor, setSoloDelProveedor] = useState(true);

  const { todasPreparadas, filtradas, totalDeContraparte, usandoFiltroProveedor } = useMemo(
    () =>
      prepararOrdenesVinculables({
        orders,
        requirements,
        suppliers,
        companies,
        contraparteId,
        soloDelProveedor,
        query: search,
      }),
    [orders, requirements, suppliers, companies, contraparteId, soloDelProveedor, search]
  );

  const seleccionada = useMemo(
    () => (value ? todasPreparadas.find((x) => x.id === value) ?? null : null),
    [todasPreparadas, value]
  );

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setOpen((o) => !o)}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.surface,
            borderWidth: 1.5,
            borderColor: open || seleccionada ? colors.brand : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: 10,
            gap: 8,
          }}
        >
          <Text
            style={{
              color: seleccionada ? colors.text : colors.muted,
              fontWeight: seleccionada ? '800' : '600',
              fontSize: 13.5,
              flex: 1,
            }}
            numberOfLines={1}
          >
            {seleccionada
              ? `🔗 ${seleccionada.etiquetaSeleccionada}`
              : '🔗 Sin asociar a orden / solicitud (Opcional · toca para buscar)'}
          </Text>
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
            {open ? '▲ Cerrar' : `▼ Buscar (${usandoFiltroProveedor ? totalDeContraparte : orders.length})`}
          </Text>
        </TouchableOpacity>

        {seleccionada ? (
          <TouchableOpacity
            onPress={() => {
              onChange(null);
              setOpen(false);
            }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 10,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.danger,
              backgroundColor: 'rgba(220,38,38,0.08)',
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Quitar</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {open ? (
        <View
          style={{
            marginTop: 6,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          }}
        >
          {/* Buscador + filtro inteligente del proveedor elegido */}
          <View
            style={{
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
              backgroundColor: colors.surfaceAlt,
              padding: spacing.xs,
              gap: 6,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm,
              }}
            >
              <Text style={{ fontSize: 13, marginRight: 6 }}>🔎</Text>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar por código (REQ/OC), proveedor, repuesto o monto…"
                placeholderTextColor={colors.muted}
                style={{
                  flex: 1,
                  paddingVertical: 7,
                  color: colors.text,
                  fontSize: 13,
                }}
              />
              {search.trim().length > 0 ? (
                <TouchableOpacity onPress={() => setSearch('')} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
                  <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 13 }}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {contraparteId && totalDeContraparte > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setSoloDelProveedor(true)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: usandoFiltroProveedor ? colors.brand : colors.border,
                    backgroundColor: usandoFiltroProveedor ? colors.brand : colors.surface,
                  }}
                >
                  <Text
                    style={{
                      color: usandoFiltroProveedor ? colors.brandContrast : colors.text,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    ⭐ Del proveedor elegido ({totalDeContraparte})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSoloDelProveedor(false)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: !usandoFiltroProveedor ? colors.brand : colors.border,
                    backgroundColor: !usandoFiltroProveedor ? colors.brand : colors.surface,
                  }}
                >
                  <Text
                    style={{
                      color: !usandoFiltroProveedor ? colors.brandContrast : colors.text,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    📋 Ver todas ({orders.length})
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {/* Lista vertical compacta (máx. ~5-6 renglones visibles) */}
          <ScrollView
            style={{ maxHeight: 230 }}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            <TouchableOpacity
              onPress={() => {
                onChange(null);
                setOpen(false);
                setSearch('');
              }}
              style={{
                paddingVertical: 9,
                paddingHorizontal: spacing.md,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                backgroundColor: !value ? colors.brand : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text
                style={{
                  color: !value ? colors.brandContrast : colors.muted,
                  fontSize: 12.5,
                  fontWeight: '700',
                  fontStyle: 'italic',
                }}
              >
                — Sin orden vinculada
              </Text>
              {!value ? (
                <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>✓</Text>
              ) : null}
            </TouchableOpacity>

            {filtradas.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12.5, padding: spacing.md }}>
                No se encontraron órdenes con esa búsqueda.
              </Text>
            ) : (
              filtradas.map((ord) => {
                const activa = value === ord.id;
                return (
                  <TouchableOpacity
                    key={ord.id}
                    onPress={() => {
                      onChange(ord.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    style={{
                      paddingVertical: 9,
                      paddingHorizontal: spacing.md,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      backgroundColor: activa ? colors.brand : 'transparent',
                      gap: 2,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Text
                        style={{
                          color: activa ? colors.brandContrast : colors.text,
                          fontSize: 13,
                          fontWeight: '800',
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        {ord.codigoTxt} · {ord.fechaCorta}
                      </Text>
                      <Text
                        style={{
                          color: activa ? colors.brandContrast : colors.brandText,
                          fontSize: 13,
                          fontWeight: '900',
                        }}
                      >
                        ${ord.montoUsd.toFixed(2)}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: activa ? 'rgba(255,255,255,0.85)' : colors.muted,
                        fontSize: 11.5,
                      }}
                      numberOfLines={1}
                    >
                      🏭 {ord.contraparteTxt} · 📦 {ord.resumenTxt}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
