// ============================================================================
// Leyendas / tooltips en español para «Reportes → 💰 Consolidado».
// Lógica pura (sin React ni Supabase) para poder probarla en Node.
// ============================================================================

export const AYUDAS_CONSOLIDADO = {
  // ── Filtros superiores ──
  material:
    'Afecta el cálculo de acarreo: nace en Ambos (Escombros y Triturado) y filtra SOLO los viajes y peso de camiones. Toda la maquinaria con horas o jornada sigue saliendo completa.',
  operacion:
    'Afecta el cálculo de acarreo: limita SOLO los camiones según la operación (TFI / Miyamoto / Sin operación). No oculta ni cambia la maquinaria.',
  formatoTicket:
    'Afecta el cálculo de acarreo: filtra SOLO los viajes cuyo ticket pertenece a los formatos elegidos, útil para cuadrar toneladas exactas con Informe Operativo. No afecta la maquinaria.',
  sentido:
    'Afecta el cálculo de acarreo: incluye SOLO viajes de Entrada, de Salida o ambos. No afecta la maquinaria.',
  fuentes:
    'Cambia el cálculo y la vista: toca cada fuente para rotar entre «Suma» (entra al total), «Sin sumar» (se muestra pero no suma al total) y «Oculta» (no aparece).',
  columnasPorGrupo:
    'Solo cambia el papel (PDF): agrupa las fuentes en dos columnas (Maquinaria = jornadas + horómetros; Acarreo = viajes + peso). Apagado, muestra una columna por fuente.',
  agrupar:
    'Solo cambia el orden del papel: organiza el detalle por empresa, máquina, categoría, frente, encargado o lista global. No cambia el total.',
  soloEmpresas:
    'Afecta el cálculo: al elegir una o varias empresas, el total, las tablas, el PDF y el Excel se filtran solo para ellas. Vacío = todas las empresas.',
  incluirCamionesAcarreo:
    'Afecta el cálculo al filtrar por empresa: trae todos los camiones de acarreo aunque sean de otra empresa, para ver la maquinaria de un cliente junto con el acarreo del frente.',

  // ── ¿Qué sale en el papel? ──
  resumen:
    'Solo cambia el papel (PDF): muestra u oculta todo el bloque del Resumen Ejecutivo en la parte superior. No cambia los cálculos.',
  tarjetasFuente:
    'Solo cambia el papel (PDF): muestra las tarjetas resumen de cada fuente (Jornadas, Horómetros, Viajes y Peso) con su Participación Porcentual (%).',
  cuadroEmpresas:
    'Solo cambia el papel (PDF): muestra el cuadro «Cuánto se le paga a cada empresa» con Máquinas, Horas, Toneladas, Maquinaria, Acarreo, Total, $/t y fila TOTAL.',
  cuadroResumenFrentes:
    'Solo cambia el papel (PDF): agrega arriba del todo un cuadro resumen por frente con Máquinas, Horas, Toneladas, Monto ($), Costo/Ton ($/t) y Participación (%).',
  cuadroCostoResumen:
    'Cambia el PDF y el Excel oficial: agrega el cuadro ejecutivo compacto de 4 filas (COSTO · Empresa · Costo Operativo Maquinaria % · Costo acarreo % · Total a Pagar · costo $/ton = (Maquinaria + Acarreo) ÷ Toneladas). Nace apagado.',
  top5:
    'Solo cambia el papel (PDF): muestra la lista de las 5 máquinas con mayor monto en el período.',
  solapes:
    'Solo cambia el papel (PDF): avisa si alguna máquina aparece cobrando por dos fuentes a la vez en el mismo rango.',
  comparacion:
    'Solo cambia el papel (PDF): compara el total actual contra el período anterior equivalente.',
  promedioDia:
    'Solo cambia el papel (PDF): agrega el promedio diario facturado en el rango.',
  costoTonelada:
    'Solo cambia el papel (PDF): muestra el costo de maquinaria dividido entre las toneladas del acarreo, global y frente por frente.',
  costoTonAcarreoTotal:
    'Solo cambia el cálculo mostrado en esa tarjeta: divide la maquinaria de cada frente entre TODAS las toneladas del rango (no solo las de su frente).',
  horaPromedio:
    'Solo cambia el papel (PDF): muestra el costo promedio por hora facturada de la maquinaria.',
  soloResumenEjecutivo:
    'Solo cambia el papel (PDF): imprime únicamente el encabezado, el Resumen Ejecutivo y los cuadros superiores activos, ocultando los desgloses largos máquina por máquina.',
  costoOperativoTon:
    'Solo cambia el papel (PDF): muestra la columna $/t (monto ÷ toneladas) por equipo, en la fila total y en la tarjeta de costo operativo real.',
  costoOperativoTonSoloMaquinaria:
    'Solo cambia el cálculo de la columna «Costo Operativo Toneladas» ($/t): divide únicamente el costo de maquinaria entre las toneladas sin sumar ni prorratear el acarreo de camiones, manteniendo intactos el Acarreo y el Total del reporte.',
  participacionPorcentual:
    'Solo cambia el papel (PDF): muestra la columna Participación Porcentual (%) en empresas, cuadros resumen, tabla diaria y detalle por equipo.',
  desgloseTurnosGrupo:
    'Solo cambia la vista y el PDF: activa el desglose de Día / Noche, su suma total y el promedio por equipo (Ton/viaje en camiones; horas y Ton/h en maquinaria).',
  desgloseTurnos:
    'Solo cambia la vista y el PDF: muestra las columnas ☀️ Día, 🌙 Noche y Total Día+Noche en las tablas y cabeceras.',
  promedioEquipo:
    'Solo cambia la vista y el PDF: agrega la columna de promedio por equipo (toneladas por viaje en camiones y horas promedio por día/turno en maquinaria).',
  tablaDiaria:
    'Solo cambia el papel (PDF): incluye una tabla día por día desglosada por fuente, respetando la misma regla de cálculo del rango.',
  graficoDiario:
    'Solo cambia el papel (PDF): agrega una gráfica de barras (monto diario) y línea (toneladas). Se oculta automáticamente en rangos largos.',
  seleccionAutomatica:
    'Afecta el cálculo: evita cobrar doble una misma máquina. En camiones manda el peso sobre la jornada; en maquinaria manda el horómetro sobre la jornada.',
  desgloseAutomatico:
    'Solo cambia el papel (PDF): muestra u oculta el cuadro de detalle de lo descartado («Mandó el horómetro» y «sin toneladas»). La regla automática sigue aplicando.',
  avisoHuecosHorometro:
    'Solo informa en pantalla y papel: avisa qué días completos no tuvieron horómetro pero sí tienen jornada registrada.',
  rellenoAutomaticoDia:
    'Afecta el cálculo (PDF y Excel): rellena los días completos SIN horómetro usando su jornada. Si el día sí tuvo horómetro, no mezcla ni suma jornada.',
  rellenoPorTurnoSuelto:
    'Afecta el cálculo (PDF y Excel): al encenderlo, también rellena un turno suelto (Día o Noche) sin horómetro cuando el otro turno del mismo día sí tuvo horómetro.',
  sinCantidades:
    'Solo cambia el papel (PDF): muestra u oculta las cantidades que respaldan cada monto (horas, viajes y toneladas).',
  incluirResumenToneladas:
    'Solo cambia la vista, el PDF y el Excel: cuando está encendido agrega el total de toneladas y desglose por Empresa y Material SIN mostrar camiones ni placas. Apagado, no consulta ni incluye toneladas.',
  resumenToneladasMaterial:
    'Filtra las toneladas del bloque «Resumen sin mostrar camiones»: elige AMBOS, solo ESCOMBROS o solo TRITURADO. No altera las máquinas ni los camiones de arriba.',
  unificarHorasSinIconos:
    'Solo cambia la vista y el PDF: quita los íconos ⚙️ y 🕐 y muestra únicamente la suma total de horas de maquinaria.',
  placaSerial:
    'Solo cambia el papel (PDF): muestra u oculta la placa y el serial junto a cada máquina o vehículo.',
  marcaModelo:
    'Solo cambia el papel (PDF): muestra u oculta la marca y el modelo de cada equipo.',
  nombresEmpresa:
    'Solo cambia el papel (PDF): al apagarlo oculta todos los nombres de empresa del documento (incluido el cuadro por empresa).',
  sinPagos:
    'Solo cambia el papel (PDF): oculta todas las columnas y montos de dinero para imprimir únicamente las horas trabajadas y cantidades.',
  sinTitulo:
    'Solo cambia el papel (PDF): oculta el título principal en el encabezado del documento.',
} as const;

export type ClaveAyudaConsolidado = keyof typeof AYUDAS_CONSOLIDADO;
