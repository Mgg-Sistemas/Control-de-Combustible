import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { useAuth } from '../context/AuthContext';
// Piloto de rediseño: versiones restilizadas (mismo comportamiento, look nuevo).
// Las originales (modules / AuthorizationsScreen) siguen registradas como pantallas
// sueltas en la navegación; aquí las pestañas de Combustible usan las restilizadas.
import TanksShowcase from './redesign/TanksShowcase'; // SHOWCASE plantilla (fuentes + KPIs + tarjetas firma)
import IntakesPilot from './redesign/IntakesPilot';
import DispatchesPilot from './redesign/DispatchesPilot';
import TransfersPilot from './redesign/TransfersPilot';
import AuthorizationsPilot from './redesign/AuthorizationsPilot';
import SurtidorMovil from '../components/combustible/SurtidorMovil';
import CubicacionTab from './redesign/CubicacionTab';
import ConciliacionTab from './redesign/ConciliacionTab';
import MaquinasApoyoPanel from '../components/combustible/MaquinasApoyoPanel';
import PlanillaPdvsaPanel from '../components/combustible/PlanillaPdvsaPanel';
// 📁 24-nov-2026: bandeja de informes subidos desde la PC. Solo se monta en web.
import InformesSubidosPanel from '../components/InformesSubidosPanel';

// Un solo módulo "Combustible" integral con todos los apartados de gestión:
// Tanques, Surtidor Móvil (Golden), Consumos, Ingresos, Traslados, Cubicación geométrica,
// Conciliación periódica y Solicitudes.
const TABS: { key: string; label: string; icon: string; Comp: React.ComponentType<any> }[] = [
  { key: 'tanques', label: 'Tanques', icon: '🛢️', Comp: TanksShowcase },
  { key: 'surtidor', label: 'Surtidor (Móvil)', icon: '📱', Comp: SurtidorMovil },
  { key: 'consumos', label: 'Consumos', icon: '⛽', Comp: DispatchesPilot },
  { key: 'ingresos', label: 'Ingresos', icon: '📥', Comp: IntakesPilot },
  { key: 'traslados', label: 'Traslados', icon: '🔄', Comp: TransfersPilot },
  { key: 'cubicacion', label: 'Cubicación', icon: '📐', Comp: CubicacionTab },
  { key: 'conciliacion', label: 'Conciliación', icon: '📊', Comp: ConciliacionTab },
  { key: 'autorizaciones', label: 'Solicitudes', icon: '📋', Comp: AuthorizationsPilot },
  // 02-nov-2026: consumo de las máquinas que no están en el catálogo (la ve quien ve Consumos).
  { key: 'apoyo', label: 'Máquinas de apoyo', icon: '🆘', Comp: MaquinasApoyoPanel },
  // 07-dic-2026: Planilla oficial PDVSA separada por chofer de camión de combustible (visible para todo quien entra a Combustible).
  { key: 'planilla_pdvsa', label: 'Planilla PDVSA', icon: '📄', Comp: PlanillaPdvsaPanel },
  // 24-nov-2026: 📁 Informes subidos. Módulo PROPIO cerrado por defecto, NO hereda
  // Combustible: lo abre el admin con escritura/full. Solo PC/web (abajo se filtra).
  { key: 'informes_archivos', label: 'Informes subidos', icon: '📁', Comp: InformesSubidosPanel },
];

export default function CombustibleScreen() {
  const { colors } = useTheme();
  const { canSee, role, moduleLevel, fullName } = useAuth();
  // Permisos: los módulos core respetan canSee, y las herramientas de cubicación/conciliación/surtidor
  // están habilitadas si el usuario puede ver tanques o es admin/supervisor.
  // ⚠️ Informes subidos va APARTE: no lo regala `role === supervisor`, ni hereda
  // Combustible. Solo PC/web y solo escritura/full del módulo informes_archivos.
  const tabs = TABS.filter((t) => {
    if (t.key === 'informes_archivos') {
      return Platform.OS === 'web' && ['escritura', 'full'].includes(moduleLevel('informes_archivos'));
    }
    if (t.key === 'planilla_pdvsa') {
      return true;
    }
    return (
      canSee(t.key) ||
      role === 'admin' ||
      role === 'supervisor' ||
      (['surtidor', 'cubicacion', 'conciliacion', 'traslados'].includes(t.key) && canSee('tanques')) ||
      (t.key === 'apoyo' && canSee('consumos'))
    );
  });
  const [active, setActive] = useState<string>(tabs[0]?.key ?? 'tanques');
  const current = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Barra de sub-pestañas (arriba, envuelve en teléfono para no recortar opciones) */}
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.xs, paddingVertical: 6, gap: 6, width: '100%' }}>
          {tabs.map((t) => {
            const on = t.key === active;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setActive(t.key)}
                activeOpacity={0.7}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surfaceAlt, maxWidth: '100%' }}
              >
                <Text style={{ fontSize: 14 }}>{t.icon}</Text>
                <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Contenido de la sub-pestaña activa (cada pantalla trae su propio scroll) */}
      <View style={{ flex: 1 }}>
        {current ? (
          current.key === 'informes_archivos' ? (
            <InformesSubidosPanel
              nombreSubida={fullName}
              puedeAnular={moduleLevel('informes_archivos') === 'full'}
            />
          ) : (
            <current.Comp />
          )
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
            <Text style={{ color: colors.muted, textAlign: 'center' }}>No tienes acceso a las secciones de combustible.</Text>
          </View>
        )}
      </View>
    </View>
  );
}
