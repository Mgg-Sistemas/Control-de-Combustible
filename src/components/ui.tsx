import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  ViewStyle,
  Image,
  ImageSourcePropType,
  Platform,
  RefreshControl,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NavigationRouteContext } from '@react-navigation/native';
import { spacing, radius, AppColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export function Screen({
  children,
  scroll = true,
  scrollRef: extRef,
  bg,
  bgImage,
  bgImageOpacity = 0.08,
  persistScrollKey,
  onRefresh,
  refreshing,
  keyboardShouldPersistTaps,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  scrollRef?: React.MutableRefObject<ScrollView | null>;
  bg?: string; // color de fondo opcional (por defecto usa el del tema)
  bgImage?: ImageSourcePropType; // imagen de fondo (marca de agua) fija detrás del contenido
  bgImageOpacity?: number; // opacidad de la marca de agua (por defecto 0.08 = muy tenue)
  persistScrollKey?: string; // (web) recuerda la posición de scroll y la restaura al recargar
  // Pull-to-refresh (nativo; en web RefreshControl no hace nada, se ignora sin
  // romper nada). Pasa AMBOS para activarlo: onRefresh (async () => await recargar())
  // y refreshing (el boolean de "está recargando" que ya tiene la pantalla).
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  // (Nativo) Qué pasa con un toque mientras el teclado está abierto. OPCIONAL y sin
  // defecto: si no llega, el ScrollView se queda con el suyo ('never'), como siempre.
  // 'handled' deja tocar una lista de sugerencias dentro de la pantalla sin que el
  // primer toque solo cierre el teclado.
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
}) {
  const { colors } = useTheme();
  const background = bg ?? colors.background;
  const scrollRef = React.useRef<ScrollView>(null);
  const setScrollRef = (node: ScrollView | null) => {
    scrollRef.current = node;
    if (extRef) extRef.current = node;
  };
  const [showTop, setShowTop] = React.useState(false);

  // (Web) Al recargar, mantener la posición de scroll en donde estaba el usuario.
  // Se guarda mientras se hace scroll y se restaura al montar (varios intentos,
  // porque el contenido puede crecer al cargar datos). Por defecto se activa en
  // TODO el sistema usando el nombre de la ruta actual como clave; `persistScrollKey`
  // permite forzar una clave propia. Solo web.
  const routeCtx = React.useContext(NavigationRouteContext as any) as any;
  const autoKey = persistScrollKey || (routeCtx?.name ? `route_${routeCtx.name}` : '');
  const SKEY = Platform.OS === 'web' && autoKey ? `SCREEN_SCROLL_${autoKey}` : '';
  React.useEffect(() => {
    if (Platform.OS !== 'web' || !SKEY) return;
    let y = 0;
    try { y = Number(localStorage.getItem(SKEY) || '0') || 0; } catch {}
    if (y <= 0) return;
    const restore = () => { try { scrollRef.current?.scrollTo({ y, animated: false }); } catch {} };
    const ts = [0, 120, 300, 600].map((ms) => setTimeout(restore, ms));
    return () => ts.forEach(clearTimeout);
  }, [SKEY]);
  const lastSaveRef = React.useRef(0);
  const saveScroll = (y: number) => {
    if (Platform.OS !== 'web' || !SKEY) return;
    const now = Date.now();
    if (now - lastSaveRef.current < 150) return; // throttle: no escribir en cada frame
    lastSaveRef.current = now;
    try { localStorage.setItem(SKEY, String(Math.max(0, Math.round(y)))); } catch {}
  };

  // Marca de agua fija (no scrollea): cubre toda la pantalla, muy atenuada.
  const Watermark = bgImage ? (
    <Image
      source={bgImage}
      resizeMode="cover"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: bgImageOpacity }}
    />
  ) : null;
  const scrollBg = bgImage ? 'transparent' : background;

  if (!scroll) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={['top']}>
        {Watermark}
        <View style={{ flex: 1, backgroundColor: scrollBg }}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={['top']}>
      {Watermark}
      <ScrollView
        ref={setScrollRef}
        style={{ flex: 1, width: '100%', maxWidth: '100%', backgroundColor: scrollBg }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: 64, width: '100%', maxWidth: '100%' }}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          setShowTop((prev) => (prev !== y > 400 ? y > 400 : prev));
          saveScroll(y);
        }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
        {...(keyboardShouldPersistTaps ? { keyboardShouldPersistTaps } : null)}
      >
        {children}
      </ScrollView>
      {showTop ? (
        <TouchableOpacity
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          activeOpacity={0.8}
          accessibilityLabel="Volver al inicio"
          style={{
            position: 'absolute',
            right: spacing.md,
            bottom: spacing.lg,
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: colors.primary,
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
            elevation: 5,
          }}
        >
          <Text style={{ color: colors.primaryContrast, fontSize: 22, fontWeight: '900', marginTop: -2 }}>↑</Text>
        </TouchableOpacity>
      ) : null}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.md,
          padding: spacing.md,
          borderWidth: 1,
          borderColor: colors.border,
          gap: spacing.xs,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  const { typography } = useTheme();
  return <Text style={[typography.title, { marginBottom: spacing.xs }]}>{children}</Text>;
}

/**
 * Grupo tipo acordeón (p. ej. por empresa): cabecera con título + contador que,
 * al tocarse, despliega su contenido. Cerrado por defecto (listas compactas).
 */
export function AccordionGroup({
  title,
  count,
  icon = '🏢',
  defaultOpen = false,
  children,
}: {
  title: string;
  count?: number | string;
  icon?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <View style={{ marginBottom: spacing.xs }}>
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        activeOpacity={0.7}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: open ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: open ? colors.primary : colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, marginBottom: spacing.sm }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 }}>
          <Text style={{ color: open ? colors.primaryContrast : colors.muted, fontSize: 16 }}>{open ? '▾' : '▸'}</Text>
          <Text style={{ color: open ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>{icon} {title}</Text>
        </View>
        {count != null ? (
          <View style={{ backgroundColor: open ? colors.primaryContrast : colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
            <Text style={{ color: open ? colors.primary : colors.primaryContrast, fontWeight: '800', fontSize: 13 }}>{count}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
      {open ? children : null}
    </View>
  );
}

/**
 * Tarjeta desplegable: muestra `summary` (compacto, siempre visible) y al tocar
 * revela `detail`. Para listas/búsquedas: resultados compactos que el usuario
 * despliega cuando quiere ver el detalle.
 */
export function ExpandableCard({
  summary,
  detail,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  style,
}: {
  summary: React.ReactNode;
  detail?: React.ReactNode | (() => React.ReactNode);
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalOpen((o) => !o);
  };
  const hasDetail = !!detail;
  return (
    <Card style={style}>
      <TouchableOpacity activeOpacity={hasDetail ? 0.7 : 1} onPress={() => hasDetail && handleToggle()} style={{ width: '100%', maxWidth: '100%', minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: '100%', maxWidth: '100%', minWidth: 0 }}>
          <View style={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>{summary}</View>
          {hasDetail ? (
            <View
              style={{
                backgroundColor: open ? colors.brand : colors.surfaceAlt,
                borderWidth: 1,
                borderColor: open ? colors.brand : colors.border,
                borderRadius: radius.pill,
                paddingHorizontal: 8,
                paddingVertical: 4,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Text style={{ color: open ? colors.brandContrast : colors.brandText, fontSize: 11, fontWeight: '900' }}>
                {open ? '▴ Plegar' : '▾ Desplegar'}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
      {hasDetail && open ? (
        <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, width: '100%', maxWidth: '100%', minWidth: 0 }}>
          {typeof detail === 'function' ? detail() : detail}
        </View>
      ) : null}
    </Card>
  );
}

export function EmptyState({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const { typography } = useTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
      <Text style={typography.subtitle}>{title}</Text>
      {subtitle ? (
        <Text style={[typography.muted, { textAlign: 'center', marginTop: spacing.xs }]}>
          {subtitle}
        </Text>
      ) : null}
    </Card>
  );
}

export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

/** Barra rectangular con "pulso" (opacidad animada) — bloque base de los skeletons. */
export function SkeletonBlock({ width, height = 12, style }: { width: number | `${number}%`; height?: number; style?: ViewStyle }) {
  const { colors } = useTheme();
  const anim = React.useRef(new Animated.Value(0.4)).current;
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  return (
    <Animated.View
      style={[
        { width: width as any, height, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, opacity: anim },
        style,
      ]}
    />
  );
}

/**
 * Placeholder con forma de tarjeta de lista (título + subtítulo + metadato), para
 * mostrar MIENTRAS carga en vez de un spinner que "blanquea" toda la pantalla —
 * el usuario ve de una vez la FORMA de lo que está por llegar.
 */
export function SkeletonCard() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        padding: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
        gap: spacing.sm,
        marginBottom: spacing.md,
      }}
    >
      <SkeletonBlock width="60%" height={15} />
      <SkeletonBlock width="40%" height={12} />
      <SkeletonBlock width="30%" height={11} />
    </View>
  );
}

/** Varias {@link SkeletonCard} apiladas — reemplazo directo de `<Loading/>` en listas. */
export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

export function Badge({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'muted' | 'brand';
}) {
  const { colors } = useTheme();
  const toneColor =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
      ? colors.warning
      : tone === 'danger'
      ? colors.danger
      : tone === 'brand'
      ? colors.brand
      : colors.muted;
  return (
    <View style={[styles.badge, { borderColor: toneColor }]}>
      <Text style={{ color: toneColor, fontSize: 12, fontWeight: '600', flexShrink: 1 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexShrink: 1,
  },
});

// Reexport para componentes que construyen estilos por tema.
export type { AppColors };
