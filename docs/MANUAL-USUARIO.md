# Manual de usuario — Control de Combustible

> Guía sencilla, paso a paso. Escrita para que **cualquier persona** la entienda, aunque
> nunca haya usado un sistema. Si algo no aparece en tu pantalla, es porque tu usuario no
> tiene permiso para esa parte: pídeselo al administrador.

---

## 1. ¿Qué es este sistema?

Es una aplicación para llevar el control de la operación desde el teléfono o la
computadora: el **combustible**, las **máquinas**, las **horas que trabajan**, los
**pagos**, y más. Reemplaza los cuadernos y el papel.

Puedes usarlo de dos formas, **las dos funcionan igual**:
- En el **teléfono** (aplicación).
- En la **computadora**, abriendo la página web del sistema.

---

## 2. Cómo entrar (iniciar sesión)

1. Abre la aplicación (o la página web).
2. Escribe tu **USUARIO** y tu **contraseña**. (El usuario lo crea el administrador; tiene
   **máximo 10 caracteres**. Ya **no se entra con la cédula**.) Para revisar que la clave esté
   bien escrita, toca el **ícono de ojo 👁️** dentro del campo de contraseña.
3. Toca el botón **Entrar**.
4. Si el teléfono te lo pide, puedes entrar con tu **huella** o tu **cara** la próxima vez.

> ⚠️ **ARREGLADO EL 27/08/2026 — «la contraseña es correcta y no me deja entrar».** Hasta esa
> fecha había un fallo feo: al pulsar el **ojo 👁️** para revisar la clave, la pantalla la
> mostraba **TODA EN MAYÚSCULA**, aunque la clave real tuviera minúsculas. Lo que se veía y lo
> que se guardaba **no eran lo mismo**.
>
> Pasaba esto: el administrador creaba la clave `Sos2026`, pulsaba el ojo para leerla, veía
> `SOS2026`, y eso era lo que dictaba. El trabajador escribía `SOS2026` y el sistema lo
> rechazaba. Parecía que fallaba **a veces**, porque solo ocurría si alguien pulsaba el ojo **y**
> la clave tenía minúsculas; una clave toda en mayúscula nunca dio problema. Restablecer la
> contraseña lo "arreglaba" — pero volvía a pasar con el siguiente usuario.
>
> **Ya no pasa.** Y ese mismo día se fue un paso más allá, que es lo que de verdad cierra el
> problema:

> 🔤 **LAS CONTRASEÑAS VAN SIEMPRE EN MAYÚSCULA (27/08/2026).** Escribas como escribas, la
> clave **se convierte sola a MAYÚSCULA** — al crear un usuario, al cambiar la clave y al
> entrar. Si tecleas `sos2026`, se guarda y se manda `SOS2026`.
>
> **Por qué así:** toda la app se escribe en mayúscula, y las contraseñas eran la única
> excepción. Esa excepción fue justo la que causó el lío de arriba. Ahora **lo que ves es
> exactamente lo que se guarda**, sin excepciones que recordar.
>
> **En la práctica:** ya no importa si la escribes con mayúsculas o sin ellas, ni si el
> trabajador la teclea distinto de como se la dictaste. **Da igual: entra.**
>
> ✅ **A nadie se le queda la clave vieja sin funcionar.** Las contraseñas guardadas antes del
> 27/08 **siguen sirviendo tal cual**. El sistema prueba primero la mayúscula y, si esa no es,
> reintenta con lo que tecleaste. **Y ese reintento NO gasta uno de tus 3 intentos** antes del
> bloqueo.
>
> El único caso que sigue sin funcionar es el mismo de siempre: una clave vieja escrita toda en
> minúscula que se teclee toda en mayúscula. Si le pasa a alguien, restablece su clave y ya
> queda con la regla nueva.

> Si alguien sigue sin poder entrar, ahora sí es otra cosa: revisa que no esté **bloqueado** por
> 3 intentos fallidos (abajo).

> **Cuidado con los intentos:** si te equivocas de contraseña **3 veces**, el usuario se
> **BLOQUEA** por seguridad. Solo un **administrador** puede desbloquearlo (Más → Usuarios).

> **Iniciar sesión con huella (TODOS los usuarios):** actívalo con el interruptor
> **"🔐 Iniciar sesión con huella"**. El administrador lo tiene en **Más → Seguridad**; los
> demás roles lo ven en **su propio panel**, en la sección **Seguridad**. Una vez activo, la
> app te pide tu huella o tu cara al abrirla.

> ¿Olvidaste la contraseña? Toca **"¿Olvidaste tu contraseña?"** y sigue las
> instrucciones que llegan a tu correo.

> **Cambiar tu contraseña (todos los usuarios):** ya dentro del sistema puedes
> cambiar tu clave cuando quieras. Administrador: **Más → Seguridad → "🔑 Cambiar
> mi contraseña"**. Operador, Inspector y Cocina: el botón **"🔑 Contraseña"**
> arriba, junto a **Salir**. Escribe la nueva clave (mínimo 6 caracteres),
> repítela y guarda. La próxima vez entras con la nueva.

---

## 3. Cómo moverte por el sistema

En la parte de **abajo** hay unos botones (pestañas). Cada uno te lleva a una sección.
El último botón se llama **"Más"**: ahí están todas las demás secciones.

- Para **abrir** una sección: tócala una vez.
- Para **volver atrás**: usa la flecha **←** de arriba a la izquierda.
- Para **buscar**: escribe en la barra que dice **🔎 Buscar**.

> Consejo: casi todo se **abre tocando** y se **guarda solo** o con un botón azul o verde.

---

## 4. Las secciones, una por una

### 4.1. Tanques (dónde se guarda el combustible)
Aquí ves cada tanque y **cuánto combustible le queda**.
- El nivel **se calcula solo**: no se escribe a mano.
- Para agregar un tanque nuevo: toca **+ Agregar**, llena el nombre y la capacidad, y
  toca **Guardar**.

### 4.2. Ingresos (cuando llega combustible)
Cada vez que **entra** combustible a un tanque, se registra aquí.
1. Toca **+ Agregar**.
2. Elige la **fecha**, el **tanque**, y escribe cuántos **litros** llegaron.
3. Toca **Guardar**. El tanque **sube** solo.

### 4.3. Consumos (cuando se usa combustible)
Cuando una máquina o un vehículo **carga** combustible:
1. Toca **+ Agregar**.
2. Elige si es **vehículo** o **maquinaria** y cuál.
3. Escribe los **litros** y de qué **tanque** salió.
4. Toca **Guardar**. El tanque **baja** solo.

> El sistema **no deja sacar más litros de los que hay**. Si te avisa, revisa el tanque.
>
> **💬 Mensajes de Entrada y Consumo con múltiples imágenes y sin enlaces de base de datos (06/11/2026):** tanto en **📥 Ingresos (Entradas)** como en **⛽ Consumos / 📱 Surtidor Móvil / 🆘 Máquinas de apoyo**, el mensaje de texto **nunca incluye el link URL de almacenamiento de la base de datos** (`https://...`). Si una entrada o un consumo tiene **una o varias fotos subidas**, al enviar o reenviar el mensaje se comparten o descargan **todas las imágenes juntas** acompañadas del texto limpio del comprobante (con Nombre de la Maquinaria, Placa y Serial en consumos, o Proveedor, Guía/Factura y Litros en entradas), además de contar con el cuadro para **copiar y pegar** el mensaje (`📋 Copiar mensaje`).

### 4.4. Equipos (catálogo de máquinas)
Es la lista de **todas las máquinas**. Cada una tiene su ficha: nombre, empresa, foto,
serial y estado.

> **🔎 Buscador del catálogo (15/09/2026):** además de **código, placa, serial, identificador y
> empresa**, ahora encuentra una máquina por su **encargado**, su **inspector** (el de ☀️ día, el de
> 🌙 noche o el del último check-in), su **marca** o su **modelo**. Busca igual en el catálogo y en
> el detalle que se abre al tocar **Operativas / Averiadas / Esperando / Retiradas**. No distingue
> mayúsculas ni acentos, y combina con los filtros de empresa, clasificación y tapa.

> **📍 Ubicación vinculada al SECTOR del GPS (22-ago-2026):** en el **Catálogo** y en
> **Inspecciones**, la ubicación de una máquina **con GPS** es el **sector real** donde cae — el
> nombre del **polígono** que la contiene en el mapa (ej. **"📍 Este · Caraballeda"**), calculado
> **en vivo** desde el GPS igual que el Mapa. Así **nunca** se contradice con el mapa ni queda
> pegado un edificio viejo escrito a mano. Si el punto no cae dentro de ningún polígono, toma el
> sector **más cercano** (siempre hay uno; no hay que crear nada — un polígono nuevo solo lo dibuja
> un admin en el Mapa con **"🗺️ Mover sectores"**). **Debajo** del sector se muestra **también** el
> **🏗️ edificio/lugar** escrito a mano (la referencia), para tener las dos cosas: el sector real
> (GPS) y el edificio. Sin GPS se muestra solo el edificio. *(Antes el Catálogo mostraba SOLO el
> edificio escrito a mano y podía quedar desactualizado — decía un lugar mientras el mapa mostraba
> otro; ahora el sector sale del GPS y no se desactualiza.)*

> **🆔 El nombre NO identifica a una máquina — la placa o el serial sí (18/08/2026):** el
> nombre **se repite a propósito**. Hoy hay **tres** máquinas llamadas exactamente
> `RETROEXCAVADORA` (identificadores **008**, **053** y **073**), y el sistema lo permite
> porque lo que de verdad distingue a un equipo es su **placa** o su **serial** — de hecho son
> los únicos datos que el sistema obliga a no repetir.
>
> **Esto causó una confusión real.** Un inspector sacó dos reportes del mismo día: en uno una
> RETROEXCAVADORA salía **averiada**, en el otro una RETROEXCAVADORA salía con **9.34 horas
> trabajadas**. Parecía que el sistema se contradecía. Los dos documentos estaban bien: eran
> **dos máquinas distintas con el mismo nombre**. La averiada era la 053; la que trabajó, la 008.
>
> **Qué cambió:** donde antes se veía solo el nombre, ahora se ve **`NOMBRE · PLACA`** (o el
> serial, o el identificador, en ese orden — la placa primero porque es lo que se usa para
> asignar). Aplica en la ficha del trabajador, en la lista de máquinas del operador, en el
> reporte de trazabilidad, en la asignación de inspectores, en el reporte del inspector y en la
> bitácora de asignaciones.
>
> **Además se corrigieron dos sitios que sumaban mal**, y esto sí eran números equivocados, no
> solo confusión:
> - La **ficha del trabajador** agrupaba las horas **por nombre**: las horas de las tres
>   RETROEXCAVADORAS caían en una sola fila.
> - La tarjeta de **litros por máquina** agrupaba el combustible **por nombre**: mezclaba el
>   consumo de equipos distintos.
>
> Ahora ambas agrupan por la **máquina real**, no por su nombre.
>
> **Y ya se puede buscar por placa o serial**, no solo por nombre — en la pantalla del operador
> el buscador acepta los tres. Los PDF de trazabilidad también salen con nombre de archivo
> distinto por máquina; antes tres equipos generaban tres archivos llamados igual y el último
> pisaba a los anteriores.

Cada máquina puede estar en **uno de cuatro estados**:
- 🟢 **Operativa** — trabajando normal.
- 🔴 **No operativa** — dañada o parada.
- 🕓 **En espera** — llegó pero **todavía no se ha recibido** en el control.
- ⏳ **Esperando instrucciones** — se cargó en el sistema pero **todavía no se decidió** si va a
  Operativa o a Parada.

Para cambiar el estado, abre la máquina y toca el botón del estado que quieras.

> **⏳ Esperando instrucciones (08/08/2026):** sirve para máquinas que se cargan en el sistema pero
> aún no se sabe si van a quedar Operativas o Paradas. Mientras una máquina está en este estado,
> **no le sale a los inspectores** para chequeo ni le piden jornada, y **no genera horas ni
> consumo** — queda en pausa hasta que alguien decida qué hacer con ella. Se activa/desactiva con
> un botón en el **detalle** de la máquina: **"⏳ Esperando instrucciones"** para ponerla en espera,
> o **"✅ Ya se decidió (quitar espera)"** cuando ya se sabe si va Operativa o No operativa. En el
> **Catálogo** aparece como una **4ta tarjeta** junto a Operativas / Averiadas / Retiradas.
>
> **📊 Total de flota disponible (20-ago-2026):** arriba de las tarjetas de estado, el Catálogo
> muestra un recuadro grande **"TOTAL DE FLOTA DISPONIBLE"** = **Operativas + Averiadas + Esperando
> instrucciones**. Las **Retiradas NO se cuentan** (están fuera de servicio). Debajo sigue el
> desglose por estado (cada tarjeta se toca para ver esa lista de máquinas).
>
> **🏷️ Desglose por categoría (14/10/2026, a pedido).** Debajo del total de flota, el Catálogo
> trae **una tarjeta por clasificación** (Remoción y excavación, Manejo de carga, Soporte y
> servicio, Transporte de escombro, y «Sin clasificación» si alguna ficha no la tiene), puestas
> **lado a lado como columnas** (en el teléfono se van acomodando). Cada tarjeta trae su total y,
> **en vertical, un renglón por estado**: Operativas · Averiadas · Esperando · Transferidas —
> y **cada renglón se toca**: abre la lista de ese estado **solo de esa categoría** (el título
> lo dice: «✅ Maquinaria operativa · 🏷️ REMOCIÓN Y EXCAVACIÓN»). 🚫 **Las retiradas no salen
> ni cuentan** en estas tarjetas (14/10/2026, a pedido): ni en el total de cada categoría ni en
> la Σ — siguen en los cubos por estado (ocultos tras el enlace) y en su lista de siempre. Al
> final, la tarjeta **«Σ Todas las categorías»**, cuyos renglones abren las listas completas.
> 🙈 **Los cubos de estado de antes no se eliminaron**: están ocultos tras el enlace
> **«▸ Mostrar cubos por estado»**, bajo el total. Todo sale **de los mismos números** (el
> clasificador compartido), así que las tarjetas siempre cuadran con los cubos.

> **⚙️ Las tarjetas por categoría se configuran, y las Paradas salen en Transporte de escombros
> (20/10/2026, a pedido: «solo en transporte de escombros que salgan las paradas, pero también
> dame la opción de configurar qué estados salen en esas tarjetas, por si quiero quitarle a una
> tarjeta o varias cualquier estado»).** Dos cosas: **(1) De fábrica**, la tarjeta de
> **Transporte de escombros** trae ahora el renglón **🟡 Paradas** (las demás salen como
> siempre). **(2)** Arriba de las tarjetas está **«⚙️ Configurar tarjetas»**: por **cada**
> tarjeta (y la Σ) marcas qué estados salen — Operativas, Averiadas, Paradas, Esperando,
> Transferidas — los que quieras, incluso ninguno. ⭐ **Es solo lo que tú ves en este
> dispositivo**: no cambia ningún conteo real ni lo que ven los demás, y al volver sigue como lo
> dejaste. ⭐ **El total de cada tarjeta no cambia nunca** por la configuración: con «Paradas»
> apagada esas máquinas se cuentan dentro de **Operativas** (como siempre fue); encendida,
> Operativas muestra solo las que de verdad trabajan y **cada renglón abre su lista con el número
> que dice**. 🚫 Las **retiradas** no se ofrecen en el configurador (regla del 14/10).

> **🔁 Estado nuevo: Transferido a otros (14/10/2026, a pedido: «del estilo de retirado, pero no
> es que están retiradas sino transferidas a otros»).** En el Catálogo (y en el Inicio) hay un
> **quinto cubo «🔁 Transferido a otros»**, al lado de Retiradas: una máquina que salió de la
> flota porque **se transfirió** (a otra empresa, obra o ente), no porque esté dañada ni de baja.
> **Se comporta igual que una retirada**: fuera de servicio, **fuera del Total de Flota
> Disponible** (que sigue siendo Operativas + Averiadas + Esperando), sin inspectores, sin
> jornadas y con el QR bloqueado — pero se **cuenta y lista aparte**. Se marca con el botón
> **«🔁 Transferido a otros»** (en la ficha o en cualquier lista por estado), que pide
> **obligatorio a quién o a dónde** se transfirió; la ficha técnica lo dice («Transferida a
> otros (DESTINO)») y el reporte de conteo la separa de Retirada. Se revierte con **«✅ Activar
> (Operativa)»**, que limpia la marca. *(Requiere las columnas `transferida`/`transferida_a` en
> la base; mientras no estén, el botón avisa.)*

> **🔴 La esquina de los listados por estado ya dice la verdad (19/10/2026, a pedido: «arregla
> eso para que en realidad refleje lo que es»).** Al entrar a un cubo del Catálogo (ej.
> «Maquinaria averiada»), cada tarjeta mostraba su etiqueta roja de avería con el motivo, pero la
> **esquina** de arriba decía «● Operativa» — contradictorio. La esquina solo miraba el campo de
> **retirada** (`operational`), que la avería del inspector no toca. Ahora usa **el mismo estado
> en vivo** de la tarjeta del catálogo: 🔴 Averiada, 🟡 Parada, ⏳ Esperando, ● Retirada u
> ● Operativa — la esquina y la etiqueta de abajo **nunca se contradicen**. No cambió ningún
> estado real: solo lo que se **mostraba**.

> **📁⬛ Detalle por estado: plegado y con los botones funcionando (14/10/2026, a pedido).**
> (1) Al tocar una tarjeta de estado (Operativas / Averiadas / Esperando / Retiradas), **todas las
> empresas salen plegadas** por defecto — solo los encabezados con su conteo; tocas la que te
> interesa y se abre, y al **buscar** se abren solas (tu toque siempre manda). (2) **«⬛ Retirar» y
> «⏳ Esperando instrucciones» desde esas listas ahora sí funcionan:** el cuadro del motivo de
> retiro se abría **detrás** de la lista (en web gana la última ventana montada) y parecía que el
> botón no hacía nada — ya se abre encima; y si la base **rechaza** el cambio por permisos, el
> aviso sale **en la misma lista** (antes se pintaba en la pantalla de fondo, tapado, y el cambio
> parecía guardado sin estarlo). Cambiar el estado exige **escritura en Equipos**: con solo
> lectura la base lo rechaza y el aviso te lo dice.

> **📁 El catálogo también abre con todo plegado (19/10/2026, a pedido: «que todos los apartados
> de las empresas no estén desplegadas, que estén cerradas para yo poder desplegarlas»).** En el
> **Catálogo**, las empresas ahora salen **cerradas** — solo los encabezados con su conteo — y
> abres la que te interese. Antes se **desplegaban solas** al filtrar por empresa o por
> clasificación: elegir «Equipo de corte» abría todas de golpe y había que bajar mucho para ver
> qué empresas había. **Única excepción, la misma del detalle por estado:** cuando **buscas**, los
> grupos se abren solos (si no, los resultados quedarían escondidos detrás de los encabezados).
> **Tu toque siempre manda**: lo que abras o cierres se queda así.

> **⭐ La avería marcada por el inspector RIGE hasta resolverse (14/10/2026, a pedido: «necesito
> que el catálogo me refleje lo que marcaron los inspectores desde su vista en el teléfono»).**
> Antes, la tarjeta 🔴 Averiadas solo contaba una avería si era **del mismo turno que la hora
> actual**: una avería pendiente marcada a las 8:38am se veía **Operativa cada noche** en el
> Catálogo (y en el Inicio), aunque la máquina no hubiera vuelto a trabajar y el teléfono del
> inspector la siguiera mostrando averiada — caso real de una JUMBO averiada el 08/10. Ahora:
> una avería o parada **pendiente, sin trabajo posterior**, se ve averiada/parada **a cualquier
> hora**, hasta que se **resuelva** en mantenimiento o la máquina **vuelva a arrancar jornada**
> (la reactivación la limpia, como siempre). La foto por turno queda solo para el caso que la
> motivó: si la máquina **trabajó hoy y después cayó**, en el otro turno sale «trabajó X h».
> El cambio es en el clasificador compartido, así que **Catálogo, Inicio y Viajes** cuentan igual.

> **👤 Encargado OBLIGATORIO al crear (20-ago-2026):** al agregar una **máquina o un vehículo
> NUEVO** hay que decir quién es el **encargado**; sin eso **no deja guardar** (*"Coloca el
> ENCARGADO de la máquina (obligatorio)"*). **Solo se exige al CREAR:** al **editar** un equipo
> que ya existe se puede guardar sin llenarlo, para no trancar la ficha de los equipos viejos que
> nunca lo tuvieron — esos se van completando a medida que alguien los edite. En los **vehículos**
> el campo es nuevo: aparece únicamente **después de correr `supabase/vehiculos_encargado.sql`**;
> mientras tanto el formulario de vehículos sale como siempre y no lo pide.
>
> **🏢 Empresa en la ficha de cada máquina (20-ago-2026):** la tarjeta de cada equipo del Catálogo
> ahora dice **a qué empresa pertenece**, debajo de la clasificación. Es **solo informativo**: no
> cambia nada de la máquina ni de los reportes. Antes había que fijarse bajo qué empresa estaba
> agrupada, y al **buscar** (o al llegar desde el **QR** o desde el **Inicio**) la tarjeta se ve
> suelta, fuera de su grupo, así que no había forma de saberlo. Si la máquina **no tiene empresa
> asignada**, lo dice: **"Sin empresa"** — eso sí hay que corregirlo en su ficha. Sale igual en las
> listas que se abren al tocar las tarjetas de estado (Operativas / Averiadas / Retiradas /
> Esperando instrucciones).
>
> **Al AGREGAR una máquina nueva:** el formulario trae el check **"⏳ Dejar 'Esperando
> instrucciones' (aún no decidida)"** **activado por defecto** — toda máquina nueva entra
> directo a este estado, salvo que **destildes** esa casilla al crearla (si ya sabes que va
> operativa de una vez).

> **Máquinas inactivas (No operativa):** al marcar una máquina como **No operativa (⛔)**, sale
> del **catálogo** y de la **lista semanal de Control de maquinaria**; solo aparece en la tarjeta
> **"🔴 Maquinaria inactiva"**. Sus **horas ya trabajadas no se borran** (siguen en los reportes).
> Al volverla **✅ Operativa**, regresa al catálogo y al control. Los detalles de **inactiva** y
> **en espera** salen **agrupados por empresa** (desplegables y colapsables). La lista de
> **inactivas arranca COLAPSADA** (se abre al tocar la empresa) y cada máquina muestra su
> **placa y su serial**.
>
> **🔴/🟢 Fecha de inactivación/reactivación:** cada vez que una máquina pasa a **No operativa**
> o vuelve a **Operativa** desde este botón, su tarjeta muestra la fecha: **"🔴 Inactivada el
> DD/MM/AAAA"** o **"🟢 Reactivada el DD/MM/AAAA"**. Es un dato aparte de las averías/paradas que
> reporta un inspector desde el teléfono (ver más abajo) — este lo mueve el **administrador** a
> mano con el botón de estado.

> **📝 Motivo obligatorio al RETIRAR:** al tocar **"⬛ Retirar"** (sacar de servicio) el sistema
> pide **por qué**. Se abre una ventana con motivos comunes — **Vendida · Siniestro/accidente ·
> Fin de contrato · Reparación mayor · Chatarra/fin de vida útil · Otro** — que rellenan un campo
> **editable**: puedes elegir uno y ajustarlo, o escribir el tuyo. Sin motivo el botón **"⬛ Retirar
> de servicio"** queda **deshabilitado**. El motivo se ve en la ficha del catálogo (**"📝 Motivo: …"**)
> junto a *Inactivada el / por*, y queda en **Auditoría**. **Reactivar (✅ Operativa) no pide motivo.**

> **🚗 Vehículos con ficha completa + FOTO:** al cargar un **vehículo** el formulario se ve **igual
> que el de maquinaria** — **nombre del vehículo** (arriba, como el "Código/Nombre" de la maquinaria;
> **obligatorio al crear**; la placa sigue siendo el identificador único), marca, modelo, clasificación,
> tipo, identificador, serial, empresa supervisora, grupo y **encargado** (también obligatorio al crear,
> va **justo debajo de "Esperando instrucciones"**). En la tarjeta, si el vehículo tiene nombre se
> muestra como título y la placa debajo. En el **Catálogo** los vehículos ya **no** salen en una caja
> aparte: aparecen dentro del acordeón de **su empresa**, mezclados con las máquinas (el contador de la
> empresa suma máquinas + vehículos). Si filtras por **clasificación** o **tapa**, el catálogo muestra
> solo máquinas. La **foto** se ve como en las máquinas: toca la **miniatura** de la
> tarjeta y se abre el **visor ampliado** con la foto del vehículo y la del serial/placa, cada una
> con **"🔄 Cambiar foto"** y **"🗑 Quitar foto"**. Los vehículos **siguen siendo aparte** de la
> maquinaria: **no** entran a Control, Inspecciones ni pagos por jornada; son solo para
> **combustible** y **autorizaciones**. *(Requiere correr `supabase/vehiculos_ficha_maquinaria.sql`,
> `supabase/vehiculos_encargado.sql` y `supabase/vehiculos_nombre.sql`; si no, esos campos no se
> muestran y el formulario de vehículo sigue en su versión básica.)*

> **🕘 Última parada/avería resuelta:** si una máquina tuvo una parada o avería reportada por un
> inspector y **ya se resolvió** (alguien tocó "🟢 Volver a OPERATIVA"), su ficha muestra un
> resumen: **"Inactivo desde [fecha/hora] hasta [fecha/hora] — Total: Xd Yh"**. Solo se ve cuando
> la máquina **no está parada/averiada en este momento** (si está parada ahora, en su lugar sale
> el aviso de la avería/parada **vigente**, ver 4.7b).

Otras cosas que puedes hacer en cada máquina:
- 📍 **Ubicación** — guarda dónde está (con el GPS).
- 📷 **Foto** — súbele una foto.
  - **📷🗑 Quitar la foto sin reemplazarla (18/08/2026):** toca la foto de la máquina para abrir el
    **visor**. Ahí están la foto de la **MAQUINARIA** y la del **SERIAL / PLACA**, cada una con sus
    botones. Antes solo se podía **"🔄 Cambiar foto"**, así que para sacar una foto mala o que no
    correspondía había que subir otra cualquiera encima. Ahora hay también **"🗑 Quitar foto"**
    —**sale solo cuando hay foto que quitar**— y la máquina queda **sin foto** hasta que alguien
    suba otra. **Pide confirmación**, porque desde el visor es un solo toque y no hay deshacer; la
    pregunta dice **de cuál máquina** es la foto (nombre **+ placa o serial**), para que con varias
    máquinas del mismo nombre no le quites la foto a la equivocada.
  - **El archivo NO se borra del almacenamiento, a propósito:** la bitácora de 🕵️ **Auditoría**
    guarda el **enlace de la foto anterior**, y borrarlo dejaría ese rastro apuntando a un enlace
    muerto justo cuando alguien pregunte **qué foto había antes**. **Quién** la quitó y **cuándo**
    queda registrado en 🕵️ Auditoría.
- 🔳 **QR** — genera su código para identificarla rápido. La hoja del QR muestra el **nombre** de la
  máquina y su **serial** (o placa) — **no** la empresa. El QR queda **sellado con el serial** de la máquina: si más adelante **cambias el serial**, el QR impreso con el serial anterior **deja de funcionar** (al escanearlo solo sale el logo). Reimprime el QR para volver a activarlo con el nuevo serial. *Nota:* los QR impresos antes de esta versión no llevan sello y siguen funcionando hasta que los reimprimas.
  - **🚫 Bloquear QR:** dentro del 🔳 QR hay un botón para **bloquear** ese QR. Al bloquearlo, quien lo escanee **solo verá el logo** (no puede registrar nada). Sirve para **matar un QR viejo o robado** sin tocar el serial. Con **✅ Desbloquear QR** vuelve a funcionar.
  - **🔴 Retirada = QR bloqueado automático:** cuando una máquina se marca **RETIRADA** (fuera de servicio), su QR **deja de funcionar solo** — al escanearlo **solo sale el logo**, sin necesidad de bloquearlo a mano. Si más adelante la **reactivan** (vuelve a Operativa), el QR **vuelve a funcionar** automáticamente. Esto vale **también cuando el inspector la escanea desde el teléfono**: sale solo el logo con un botón **← Volver** para regresar a su vista (no abre el check-in).
  - **🚫 El inspector ya NO ve el Catálogo (19-ago-2026):** se **quitó** la pestaña **🚜 Catálogo** de la vista del teléfono del inspector. El inspector trabaja con **Revisar** (sus máquinas), **Mapa** y **Ubicaciones**.
  - **🏢 Restricción por empresa:** un **operador solo puede usar equipos de SU empresa**. Si un operador escanea el QR de una máquina de **otra empresa** e intenta identificarse, el sistema lo **bloquea** con un aviso ("Este equipo es de X, solo puedes usar equipos de tu empresa") y **no** lo deja iniciar jornada ni registrar nada. **El inspector NO tiene esta restricción:** puede escanear **cualquier** máquina y marcarla **Operativa/No** (check-in de inspección).
  - **📲 Al escanear el QR de la máquina:** sale una pantalla con el **logo** y **dos botones** — **👷 Inspector / Coordinador** y **👤 Otro usuario**. **Ambos llevan al login**: todos ingresan con **usuario y contraseña**. Después de iniciar sesión, cada quien cae en su vista según su rol (supervisión/check-in para inspector/coordinador; vista de operador para el resto). *Nota:* ahora **todos** los que usan el QR de la máquina necesitan **usuario** (ya no se entra de forma anónima solo con el carnet).
- 🪖 **Supervisor** — asigna quién la custodia (Empresa o Militar). Al escribir el nombre sale la lista de los ya usados para elegirlo rápido; cambiar de supervisor deja el anterior en el historial.

> **🏗️ Edificio, referencia y sector visibles en la tarjeta (05/08/2026):** cada máquina del
> Catálogo ya mostraba su **sector**; ahora también muestra su **edificio** (calculado
> automáticamente a partir de la referencia, con el mismo catálogo oficial de sitios que usa el
> check-in del inspector — ej. "Hotel Litoral Palace") y la **referencia** tal como está escrita
> ("Ref: ..."). Si la referencia no coincide con ningún edificio conocido, sale "Sin edificio
> identificado" (la referencia cruda igual se ve). Se edita desde **✏️ Editar** → campo
> "Referencia / Ubicación (edificio)" y "Sector".

**Editar o borrar supervisores:** en el botón 🪖 toca **"⚙️ Editar / borrar supervisores"**. Ahí puedes **✎ renombrar** un supervisor (se corrige en **todos** sus registros) o **🗑 borrarlo** por completo (las máquinas que custodiaba quedan sin supervisor).

**📄 Ficha técnica de cada máquina (28-sep-2026).** En la tarjeta de cada equipo del Catálogo —
y también en las **listas que abren las tarjetas de estado** (Operativas · Averiadas ·
Esperando instrucciones · Retiradas), porque una máquina retirada o en espera **sigue teniendo
ficha** — está el botón **«📄 Ficha técnica»**: genera un PDF con el formato del documento del
cliente pero con **los colores del sistema** (el azul de todos los reportes) —
cabecera azul con la insignia **MARCA · MODELO**, las tarjetas de
**ESTADO OPERATIVO ACTUAL** (horas acumuladas del horómetro, estado en vivo —el **mismo** que
pintan las tarjetas del Catálogo— y el próximo servicio a 250 h), la tabla de
**ESPECIFICACIONES TÉCNICAS** (marca, modelo, serial/PIN, placa, identificador, peso,
dimensiones, empresa con su RIF, encargado, aceite del motor, tapa, rendimiento y consumo),
la **foto del equipo en terreno** y, en **página aparte**, el **ANEXO FOTOGRÁFICO** con la
🔖 foto de la placa/serial y la **última foto del horómetro subida** (28-sep-2026): el sistema
la busca entre la foto de la **lectura del inspector**, las **fotos adicionales** del
histórico y la del **cierre de jornada**, se queda con la más reciente y la imprime con su
fecha y de qué turno era. Sin foto subida, la ficha sale sin ella.

> **Lo vacío no sale:** un renglón sin dato se **omite** (no se imprime «—» ni se inventa).
> Si a una máquina le falta el peso o las dimensiones, se cargan en su ficha con **✏️ Editar**
> (campos nuevos «Ficha técnica · Peso operativo / Largo / Ancho / Alto») y ya salen en el
> PDF. Son los **mismos** del módulo de Acarreo: corregirlos aquí los corrige allá — un solo
> peso por máquina, no dos verdades. La foto de la placa es la misma del botón
> **«🔖 Foto serial/placa»**.

> **⚡ Por qué antes se demoraba (21/10/2026, reporte: «la ficha técnica no me sale, está
> lenta»):** dos cosas, las dos arregladas. (1) **Las fotos pesaban demasiado**: de las 271
> fotos de equipo del catálogo, 24 pasan de 1,5 MB y la más grande llegaba a **6,1 MB** —
> trece segundos para bajar una sola, y la vista previa **no imprime hasta que las fotos
> estén** (eso es a propósito: si imprime antes, las hojas salen con el recuadro vacío o
> negro). Ahora el papel pide **la misma foto, servida reducida** por Supabase: esa de 6,1 MB
> baja en **700 KB**. El original **no se toca** en el catálogo, y si la versión reducida
> fallara, la ficha **vuelve sola a la foto original**. (2) **El botón parecía muerto**:
> mientras armaba la ficha no cambiaba nada en pantalla y se buscaba la foto del horómetro en
> **tres consultas en fila**. Ahora el botón dice **«📄 Generando…»** mientras trabaja, las
> tres consultas van **en paralelo**, y la foto del horómetro tiene **tope de espera**: si la
> base se demora, **la ficha sale igual** sin ese anexo (es un extra, no el documento).

> **🎨 Fichas técnicas editables y con estilo moderno de alta gama (22/10/2026):**
> A pedido del cliente para incorporar el diseño industrial ejecutivo (banner azul marino con insignia dorada, tarjetas de resumen de métricas clave, tablas de especificaciones en doble columna —*Datos Generales* y *Componentes Principales*—, recuadros de observaciones técnicas con acento dorado, y galería de fotos con pie explicativo), al tocar **«📄 Ficha técnica»** se abre una **ventana de personalización interactiva** antes de imprimir:
> 1. **Títulos y encabezado:** permite modificar el título principal (ej. *GRUPO ELECTRÓGENO DIESEL*), subtítulo técnico, modelo/código y el distintivo destacado dorado (ej. *350 kVA* o *280 kW*).
> 2. **Tarjetas de métricas clave:** permite agregar, editar o quitar tarjetas de resumen superior (Potencia, Tensión, Corriente, Peso neto, Horas acumuladas, etc.).
> 3. **Campos y renglones técnicos a la medida:** se pueden agregar nuevos renglones o especificaciones sin alterar la base de datos ni romper el flujo de trabajo del catálogo. Cada renglón puede asignarse a *Datos Generales* o *Componentes Principales*.
> 4. **Apartado de observaciones y cuadros de texto:** permite añadir recuadros destacados de notas, observaciones operativas, certificaciones o puntos de mantenimiento.
> 5. **Fotos adicionales:** permite adjuntar fotos complementarias con su propia leyenda explicativa.
> 6. **Persistencia y seguridad:** las personalizaciones se guardan de forma local en el dispositivo por equipo; no modifican la tabla `machinery` ni interrumpen las jornadas. Si se desea volver a los datos originales del catálogo, basta con pulsar **«Restablecer»**. Al tocar **«Exportar PDF»** se genera de inmediato el documento en alta resolución con el nuevo estilo.

> **📋 Ficha técnica con los campos ya puestos (01/11/2026):**
> El equipo pidió no tener que añadir uno por uno, con «+ Añadir», los datos que **toda** ficha
> lleva. Ahora, al abrir **«📄 Ficha técnica»** de un equipo, el formulario ya trae, en el orden
> de las fichas de referencia hechas a mano (excavadora XCMG XE225BR y camión taller Sinotruk Howo):
>
> | Parte del PDF | Qué trae ya puesto | De dónde sale |
> |---|---|---|
> | Cabecera | **FICHA TÉCNICA**, subtítulo (clase de equipo + marca + modelo) y el sello con el **estado en vivo** (ej. *OPERATIVA*) | Catálogo y estado actual |
> | Tarjetas | **Horómetro / Kilometraje**, **Capacidad / Peso operativo**, **Estado general** | Horómetro, peso y estado, si se saben |
> | Especificaciones | **Fabricante**, **Modelo / Serie**, **Número de Placa / Identificación**, **Horómetro** | Precargados del Catálogo |
> | Especificaciones | **Tipo / Combustible**, **Año de Fabricación**, **Configuración de Ejes / Tren**, **Capacidad Nominal de Carga**, **Equipamiento Integrado**, **País de Origen** | Se teclean (cada casilla muestra un ejemplo en gris) |
> | Observaciones | **Estado General**, **Componentes**, **Anexo** | Se teclean |
>
> Debajo siguen los demás datos del Catálogo (código, clasificación, peso, dimensiones, empresa,
> encargado, aceite, tapa…) y todo lo que se quiera añadir con «+ Añadir», como antes.
>
> - **Lo vacío no sale:** un campo, tarjeta u observación que se deje en blanco **no aparece en el PDF**
>   (tampoco las filas «Nuevo campo» sin valor). Basta con no llenarlo.
> - **Todo se edita en su sitio:** el nombre del campo también (un camión dice «Configuración de Ejes»
>   y una excavadora «Tren»), el valor de cada tarjeta y el texto de cada observación.
> - **«En el PDF: Una sola tabla / Columnas por sección»:** por defecto la tabla sale **una sola**, en el
>   orden del formulario, como las fichas de referencia. El diseño de dos columnas (*Datos Generales* /
>   *Componentes Principales*) sigue disponible eligiendo **«Columnas por sección»**; solo entonces aparece
>   en cada renglón el botón para cambiarlo de columna.
> - **Fichas que ya estaban guardadas:** reciben los campos nuevos que les falten, vacíos, **sin perder nada**
>   de lo que tenían (renglones, tarjetas y observaciones propias). Si ya tenían «Fabricante / Marca» o
>   «Modelo», no se les añade el campo fijo equivalente para no repetir el dato.
> - **Dónde se guarda (corrige el punto 6):** la ficha se guarda en el teléfono **y en la nube**, un momento
>   después de dejar de escribir y al pulsar **«Guardar»** o **«Exportar PDF»**. Cada equipo se guarda por su
>   cuenta: dos personas editando fichas de equipos distintos ya no se pisan. Si la nube no la acepta
>   (sin conexión o sin permiso), la pantalla **lo avisa**: «La ficha quedó guardada solo en este dispositivo».
>   Puede guardar fichas quien puede editar el **Catálogo (equipos)** y quien ya podía con **Viajes de camiones**.
> - Guardar la **configuración del tique** ya no borra las fichas técnicas (comparten el mismo registro en la base).

> **📎 Ficha técnica con el formato de la ficha hecha a mano y anexo por secciones (01/11/2026, segunda vuelta):**
> el PDF del sistema ahora sale como la ficha de referencia de la excavadora XCMG XE225BR:
>
> - **Página 1:** cabecera con el sello (ej. *EQUIPO OPERATIVO*); las tarjetas con el **título arriba y el valor
>   debajo**; la tabla de especificaciones en una **franja celeste** «ESPECIFICACIONES TÉCNICAS PRINCIPALES (PLACA
>   DE IDENTIFICACIÓN)», sin rejilla y con filas alternas; las **observaciones en un solo recuadro**, cada una como
>   «**Estado General:** texto» (el título del recuadro se edita; por defecto *OBSERVACIONES DE INSPECCIÓN*); y la
>   **foto del equipo a todo lo ancho**. Si el título de la sección de fotos y la leyenda se dejan vacíos, la foto
>   sale sola, como en la referencia.
> - **Anexo fotográfico por secciones** (sección «📎 Anexo fotográfico por secciones» del formulario): cada sección
>   lleva **título** (ej. *VISTAS ESTRUCTURALES Y TREN DE RODAJE*), una **explicación** opcional y sus fotos en **2 o 3
>   por fila**. Cada foto lleva su **título** (sale en negrita debajo, ej. *FILTRO DE AIRE*) y, si hace falta, **qué se
>   ve** (ej. *Parte N° 800194923*). En el PDF cada sección empieza en **página nueva** y va **numerada** (1., 2., 3.).
>   Las fichas nuevas ya traen las tres secciones de la referencia; se agregan más con los botones sugeridos o
>   «+ Sección en blanco», y se ordenan con ▲ ▼. **La sección sin fotos no sale.**
> - Las fotos del anexo **se suben a la nube** al tomarlas (Cámara o Galería), así la ficha sale igual desde
>   cualquier teléfono o computadora. Con **«🔖 Foto de la placa (catálogo)»** y **«⏱️ Última foto del horómetro»** se
>   ponen en una sección las fotos que ya tiene la máquina; puestas ahí, ya no se repiten en el anexo automático
>   del final.
> - **Pie de cada página:** a la izquierda el texto del campo «Pie de cada página» (por defecto *Ficha Técnica -
>   marca · modelo*) y a la derecha **«Página X de Y»**. Al imprimir desde el navegador, desmarque «Encabezados y
>   pies de página» del cuadro de impresión para que no salgan también la dirección web y la fecha del navegador.
> - **«↕ Ordenar como la ficha de referencia»** (en Especificaciones) pone los campos en el orden de la referencia
>   (Fabricante, Modelo / Serie, Placa…) y deja lo demás después, sin borrar nada. Los renglones que no deben salir
>   (Código en el sistema, Encargado, Tapa…) se quitan con ✕.
> - Las «fotos de componentes» de antes, si una ficha las tenía, siguen saliendo como una sección más del anexo
>   (en el formulario esa sección solo aparece en las fichas que todavía tienen alguna; las fotos nuevas van al anexo).
> - **Fichas que ya estaban guardadas:** conservan el título «VISTA GENERAL DEL EQUIPO», su etiqueta y la leyenda
>   de la foto. Para que queden como la referencia, borre esos tres textos en «Fotos de Página 1».
> - El **número de página** sale al imprimir desde **Chrome o Edge** (computadora) y desde Android con el sistema al
>   día. En Safari, Firefox o iPhone la ficha sale igual, pero sin el pie de página.

> **📄 Bandeja de Documentos PDF de Ficha Técnica y guardado sin llenar la base (12/11/2026):**
> Al tocar **«📄 Ficha técnica»** en cualquier máquina o vehículo del Catálogo, la ventana abre directo en la pestaña
> **«📄 Documentos PDF»** (mostrando siempre en la cabecera el **Código/Nombre** y la **🏷️ PLACA** del equipo) y ofrece
> dos pestañas arriba: **«📄 Documentos PDF (N)»** y **«✏️ Plantilla del sistema»**.
> 1. **Subir uno o varios PDF (máx. 15 MB c/u):** puedes escribir un título opcional y pulsar **«📤 Subir PDF(s)»** para
>    seleccionar uno o varios archivos `.pdf` desde el teléfono o la PC. Cada documento queda guardado por máquina en
>    su propia bandeja con título, nombre de archivo, peso, fecha y usuario.
> 2. **Ver, descargar, renombrar y eliminar liberando espacio:** cada documento PDF tiene botones **«👁️ Ver / Abrir PDF»**,
>    **«⬇️ Descargar»**, **«✏️ Renombrar»** y **«🗑️ Eliminar»** (con confirmación en dos toques: **«¿Eliminar? Toca para confirmar»**).
>    Al confirmar la eliminación, se borra el archivo físico en Supabase Storage para **recuperar espacio real de inmediato**
>    y la fila queda marcada con `anulado_at` para auditoría (sin `DELETE` en base de datos).
> 3. **Las fichas ya creadas en el sistema no se pierden:** si el equipo tiene ficha creada con el editor del sistema,
>    aparece arriba en la misma bandeja la tarjeta **«📋 Ficha Técnica del Sistema (Guardada)»** con botones para
>    **«👁️ Ver / Descargar PDF»**, **«📥 Guardar como documento en la lista»** (congela una copia en la bandeja con fecha),
>    **«✏️ Editar plantilla»** y **«🗑️ Eliminar ficha de plantilla»** (en dos toques, borrando también sus fotos de anexo
>    del almacenamiento).
> 4. **Guardado liviano mientras escribes:** en la pestaña **«✏️ Plantilla del sistema»**, los cambios mientras tecleas se
>    guardan **solo localmente en el dispositivo** y únicamente se envían a Supabase cuando pulsas explícitamente
>    **«💾 Guardar»** o **«📄 Exportar PDF»** (limpiando además del almacenamiento las fotos de anexo que hayas quitado).

**Los vehículos también:** la tarjeta de cada 🚗 vehículo tiene su mismo botón
**«📄 Ficha técnica»** — abre el mismo editor y permite exportar con sus datos (marca, modelo, placa, serial, capacidad del
tanque en L, rendimiento en km/L, empresa, encargado y sus fotos). Lo que un vehículo no
tiene (horómetro, aceite, tapa) simplemente no sale.

**📄 Reporte de CONTEO de equipos (desde el Catálogo), con todos los datos reales
(05/08/2026):** sigue siendo **sin horas ni precios** (para eso está Control de maquinaria), pero
ahora trae el detalle completo de cada equipo, no solo el conteo. Muestra, en este orden:
1. **Total general** de equipos.
2. **Por empresa** — cuántos equipos tiene cada empresa.
3. **Detalle por empresa** — bajo cada empresa, cada equipo sale con: **Equipo (código),
   Clasificación, Serial, Placa, Sector, Edificio o Referencia** (el edificio si la referencia
   coincide con uno del catálogo oficial; si no, la referencia tal como está escrita — nunca los
   dos a la vez), **Inspector ☀️ Día** e **Inspector 🌙 Noche** (los asignados por **✅ CHECK
   MÁQUINA**, uno por turno — puede haber uno distinto en cada turno), y **Estado**.
- **Alcance:** elige **General (todas)** o una **empresa**.
- **Filtro por CLASIFICACIÓN — lista desplegable con casillas:** toca **"🔎 Filtrar por
  clasificación"** para abrir la lista, **escribe** (ej. *"excavación"*, *"remoción"*, *"volteo"*)
  y **tilda ☑** una o varias clasificaciones para ver solo esas (ej. todos los equipos de
  remoción y excavación de una sola vez). Los equipos sin clasificación cargada aparecen bajo
  **"Sin clasificación"**, no se esconden. Botón **⬇️ Descargar PDF (conteo)**.

> **🏢 Varias empresas a la vez (15/08/2026):** el alcance del reporte ya **no es una sola
> empresa**. Las pastillas de empresa ahora son **casillas** y se pueden marcar **varias**:
> marca GOLDEN y LICCIONE y el PDF sale con las dos, agrupadas por empresa como siempre.
> **General (todas)** no es una empresa más — al tocarla se **limpia** la selección y el
> reporte vuelve a salir completo. Arriba se indica cuántas llevas marcadas, y aparece el
> enlace **"✕ Quitar la selección (volver a general)"**. El título del reporte se adapta:
> con una o dos empresas las nombra (*"Conteo de equipos — GOLDEN + LICCIONE"*) y de tres
> en adelante resume (*"Conteo de equipos — 3 empresas"*), porque los nombres completos no
> caben. Los filtros de **estado** y **clasificación** siguen aplicándose encima de lo que
> hayas marcado.

> **☑️ Incluir el inspector asignado (15/08/2026):** justo encima del botón de descarga hay una
> casilla que decide si el PDF trae las dos columnas **Inspector ☀️ Día** e **Inspector 🌙 Noche**.
> Viene **tildada**, que es como salía el reporte hasta ahora: quien no la toque descarga
> exactamente el mismo documento de siempre. Al destildarla el PDF sale **solo con el conteo**
> (equipo, clasificación, serial, placa, sector, edificio y estado), y el botón cambia a
> **"⬇️ Descargar PDF (solo conteo)"** para que sepas qué vas a bajar antes de tocarlo. Sirve
> para cuando el reporte es para alguien que solo necesita cuántos equipos hay y dónde están:
> las dos columnas de inspector estrechan el resto de la tabla y no le aportan nada.

### 4.5. Control de maquinaria (las horas que trabaja cada máquina)
Esta es la parte del **día a día**. Aquí anotas **cuántas horas trabajó** cada máquina.

> **🔗 Control y el Reporte por Empresa dan las MISMAS horas (16-ago-2026).** Antes no
> cuadraban: durante el turno, Control mostraba **0 h** en una máquina que el Reporte por
> Empresa ya daba trabajando, porque Control solo veía las horas ya **guardadas** y el reporte
> contaba además la **jornada abierta**. Ahora los dos usan el mismo cálculo:
> - una jornada **abierta hoy** cuenta **lo ya guardado + lo que lleva el tramo en curso
>   desde su inicio real** — con tope de **12 h** y sin pasarse de lo que de verdad ha
>   durado el turno (hasta el 02-oct-2026 contaba desde las 7:00 am/pm nominales, porque
>   en ese entonces el inicio se anclaba ahí; ver la nota del 08-oct abajo);
> - los **días pasados** no cambian **nada**: muestran exactamente lo que quedó guardado, así
>   que **los cierres y los pagos ya hechos siguen igual**.
>
> Lo que ves en Control durante el turno es una **estimación en curso** que va subiendo hasta
> que el inspector cierre la jornada — igual que el Reporte por Empresa.

> **⏱️ Parada → reactivación: las horas de antes YA SE SUMAN con las de después
> (08-oct-2026, a pedido: «cuando marcan una máquina parada o averiada y la reactivan, no
> suma las horas de antes con las que hizo después»).** Al marcar la **parada o avería**
> con la jornada andando, las horas hasta ese momento **se guardan solas** (eso siempre
> funcionó: parar no borra trabajo). El problema era lo que se **veía en vivo** después de
> reactivar: las pantallas mostraban solo el **tramo más largo** — con 2 h antes de la
> parada y 1 h después decían «2 h» en vez de «3 h». Venía de un cambio del 02-oct: antes
> de esa fecha, reiniciar re-anclaba el inicio a las 7 am/pm y «lo transcurrido» ya incluía
> lo de antes; al pasar el inicio a la **hora real**, ocho vistas en vivo se quedaron con
> la regla vieja. **Ahora todas suman igual** (una sola fórmula compartida): lo guardado +
> el tramo nuevo, sin contar doble si el re-inicio se teclea hacia atrás y sin bajar nunca
> lo guardado. Se nota en: el **teléfono del inspector** («Este tramo: …» y «Σ Acumulado
> del turno: … h»), **Control**, **Catálogo** e **Inicio**, **Inspecciones** (horas reales
> y eficiencia), **Supervisión** y los informes por jornada y por empresa con la jornada
> abierta. **Lo guardado no cambió**: los días cerrados y los pagos no se mueven.

> **🚫 Días futuros bloqueados (19-ago-2026):** solo se pueden cargar horas a **días pasados** o
> al **día en curso**. Un día que **todavía no ha transcurrido** no puede tener horas: sale
> marcado **"🚫 Día futuro — no se pueden cargar horas"** con los botones (—/6h/12h) y los campos
> de parada/extra **deshabilitados**. La base de datos también lo blinda.

**Anotar el trabajo de un día:**
1. Elige la **semana** con las flechas ◀ ▶ o el calendario.
2. Abre la empresa y luego la máquina.
3. Por cada día verás **☀️ Día** y **🌙 Noche**. Toca:
   - **—** si no trabajó,
   - **Medio · 6h** si trabajó medio turno,
   - **Completo · 12h** si trabajó el turno completo.
4. Si te lo pide, escribe el **operador** de ese turno.
5. Todo **se guarda solo**.

> **Rol ANALISTA (actualizado 06/08/2026):** puede **poner y quitar horas** libremente
> (día/noche, parada y extra), **incluso las que ya estaban cargadas** — ya no aparece el 🔒 que
> antes bloqueaba corregir un valor existente. Lo único que sigue sin poder tocar es el
> **PRECIO** de la jornada; eso lo sigue haciendo solo un **administrador**. Los cambios de horas
> del analista quedan igual con su rastro (ajuste manual) en **🕒 Ver tramos**.

**🕒 Ver tramos (detalle de cada arranque/parada del día):**
- Junto al total de horas de cada día, hay un botón **"🕒 Ver tramos"**.
- Muestra, uno por uno, cada tramo de trabajo que se registró ese día: hora de inicio → hora de
  parada, cuántas horas duró, y por qué se cerró (🏁 cierre manual del inspector, 🔧 parada por
  avería, 📍 parada/no trabajó, 🤖 cierre automático del sistema —**día a las 7:00pm, noche a la
  1:00am**—, o ✏️ un ajuste manual hecho aquí mismo). Es **solo de consulta** — sirve para revisar y
  confiar en el total, no para editarlo (los ajustes se siguen haciendo con los campos de siempre).

> **⚙️ CIERRE MANUAL DE JORNADAS (26/09/2026, pedido del cliente).** El **barredor automático
> de las 7 está APAGADO** (interruptor `jornadas_cierre_config` en la base; se puede volver a
> prender sin tocar código). Desde hoy **cerrar la jornada es del inspector**:
> - Una jornada olvidada **queda ABIERTA y visible** en el tablero — nadie la cierra a las 7pm.
> - **Cerrar tarde no regala horas:** el cierre banca solo hasta el **fin nominal del turno**
>   (día 7:00pm · noche 7:00am, tope 12h), igual que hacía el barredor. Extras aparte.
> - **Sin choques:** al **iniciar la siguiente jornada** de esa máquina, el teléfono **liquida
>   solo** cualquier jornada vieja abierta — bancada hasta su fin nominal — y queda en la
>   bitácora como «cierre rezagado». Control puede corregir horas como siempre.
> La regla de abajo sigue valiendo para el **cierre anticipado** (motivo obligatorio).
> **🕐 La hora en que finalizó (20/10/2026, a pedido).** Al tocar **🏁 FINALIZAR JORNADA**, el
> inspector puede escribir la **hora real en que la máquina paró** (ej. 17:00) — útil cuando se
> llega a cerrar más tarde: las horas se cuentan **hasta esa hora**, no hasta el momento del
> toque. Vacío = ahora mismo (el cierre de siempre). La hora no puede estar en el futuro ni ser
> anterior al inicio de la jornada, declarar una hora pasada del fin del turno **no regala
> horas** (topa a las 7), y si la hora declarada es anterior al fin del turno el cierre cuenta
> como **anticipado** y pide su motivo. La vista previa dice cuántas horas van a quedar antes de
> confirmar, y la hora declarada queda en la bitácora.
> **⚠️ Regresión corregida el 20/10/2026:** una reescritura del 19/10 hizo que el barredor
> ignorara el interruptor y cerrara todas las jornadas a las 7:00pm. Se repuso el candado: con el
> interruptor apagado, el servidor no cierra nada.

> **🌙 Las 7pm no borran el día en el teléfono (21/10/2026, reporte del cliente: «después de
> las 7pm le salían todas las máquinas pendientes — cerraron su jornada y no debería ser
> así»).** El inspector que cubre **ambos turnos** pasa a turno noche a las 7:00pm en punto, y
> sus máquinas de día —las que él mismo acababa de **finalizar** y también las aún
> **abiertas**— se mostraban como **pendientes**, como si el día no hubiera existido. Ahora,
> mientras la jornada de noche no arranque, cada máquina se muestra **como quedó su día**: la
> **abierta** sigue «🟢 en jornada» (nada se cierra solo: la cierra el inspector cuando pueda) y
> la **finalizada** (o declarada) se ve **cerrada**. Vale toda la noche —el día de negocio va
> hasta las 7am— y al iniciar la jornada de noche pasa a «iniciada» como siempre. Es **solo
> para el que cubre los dos turnos**: al inspector solo-de-noche no se le toca su lista de
> pendientes por iniciar.

> **Cierre de jornada (regla firme):** el **DÍA cierra a las 7:00pm** y la **NOCHE a la 1:00am**
> (permanencia de noche = 6h). **Excepción LUMINARIA:** las **luminarias** (torres/equipos de
> iluminación) trabajan **toda la noche (7pm→7am)**, así que su jornada de **noche cierra a las 7:00am
> (12h)** — igual pueden cerrarse a mano antes. El único equipo que trabaja **24h** y **nunca** se
> auto-cierra es el **COMPRESOR CON MARTILLO (serial 79669)**. Quien opera puede **finalizar manualmente antes**, pero
> si cierra **antes de la hora de fin del turno** (día <7pm / noche <7am) el sistema le exige
> **OBLIGATORIO el MOTIVO del cierre**. **(Regla 15-ago-2026:)** esto aplica ahora a **TODO cierre
> anticipado, sin excepción** — incluye las máquinas del inspector **"SOS LA GUAIRA"** (siempre
> activas) y los **camiones** cerrados desde **Patio**, **Asistencia de camiones** o el **escaneo de
> QR de la máquina**. Así el motivo queda **siempre registrado** y se ve en la lista de
> **🏁 Cerradas / finalizadas**.
- Si un día no tiene tramos (por ejemplo, uno de antes de que existiera esta función), el total
  de arriba sigue siendo válido — simplemente no hay desglose para ese día.

**⚠️ Marcar un equipo averiado (rápido, desde el control):**
- Arriba, toca **⚠️ Marcar equipo averiado**.
- Elige de la **lista desplegable** la **🏢 empresa** y luego el **🚜 equipo** (se muestra con su
  **serial / placa** para no confundirlo). Puedes escribir para buscarlo.
- Escribe el **motivo** de la avería (opcional) y toca **⚠️ Marcar averiado**.
- El equipo queda **No operativa**, **sale del control** y se crea el **reporte de avería**, que
  aparece en la pestaña **⏳ Averías** de **🔧 Servicio de Maquinaria**. Ahí el taller lo **cierra
  cuando lo atiende**, pero eso **NO vuelve a poner la máquina operativa**: para reactivarla la
  marcas tú otra vez aquí en el Control, o lo hace el **coordinador desde su panel QR**.

  > **🧹 Ya no se abre un expediente de taller invisible (02/09/2026).** Hasta hoy, marcar un
  > equipo averiado desde aquí **también** abría por detrás un *expediente de reparación*. Eso tenía
  > sentido cuando Servicio tenía una pestaña **🔧 En reparación** para gestionarlo — pero esa
  > pestaña **se quitó el 17 de agosto** a pedido del cliente, y nadie desconectó lo que la
  > alimentaba. Resultado: durante dos semanas cada marcado dejó un expediente que **no se veía en
  > ninguna pantalla, que nadie podía cerrar**, y que además dejaba a esa máquina **bloqueada para
  > mantenimiento preventivo**.
  >
  > **La regla que lo ordena:** marcar una máquina averiada es una decisión sobre **la máquina**,
  > no sobre **el taller**. Aquí se crea el **reporte** y el marcador de parada — que es lo que el
  > resto del sistema lee — y el expediente de taller nace cuando el taller **recibe** la máquina.
  >
  > **En pantalla no cambia nada:** la máquina se sigue viendo averiada y detenida en todas partes,
  > igual que antes.
  >
  > ⚠️ **Los expedientes que ya se crearon siguen ahí.** Esto detiene la sangría, no la limpia. Si
  > una máquina aparece bloqueada al enviarla a **🧰 Mantenimiento**, avisa: hay que cerrarle el
  > expediente viejo a mano.

> **🛑 Se retiraron las 12 horas automáticas de las 7:05 pm (19/10/2026).** Hasta esta fecha, un
> proceso diario le acreditaba **12 horas fijas y jornada FINALIZADA** a **toda** máquina con
> inspector de día asignado que hubiera quedado en 0 horas — aunque nadie la hubiera iniciado. Por
> eso los camiones salían con "12 h trabajadas" sin que nadie los escaneara, incluso con la
> automatización del Inspector SOS **apagada** (el interruptor del SOS solo cubría las máquinas del
> propio SOS, no las de inspectores reales).
> **Decisión del cliente:** ninguna máquina recibe horas automáticas; las horas salen **solo** de lo
> que carga el inspector — el inicio de jornada (escaneo o botón) y el horómetro. ~~El cierre
> automático de las 7pm/7am sí sigue~~ → **superado el 20/10/2026: el cierre automático también
> quedó apagado** (regla final del cliente: «ni iniciándose ni cerrándose, ni de SOS ni ninguna» —
> las jornadas las inicia y las cierra el inspector). Las horas cargadas a mano en Control siguen
> igual.
> Además, el mismo día se quitaron los **dos últimos cierres con horas fijas**:
> - El turno **día** de las máquinas del Inspector SOS cerraba con **12 h fijas** sin importar a qué
>   hora arrancó de verdad → ahora cierra con **horas reales**, igual que todo el mundo.
> - La **noche** de las máquinas del SOS la cerraba un proceso aparte **a la 1am con mínimo 6 h
>   fijas** → ese proceso se **retiró** completo; su noche la cierra el cierre general de las 7am con
>   horas reales.

> **🤖 Automatización del Inspector SOS: encender y apagar (21/09/2026).** Solo la ven los
> **administradores**, arriba de Inspecciones.
> El *Inspector SOS LA GUAIRA* **no es una persona**: es el usuario del sistema que cubre las máquinas
> que se quedan sin inspector de verdad. Su automatización son procesos que, sin que nadie toque
> nada, les **inician la jornada** a las 7am y a las 7pm, se la reabren cada 10 minutos y les **llenan
> el turno completo** (y, hasta su retiro general el 19/10/2026, las 12 horas de las 7:05pm).
> - **🟢 Encendida** (como siempre): todo eso sigue pasando.
> - **⏸️ Apagada:** sus máquinas **dejan de iniciar jornada y de sumar horas solas**; solo cuentan
>   las que una persona inicie.
> - **Apagar pide dos toques**, porque esas horas son las que se le pagan a las empresas. Encender es
>   de uno. Hace efecto en el próximo ciclo (máximo 10 minutos). Queda quién lo cambió y cuándo.
> - **Lo que NO cambia:** las jornadas ya abiertas se **cierran normal** (si no, quedarían sumando
>   horas para siempre); las máquinas sin inspector se le siguen asignando; y sus máquinas siguen
>   saliendo como **"trabajando"**, nunca paradas ni averiadas.
> **🛑 Retirada del todo (20/10/2026, pedido textual: «no debería estar activándose ninguna máquina
> automáticamente, ni iniciándose ni cerrándose, ni de SOS ni ninguna»).** Los procesos que iniciaban
> jornadas del SOS (7:05am, 7:05pm, el reafirmador de cada 10 minutos y el llenador del turno
> completo) quedaron **desprogramados del servidor**: ya no corren, ni con el interruptor encendido.
> El interruptor de arriba queda **sin efecto** — si algún día se quisiera de vuelta, hay que
> reprogramar los procesos en la base, no basta encenderlo. El **21/10/2026 el interruptor se
> escondió de la pantalla** (quedaba decorativo y confundía); el código sigue ahí, tras una bandera. Además se corrigió una trampa: si la
> configuración del interruptor se perdía (p. ej. al restaurar la base), la automatización **se
> encendía sola**; ahora sin configuración queda **apagada**.
> - Quien no es administrador **no puede verlo ni cambiarlo**: lo impide la base, no solo la pantalla.

> **🛑 RETIRADO el 28-oct-2026** (pedido: «el inspector SOS no debe activar máquinas ni nada»):
> las máquinas del inspector SOS **ya no salen siempre trabajando**. Se ven como cualquier otra:
> si las marcan **paradas o averiadas, así salen**, y sus horas paradas **no** se cuentan como
> trabajadas, en el catálogo, Inspecciones, el teléfono, Control y todos los reportes. Lo que
> sigue igual: solo un administrador le asigna máquinas nuevas al SOS. Además, en la base se
> dejaron **sin efecto** todas las funciones del SOS que abrían jornadas, ponían horas o se
> asignaban solas, y nadie las puede ejecutar. Lo de abajo queda como historia.

**🟢 Inspector "SOS LA GUAIRA" — máquinas siempre trabajando (RETIRADO el 28-oct-2026):**
- Las máquinas asignadas al inspector **SOS LA GUAIRA** **nunca se muestran como parada ni averiada**:
  siempre cuentan como **trabajando** y sus horas paradas se cuentan como **trabajadas** — en el
  catálogo, el panel de Inspecciones (contadores), el teléfono y todos los reportes (por inspector,
  resumen y por empresa).
- Si a una de esas máquinas se le reporta una avería/parada, el ticket **sí queda** en **Servicio
  de Maquinaria** (para el mecánico), pero **no cambia su estado** de trabajando en las inspecciones.

> **📊 Reporte del día por empresa — TODAS las máquinas (15-ago-2026):** el PDF **📊 REPORTE DEL DÍA
> POR EMPRESA** ahora lista **todas las máquinas de cada empresa MENOS las retiradas/eliminadas**,
> agrupadas por estado: **✅ Activas** (trabajaron), **🔴 Averiadas / Paradas**, **⏳ Esperando
> instrucciones** y **⏳ Pendientes por iniciar**. Antes solo salían las que tuvieron actividad
> (trabajaron, avería o parada) y se omitían las de 0 actividad y las en espera.
>
> **🔴 Averiadas y 🟡 Paradas ahora van SEPARADAS (20-ago-2026):** el bloque rojo que englobaba
> las dos cosas se dividió en **dos renglones distintos**, porque no es lo mismo una máquina
> dañada que una que simplemente no trabajó:
>
> - **🔴 Averiadas** — la máquina tiene una **avería de verdad** pendiente (falla eléctrica,
>   mecánica, hidráulica…). Salen en **rojo**.
> - **🟡 Paradas** — la máquina **no trabajó pero no está dañada** (sin operador, sin material,
>   esperando…). Salen en **ámbar**.
>
> Si el inspector reporta una avería, el sistema guarda **los dos renglones** (la avería y la
> marca de "máquina parada"): en ese caso **manda la avería** y la máquina sale **una sola vez**,
> en **🔴 Averiadas**. Los bloques **✅ Activas**, **⏳ Esperando instrucciones** y **⏳ Pendientes
> por iniciar** siguen igual, y la **suma de todos** sigue dando el total de máquinas de la empresa.
>
> **☀️ Día y 🌙 noche por separado:** en las columnas **HORARIO DÍA** y **HORARIO NOCHE** cada turno
> dice **qué fue lo que pasó en ESE turno**: **🔴 AVERÍA · \<motivo\>** o **🟡 PARADA · \<motivo\>**.
> Si la máquina trabajó y **después** cayó, la columna muestra las **horas trabajadas** y la **hora**
> en que se averió o se paró (**🔴 AVERÍA 2:15pm** / **🟡 PARADA 2:15pm**). Así se ve de un vistazo si
> se **averió de día y se paró de noche** (o al revés): cada columna lleva **lo suyo**, no se mezclan.

**Sección "En espera" (recibir máquinas):**
- Arriba aparece **🕓 En espera** con las máquinas que **aún no se han recibido**.
- Para recibir una: elige su **fecha de entrada** y toca **📥 Recibir**.
- La máquina pasa a **Operativa** y ya entra al control. **Cada máquina puede tener su
  propia fecha** (no tienen que entrar todas el mismo día).

**Flete / viaje (viajes que hizo el equipo):**
- Dentro de cada máquina toca **➕ Flete / viaje**.
- Escribe la **fecha**, el **nº de viajes** y el **precio por viaje**; el sistema calcula el total.
- Ese monto se **suma al TOTAL POR PAGAR** de la empresa **en la semana de esa fecha** (sale en el reporte).
- Puedes registrar **varios** fletes y borrar los que no van con **🗑**.

> **📊 Total del rango (empresa):** justo **debajo del botón "🚚 Flete general de \<empresa\>"** sale el
> **total de horas** y el **total en $** de **toda la empresa** en el rango de fechas seleccionado
> (suma de sus máquinas).
>
> **📊 Total del rango por máquina:** debajo del **botón de flete de cada máquina** (y en su resumen
> compacto cuando la tarjeta está cerrada) sale su **total de horas** y su **total en $** del rango
> (horas × precio/hora). Si la máquina no tiene precio, dice *"sin precio"*.

**Precio por RANGO de fechas (lo nuevo):**
- En el Control, toca el **nombre de una máquina** para abrir su precio. Ahí eliges el
  **rango de fechas** (desde/hasta; por defecto el corte que estás viendo) y ese precio
  queda fijo **solo en ese rango**.
- **Cambiar el precio de un rango NO afecta los reportes de otros cortes.** Ejemplo: un
  camión puede valer **500 del 6 al 12** y **750 del 26 al 05**, y cada corte muestra su
  propio número.
- **Switch 🔒 "Blindar precio a estas fechas"** (viene activado): **clava** el precio en
  esas fechas. Si el precio **sube en otra semana, esta no cambia**; y si lo **modificas,
  solo afecta esa semana**. El **Informe por jornada** y **Control de Pagos** usan ese mismo
  precio blindado (el reporte **Maquinaria** no muestra precios ni montos en $ — ver más abajo).
- **💲 Cambiar un precio ya no reescribe lo pasado (14/09/2026).** Desde hoy el sistema anota
  cada cambio de precio con la **jornada desde la que rige**. Una jornada **sin precio blindado**
  se cobra con el precio que tenía **ese día**, no con el de hoy. Si guardas un precio **sin
  blindar**, rige **desde la jornada de hoy** y los días anteriores conservan el suyo. Lo mismo
  pasa con **Sincronizar tabulador** en Control de Pagos. Para corregir días que ya pasaron,
  usa el precio **blindado** con el rango de esas fechas. Los días anteriores al 14/09/2026 no
  tienen historial: siguen como estaban hasta que alguien cambie el precio.
- **Si no cambias el precio, se mantiene el de la semana anterior** (arrastre automático):
  una jornada sin precio propio hereda el último precio que pusiste en una fecha anterior
  de esa misma máquina. Solo tocas el precio cuando **cambia**.
- **Para corregir un corte con precio equivocado:** ve a esa semana, toca la máquina, pon
  el precio correcto con el rango de esas fechas y Guarda. El reporte de ese corte se
  actualiza al instante y los demás no se tocan. Funciona esté el corte **abierto o cerrado**.
- Al **cerrar un corte**, el sistema **congela el precio**: respeta el precio por rango ya
  fijado y a las jornadas sin precio propio les pone el precio actual de la máquina.
- **Reporte 🚜 Maquinaria (17/08/2026 — ahora es SOLO maquinaria, ya no incluye vehículos):** vive
  dentro de **Reportes**, con sus mismos filtros de **rango de fechas**, **empresas** (checkboxes) y
  **clasificación**. Lista **solo las máquinas que TRABAJARON** en el rango de fechas, cada una con su
  **ficha de catálogo**: **Máquina** (nombre), **Marca**, **Modelo**, **Placa**, **Serial** y
  **Clasificación**. Cada fila tiene un botón **"Ver detalle"** que abre el **historial completo de esa
  máquina** (ver **Trazabilidad e Historial por Equipo** más abajo). El botón **⬇️ PDF** genera la
  misma tabla para imprimir o compartir.
- **🧭 Trazabilidad e Historial por Equipo (nuevo):** pantalla propia dentro de **Reportes →
  Maquinaria** (o tocando **"Ver detalle"** desde cualquier fila del listado de arriba, que
  llega con la máquina ya elegida). Muestra la **historia completa de UNA máquina** en el rango de
  fechas que elijas:
  1. Elige la **máquina** (buscador por código, serial, placa, empresa o encargado) y el **rango**
     (Desde/Hasta).
  2. Toca **"🔎 Consultar historial"**. Aparece un **resumen** (días trabajados, horas totales,
     cantidad de averías y paradas, y tiempo total inactivo), la **lista de paradas/averías** (con
     fecha/hora de inicio, de fin o **"vigente"** si sigue activa, y la duración de cada una), y los
     **días trabajados** con sus horas de día/noche/total.
  3. **"📄 Exportar PDF"** descarga el mismo historial para imprimir o archivar.
- **🔎 Buscar por tipo de equipo (en 📊 Conteo de equipos):** dentro de la vista previa del
  reporte **Conteo de equipos** hay un buscador **con casillas**. Escribe el tipo —por ejemplo
  **"volqueta toronto"**— para filtrar la lista y **tilda** uno o varios tipos; abajo aparece un
  **número grande** con el **total de equipos** y el **desglose por empresa**. Botón
  **"⬇️ PDF de este conteo"** para imprimir el total, la cantidad por tipo y por empresa.

> **📊 Conteo de equipos: los estados reales del Catálogo (20/10/2026, a pedido: «que yo pueda
> seleccionar los estados con los que se trabaja, no solo activas e inactivas» y «no me está
> reflejando lo real del catálogo»).** Dos cosas: **(1) Las tarjetas de arriba** ya no dicen
> Activos/Inactivos/Stand by (solo miraban el campo de retirada: una **averiada** contaba como
> «activa» y no cuadraba con el Catálogo) — ahora son **los mismos seis cubos del Catálogo**, con
> la misma regla en vivo: ✅ Operativa, 🔴 Averiada, 🟡 Parada, ⏳ Esperando instrucciones,
> ⬛ Retirada y 🔁 Transferida a otros, más Total flota; tocas una y ves (e imprimes) su lista.
> **(2) En «Buscar por tipo de equipo»**, las tres pastillas excluyentes (Todas / Solo activas /
> Solo inactivas) se cambiaron por pastillas de **los seis estados**, y se marcan **una o varias**
> (ej. averiadas + paradas juntas); cada pastilla dice cuántas máquinas hay en ese estado, sin
> marcar ninguna salen **todas** (como antes). La avería/parada es la **vigente en vivo** (respeta
> la reactivación por jornada nueva), igual que la ficha de la máquina. **🤫 El membrete no delata
> el alcance (mismo día, a pedido: «que eso no salga en el reporte»):** el papel ya no dice arriba
> «5 tipo(s) · estados · empresas · por empresa» — los estados marcados van al **nombre del
> archivo** (ej. «Conteo de equipos (averiada + parada)») y al cuadro **«Alcance de este
> informe»**, que se apaga con su pastilla de siempre. Lo **único** que el membrete sigue diciendo
> sí o sí son los **equipos excluidos** a mano, porque ese número es de una selección y callarlo
> sería mentir.

> **🚫 Conteo de equipos: quitar «Empresa» y «Responsable» del membrete (20/10/2026, a pedido).**
> En **«¿Qué se oculta en el PDF?»** hay una pastilla nueva **«🚫 Empresa y responsable»**: apaga
> las **dos rayas en blanco** que salen arriba del papel para llenar a mano (*Empresa: ______ /
> Responsable: ______*). **Nace apagada**, así que quien no la toque descarga el mismo papel de
> siempre; encendida, el membrete queda solo con el logo, el título y la fecha. Como todas las
> pastillas, se declara en el **nombre del archivo** («sin firmas») y **no cambia ningún total**.
> ⚠️ Solo afecta a **este** reporte: los demás papeles con el mismo membrete siguen con sus rayas.

> **🛠️ Conteo de equipos: lo destildado ya no sale (19/09/2026).** Se corrigió una falla: al
> destildar máquinas en **"🚜 Escoger máquinas"** el rótulo decía bien *"15 de 18"*, pero el número
> grande, los m³ y el **PDF seguían con las 18**. El conteo no se enteraba del cambio hasta que se
> tocaba otra cosa (el estado o "Agrupar por"), por eso a veces parecía funcionar. Ahora se
> recalcula en el acto: lo que destildas deja de contar y no sale en el PDF.
> También se arregló el **logo de Golden Touch** del membrete, que salía **recortado por los lados**:
> el logo nuevo es ancho (emblema + nombre + RIF) y se estaba metiendo a la fuerza en un cuadrado.
> Ahora sale completo, acá y en el reporte volumétrico.

> **🚜 Escoger máquinas (11/09/2026).** Tildar un tipo mete a **todas** sus máquinas, que es lo
> que se quiere casi siempre. Para cuando no, debajo de la lista de tipos hay un desplegable
> **"🚜 Escoger máquinas"** que dice cuántas entran de cuántas hay (por ejemplo *14 de 17*).
> Ábrelo y verás **una casilla por máquina**, todas marcadas: **destilda las que NO quieres**.
> Sirve igual para las dos cosas que se necesitan: **dejar fuera** las dos que están en el taller,
> o **quedarse con una sola** (toca *"✕ Quitar todas"* y marca la que quieras).
>
> - Tiene su **propio buscador** por código, placa, serial o empresa, y los botones
>   *"✓ Incluir todas"* y *"✕ Quitar todas"* trabajan **sobre lo que estés viendo**: con el
>   buscador puesto, no barren en silencio las que quedaron escondidas.
> - Cada máquina sale con su **código y su placa o serial**, porque hay varias que se llaman
>   igual (tres *RETROEXCAVADORA*) y si no, no se sabe cuál estás destildando.
> - **Todo lo de abajo le hace caso:** el número grande, el total en m³, el promedio, el mayor,
>   el menor, el listado y el PDF. No hay forma de que el papel liste un equipo que la pantalla
>   no muestra.
> - **El PDF avisa que le faltan equipos**, en el encabezado y en el cuadro de alcance, y el
>   archivo se descarga con otro nombre. Eso **no se puede apagar** con las pastillas de
>   "¿qué se oculta?": un conteo de una selección no puede parecer un conteo de toda la flota.
> - Si dejas fuera **todas**, el botón del PDF se apaga y te lo dice: un conteo en cero no es un
>   informe. Al cerrar y volver a abrir el conteo, todo arranca marcado otra vez.

- **🗺️ Zona real por GPS — igual al Mapa (botón en 📊 Conteo de equipos, 08/08/2026):** el conteo
  normal por zona **reparte 50/50** las máquinas que no tienen GPS cargado (para que el total de
  Este/Oeste cuadre con el total general). Este botón, en cambio, genera un **PDF que solo cuenta
  Este/Oeste con la ubicación GPS real** de cada máquina —el mismo cálculo que usa la pantalla del
  **Mapa**, sin adivinar—, y **lista aparte** las máquinas **sin GPS** en vez de repartirlas al azar.
  Úsalo cuando necesites el conteo por zona 100% real; usa el conteo normal cuando necesites que el
  total cuadre siempre con la cantidad de equipos.

> **🚚 Asistencia de camiones: los retirados ya no cuentan como ausentes (31/08/2026).** Esa
> pantalla listaba **todas** las máquinas de la base, incluidas las **retiradas** y las
> **eliminadas del catálogo**. No solo ensuciaban la lista: entraban en el contador de
> **AUSENTES**, que es el número que se mira. Un camión que se fue de la obra hace meses aparecía
> todos los días como si hubiera faltado. Ahora pasan lista solo los camiones que **están** en la
> obra (las que están *"en espera"* sí entran: están en el patio, solo que sin trabajo asignado).
> Además, si la consulta falla, **lo dice**, en vez de mostrar una lista vacía que se lee como *"no
> vino nadie a trabajar"*.

- **📍 Ubicaciones tácticas (botón en 📊 Conteo de equipos):** genera el **"INVENTARIO DE
  MAQUINARIA"** en PDF, con el **membrete oficial del Plan Venezuela Renace** (ola tricolor y
  logotipo) y, desde el **06/09/2026**, el **logo de Golden Touch** a la izquierda del título.
  El encabezado trae la **Fecha** (se llena sola) y dos líneas en blanco —**Empresa**
  y **Responsable**— para completar a mano al imprimirlo, porque el reporte cubre a LICCIONE y a
  GOLDEN TOUCH a la vez. Cuenta el **mismo
  universo que el Catálogo** (TODAS las máquinas menos las RETIRADAS). Trae las máquinas **agrupadas
  por EMPRESA en dos grupos**: **LICCIONE** (sus máquinas) y **GOLDEN TOUCH** (las de Golden + TODAS
  las demás empresas), cada una con su **marca y modelo** (en **columna propia**: CAT 320,
  Komatsu PC200…), su **placa / serial** (también en columna propia), su **ubicación real**
  (referencia + sector Este/Oeste y subzona
  por GPS: Macuto, Caraballeda, Aeropuerto…) y **estado** (Operativo / Inoperativo / En espera). Las
  máquinas **sin ubicación cargada** salen como **"Desplegadas por todo el territorio de La Guaira"**.
  **Arriba** trae la cantidad de maquinaria por empresa; cierra con un **conteo por clasificación**.
  El reporte va **100% por empresa** (ya **no** trae los resúmenes por zona Este/Oeste).
  El archivo se descarga como *"Reporte - Inventario de maquinaria"*.

  > **📑 TRES informes, con un solo botón (01/09/2026).** Encima del botón hay una fila de
  > pastillas: **¿QUÉ EMPRESAS SALEN?** Se escoge una y se descarga. Vale igual con y sin el
  > switch de **personal**.
  >
  > | Pastilla | Qué máquinas salen | Cómo se agrupan |
  > |---|---|---|
  > | 🏢 **Solo las nuestras** | Liccione y Golden Touch, nada más | Dos secciones |
  > | 🤝 **Todas, sin separar** | Todas | Dos secciones: las subcontratadas van dentro de GOLDEN TOUCH |
  > | 🏗️ **Todas, por empresa** | Todas | Una sección por empresa, con su nombre real |
  >
  > **La del medio es la de siempre y viene marcada por defecto**, así que quien no toque nada
  > sigue sacando el mismo papel de antes.
  >
  > **La regla, tal cual se acordó: subcontratada es todo lo que NO sea Liccione ni Golden
  > Touch** (La Veglia, Costa Brava, y las que vengan). Antes el reporte no sabía distinguirlas:
  > tenía dos sacos fijos y el de *Golden Touch* se tragaba a todas las demás empresas. Por eso
  > una máquina de La Veglia salía impresa bajo el nombre de Golden Touch.
  >
  > ⚠️ **Esa regla no está en la base de datos, está en el código** — no hay ninguna casilla en
  > la pantalla de Empresas que diga si una es propia o subcontratada. Si mañana entra otra
  > empresa propia, hay que avisar para agregarla.
  >
  > **Por eso cada PDF cierra con un cuadro «🧾 Alcance de este informe»** que dice cuál de los
  > tres es, **qué empresas entraron**, **cuáles quedaron fuera** y cuántos equipos trae de la
  > flota total. Es a propósito: como "propia" se decide por el **nombre** de la empresa, y ese
  > nombre lo escribió una persona en el catálogo, si alguna está cargada con un error de tipeo
  > podría caer en el saco equivocado. Ese cuadro lo deja a la vista **en el papel**, en vez de
  > que se descubra en una reunión.
  >
  > **El nombre del archivo también lleva el alcance** (*"…(solo Liccione y Golden Touch)"*,
  > *"…(todas sin separar)"*, *"…(por empresa)"*). Son tres papeles muy parecidos: si se
  > llamaran igual, el segundo pisaría al primero en la carpeta de descargas.
  >
  > En **🏗️ Todas, por empresa** el orden es: **Liccione**, **Golden Touch**, después las
  > subcontratadas de la A a la Z, y **«Sin empresa» de último** — ese es el cajón de las
  > máquinas a las que no les cargaron la empresa en el catálogo, y salen en los informes 2 y 3
  > pero **no** en «Solo las nuestras».
  >
  > Las **camionetas pick-up del módulo de Vehículos** salen en los tres: no tienen empresa
  > cargada, están a disposición de los encargados de SOS La Guaira.

  > **🏷️ Marca y modelo, en su propia columna (31/08/2026):** a pedido del cliente el
  > inventario ahora imprime la **MARCA** y el **MODELO** de cada máquina en una columna aparte,
  > entre *"Equipo / Tipo"* y *"Placa / Serial"*.
  >
  > **Ojo con esto, que es lo que confunde:** son **tres campos distintos** de la ficha de la
  > máquina. El **tipo** es qué clase de equipo es (excavadora, volteo…), la **marca** es de
  > quién es (CAT, Komatsu, Kodiak…) y el **modelo** es cuál (320, PC200, D6…). Antes el
  > reporte imprimía el **tipo** haciéndolo pasar por marca —con su etiqueta 🏷️ y todo—, y la
  > tabla de *"Desplegadas por todo el territorio"* tenía una columna que **decía**
  > *"Marca/Modelo"* pero adentro mostraba el tipo. Las dos ya muestran el dato correcto.
  >
  > **Si la columna te sale con un guión (—)** es que esa máquina **no tiene la marca ni el
  > modelo cargados en su ficha**: no es una falla del reporte, hay que llenarlos en el
  > **Catálogo de maquinaria**. El **tipo** sigue saliendo, en gris, junto al código del equipo.
  > En las **pick-up** se muestra marca y modelo, y si la máquina no los tiene, el tipo.

  > **🚫 ¿Qué se oculta? — pastillas para recortar el inventario, y el logo de Golden Touch
  > (06/09/2026).** Dos cosas nuevas, a pedido del cliente.
  >
  > **Uno, el logo.** El encabezado del inventario ahora lleva el **logo de Golden Touch** (el
  > isotipo naranja y gris) a la **izquierda** del título *"INVENTARIO DE MAQUINARIA"*; el del
  > Plan Venezuela Renace y la ola tricolor siguen igual, a la derecha. Sale en los **tres
  > informes**, con y sin personal. Va **incrustado en el sistema** —no depende de internet ni
  > de una URL—, igual que el del Plan.
  >
  > **Dos, las pastillas.** En 📊 Conteo de equipos, debajo de la fila *¿QUÉ EMPRESAS SALEN?* y
  > antes de los botones de Ubicaciones tácticas, hay una fila nueva: **¿QUÉ SE OCULTA?**, con
  > **diez pastillas que se pueden encender varias a la vez** (no son excluyentes como las de
  > empresas). **Por defecto ninguna está encendida**, así que quien no toque nada saca el mismo
  > papel de siempre. Debajo dice en criollo qué se va a ocultar antes de descargar (*"Sale
  > completo."* o *"Se oculta: marca · Este/Oeste."*). Vale igual con y sin el switch de
  > **personal**.
  >
  > | Pastilla | Qué se oculta |
  > |---|---|
  > | 🚫 **Marca** | La columna *"Marca / Modelo"* del listado pasa a decir solo *"Modelo"* y muestra solo el modelo |
  > | 🚫 **Modelo** | Al revés: la columna pasa a decir solo *"Marca"*. **Si se encienden las dos, la columna desaparece** del listado |
  > | 🚫 **Placa / Serial** | Desaparece la columna *"Placa / Serial"* del listado de maquinaria |
  > | 🚫 **Ubicaciones** | Desaparece la columna *"Ubicación"* del listado de maquinaria (la de *"Este · Macuto · referencia"* o *"Desplegadas por los sectores estratégicos"*) |
  > | 🚫 **Este / Oeste** | Desaparecen las columnas 🟢 Este / 🟠 Oeste de *"Cantidad de maquinaria por empresa"* y de *"Total por tipo de maquinaria"* (quedan solo Empresa/Tipo y Cantidad); desaparece la nota de que las volquetas y torontos pernoctan en Camurí Chico (ESTE); en la columna Ubicación de cada máquina ya no sale el *"Este ·"* / *"Oeste ·"* adelante (queda la subzona y la referencia: *"Macuto · Edificio X"*); y con personal, los coordinadores e inspectores salen en **una sola lista**, sin repartir por zona |
  > | 🚫 **Nombre de empresas** | No sale el nombre de ninguna empresa: desaparece el cuadro *"Cantidad de maquinaria por empresa"* (el total sigue en los cuadros por tipo y por clasificación), el listado sale en **un solo bloque** sin cabeceras por empresa, el título de la sección dice solo *"Maquinaria"*, y el cuadro de alcance dice **cuántas** empresas entraron pero no cuáles. El alcance se describe sin nombrarlas (*"Solo las empresas propias"* / *"Todas las empresas"*), también en el nombre del archivo. **El logo de Golden Touch del membrete se queda**: es un logo, no un nombre, y se pidió aparte |
  > | 🚫 **Listado por máquina** | **Solo el conteo resumido**: desaparece entera la sección *"Maquinaria por empresa"* (el listado máquina por máquina). Quedan los resúmenes de arriba —cantidad por empresa, total por tipo, cantidad por clasificación— y, con personal, los totales por departamento y los coordinadores e inspectores. Las otras pastillas de columnas dejan de tener efecto porque ya no hay listado |
  > | 🚫 **Total por tipo** | Desaparece el cuadro *"Total por tipo de maquinaria"* (Jumbo, Payloader… con su Este/Oeste) |
  > | 🚫 **Cantidad por clasificación** | Desaparece el cuadro *"Cantidad por clasificación"* |
  > | 🚫 **Alcance del informe** | Desaparece el cuadro *"🧾 Alcance de este informe"* del final. **OJO:** con esta encendida, lo único que sigue diciendo qué se ocultó es el **nombre del archivo** |
  >
  > Así, **con las siete primeras encendidas queda solo el total por tipo y la cantidad por
  > clasificación** (pedido del cliente: *"si desactivo todo, solo me quedaría clasificación y tipo"*);
  > y con las diez, solo el membrete.
  >
  > El membrete ya **no lleva subtítulo** (la línea *"Operación Rescate y Esperanza – La Guaira ·
  > Todas las empresas · Sin marca…"* que iba bajo *Responsable*): se quitó a pedido del cliente el
  > 07/09/2026.
  >
  > ⚠️ **Los totales no cambian con las pastillas.** Se ocultan columnas, textos o el listado
  > entero, no máquinas: el número de equipos es el mismo con o sin pastillas.
  >
  > **Y la red de seguridad, igual que con el alcance: lo que se ocultó queda escrito en el
  > papel.** El cuadro «🧾 Alcance de este informe» del final agrega una línea *"Campos ocultos:
  > marca · Este/Oeste. Los totales son los mismos."* cuando hay algo oculto, y
  > el **nombre del archivo** lo lleva (p. ej. *"Reporte - Inventario de maquinaria (todas sin
  > separar) sin marca, sin Este-Oeste"*), para que dos PDF distintos no se pisen en la carpeta
  > de descargas y nadie confunda un papel recortado con el completo.

  > **🏷️ ¿Qué logos salen? — elige los logos del membrete (16/09/2026).** En **📊 Conteo de equipos**,
  > debajo de *"¿Qué empresas salen?"*, hay una fila **¿QUÉ LOGOS SALEN?** con cuatro checks:
  > ☑ **SOS La Guaira** · ☑ **Golden Touch** · ☑ **Venezuela Renace** · ☐ **BCV**. Cada uno prende o
  > apaga SU logo en el membrete del *"INVENTARIO DE MAQUINARIA"*: SOS y Golden Touch van a la
  > izquierda del título; *"Venezuela Renace"* es todo el branding del Plan (ola tricolor, logotipo y
  > marca de agua) — si lo apagas, el título usa todo el ancho; BCV agrega el logo del Banco Central.
  > Por defecto vienen SOS + Golden Touch + Venezuela Renace (BCV apagado). Debajo dice cuáles saldrán.

  > **🎭 El botón del informe SIMULADO se ocultó (07/09/2026).** A pedido del cliente. Sacaba el
  > mismo inventario pero con **todas las máquinas operativas** y repartidas **al azar** Este/Oeste,
  > para presentaciones; al lado del botón real se prestaba a imprimir el papel equivocado. **Solo
  > se quitó el botón:** el informe sigue armado por dentro y se puede devolver cuando se pida, sin
  > rehacer nada. Los demás botones y las pastillas quedaron igual.

- **👷 Ubicaciones tácticas CON PERSONAL:** al lado del botón hay un **switch** *"Solo ubicaciones /
  Con personal"*. Actívalo antes de descargar y el reporte reparte la nómina en los equipos de
  **SOS La Guaira** (no en los de CVM / Gobernación / FANB): a cada máquina le asigna **2 operadores**
  (uno de turno **día** y uno de turno **noche**), en rotación; agrega una sección con **todo el
  personal por departamento (solo totales)**; y otra con los **coordinadores** e **inspectores**
  repartidos por zona (**ESTE / OESTE**). Los cargos se toman del campo *"cargo"* del empleado.
- **👥 Personal por departamento (botón en 📊 Conteo de equipos):** genera el **"Reporte de Personal"**
  con **toda la nómina activa** (del administrativo a los ayudantes de cocina). Arriba lleva un mensaje
  de **agradecimiento** y el **TOTAL de personal**; luego la cantidad por **departamento** y por
  **cargo**; y al final el listado por departamento con **nombre, cargo y cédula**. Los departamentos
  salen **unificados** (p. ej. *administrativo*/*adminitrativo* y *operaciones de máquinas*/*…maquinarias*
  cuentan como uno solo) y a quien no tenga departamento se le asigna el que corresponde **según su
  cargo** (un encargado de cocina sin departamento → **COCINA**). Para dejar la **nómina en la base**
  igual, corre `supabase/nomina_departamentos.sql`.

**Cerrar el control (guardar la semana):**
- Cuando termines de anotar, toca **🔒 Cerrar control**.
- El sistema guarda todo en el **Histórico** y **congela el precio**. Lo cerrado **no se borra**.
- **Lo cerrado SIGUE viéndose en el Control** al navegar por semanas (aparece marcado con
  **🔒 cerrado**) y **se puede seguir editando** (por ejemplo, agregar días que faltaron). Ya no
  desaparece de la pantalla al cerrar.

**Corregir un cierre ya guardado (reabrir):**
- Abre el **🗂️ Histórico**, entra al cierre y toca **♻️ Reabrir cierre**.
- Sus registros **vuelven al control activo** (la semana de ese cierre) para poder
  **editarlos**, y el cierre **sale del histórico**.
- Cuando termines de corregir, **vuelve a cerrar el control** (se congela el precio de nuevo).

**Ver reportes:**
- Toca **📊 Ver reporte**, elige el **rango de fechas** y toca la empresa. Se abre una
  **ventana con la vista previa** del documento y dos botones: **🖨️ Imprimir** y
  **Cancelar**. Toca **Imprimir** para mandarlo a la impresora o guardarlo como PDF.

### 4.6. Control de pagos (cuánto se le paga a cada empresa)
Aquí se ve **cuánto hay que pagar** por las horas trabajadas, según los precios.

> **La vista arranca vacía:** escribe el nombre de la empresa en el **buscador** para ver su cuenta
> (no se listan todas de golpe).

> **El facturado cuadra con el Informe por jornada:** Control de Pagos usa el **mismo precio del
> reporte** (el del rango/actual, no el precio congelado "del cierre") y **no cobra rondas ni fletes
> anteriores al inicio del período**. Así el saldo = **Facturado − Abonado** da igual que el
> reporte real.

> **Cotejo automático:** cada empresa muestra **"📊 Reporte de jornada $X"** con **✓ cuadra**
> (verde) o **⚠️ difiere** (naranja, con la diferencia). El monto del reporte se recalcula solo
> (mismo cálculo del Informe por jornada) para verificar que Control de Pagos coincide. Si sale
> ⚠️, es que una máquina tuvo **precios distintos en la misma semana** o quedó un precio
> **"del cierre" viejo**.

> **Ver por qué da ese saldo:** al abrir una empresa aparece **"🔍 Abonos contados"** con **todos**
> los abonos que se le cuentan (fecha, monto, método, semana) y la cuenta explícita
> **Facturado − Abonado = Saldo**. Ahí puedes **borrar** un abono duplicado o mal cargado con 🗑️.

- El **Tabulador de precios** es la lista maestra de precios por tipo de máquina.
  Puedes **modificarlo** y **sincronizar** los precios actuales.
- **General y por empresa:** arriba del tabulador eliges **💲 General** (aplica a todas las
  empresas) o una **empresa** para ponerle su **precio propio**. Si a una empresa le pones un
  precio en un modelo, ese manda para sus máquinas; si lo **dejas vacío**, usa el **General**.
- Al **sincronizar**, cada máquina toma el precio de **su empresa** (o el General si no tiene
  uno propio) y se aplica a la **empresa correspondiente**.
- Los **cierres viejos no cambian** (quedan con el precio que tenían); los **nuevos** usan
  el precio del tabulador.

> **Los fletes cuentan:** el **total a cobrar** de cada empresa/semana **incluye los fletes/viajes**
> registrados en el Control para esa semana (no solo las horas de máquina).

> **Método de pago del abono:** al **"＋ Registrar abono"** eliges cómo se pagó — **💵 Efectivo ($)
> · ₮ USDT · 🇻🇪 Bs (al cambio)**. Si es en **Bs**, escribes el **monto en Bs** y la **tasa del día**
> (Bs por $) y el sistema calcula el **equivalente en $** (el saldo siempre se lleva en $). Cada
> abono muestra su **método** y, si fue en Bs, el **monto en Bs y la tasa** usada.

> **Excedente que pasa a la otra semana (cascada):** si pagas **más** de lo que debe una semana
> (ej. debe $10 y pagas $15), el **sobrante ($5)** se aplica **solo** a las **otras semanas con deuda**
> de la misma empresa (de la más antigua a la más nueva). Si **no queda ninguna semana pendiente**,
> el sobrante se guarda como **💚 saldo a favor** (prepago) de la empresa. Al final te dice cómo se
> distribuyó el pago.

> **Revertir pagos (corregir errores):** en **🗂️ Histórico** puedes **filtrar por empresa** y, con esa
> empresa elegida, usar **"🗑️ Revertir TODOS los abonos de \<empresa\>"** (te muestra cuántos y el
> total, y pide confirmar) para borrarlos todos de una. El saldo de cada semana vuelve a incluir esos
> montos. También puedes borrar **un** abono suelto desde el detalle de la semana.

> **📄 Reportes (botón 📄 arriba):** elige **una o varias empresas** (o todas) y un **rango de
> fechas**, y saca dos PDFs: **⬇️ Reporte detallado** (por semana, con el desglose de máquinas,
> horas y abonos) o **🧾 Estado de cuenta** — enfocado en la cuenta: por cada empresa, sus
> **semanas facturadas** (facturado / abonado / **saldo** / estado) y aparte **todos los pagos
> realizados con su fecha de registro** (monto, método, semana que cubre), y el **saldo pendiente**
> de la empresa. Al final trae los **totales** (facturado, abonado, saldo pendiente).

### 4.6b. Control de pago a personal (dentro de Nómina)
Paga al **personal**. Tiene **dos vistas** (se cambian arriba): **👤 Por persona** (la
principal) y **📅 Por período**. Está dentro de **Nómina** → **💵 Control de pago a personal**.

> **🏦 Los Excel traen los datos para transferir (19/08/2026).** Antes solo salía el **Nº de
> cuenta**; ahora sale también el **Titular de la cuenta** y su **C.I. del titular**, que es lo
> que el banco exige para procesar la transferencia. Importa porque **la cuenta puede ser de
> otra persona** (la de un familiar, por ejemplo): si el nombre y la cédula no son los del
> **dueño de la cuenta**, el banco rechaza el pago.
> - **Si la ficha del empleado no tiene titular declarado**, se asume que **el titular es el
>   propio trabajador** y se ponen su nombre y su cédula. Es la misma regla que ya usaba el
>   recibo en PDF, así que los dos documentos dicen lo mismo.
> - Para que salga un titular distinto, llénalo en **Empleados → ✏️ Editar → 🏦 Datos
>   bancarios → "Titular (nombre y apellido)" y "Cédula del titular"**.
> - Aplica a los **tres** Excel: el del **período** (📥 Excel), el de **personas
>   seleccionadas** y el **histórico de una persona** (ahí va en la línea de arriba, y solo
>   se nombra al titular cuando **no** es el propio trabajador).

> **🔒 Un período aprobado o pagado no se puede cambiar (19/08/2026).** Cuando el período ya
> no está en **borrador**, no se pueden **agregar ni quitar personas** ni editar montos: queda
> congelado a propósito, porque es el respaldo de lo que ya se pagó. Antes los botones
> simplemente **no aparecían** y no se decía por qué — parecía que estaban rotos. Ahora sale un
> aviso **"🔒 Período APROBADO/PAGADO: no se puede cambiar"** que te dice qué hacer: tocar
> **↩ Reabrir**, que lo devuelve a borrador y habilita todo otra vez.

> **📎 Soportes del pago de cada persona (19/10/2026, a pedido: «poder subirle una imagen de
> factura o algo así a cada persona, sin dañar ni nada»).** En la tarjeta de cada persona del
> período hay un botón **📎** (con el número de soportes que ya tiene). Al abrirlo: la lista de
> sus soportes —cada uno con su miniatura, nombre, fecha y quién lo subió; **tocándolo se
> abre**— y los botones **📷 Cámara** y **🖼️ Imagen o PDF** para subir uno nuevo (una factura
> suele ser PDF, y también vale). Se le pueden poner **una o varias** a cada quien.
> - **No toca los montos**: los soportes viven aparte; subir o quitar uno no mueve un céntimo
>   ni cambia el total del período.
> - **Se puede subir con el período PAGADO**, a propósito: el comprobante llega **después** de
>   pagar — el candado del período congela los montos, no la evidencia.
> - **Quién puede**: subir, quien tenga **escritura** en Nómina; **borrar** (con confirmación),
>   solo quien tenga Nómina en **full** — es evidencia de un pago, no un borrador.
> - Si sacan a la persona del período, **sus soportes se van con ella** (son de ese pago).

> **⚠️ "✕ Desmarcar todos" NO saca a nadie del período.** Ese botón (antes se llamaba
> "✕ Quitar selección", y por eso confundía) solo **limpia las casillas ✓** que sirven para
> exportar a Excel o al PDF **solo a los marcados**. Para **sacar de verdad** a una persona del
> período: **✎ Editar** en su tarjeta → **🗑️ Quitar del período**. Requiere que el período
> esté en **borrador**.

> **🧑‍🦰 Desincorporados: mover a alguien de un período a otro (20-ago-2026).** Tres cosas que
> antes no dejaban hacerlo, ya corregidas:
>
> - **👤 Agregar persona** (botón nuevo, junto a "＋ Personal faltante"): busca por nombre,
>   cédula o cargo en **TODO el registro, incluidos los desincorporados** — que salen marcados
>   con su etiqueta roja — y agrega **solo al que elijas**. Antes la única forma de sumar gente
>   era "＋ Personal faltante", que trae **únicamente empleados activos**: a un desincorporado
>   no había manera de meterlo, ni siquiera para moverlo de un período a otro cuando se le queda
>   un pago pendiente al salir. Al agregarlo **se le calculan sus jornadas del rango**, porque
>   pudo haber trabajado parte del período antes de irse, y eso sí se le paga.
> - **🗑️ Quitar del período** ahora aparece en **cualquier** persona con el período en borrador.
>   Antes solo salía en algunas: estaba amarrado a una marca interna que **no** significa "lo
>   agregaron a mano" sino "no tiene jornadas en el rango" — así que justamente a quien **sí
>   trabajó** no había forma de sacarlo.
> - **El filtro "Inactivos/Desincorporados"** ya no mezcla. Antes, una persona **sin ficha
>   resuelta** (cargada suelta, o cuyo empleado se borró del registro) aparecía **a la vez** en
>   "Activos" y en "Inactivos/Desincorporados", y por eso el filtro "no los reconocía". Ahora
>   **sin ficha ≠ desincorporado**: si está cobrando en el período cuenta como activo, y
>   desincorporado es **solo** quien está inactivo o suspendido. Los de estado **"Otro"** no
>   salen en ninguno de los dos filtros, solo en **"Todos"**. Fijado con prueba automática
>   (`npm run test:pagos`).

> **🏢 PESTAÑAS CARBOZULIA Y SEGURIDAD EN EL PERÍODO (29-ago-2026).** Junto a *Activos*, *Todos*
> e *Inactivos/Desincorporados* hay dos pestañas más: **Carbozulia** y **Seguridad**. Sirven para
> ver y **exportar a Excel** a esa gente aparte, sin tener que buscarlos uno por uno.
>
> Se reconocen por lo que ya está en la ficha, igual que en **Empleados**: **Carbozulia** por su
> **"Empresa filtro nómina"** y **Seguridad** por el **cargo SEGURIDAD**.
>
> ⚠️ **Ojo con una diferencia a propósito frente a Empleados.** Allá esa gente **sale** de *Todos*
> y *Activos*; **aquí no**: siguen contando en las tres pestañas de siempre y las dos nuevas son
> solo un **atajo para filtrarlos**. El motivo es que **todos los períodos mezclan a los tres
> grupos** — por ejemplo *"Carbozulia semana 4 de agosto"* son **22** de Carbozulia + **16** de
> Seguridad + **181** del resto — y el **TOTAL DEL PERÍODO** que se ve arriba los incluye a todos.
> Si se escondieran, la lista dejaría de cuadrar con el monto y parecería un error de pago.
>
> El nombre del período es solo una **etiqueta**: que se llame "Carbozulia" no quiere decir que
> adentro solo haya gente de Carbozulia.

> **✏️ Cambiarle las fechas a un período (12/09/2026).** Antes, una vez creado el período, el rango
> quedaba fijo: si la semana terminaba el 13 y no el 12, había que borrarlo y volver a crearlo. Ahora,
> dentro del período hay un botón **✏️ Editar período** para cambiarle el **nombre** y las **fechas**.
>
> **Hace falta control total en Nómina.** No basta con escritura, y es a propósito: mover el rango
> cambia lo que se le va a pagar a todo el mundo, y quien genera un pago no es necesariamente quien
> puede redefinir el período. Un **admin** lo tiene por su rol.
>
> ⚠️ **Al mover el rango, las cantidades quedan viejas.** Los días, las horas y las semanas de cada
> persona son las del rango anterior. Por eso, al guardar, **te pregunta si recalcular**. Si dices que
> no, quedan como estaban y puedes recalcular después con **🔄 Recalcular jornadas**. No se recalcula
> solo: cambiar en silencio un monto que alguien ya revisó es peor que dejarlo viejo.
>
> ⚠️ **Solo mientras el período esté en borrador.** Uno aprobado o pagado está congelado a propósito:
> es el respaldo de lo que ya se pagó. Para corregirle las fechas, toca **↩ Reabrir**, edítalo, y
> vuelve a aprobarlo.
>
> **Queda constancia de quién lo cambió, en dos sitios.** Dentro del período, debajo del rango, sale
> en naranja *«✏️ Editado por Fulano el 12/09/2026 a las 14:30»*. Y el cambio entra en **Auditoría**,
> con el nombre del período, lo que decía antes y lo que dice ahora. Si al usuario lo dan de baja
> después, la línea del período sigue diciendo quién fue.
>
> ⚠️ **Los renglones de cada persona no entran en Auditoría, y es a propósito.** Son casi 5.000 filas
> que se reescriben enteras cada vez que alguien toca «Recalcular jornadas»: un solo clic dejaría
> cientos de líneas en la bitácora. Lo que se audita es quién movió el período.

> **💵 Tasa BCV vigente:** justo debajo del encabezado de "Pago a personal" se muestra una fila
> con la **tasa BCV vigente** (el monto, la **fecha** y si viene del **BCV** o fue puesta a mano
> ("manual")) junto al botón **"🔄 Actualizar tasa BCV"**, que refresca la tasa oficial desde
> **ve.dolarapi.com**. Mientras carga, el botón se **deshabilita** y muestra un pequeño
> **spinner**; si la actualización falla (sin internet, servicio caído, etc.) avisa con una
> **alerta**. Esta es la misma tasa que se usa para todos los equivalentes en Bs de esta pantalla.

> **👤 Por persona (vista principal):** un **listado de empleados**. Abre a una persona y verás
> sus **datos personales**, sus **datos bancarios** y sus **tarifas**. Con **"➕ Generar pago"**
> registras un pago por **frecuencia** — **Diario**, **Semanal**, **Quincenal** o **Mensual**. En
> **Diario** puedes cargar jornadas de **☀️ día y 🌙 noche JUNTAS** en el mismo pago (cada una con
> su cantidad y su precio); el **monto** se sugiere = (días × precio día) + (noches × precio noche)
> y es editable. Esas cantidades **quedan guardadas** y se **precargan** en el próximo pago de esa
> persona. De cada pago sacas su **📄 Recibo**. Abajo está el
> **historial** de esa persona con el total, se puede **🖨️ Imprimir** (histórico por persona) y
> cada movimiento se puede **✏️ Editar** o **🗑️ Borrar**. Las tarifas **Quincena** y **Mes** se
> definen en el **🏷️ Tabulador** (igual que día/noche/semana) y se sincronizan a los empleados.

> **🔎 Filtro por estado (Por persona):** arriba del listado hay 3 opciones — **"Solo activos"**
> (por defecto), **"Todos"** y **"Inactivos/Desincorporados"** (agrupa `inactivo` + `suspendido`).
> El estado **"Otro"** siempre queda fuera de las 3, no entra al control de pago.
>
> **☑️ Selección múltiple + Excel de varios a la vez:** cada persona de la lista tiene un
> **checkbox** a la izquierda (además de tocarla para abrir su ficha); arriba hay
> **"Seleccionar todos"** (marca/desmarca todos los que estás viendo con el filtro/búsqueda
> actual). En cuanto marcas al menos una persona aparece el botón
> **"📥 Excel seleccionados (N)"**: descarga un Excel con nombre, cédula, cargo y el **total
> histórico pagado** de cada una, con la tasa BCV del día (fórmula real, editable) — igual que
> el resto de los Excel de este módulo.

> **💵 Equivalente en Bs (tasa BCV del día):** junto a cada monto en US$ —el **total** del
> empleado, las **tarifas** de la ficha, el **total del historial** y **cada pago individual**— se
> muestra también su equivalente en **Bs** con la tasa BCV del día. Al **"➕ Generar/Editar pago"**,
> el campo **"Monto"** tiene un botón **"$→Bs" / "Bs→$"** para cambiar en qué moneda escribes: si
> escribes en **Bs**, el sistema **convierte a US$ automáticamente** al guardar (siempre se guarda
> en US$) y muestra debajo el equivalente en la otra moneda (**"≈ …"**). El **📄 Recibo** y el
> **histórico PDF** de "Por persona" incluyen el equivalente en Bs y la tasa BCV usada.

**📅 Por período (nóminas):** calcula y paga por **PRECIO por hora, día o semana**, definido **por
trabajador**.

> **🔎 Buscador de nóminas (11/09/2026).** Arriba de la lista de nóminas hay un buscador. Escribe
> lo que estés viendo en la tarjeta y la lista se reduce sola: el **nombre** de la nómina
> ("carbozulia", "operadores"), el **mes**, una **fecha** tal como sale (`29/08/2026`), el **tipo**
> ("quincena", "semana") o el **estado** ("pagada", "borrador", "aprobada"). No hace falta poner
> tildes ni mayúsculas. Si no coincide ninguna lo dice con todas sus letras; borra la búsqueda y
> vuelven todas. **Buscar no borra ni cambia nada**, solo esconde lo que no estás buscando.

> El personal se paga **siempre por la organización (SOS LA GUAIRA)**, no por contratista.
> Al crear un período **no se elige empresa**: se carga a **TODO el personal activo** y todo
> queda bajo **SOS LA GUAIRA**. Así siempre hay a quién ponerle su precio.

> **🏷️ Tabulador por cargo** (botón arriba): define el sueldo **por CARGO**, no uno por uno. Es
> una **lista desplegable**: toca un cargo y se abre su **detalle** editable (sueldo semana,
> ☀️ precio día, 🌙 precio noche, precio hora). Con **"+ Cargo"** añades cargos nuevos (y salen
> los cargos de empleados que aún no tienen tabulador). Al tocar **"🔄 Sincronizar"** ese sueldo
> se copia a **todos los empleados con ese cargo**. Luego, al crear el período, ya traen su sueldo.

**Cómo se calcula:**
- Cada trabajador tiene su **Precio por hora**, **☀️ Precio por día**, **🌙 Precio por noche** y
  **Precio por semana** (los cargas/editas en el renglón de la persona y quedan guardados en su
  **ficha** para el próximo período).
- Cada período elige **"Pago por"**: **Por hora**, **Por día** o **Por semana**. El
  **devengado = precio del modo × cantidad**. En **"Por día"** el pago **separa día y noche**:
  **devengado = (jornadas ☀️ día × precio día) + (jornadas 🌙 noche × precio noche)**. El sistema
  cuenta solo las jornadas de día/noche del operador según el **turno** de cada una.
- **Cualquier modo (incluido "Por día") precarga a TODO el personal activo.** Los operadores traen
  sus jornadas de **día/noche** solas (por el QR); al resto se le **ajusta la cantidad a mano**.
- El **Período** (rango de fechas) puede ser **Día**, **Semana** (dom→sáb) o **Quincena**
  (1–15 / 16–fin de mes). Las fechas se ajustan solas y también se editan a mano.
- **Total a pagar** = devengado + **bonos** − **deducciones**.

**De dónde salen las cantidades (horas / días / semanas):**
- **Operadores:** se cargan **solos** desde sus jornadas (las del escaneo de QR), cruzando
  por **cédula** dentro del rango del período. Las **semanas** = cuántas semanas distintas
  trabajaron.
- **Resto del personal:** se ajusta **a mano**. Si editas la cantidad automática, queda como
  **ajuste manual**.
- Con **"Solo jornadas validadas por el supervisor"** (activado por defecto), una jornada
  solo cuenta si el supervisor **visitó esa máquina ese día** y la marcó **🟢 Trabajando**.
  Las que no tienen visita quedan **pendientes** y **no suman** (avisa con ⚠️).

**Bonos, deducciones y pagos:**
- **Bonos** y **Deducciones** por persona (concepto + monto): ej. *Bono producción*,
  *Adelanto*, *Préstamo*.
- **Abonos:** con el período aprobado, **💵 Abonar** registra pagos parciales o totales
  (efectivo, pago móvil, transferencia…). Se ve el **Pagado** y el **Saldo pendiente**. En el modal
  **"Abonar"**, el campo de **monto** también tiene el botón **"$→Bs" / "Bs→$"** con conversión
  automática (se guarda siempre en US$), y muestra el **total/saldo** también en **Bs** (con la
  tasa BCV del día visible).
- **Reportes:** **🧾 Recibo** por persona y **⬇️ Reporte** del período, ambos en **PDF**.
  El **recibo** muestra el **Total** y el **"Saldo cancelado"**. Ambos documentos incluyen además
  los **montos equivalentes en Bs** y la **tasa BCV del día** usada.
- **📥 Excel del período:** dentro del detalle de un período abierto, junto al botón
  **"⬇️ Reporte"**, hay un botón verde **"📥 Excel"** (mismo alcance: respeta el **filtro de cargo**
  activo del período). Descarga un Excel con, **por persona**, lo **trabajado** (días/noches/horas/
  semanas), el **devengado**, los **bonos**, las **deducciones**, el **total**, lo **pagado** y el
  **saldo** — en **US$ y en Bs** (los Bs con **fórmula real** contra la tasa BCV del día, en una
  **celda editable**: si la cambias, todos los Bs se recalculan solos). Incluye una fila con el
  **contexto del período** (nombre, tipo, rango de fechas, modo de pago, estado, empresa y el
  filtro de cargo si aplica) y una fila **TOTAL** con fórmulas `SUM`. Este Excel **ya no lista
  tarifas** del empleado (eso se retiró de Empleados, ver 4.6d).

> **🏛️ El Excel del período sale dividido por departamento (11/09/2026).** La hoja ya no es una
> lista corrida: va **partida en secciones, una por departamento**, en el orden en que se revisa
> la nómina (primero dirección/gerencia, después administración, y así). Cada sección abre con una
> **franja azul** que dice el departamento y cuánta gente tiene, su personal va **numerado desde 1**
> (la columna **Ítem**, nueva, la primera de todas) y **cierra con su propio subtotal**. Al final,
> el **TOTAL del período suma los subtotales**, no las filas, así que cuadra siempre. Todo son
> **fórmulas de Excel**: si borras una fila, el subtotal y el total se corrigen solos.
>
> - **De dónde sale el departamento de cada quien:** del **🏷️ Tabulador**, que lo guarda **por
>   CARGO**. Lo escribes **una vez por cargo** y se le aplica a todos los que tengan ese cargo.
>   Si un cargo no lo tiene puesto, el sistema usa el departamento de la **ficha del empleado**, y
>   si tampoco hay, lo **deduce del cargo**.
> - **Si ves "SIN DEPARTAMENTO"** es que a esa gente no se le pudo poner en ninguna sección.
>   Se arregla en el **🏷️ Tabulador**: abre el cargo, escríbele el departamento y listo — no hay
>   que tocar a las personas una por una.
> - **Dos nombres para el mismo departamento no parten la hoja en dos.** Si el tabulador dice
>   *ALIMENTACIÓN* y alguna ficha dice *COCINA*, todos salen en **una sola sección**, y se llama
>   como diga el **tabulador**: manda la palabra que usa la empresa. Si renombras un departamento
>   ahí, el Excel te hace caso.
> - **⭐ Pero un departamento distinto SIGUE SIENDO DISTINTO, aunque comparta una palabra
>   (29/09/2026).** *SOPORTE Y SERVICIO* se estaba juntando con *SERVICIOS GENERALES* solo porque
>   los dos dicen "servicio": no salía en el filtro al crear el período y su gente aparecía contada
>   en la otra sección. Ya no. La regla ahora es: **el nombre tiene que EMPEZAR por el departamento
>   para que se unifique con él.** Lo que va *después* solo lo precisa —*ALMACÉN GENERAL* sigue
>   siendo **ALMACÉN**, *MANTENIMIENTO PREVENTIVO DE MAQUINARIA* sigue siendo **MANTENIMIENTO**—,
>   pero una palabra *delante* lo convierte en otro departamento. Con el mismo arreglo quedaron en
>   su sitio **SOPORTE Y SERVICIO**, **ELECTRICIDAD** (que se iba a MANTENIMIENTO y hasta le
>   cambiaba el nombre a esa sección) y **MANTENIMIENTO PREVENTIVO / CORRECTIVO DE MAQUINARIA**
>   (que se iban a OPERACIONES DE MAQUINARIA). Los errores de dedo se siguen uniendo igual que
>   antes: *SERVICIO GENERALES* sí es *SERVICIOS GENERALES*.
> - Si exportas con un **filtro** de departamento o de cargo puesto, el Excel lo **anota arriba**,
>   para que no se confunda una nómina filtrada con una completa.
- **💵 Equivalente en Bs (tasa BCV del día):** los **totales de cada período**, el del **período
  abierto** (total/pagado/saldo) y el **de cada persona** muestran también su equivalente en **Bs**
  (con la tasa BCV del día visible).
- **🏛️ Filtrar por departamento:** encima del filtro de cargo hay otra **lista desplegable con
  casillas** ("🏛️ Filtrar por departamento"). Tildas **uno o varios departamentos** y la lista de
  personas, el **⬇️ Reporte PDF** y el **📥 Excel** salen solo de esos. Sin tildar nada = todos.
  Los dos filtros **se suman**: si tildas el departamento *Administración* y el cargo *Analista*,
  salen los analistas **de administración**, no todos los analistas ni todo el departamento.
- **💼 Filtrar por cargo:** dentro del período hay una **lista desplegable con casillas**
  ("💼 Filtrar por cargo"). Tildas uno o varios **cargos** y la **lista de personas** y el
  **⬇️ Reporte PDF** salen **solo de esos cargos**, además **agrupados por cargo** con su
  **subtotal**. Sin tildar nada = todos.
- **➕ Incluir a todos (personal faltante):** si hay **empleados activos que no están** en el
  período (por ejemplo, que se registraron después de crearlo), sale un **aviso** con cuántos
  faltan; tócalo y se **agregan todos** (entran con 0 jornadas, luego ajustas). Así el pago
  incluye a **todo** el personal con ese cargo, no solo a quienes tienen jornada validada. El nº
  del **🏷️ Tabulador** cuenta **empleados activos** (mismo universo), para que coincidan.

> **Estados del período:** Borrador → **✅ Aprobar** → **💵 Marcar pagada** (y **↩ Reabrir**). En el
> encabezado se muestra **"Pagada $X"** (lo ya abonado); el saldo queda pequeño y solo si falta por
> pagar. Si **Aprobar / Marcar pagada** no cambia el estado, ahora **te avisa el motivo** (antes
> fallaba en silencio).

> Las **analistas** pueden cargar cantidades, bonos y deducciones, pero **no** pueden cambiar
> los **precios** (hora/día/semana) del trabajador.

> **⌨️ Arreglado: el campo se deseleccionaba a cada letra (15/10/2026).** Al escribir el
> **concepto** o el **monto** de un bono o una deducción, el cursor se salía del campo en cada
> tecla y solo entraba un carácter por vez. Ya se escribe de corrido. Pasaba lo mismo en los
> conceptos de **Nómina** (asignaciones y deducciones) y en el buscador **«Filtrar…»** de los
> selectores de **Inventario → Traslado**: los tres quedaron corregidos de raíz, y un guarda
> automático impide que el problema vuelva en cualquier otra pantalla.

### 4.6bb. Organigrama y manual de cargos (dentro de Nómina)
Muestra la **estructura corporativa de la empresa por cargos** (no por nombres), con diseño en
dos columnas: **azul** = Administración, servicios y soporte; **naranja** = Operaciones y
mantenimiento de maquinaria. Arriba van **Director General** y **Coordinador General**. La
estructura es **fija y cubre todos los cargos**. Está dentro de **Nómina → 🗂️ Organigrama**.
Toca **"👁️ Vista previa"** para verlo con el logo de la empresa y guardarlo/imprimirlo como
**PDF**, o **"🖼️ Descargar imagen (PNG)"** para bajarlo como imagen.

**📋 Manual de cargos** (mismo panel): descarga las **funciones** de cada cargo, **de quién
depende** (reporta a) y qué **personal tiene a su cargo** (subordinados). Toca **"PDF general —
todos los cargos"** para un solo documento con todos los cargos agrupados por área, o toca un
**cargo de la lista** para descargar solo su ficha individual.

### 4.6bc. Distribución de días libres (dentro de Nómina)
Reparte la **semana libre POR PERSONA**: se navega por **cargo** (para ordenarse), pero el descanso es
de **cada persona**. Abres un cargo, ves su **gente** (del personal activo) y a cada persona le asignas
su semana libre del ciclo — **cada quien puede descansar una semana distinta**. Está dentro de
**Nómina → 🗓️ Distribución de días libres**.

- Los **cargos y su gente** salen solos del **personal activo** de la nómina.
- **🔎 Filtrar por departamento o por cargo:** el departamento es una **lista desplegable buscable**;
  o escribe en **"Buscar cargo…"**. Así trabajas un departamento a la vez y no todo junto. El **PDF
  sale solo de lo filtrado**. **Limpiar ✕** quita el filtro.
- Elige el **Ciclo** (Desde / Hasta) arriba: define cuántas **semanas** hay para repartir (cada 7 días
  = una semana).
- La vista es un **calendario tipo matriz** (filas = personas agrupadas por su cargo). Con el
  **conmutador 📅 Semana / 📆 Día** (arriba a la derecha) eliges si el descanso se marca por **semana
  completa** o por **días sueltos**:
  - **Por semana:** columnas = las semanas del ciclo. **Toca la celda** para marcar la semana libre
    (se pinta de color); toca la marcada para **quitarla**.
  - **Por día:** columnas = cada día del ciclo. **Toca un día** para marcarlo libre (verde) y toca el
    día marcado para quitarlo. Los días que ya vienen de una semana salen con el color de la semana y
    se editan en modo Semana.
- Debajo de cada columna, **"Libres / semana"** cuenta cuántas personas descansan esa semana — así ves
  de un vistazo si se **juntan** (choque).
- **✨ Repartir automático** (arriba) deja, dentro de cada cargo, a su gente en semanas **distintas** de
  una vez. Después ajustas cualquier celda a mano.
- **Toca el nombre** de una persona (columna izquierda) para ver/borrar sus días libres o agregarle una
  **fecha suelta**. **📄 Generar PDF** imprime el calendario de días libres por persona (respeta el filtro).
- Se actualiza **en vivo** entre dispositivos. **SQL a correr:** `supabase/dias_libres_cargo.sql`.

### 4.6c. Distribución de uniformes (módulo propio, antes solo dentro de Nómina)
Lleva las **tallas de uniforme** de cada empleado, sus entregas, e imprime el listado para la
entrega. Tiene **2 pestañas**: **🧥 Dotación básica** (tallas + entregas de uniforme, lo de
siempre) y **🧰 Otras entregas / herramientas** (nueva, 05/08/2026 — ver más abajo).

> **Acceso y permisos (05/08/2026):** este módulo ahora tiene su **propio permiso** llamado
> **"Distribución de uniformes"**, configurable desde **Usuarios → permisos por módulo** (o desde
> un rol dinámico), igual que cualquier otro módulo — antes no existía este permiso y cualquiera
> que llegara a la pantalla podía editar. Por defecto queda **restringido** (como Nómina o
> Empleados): hay que otorgarlo explícitamente a quien lo necesite. También aparece ahora como
> entrada propia **"🦺 Distribución de uniformes"** en el menú **Más** (antes solo se llegaba
> navegando desde dentro de Nómina) — así se le puede dar acceso a alguien SOLO a este módulo, sin
> darle Nómina completa (por ejemplo, a la persona encargada de dotación).

**🧥 Dotación básica:**
1. Verás el **listado de empleados** agrupado por empresa (con **Activos / Todos** y un
   **buscador** por nombre, cédula o cargo).
2. **Toca un empleado**: se abre para cargar su **👕 talla de camisa**, **👖 talla de
   pantalón**, **👟 talla de zapatos**, **🦺 talla de braga** y **🧥 talla de chaqueta**. Guarda.
3. Las tallas quedan en la ficha del empleado (se ven como etiquetas en cada tarjeta).
4. En ese mismo empleado, sección **📦 Registrar entrega**: escribe cuántas **👕 camisas**,
   **👖 pantalones**, **👟 zapatos**, **🦺 bragas** y **🧥 chaquetas** le entregas ahora y toca **"📦 Registrar entrega"**. La
   **fecha y la hora** se guardan solas. Puedes registrar **varias entregas**: se acumulan y ves
   el **total entregado** y el **historial** (con fecha y hora de cada una). Cada tarjeta muestra
   un badge **📦 Entregado** con el total de prendas recibidas.
5. Toca **"⬇️ Listado (tallas)"**: genera un **PDF** con los empleados mostrados, sus tallas y
   una columna de **FIRMA (Recibido / Entregado)** para firmar al recibir el uniforme.
6. Toca **"📦 Reporte de entregas"**: genera un **PDF** por persona con **cada entrega** (su
   **fecha y hora**) y el **total** de camisas, pantalones, zapatos, bragas y chaquetas entregados.
7. **Al final** del listado de tallas (en pantalla y en el PDF) sale un **📊 Resumen por tallas**:
   cuántas **camisas** hay de cada talla (M, S, L…), y lo mismo para **pantalones**, **botas de
   seguridad**, **bragas** y **chaquetas**, con el total de personas con talla cargada. Sirve para saber cuántas piezas pedir.

> Los PDF respetan el filtro y la búsqueda: incluyen exactamente los empleados que estás viendo.
> **Talla** = el número/letra de cada prenda; **Entrega** = cuántas piezas se le han dado (con su
> fecha y hora).
> Quien tenga solo **lectura** en este módulo ve el listado y el historial, pero no puede editar
> tallas ni registrar entregas nuevas (esos controles se ocultan).

**🧰 Otras entregas / herramientas (05/08/2026):** pestaña de **solo lectura**, sin formulario
propio — se llena SOLA a partir de lo que ya se registra en **Inventario**:
- **Salidas de Almacén** (Inventario → 📤 Salida) con empleado(s) marcados como "Recibe".
- **Traslados de Inventario** (Inventario → 🔁 Nota de traslado) dirigidos a un empleado en Destino.

Filtrable por **empleado** y **rango de fecha**, con botón de **reporte PDF** (Fecha, Empleado,
Cédula, Cargo, Detalle, Origen). Sirve para ver de un vistazo qué herramientas, EPP, insumos o
calzado (fuera de la dotación básica de camisas/pantalones/zapatos) se le han entregado a cada
trabajador, sin tener que ir a buscarlo en Inventario. No es lo mismo que la pestaña **"👷
Dotación"** de Inventario (ver 4.8d): esa junta salidas + entregas de uniforme; esta junta salidas
+ traslados, y vive dentro de Uniformes.

**Reporte de productos y estado (pestaña Existencias):**
- Cada producto muestra **CÓMO SE ENCUENTRA** con su color: **🔵 Nuevo**, **🟢 Bueno**,
  **🟡 Regular**, **🔴 Dañado** (o **⚪ Sin estado** si no lo has definido). Lo tildas rápido
  abriendo el producto (chips **"¿Cómo se encuentra?"**) sin entrar al editor, y **se sincroniza
  en vivo** con los demás equipos. Además muestra su **DISPONIBILIDAD** automática:
  **Disponible**, **Bajo mínimo** o **Agotado** (según la cantidad vs el stock mínimo).
- Toca **"📄 Reporte de productos (cantidad y estado)"**: genera un **PDF** con TODOS los
  productos, su **cantidad**, **disponibilidad** y **estado**.
- Al **✏️ Editar producto** puedes cambiar la **CANTIDAD** (existencia): el sistema registra
  la diferencia como un **AJUSTE DE INVENTARIO** en Movimientos.

### 4.6cc. Control de asistencia (dentro de Nómina)
Registra la **ENTRADA** y la **SALIDA** del personal **escaneando su carnet**; guarda la
**fecha y la hora** automáticamente. Se abre desde el botón grande **🕒 ASISTENCIA EMPLEADOS**
que aparece en la **pantalla de inicio** de todos los usuarios (el admin la tiene en el menú
**Más** → **🕒 Control de asistencia**).

1. Toca **"📷 Escanear carnet"** y apunta al **QR del carnet** del trabajador (si no escanea,
   búscalo por **nombre o cédula**).
2. Aparece la persona (**foto, nombre, cargo**) y sus **marcas de hoy**.
3. Toca el **botón grande**: si aún no ha entrado dice **"➡️ Marcar ENTRADA"**; si ya entró dice
   **"⬅️ Marcar SALIDA"**. La hora y la fecha se ponen solas.
   - **Hora manual** (si no dio tiempo de escanear): con la persona abierta, toca
     **"⏱️ Marcar con hora manual"**, elige la **fecha**, escribe la **hora real** en formato 24 h
     (ej. `07:30` o `19:45`), elige **ENTRADA** o **SALIDA** y toca **"💾 Registrar marca manual"**.
4. Cada marca queda etiquetada como **☀️ Día** (6:00–17:59) o **🌙 Noche** (resto), según la hora.
5. Al registrar una **SALIDA** el sistema **pide confirmación** ("¿Seguro que quieres registrar
   la salida?") y recuerda a qué hora fue la última entrada. Si la entrada fue hace **menos de
   2 minutos**, avisa **"¿Doble escaneo?"** (casi seguro escanearon el carnet dos veces por error)
   para que no se marque una salida sin querer.
6. Se permiten **varias marcas al día** (sale a almorzar y vuelve): alterna entrada/salida y
   **suma las horas presentes** de todos los pares.
7. Abajo tienes un **calendario del mes** con toda la asistencia (no solo la de hoy):
   - Usa **◀ ▶** para cambiar de mes. Los días con marcas se **resaltan** y muestran un
     **globo con el número de personas** que marcaron ese día.
   - Toca un **día** y se abre en **☀️ Día** y **🌙 Noche** (con cuántas personas hay en cada uno).
   - Toca un **turno** y ves el **detalle por persona**: entrada → salida y **horas** de cada par.
   - Cada día tiene su **📊 Reporte del día** (PDF), además del reporte por rango.

**Reporte:** toca **📊 Reporte**, elige el **rango de fechas** y genera el **PDF** (o usa el
**📊 Reporte del día** dentro del calendario). Sale por
**persona**: cada jornada con su **fecha**, **☀️/🌙 turno**, **entrada**, **salida** y **horas**,
con **subtotales de día y de noche**. Una entrada sin salida sale como **"abierta"**; las jornadas
de noche que cruzan la medianoche se emparejan bien.

> Las marcas se **sincronizan en tiempo real**: si otra persona marca desde otro dispositivo, el
> calendario se actualiza solo. **Cualquier usuario** del sistema puede marcar la asistencia con el
> botón **🕒 ASISTENCIA EMPLEADOS** (así el portero/vigilante registra al personal sin darle acceso
> al resto del sistema).

> **👤 Rol ANALISTA:** puede escanear/marcar asistencia sin que un administrador tenga que darle
> el permiso a mano — el sistema se lo habilita solo. Entra a la app normal (pestañas + **Más**),
> **igual en teléfono que en PC** (ver 4.25 "Cada rol entra a SU vista"), y encuentra el bloque
> **"MARCAR ASISTENCIA DEL PERSONAL"** en **Más → Control de asistencia**, igual que cualquier otro
> usuario con el permiso. Al escanear un carnet, además de foto/nombre/cargo/cédula ahora también
> se ve el **estado del empleado** (🟢 activo · 🔴 inactivo · 🟡 suspendido).

### 4.6d. Empleados — filtrar por cargo y reporte de lo seleccionado
En **Empleados** puedes filtrar la lista por **tipo de cargo** y sacar un reporte de lo que elijas:
1. En el recuadro **🏷️ Cargo**, toca para desplegar los cargos (con su cantidad).
2. **Marca uno o varios** cargos (ej. **OPERADOR**, **OBRERO**…). Se pueden combinar; **"Todos"** limpia la selección.
3. La lista de abajo muestra solo esos cargos (también se combina con **Estado** y la **búsqueda**).
4. Toca **"📊 Reporte"**: genera un **PDF** con el **listado de las personas seleccionadas**
   (nombre, cédula, ficha, cargo, empresa, estado, teléfono) y un **resumen por cargo** con el total.

> El reporte respeta TODO lo que estás viendo (estado + empresa + cargos marcados + búsqueda): imprime exactamente esa selección.

> **↕️ Orden del listado en el reporte (24/11/2026).** En **Nómina → Empleados**, toca **🖨️ Qué sale** y baja a **«ORDEN DEL LISTADO EN EL REPORTE»**. Elige una opción: **Nombre (A → Z)** (por defecto), **Nombre (Z → A)**, **Por Cargo**, **Por Departamento**, **Por Cédula**, **Por N° Ficha** o **Por Salario (mayor → menor)**. La opción elegida se guarda y ordena la tabla «LISTADO DE EMPLEADOS» del PDF. El orden no quita ni agrega personas: solo cambia el orden de las filas.

> **🏢 Filtrar por empresa (20-ago-2026):** debajo de los chips de **Estado** hay una línea
> **"Empresa: 🏢 Todas · N"**. Tócala y se despliega la lista de empresas **con su cantidad de
> personas**, con buscador; **marca una o varias**. El personal **sin contratista asignado**
> aparece como **SOS LA GUAIRA** (el empleador), siempre de primero. La **✕** al lado limpia la
> selección de un toque. Se combina con Estado, Cargo y la búsqueda, y **los conteos por cargo se
> recalculan** con la empresa elegida.
>
> **🏢 EMPRESA FILTRO NÓMINA — lista propia, aparte de todo (21-ago-2026).** Ese filtro ya **no**
> usa el catálogo general de empresas: usa una lista **que solo existe en Nómina**. En la ficha del
> empleado hay un campo **"🏢 Empresa filtro nómina"**; ahí puedes **escribir un nombre nuevo y se
> crea al vuelo**, sin salir del formulario.
>
> **Esa empresa NO aparece en ningún otro lado**: ni en Catálogo, ni en Maquinaria, ni en Reportes,
> ni en Compras, ni en Inventario, ni en Acarreo, ni en Comidas. Es **referencial**: sirve para
> agrupar y filtrar gente en Empleados y para la columna del reporte, y nada más. Antes, crear una
> empresa desde aquí la metía en todos esos selectores.
>
> ⚠️ **El empleado queda con DOS empresas y hay que saberlo:**
> - **"Empresa"** — la de siempre, del catálogo general. **No se tocó** y sigue mandando en los
>   **períodos de nómina**, la pantalla de **Comidas**, el **carnet** y la **constancia**.
> - **"Empresa filtro nómina"** — la nueva. Manda en los **chips de filtro**, en la **tarjeta de
>   cada empleado** (el renglón 🏢) y en la **columna del reporte** de Empleados.
>
> Al correr `supabase/nomina_empresa_filtro.sql` la lista nueva **arranca copiada** de la que ya
> tenías, así que el filtro se ve igual que siempre desde el primer día. De ahí en adelante las dos
> viven separadas: renombrar o crear en Nómina **no** toca el catálogo general, y al revés tampoco.
> Si a alguien no le pones la empresa de filtro, sale agrupado bajo **"Sin empresa de filtro"**.

> **📍 DÓNDE ESTÁ EL FILTRO — y por qué no aparece en "Nómina".** Vive en **Nómina → 🪪 Empleados**,
> no en la pantalla de nómina/períodos. Es la línea **"Empresa nómina: 🏢 Todas · N"** justo debajo
> de los chips de Estado: **tócala** y se despliega la lista con buscador.
>
> Los **períodos de nómina** siguen armándose con la empresa **de siempre** (`company_id`), y eso es
> a propósito: la empresa de filtro es referencial y no debía afectar el pago (fue la condición del
> pedido — «que no afecte más nada»).

> **➕ CÓMO CREAR UNA EMPRESA DE NÓMINA.** ✎ Editar cualquier empleado → campo
> **"🏢 Empresa filtro nómina"** → escribe el nombre → **"➕ Agregar"**. Queda disponible en el
> filtro de una vez, sin recargar. Las que salen con **"· 0"** ya existen pero todavía no tienen a
> nadie asignado: recién creada, es lo normal.

> **🏷️ Agrupar por cargo (17/09/2026).** Los filtros quedaron ordenados de arriba hacia abajo:
> **Estado** (Todos / Activos / Inactivos / Otro, y **aparte** Carbozulia y Seguridad) → **Empresa
> nómina** → **Orden y Ver** → **Cargo**.
> - En la línea **«Orden / Ver»** eliges **📋 Lista** (como siempre) o **🏷️ Por cargo**: la misma
>   gente, repartida bajo un título por cargo con su cantidad. Primero los cargos con más personas.
> - El apartado **🏷️ Cargo** ahora es una **lista de todos los cargos**, uno por línea, con su
>   cantidad a la derecha y su buscador. Marca los que quieras (se combinan con el estado y la
>   empresa) y el **📊 Reporte** sale con lo seleccionado.
> - La suma de los grupos es siempre el total de la lista: agrupar **reparte**, no esconde a nadie.

> **🏢 CARBOZULIA Y SEGURIDAD TIENEN SU PROPIA PESTAÑA (29-ago-2026).** En la línea de **Estado**
> hay dos chips nuevos al final: **Carbozulia** y **Seguridad**. Esa gente **ya no se mezcla** con
> el resto de la plantilla: **no** aparece ni se cuenta en **Todos**, **Activos**, **Inactivos** ni
> **Otro**. Para verlos hay que tocar su chip.
>
> **De dónde sale la separación** — de lo que ya está en la ficha, no hay campo nuevo que llenar:
>
> - **Carbozulia** → los que tienen esa **empresa filtro nómina**.
> - **Seguridad** → los que tienen **SEGURIDAD** como **cargo**.
>
> Si alguien estuviera en los dos (hoy no pasa), manda **Carbozulia**: la empresa que paga pesa más
> que el cargo, y así nadie sale contado dos veces.
>
> **Cómo cambió el conteo:** *Todos* pasó de **338** a **282** y *Activos* de **237** a **181**;
> *Inactivos* (61) y *Otro* (40) quedan igual. Los que salieron están en **Carbozulia · 40** y
> **Seguridad · 16**. Sumando las pestañas sigue dando la plantilla completa: 282 + 40 + 16 = 338.
>
> **Para mover a alguien de pestaña** se le cambia la ficha: ✎ Editar → **"🏢 Empresa filtro
> nómina"** (para Carbozulia) o el campo **Cargo** (para Seguridad). No hay que pedir nada al
> sistema, el chip se recalcula solo.
>
> El **📊 Reporte** respeta la pestaña que tengas puesta: si estás en *Carbozulia*, sale con esa
> gente y el encabezado lo dice.

> **🐞 ARREGLADO 21/08/2026.** Al crear una empresa nueva, el chip salía rotulado **"Empresa"** en
> vez del nombre escrito, y solo se corregía recargando la app entera: la pantalla releía los
> empleados pero **no** la lista de empresas de nómina. Ahora relee las dos. Además:
> - la empresa se ve en la **tarjeta de cada empleado** — antes solo se veía abriendo el filtro o
>   sacando el PDF, así que asignarla se sentía como que no había pasado nada;
> - las empresas **sin gente asignada** ya aparecen en el filtro con **"· 0"** — antes no salían por
>   ningún lado y parecía que no se habían creado.
>
> Y hay un SQL opcional, `supabase/nomina_empresa_filtro_realtime.sql`, que hace que la lista se
> actualice sola también cuando la empresa la crea **otra persona desde otro dispositivo**.

> El Excel con tarifas por empleado que existía antes en esta pantalla se retiró: no correspondía
> aquí (exportaba tarifas del empleado). El Excel de nómina ahora vive en **Nómina → Control de
> pago a personal → Por período**, junto al **⬇️ Reporte** del período (ver 4.6b).

> **Estado del empleado — "Otro":** además de **Activo / Inactivo / Suspendido**, un empleado puede
> quedar en estado **"Otro"**. Los empleados en **"Otro"** **NO entran al control de pago**: no se
> precargan al crear una nómina/período y **no aparecen** en **Pago a personal → Por persona** (ni
> siquiera en "Todos"). Úsalo para gente que no debe pagarse por este sistema.

> **Historial de dotación en la ficha (05/08/2026):** al abrir la **ficha de un trabajador** (botón
> **"🪪 Ficha"** desde esta lista, o escaneando su **carnet/QR**), si tiene entregas registradas
> aparece la sección **"📦 Historial de dotación y entregas"**: equipos, herramientas, calzado,
> franelas y demás artículos que se le han entregado, con fecha y detalle — lo mismo que muestra la
> pestaña **"👷 Dotación"** de Inventario (ver 4.8d) pero ya filtrado a esa persona.

> **🚑 Varios contactos de emergencia (08/09/2026).** Antes la ficha tenía **un solo** contacto:
> tres casillas sueltas (nombre, teléfono y parentesco). Ahora hay una sección propia
> **"🚑 Contactos de emergencia"** donde se pueden cargar **hasta cinco** por persona, con
> **➕ Agregar otro contacto** y **🗑 Quitar**. El **primero es el principal**.
>
> **A nadie se le borró nada.** Los trabajadores que ya tenían su contacto lo conservan tal cual:
> pasa a ser el contacto principal, sin que hiciera falta tocar ni una ficha. El principal se sigue
> guardando donde estaba, así que el **reporte de nómina** y todo lo que ya leía ese dato siguen
> funcionando igual.
>
> Los contactos salen **todos** en la **ficha del trabajador** (la que se abre con 🪪 Ficha o
> escaneando su carnet) y **todos** en el **PDF de la ficha completa**, uno debajo del otro.
>
> El SQL que lo habilita, `supabase/empleados_varios_contactos_emergencia.sql`, **se corrió y se
> verificó el 08/09/2026**, así que ya se pueden cargar varios contactos.

> **Constancias por empleado:** en cada persona de la lista hay dos botones de constancia.
> **📄 Const. carnet** es la constancia de **entrega de carnet** (trabajo a destajo; la firma el
> colaborador). **📃 Constancia de trabajo** es el **formato estándar** dirigido *"A quien pueda
> interesar"*: hace constar que la persona **presta servicios en SOS La Guaira**, con su **cédula,
> cargo y fecha de ingreso**. Al pie lleva una **firma centrada para la Jefa de Administración**.
> Sale en **PDF** listo para imprimir o guardar.
>
> **🔎 El buscador ahora busca por TODA la ficha (21-ago-2026).** Antes solo miraba **nombre,
> cédula, ficha, cargo y empresa**. Si buscabas por **teléfono** no encontraba a nadie, y por eso
> parecía que el buscador *"solo servía para empresas"*. Ahora busca además por **departamento,
> grupo/zona, teléfono, correo, titular de la cuenta y N.° de cuenta**.
>
> Y lo más útil: **las palabras van en cualquier orden.** `PEREZ JUAN` encuentra a JUAN PEREZ (antes
> no), y puedes **cruzar datos**: `OBRERO 0207` busca al que sea obrero **y** tenga la ficha 0207.
> Tienen que estar **todas** las palabras que escribas; si una no aparece en la ficha, esa persona no
> sale. No importan mayúsculas ni tildes (`josé` encuentra a JOSE), pero **la Ñ sí se respeta**:
> `PEÑA` no encuentra a `PENA`, porque son apellidos distintos.
>
> **🗑️ Quitar una empresa de filtro nómina (21-ago-2026).** Si creaste una empresa por error o con el
> nombre mal escrito: abre el filtro **Empresa nómina** y abajo, bajo *"Sin nadie asignado"*, salen en
> rojo las que **no tienen a ninguna persona**. Tócalas y se quitan.
>
> **Solo se ofrecen las que tienen CERO personas.** Para sacar una que sí tiene gente, primero
> cámbiale la empresa a esas personas en su ficha — si no, quedarían agrupadas bajo una empresa que ya
> no se puede elegir.
>
> La empresa **no se borra**, se **desactiva**: deja de aparecer en el filtro y ya no se puede elegir
> en fichas nuevas, pero si algún día tuvo gente, ese historial no se pierde. Por eso esa tabla ni
> siquiera tiene permiso de borrado.
>
> **⚠️ AMONESTACIÓN ESCRITA (21-ago-2026).** Hay un tercer botón, **⚠️ Amonestación**, que saca el
> **llamado de atención formal** en PDF, con el mismo membrete de las constancias. Al tocarlo se abre
> un cuadro donde puedes poner **tipo de falta**, **fecha y hora del hecho**, **qué pasó** (el relato
> con detalle), **grado** (primera, segunda o tercera amonestación — o *"No indicar"* si no llevas esa
> escala) y **testigo**.
>
> **Puedes dejarlo todo en blanco:** entonces sale como **planilla** con renglones para llenarla a
> mano, que es como se usa cuando hay que amonestar a alguien en el sitio y no hay computadora cerca.
>
> ⚠️ **Ojo con la fecha del hecho: no es la de hoy.** Si no la pones, el papel deja una **raya** para
> escribirla. El sistema **no la rellena** con la fecha de hoy — un dato inventado en un papel
> disciplinario es peor que no tener papel.
>
> **Lo que trae SIEMPRE, y por qué:**
> - Un recuadro de **descargos del trabajador**, aunque nadie lo llene: una sanción sin espacio para
>   que la persona dé su versión es **mucho más fácil de tumbar**, porque el derecho a ser oído es
>   parte del debido proceso.
> - La casilla **"se negó a firmar"** junto a la raya del trabajador. Es el caso que más problemas da
>   en la práctica, y así queda asentado en el mismo papel, con el testigo al lado.
> - **Tres firmas en blanco** — trabajador, quien la emite y testigo. **No lleva firma escaneada**
>   aunque el sistema tenga dos guardadas: una amonestación que sale ya firmada se puede emitir sin
>   que el jefe se entere, y pierde fuerza justo cuando más falta hace.
> - **No cita artículos de ninguna ley.** Los pone la empresa; el sistema no se los inventa.
>
> La amonestación **solo se imprime**, igual que las constancias: **no se guarda historial**, el papel
> firmado va al expediente físico. Se expide en **dos ejemplares** — uno para el expediente y otro que
> se le entrega al trabajador en el acto.
>
> **🏢 Con el membrete que elijas (15/10/2026, a pedido).** En el cuadro de **📃 Constancia de
> trabajo** hay **pastillas de membrete**: 🌊 SOS La Guaira (como siempre, y así nace), ✨ Golden
> Touch, 🇻🇪 Plan Venezuela Renace, 🏗️ Jhenzaen y 🏦 BCV. La pastilla elegida cambia **sola** todo
> el papel: el **logo** y el nombre de la cabecera, la empresa dentro del **texto**, la empresa de
> la **firma** y el **pie de página**. ⚖️ La coletilla *«institución sin fines de lucro»* sale
> **solo con SOS** (las C.A. no lo son). El nombre del archivo dice el membrete cuando no es el
> de siempre, y la casilla del monto funciona igual con cualquiera.

> **💵 Con o sin el monto quincenal (21-ago-2026).** Al tocar **📃 Constancia de trabajo** se abre un
> cuadro con una casilla: **"Incluir el monto quincenal"**. Arranca **desmarcada**, así que la
> constancia de siempre —sin sueldo— sigue saliendo igual. Se marca cuando el trámite lo pide
> (banco, crédito, alquiler) y el documento agrega un renglón: *"devenga una remuneración quincenal
> de $X"*.
>
> **De dónde sale el monto**, en este orden: **1)** el **quincenal** de su ficha, si está cargado;
> **2)** si no, el **semanal × 2**; **3)** si no, el **mensual ÷ 2**. Antes de generar, el cuadro te
> muestra el monto y **te dice de cuál de los tres salió** — pero el PDF solo dice *"remuneración
> quincenal"*, sin explicar la conversión.
>
> Si la persona **no tiene ningún sueldo cargado** (ni quincenal, ni semanal, ni mensual), la casilla
> queda **deshabilitada** y te avisa: no se inventa una cifra. Cárgale el sueldo en su ficha y vuelve
> a intentarlo. Ojo: **"Salario base" no cuenta** para esto, porque esa casilla no dice si es
> semanal, quincenal o mensual, y convertirla sería adivinar.

### 4.6e. Distribución de Guardias (rotación de descanso de inspectores)
Arma el **calendario de descanso** de los inspectores dentro de un ciclo de fechas (por defecto,
21 días — un ciclo **14×7**: 14 días de guardia y 7 de descanso). Se llega desde **Más**, o desde
los paneles de **Coordinador** y **Asistencia**.

- **Calendario inspector × día:** una tabla con cada inspector en una fila y cada día del rango en
  una columna, marcando **T** (trabaja) o **D** (descansa).
- **⚙️ Autogenerar 14×7:** arma los grupos **a mano** (para que nunca coincidan de descanso dos
  coordinadores ni dos inspectores del turno noche) y, al tocar **"⚙️ Generar rotación 14×7"**,
  reparte automáticamente los descansos de todo el ciclo según esos grupos.
- También puedes editar el **rango de descanso** de un inspector **uno por uno**, sin usar el
  autogenerado.
- **📄 Exportar PDF** genera el calendario completo para imprimir o compartir.

### 4.7. El taller: dos secciones separadas
El taller de maquinaria **se ve en dos módulos distintos**, porque son dos trabajos distintos que
antes vivían mezclados en una sola pantalla de cinco pestañas:

| | 🧰 **Mantenimiento** (§4.7a) | 🔧 **Servicio** (§4.7b) |
|---|---|---|
| **¿Quién lo manda?** | El **horómetro** de la máquina | Una **avería** que alguien reportó |
| **¿Es previsible?** | Sí: se sabe con horas de anticipación | No: la máquina se dañó |
| **¿Qué se ve?** | Horas acumuladas y cuánto falta para el próximo servicio | Averías pendientes, taller y gasto |
| **Tipo en el expediente** | `preventivo` | `correctivo` |

> **La frontera es el TIPO.** Cuando envías una máquina al taller, la sección **fija sola** el tipo:
> desde Mantenimiento sale como **🧰 preventivo** y desde Servicio como **🔧 correctivo**. Ya **no
> hay selector de tipo** en el formulario, a propósito: si se pudiera cambiar ahí, el expediente se
> mudaría a la otra sección al guardarlo y quien lo abrió no volvería a encontrarlo.

> **Los permisos no cambiaron.** Quien ya entraba a Mantenimiento entra a las dos secciones sin que
> nadie tenga que tocar nada: **Servicio hereda el permiso de Mantenimiento** mientras un
> administrador no le asigne uno propio. Los **coordinadores de mantenimiento** (preventivo y
> correctivo) siguen viendo **solo** estos módulos.
>
> En **Usuarios → Permisos por módulo** aparece ahora **"Servicio de maquinaria (averías)"** como
> fila aparte, por si quieres separarlos de verdad: al mecánico déjale **Mantenimiento maquinaria**
> en escritura y **Servicio** en *Sin acceso*, o al revés para el coordinador de averías.

### 4.7a. Mantenimiento de Maquinaria (preventivo · horómetros)
Lo **programado**. Abre directo en la pestaña **⏱️ Horómetros**, que es lo que manda aquí. Tiene
tres pestañas: **⏱️ Horómetros · 🧰 En mantenimiento · ✓ Historial**.

**Enviar a mantenimiento:** el botón **"🧰 Enviar a mantenimiento"** abre la lista de máquinas.
Indica la **fecha de entrada**, el **motivo** (ej. *servicio de 250 h, cambio de aceite y filtros*),
los **días estimados** y **qué se le va a cambiar**. Queda registrado como **🧰 preventivo** y, como
cualquier salida al taller, la máquina pasa a **No operativa** mientras esté adentro.

- **⏱️ Horómetros:** pestaña dedicada al **control de horómetros de TODAS las máquinas**. Por cada
  máquina muestra el **horómetro actual**, las **horas acumuladas** desde el último mantenimiento
  confirmado y **lo que falta** para el próximo mantenimiento (objetivo **250 h**), con una barra de
  progreso y el nivel (🟡 200 h · 🟠 220 h · 🔴 250 h / vencido). Cada tarjeta trae **Máquina,
  Serial/Placa, Empresa, Encargado, Inspector asignado (☀️ día / 🌙 noche), Ubicación (GPS),
  Referencia/Edificio** y arriba un resumen
  (máquinas, próximas ≥200 h, vencidas ≥250 h). Se ordena de la **más cercana al mantenimiento**
  primero. El **buscador** filtra por **todas las características** (máquina, serial, placa, empresa,
  encargado, inspector, ubicación/referencia, tipo). Está **vinculada con la FOTO del horómetro** que coloca el
  inspector/operador al iniciar/finalizar la jornada y con **los datos que ingresa** (lectura
  inicial → final, fecha de la jornada y quién la registró): la miniatura se **toca para ampliar**.
  Desde aquí también puedes **✓ Confirmar mantenimiento** (reinicia el conteo de horas acumuladas).

**⏱️ Alerta por horómetro (mantenimiento preventivo):** cuando una máquina acumula horas desde su
**último mantenimiento confirmado**, aparece arriba un banner colapsable **"⏱️ N máquina(s)
próxima(s) a mantenimiento ▸/▾"** (toca para abrir/cerrar). Los niveles son:
- **🟡 BAJA** — 200 h acumuladas.
- **🟠 MEDIA** — 220 h acumuladas.
- **🔴 ALTA (máxima)** — 250 h acumuladas.

> **Se mantiene hasta repararla:** una vez que una máquina llega a las **250 h (vencida)**, queda
> marcada como *requiere mantenimiento* y **NO se sale de la lista** aunque una lectura posterior
> baje el acumulado. La ÚNICA forma de sacarla es el botón **"✓ Confirmar mantenimiento y reiniciar
> horómetro"** (marcarla reparada). Igual que una avería pendiente, arrastra hasta resolverla.

Cada máquina en alerta muestra su **Serial/Código**, su **Empresa** y el **nivel de severidad**, con
el botón **"✓ Confirmar mantenimiento y reiniciar horómetro"**: al confirmar, reinicia el conteo de
horas acumuladas (NO toca el horómetro físico de la máquina). Esta misma alerta también sale en
**Inspecciones**. Además, se genera una **notificación por la campana 🔔** (para admin y
supervisor) apenas una máquina cruza un umbral, sin duplicarse el mismo día por máquina; deja de
generarse en cuanto se confirma el mantenimiento.

**🧰 En mantenimiento** lista las máquinas que están en su servicio programado, y **✓ Historial** los
mantenimientos ya cerrados. Las **reparaciones por avería NO salen aquí** — esas están en Servicio.

### 4.7b. Servicio de Maquinaria (averías · taller · reporte)
Lo que **se dañó**. Abre directo en **⏳ Averías**. Tiene cinco pestañas:
**⏳ Averías · 🧾 Servicios · 📄 Informe técnico · ✓ Historial · 📊 Reporte**.

> **Aquí NO hay pestaña "🔧 En reparación".** Se quitó el **17-ago-2026** a pedido del cliente: el
> circuito de *enviar a reparación* y *registrar el retorno operativo* vive **solo** en
> **🧰 Mantenimiento de Maquinaria** (donde la pestaña se llama **🧰 En mantenimiento**). Los
> expedientes que se abrieron antes se **siguen viendo** en el **✓ Historial** de Servicio.

> **🧩 SON TRES COSAS DISTINTAS, y antes estaban enredadas en una sola (01/09/2026).** Vale la pena
> leerlo una vez, porque explica todo lo demás:
>
> - **La máquina** — *¿está operativa hoy?* La deciden **🛠️ Control de Maquinaria**, el **inspector**
>   y el **coordinador QR**. **El taller NUNCA la cambia.**
> - **El reporte / la avería** — *¿alguien la atendió?* Eso **sí** lo puede cerrar el taller.
> - **El trabajo / la hoja de servicio** — *qué se le hizo.* Es el **registro**, y no cambia nunca.
>
> Por eso **cerrar una avería vieja no dice nada** sobre si la máquina sirve hoy — y por eso **ya no
> da miedo cerrarlas**.

> **✅ AL GUARDAR UN SERVICIO, LA AVERÍA ENLAZADA SE DA POR ATENDIDA (01/09/2026).** En el formulario
> de **🧾 Servicios**, debajo de la avería que elegiste, hay una **casilla marcada por defecto**: al
> guardar la hoja, esa avería **queda cerrada**.
>
> - **Se puede desmarcar.** El caso para el que existe: **la máquina volvió con el mismo problema**,
>   así que el trabajo se registra pero la avería **sigue pendiente**.
> - **NO cambia el estado de la máquina**, con todas sus letras. Si está o no operativa lo sigue
>   decidiendo **🛠️ Control de Maquinaria**.
> - **Por qué se hizo:** quedaban **dos botones del mismo módulo con reglas opuestas** — en
>   **⏳ Averías** el botón **"✓ Realizado"** cerraba la avería, y en **🧾 Servicios** registrar el
>   trabajo **completo**, con repuestos y fotos, **no**. El mecánico llenaba la hoja entera y la
>   avería seguía figurando **pendiente**.

> **🔗 YA SE PUEDE ENLAZAR UNA AVERÍA AUNQUE ESTÉ CERRADA (01/09/2026).** Antes el desplegable
> mostraba **solo las pendientes**, que es justo **al revés del orden real del taller**: el inspector
> cierra la avería **en campo el martes** y el mecánico se sienta a llenar la hoja **el miércoles** —
> y para entonces esa avería **ya no aparecía**, la hoja se guardaba **sin enlazar** y el trabajo
> quedaba **huérfano**. Ahora salen **todas**: primero las pendientes y después las cerradas,
> **marcadas** como tales. **Enlazar una cerrada no la reabre ni le cambia quién la cerró.**

> **🧾 LA TARJETA DE LA AVERÍA AVISA SI EL TALLER YA LA ATENDIÓ (01/09/2026).** En **⏳ Averías**, la
> que ya tiene su hoja lo dice en su propia tarjeta: **"🧾 Ya tiene hoja de servicio del …"**. Antes
> había que **saltar de pestaña, buscarla y volver** — y en la práctica no había forma de saberlo.

> **📦 LOS REPORTES VIEJOS VAN APARTE (01/09/2026).** Las averías de **más de 30 días** salen en una
> sección **"📦 Reportes viejos"**, **plegada** por defecto (tócala para abrirla). **No se borra ni
> se esconde nada:** es para que **la lista de hoy sea la lista de hoy**, y para que nadie cierre
> **por accidente** un reporte de hace meses creyendo que es el de esta mañana.

> **📋 LA LISTA DE AVERÍAS YA NO SE CORTA NI MIENTE (01/09/2026).** Dos cosas que pasaban:
>
> - La consulta traía **como mucho 1.000 filas** y **no avisaba**, así que **se perdían las averías
>   más viejas**. Ahora las trae **todas**.
> - Si la carga **fallaba**, la pantalla decía **"Sin averías pendientes"** — y el encargado leía que
>   **no había trabajo** cuando lo que pasó fue que **no cargó**. Ahora **avisa** que no pudo cargar.

> **🚪 EL FORMULARIO DE SERVICIO YA NO TE ENCIERRA (01/09/2026).** Si algo fallaba al guardar,
> quedaban **bloqueados los dos botones** —**incluido Cancelar**— y la única salida era **recargar la
> aplicación perdiendo todo lo escrito**. Ahora **Cancelar está disponible siempre**: se guarde o no
> se guarde, puedes salir.

> **✂️ El PDF ya no imprime lubricación ni horómetro (20-ago-2026):** el cliente revisó el documento
> real y pidió quitar los dos bloques. En la flota salían casi siempre vacíos
> (*«SIN DATOS DE LUBRICACIÓN — »*) y empujaban media página antes de las **reparaciones**, que es lo
> que se viene a leer. La ficha del reporte quedó en: **foto + Información general** (tipo, marca,
> modelo, serial, placa, identificador, empresa, encargado) y de ahí directo a las reparaciones.
>
> **Los datos NO se borraron.** El tipo de aceite, la cantidad y el horómetro siguen en la máquina y
> se siguen editando en **🚜 Equipos / Control de Maquinaria**; lo único que cambió es que dejaron de
> **imprimirse** en este PDF.

> **📄 Sacar UNA SOLA hoja, o el día (25-ago-2026 — pedido del taller):** *«me arroja los PDF
> pero me los arroja en conjunto: el que ya monté y el que estoy haciendo de prueba, los dos.
> ¿No habrá cómo canalizar que salga nada más el del servicio, para hacerlo por día?»*
>
> Pasaba porque **«Desde» y «Hasta» arrancan vacíos**, y sin fechas el botón de exportar saca
> **todo** lo que hay registrado de esa máquina — el de prueba, el de verdad y encima los
> expedientes viejos del taller. Ahora hay tres maneras de acotarlo:
>
> - **📄 Solo esta hoja** — un botón **en cada servicio de la lista**. Saca **ese** y nada más, sin
>   ficha técnica (la hoja ya lleva la foto, el equipo y el serial) y sin arrastrar ningún otro
>   registro. Es lo que hay que usar para entregar el papel de UN trabajo. **Cabe en una página**
>   mientras el servicio no lleve más de tres repuestos; con más, sigue en la segunda.
> - **📅 Hoy · 📅 Ayer · ✕ Sin fecha** — atajos que ponen las dos fechas de un toque, para sacar
>   **el día** completo. «✕ Sin fecha» las vacía y vuelve a traer todo.
> - **🧰 Traer también los expedientes viejos del taller** — una casilla que se puede **apagar**.
>   Viene encendida (es como funcionó siempre), pero si se apaga el PDF trae **solo** los servicios
>   registrados en esta pestaña, sin los expedientes de `machinery_repairs` marcados como
>   *«Registro anterior»*.
>
> Además, el botón ahora **dice cuánto va a sacar antes de tocarlo**: *«📄 Exportar 3 servicios»*, o
> *«📄 Exportar 3 servicios + viejos»* con la casilla encendida.
>
> **Cuenta SERVICIOS, nunca páginas** — y es a propósito. El número de páginas no se puede prometer:
> si el filtro deja **una sola máquina**, el PDF empieza con su **ficha técnica en página aparte**
> (así que «3 servicios» son 4 páginas), y una hoja con muchos repuestos ocupa dos. Prometer un
> número de páginas y entregar otro sería repetir la misma sorpresa. Debajo del botón, un aviso
> explica qué va a salir, incluida la página de la ficha cuando toca.

> **📋 El PDF ahora tiene la forma de la HOJA de papel (25-ago-2026):** el cliente mandó el
> formato que llena el taller —**«REPORTE DE MANTENIMIENTO / REPARACIÓN — MAQUINARIA PESADA»**— y el
> PDF se ajustó a él. **Cada reparación es una hoja completa**, no una tarjetita resumida como antes:
>
> - **Franja azul** con el título, y debajo la cabecera: la **foto de la máquina** a la izquierda
>   y los datos a la derecha.
> - Los **cuatro renglones de cabecera** del papel: **Fecha · Operador / Técnico · Equipo (ID /
>   Modelo) · Código de Serial**. Salen **siempre**: a un formulario no se le pueden caer renglones.
>   Si falta el dato, **Fecha**, **Equipo** y **Código de Serial** dicen «—»; **Operador / Técnico**
>   nunca queda en blanco porque, aunque no se haya puesto el nombre, siempre dice al menos si el
>   trabajo fue **🏭 Interno** o **🤝 Externo**. Si el servicio está enlazado a una avería, se agrega
>   el renglón **«Avería que atiende»**.
> - Las **casillas** de **TIPO DE INTERVENCIÓN**, y los tres recuadros con su banda gris:
>   **DESCRIPCIÓN DEL PROBLEMA · ACCIONES REALIZADAS · REPUESTOS UTILIZADOS**. Los recuadros se
>   imprimen **aunque estén vacíos**, para poder llenarlos a mano.
> - **Las dos firmas al pie de CADA hoja** (Técnico y Supervisor), no una sola vez al final del
>   documento: cada intervención la firma quien la hizo y su supervisor, igual que en el papel.
>
> **☑️ Las casillas salen TODAS, marcadas y sin marcar** — es lo que las hace casillas y no etiquetas.
> Son **las mismas del formulario en pantalla y en el mismo orden**, así que un tipo nuevo (ej.
> *Soldadura*) también aparece en el PDF. Un tipo que se marcó y **después desactivaron** igual sale,
> **al final de la fila y marcado**: un servicio viejo no puede perder lo que dijo.
>
> **Detalles que importan al imprimir.** **Cada reparación ocupa su propia página**, igual que el
> formulario de papel, que también es de una sola página: una hoja vacía ya mide dos tercios de la
> hoja carta, así que dos nunca caben juntas. Se le **pide** al PDF que no parta una hoja por la
> mitad, y lo cumple mientras la hoja quepa en la página; si lleva muchos repuestos se pasa de largo
> y se parte igual, pero en ese caso las **dos rayas de firmar no se quedan solas** en una página en
> blanco. La **foto va en cada hoja**, no solo en la ficha: al imprimir un rango con varias máquinas
> y separar después los papeles, una hoja suelta tiene que poder decir de qué máquina es.
>
> **Una referencia larga sin espacios no se pierde.** Si alguien pega un código de repuesto larguísimo
> sin separaciones, el texto **se corta y sigue en la línea de abajo** en vez de salirse del recuadro.
> Antes de este arreglo, lo que se salía **no llegaba al papel**: no se veía mal, desaparecía.
>
> **La ficha técnica NO cambió** (sigue igual, con su foto y su Información general), porque la
> comparte el **Recibo de cobro de mangueras**, que es de otro módulo.

---


#### 🏷️ Conteo de equipos: los logos del membrete se eligen (24/09/2026)
Igual que en el inventario de arriba: antes del botón «⬇️ PDF de este conteo» están las
pastillas **¿Qué logos lleva el membrete?** — SOS La Guaira, Golden Touch, Venezuela Renace y
BCV — y cada una se prende o se apaga con un toque. Debajo dice cuáles van a salir. Arranca
como salía siempre (Golden Touch + Venezuela Renace), y lo que se marque aquí **no cambia** los
logos del inventario: cada papel tiene su propia memoria.

#### 📄 Informe Técnico y de Costos (22-sep-2026)

Pestaña nueva de este módulo. Arma, **para una sola máquina**, el documento que se le entrega al
**dueño del equipo** — el mismo que antes se hacía a mano en Word («Informe Técnico y de Costos de
Mantenimiento y Reparación»). **Las cuentas las hace el sistema: no se tipea ningún total.**

**Los costos se cargan DENTRO del informe**, no en 🧾 Servicios.

> **⭐ El módulo de Servicio no lleva dinero, y sigue sin llevarlo.** El formulario de
> **🧾 Servicios** no pide precios y la hoja que firma el técnico en el patio se sigue
> imprimiendo **sin un solo monto**. Este informe es **un reporte aparte**: tiene su propia
> hoja de costos por intervención y no toca nada de lo que ya funcionaba.
>
> Hay una segunda razón, menos obvia pero más grave: **al editar un servicio, sus repuestos se
> borran y se vuelven a insertar.** Si el precio viviera en el renglón del repuesto, corregir
> una fecha o una falta de ortografía se habría llevado por delante todos los precios
> cargados, en silencio, y el informe del mes siguiente habría salido en cero sin que nadie
> entendiera por qué.

En **📄 Informe técnico → «2b. Costos de cada intervención»**, tocas una intervención y se abre
su hoja:

| Campo | Qué es |
|---|---|
| **Mano de obra** | Una sola cifra por intervención |
| **Insumos** → `$ c/u` | El precio **de UNO**, no el del renglón |

La lista de insumos **se te propone** con los repuestos que el taller ya cargó, para no
escribirlos de nuevo. Puedes corregirla, agregar renglones o borrarlos: a partir de ahí es la
lista **del informe**, y ya no cambia sola si mañana alguien toca el servicio.

> **El precio que se escribe es el UNITARIO.** Al lado del campo se ve **en vivo** el total del
> renglón (*cantidad × unitario*), y esa es la red de seguridad: «10 kg de grasa a $80» es el
> error clásico —$80 es el total, no el kilo— y ahí mismo se ve que el renglón dice **$800**.

> **Una intervención sin costo NO es un error.** Sale en el informe con su renglón en blanco,
> nombrando lo que se le puso, y no ensucia los totales.

**Cómo se emite.** En **🔧 Servicio de Maquinaria → 📄 Informe técnico**:

1. **Equipo** — lista buscable por nombre, placa, serial o empresa.
2. **Período** — *desde* y *hasta*. **Dejar las dos vacías trae todo el historial.** Al elegir, se
   ve de una cuántas intervenciones hay y cuánto suman (mano de obra, repuestos, total y promedio).
2b. **Costos** — la hoja de cada intervención (ver arriba). Es opcional.
3. **Datos del informe** — dirigido a, elaborado por, empresa/propietario, encargado de sitio,
   ubicación de operación y estado del informe.
4. **Conclusiones y recomendaciones** — estado de operatividad, próximo mantenimiento y las
   recomendaciones (**una por línea**: cada línea sale como un punto de la lista).
5. **Firmas y fotos** — los dos nombres con su cargo, y la casilla del registro fotográfico.

Y se toca **«📄 Generar informe técnico»**.

**Qué trae el documento.** Cabecera con el **código IT-AÑO-###**; la **ficha del equipo** (tipo,
marca/modelo, serial, horómetro con su próximo servicio, empresa propietaria con RIF y ubicación);
los **antecedentes**; la **tabla cronológica** de intervenciones (*fecha · técnico · descripción con
su línea de insumos · mano de obra · repuestos · subtotal*) con sus **TOTALES CONSOLIDADOS**; el
**resumen financiero** (mano de obra, repuestos, monto total acumulado y **promedio por
intervención**); el **registro fotográfico**; las **conclusiones**; y las **dos firmas**.

> **Detalles que conviene saber:**
> - Los **antecedentes se redactan solos** con el período, el equipo y la cantidad de intervenciones.
>   El botón **«✍️ Redactarlo por mí»** te los escribe en el campo **para que los corrijas**.
> - El **próximo mantenimiento**, si se deja vacío, se calcula con el horómetro de la máquina
>   (intervalo de **250 h**, el mismo de las alertas de Mantenimiento) y **se cuenta desde el último
>   mantenimiento confirmado**, no desde la lectura de hoy.
> - El **registro fotográfico** usa **las fotos que el taller ya cargó** en cada servicio; donde no
>   haya, deja el **recuadro vacío para pegarlas**, igual que el Word. Se puede apagar con la casilla.
> - Cada informe emitido **queda guardado** con su correlativo y se puede **reimprimir** desde la
>   lista de abajo. Al reimprimir, el **historial se vuelve a leer**: si se corrigió un costo mal
>   cargado, el informe corregido es el que sale.

**✏️🗑 Editar o eliminar un informe ya emitido (28-sep-2026).** En **«INFORMES YA EMITIDOS»**, cada
informe trae ahora —solo con **permiso de escritura**— los botones **✏️ Editar** y **🗑 Eliminar**,
además del **📄 Reimprimir** de siempre.

- **✏️ Editar** carga en el formulario **todo lo que se guardó al emitirlo** (cabecera, período,
  conclusiones y firmas). Corriges lo que haga falta y el botón de abajo pasa a decir
  **«💾 Guardar cambios de IT-… y reimprimir»**: los cambios **pisan lo guardado** y la reimpresión
  sale con el **MISMO número** — un IT-2026-003 corregido sigue siendo el IT-2026-003, nunca cambia
  de correlativo. Cambiar de máquina a mitad de la edición **la cancela** (ese informe es de la otra
  máquina).
- **🗑 Eliminar** pregunta primero, en rojo, con las dos verdades en la cara: el PDF que ya se
  entregó **no desaparece de las manos de nadie**, y si era el **último número del año**, el próximo
  informe que se emita **sale con ese mismo número** (el correlativo es max+1 por año, como el folio
  de la tiquetera).
- Tanto la edición como el borrado **quedan anotados en 🕵️ Auditoría**.

> **⚠️ Si los costos salen en CERO**, es porque los servicios no los tienen cargados: se cargan en
> **📄 Informe técnico → «2b. Costos de cada intervención»**. Y si arriba de la pestaña aparece el
> aviso **«Falta correr el SQL de costos»**, falta una actualización de la base de datos
> (`supabase/informe_tecnico_costos_aparte.sql`): avísale a quien administra el sistema.

> **⚡ LA VISTA PREVIA YA NO SE QUEDA PENSANDO (26-ago-2026).** El taller avisó que al
> tocar **📄 Exportar** la aplicación se quedaba trabada un buen rato, sin señal de vida,
> antes de mostrar el documento. Ya no.
>
> - **La ventana de vista previa aparece de una vez**, diciendo **«Preparando la vista previa…»**
>   mientras arma el documento. Antes el navegador armaba TODO el reporte antes de dibujar nada,
>   así que no se veía ni la ventana: parecía que la aplicación se había colgado. **Y ahora se
>   puede cancelar mientras prepara**, que antes tampoco se podía.
> - **Las fotos ya no frenan el armado de las hojas.** Cada foto se guarda grande (1600 px) y en
>   la hoja se ve chiquita; ahora el documento reserva su espacio y se termina de armar aunque las
>   fotos vengan en camino.
> - **🖨️ Imprimir espera a que las fotos estén.** Al tocar **Imprimir**, si alguna foto todavía
>   viene bajando, la ventana dice **«Cargando las fotos…»** y espera. Antes se mandaba a imprimir
>   de una y las hojas salían con el recuadro **vacío o negro**. Si una foto se queda pegada (se cayó
>   la red, o el archivo ya no está), **a los 15 segundos imprime igual** con lo que haya: nunca te
>   deja trancado.
> - **El reporte pide menos datos.** Los **expedientes viejos del taller** ahora se piden a la
>   base **ya recortados por las fechas del filtro** (antes se traía el histórico completo y se
>   descartaba aquí), y las dos consultas del PDF salen **a la vez** en vez de una esperando a la
>   otra.
> - **De paso se arregló un error viejo:** si había más de **1.000** expedientes viejos, la
>   consulta se cortaba ahí **en silencio** y el PDF salía incompleto sin avisar. Ahora los trae
>   todos.
>
> **El documento que sale es EXACTAMENTE el mismo de antes.** No cambió ni una línea del
> contenido: solo cuánto tarda en aparecer.

> **✏️ EDITAR UN SERVICIO YA REGISTRADO (26-ago-2026).** En **🧾 Servicios**, cada servicio de la
> lista tiene ahora un botón **"✏️ Editar"** (solo lo ve quien tenga **permiso de escritura** en el
> módulo). Abre **el mismo formulario** con todo cargado —fecha, máquina, quién lo hizo, tipos de
> intervención, problema, acciones, fotos y repuestos— y se guarda con **"💾 Guardar cambios"**.
>
> **Y queda constancia de quién lo tocó.** Debajo del servicio aparece la línea
> **"✏️ Última edición: Fulano · 26/08/2026 3:15 p.m."**, y al lado de los botones sale
> **"🕓 Ver cambios"**, que abre la lista completa de ediciones: **quién**, **cuándo** y **qué campo
> cambió**, con el valor de antes en rojo y el de después en verde. La bitácora **solo se agrega**:
> ni el que editó ni nadie más la puede modificar ni borrar.
>
> - **Los servicios que nunca se han editado no muestran ninguna de esas dos cosas.** Si no ves la
>   línea de "Última edición", es que ese registro está tal cual se guardó.
> - **"Ver cambios" lo puede abrir cualquiera** que entre a la pestaña, tenga o no permiso de
>   escribir: saber quién cambió un registro es justo lo que necesita el que solo mira.
> - **Si no cambiaste nada y le das a guardar, no se anota nada.** El sistema te avisa
>   ("no cambiaste nada") en vez de llenar la bitácora de ediciones vacías.
> - **Editar NO le cambia el dueño al registro.** Quien lo **registró** sigue siendo el mismo para
>   siempre; lo que se guarda aparte es quién lo **editó**.
> - **Editar sigue sin tocar la máquina ni la avería**, igual que registrar. La frontera del módulo
>   no se movió.
> - **⚠️ Hay que correr UNA SOLA VEZ** el archivo `supabase/servicio_editar.sql` en
>   **Supabase → SQL Editor**. Mientras nadie lo corra, **editar funciona igual y el servicio se
>   guarda bien**, pero **no queda el rastro** — y la pantalla te lo dice con todas sus letras,
>   nombrando el archivo, en vez de fingir que lo guardó.
> - Los administradores con permiso de **Auditoría** ven además estas ediciones —y los **borrados**,
>   que la bitácora del módulo no puede registrar— en la pantalla de **🕵️ Auditoría** de siempre.

> **⚙️ Tipos de intervención administrables (20-ago-2026):** en **🧾 Servicios**, los tipos de la
> parte **«2. TIPO DE INTERVENCIÓN»** ya **no están fijos en el programa**. Quien tenga **permiso de
> escritura** ve el botón **"⚙️ Tipos de intervención"** (y el atajo **"⚙️ Administrar los tipos…"**
> debajo de las casillas del formulario), desde donde puede **crear** tipos nuevos —Soldadura, Aire
> acondicionado, lo que el taller necesite—, **renombrarlos** y cambiarles el **orden** en que salen.
>
> - **"Borrar" un tipo en realidad lo DESACTIVA, y es a propósito.** Deja de salir en el formulario
>   (nadie lo puede marcar en un servicio nuevo), pero los servicios **ya registrados** que lo usaban
>   lo **siguen mostrando con su nombre**, tanto en la lista como en el PDF. Si se borrara de verdad,
>   esos registros viejos se quedarían **sin nombre**. Se puede **reactivar** cuando se quiera.
> - El **nombre** se cambia cuando haga falta; la **clave interna no**, porque es lo que quedó escrito
>   dentro de cada servicio ya guardado.
> - **Para habilitarlo hay que correr UNA SOLA VEZ** el archivo
>   `supabase/servicio_tipos_intervencion.sql` en **Supabase → SQL Editor**. Mientras nadie lo corra
>   **no se rompe nada**: el formulario sigue trabajando normal con los **cuatro de siempre**
>   (**Mecánica · Electricidad · Mangueras / Hidráulica · Servicio**) y el modal de administración
>   avisa que falta correrlo.

> **✅ Arreglos del 17-ago-2026:**
> - **El Historial ahora muestra las averías resueltas.** Antes, al marcar una avería como
>   **✓ Realizado**, desaparecía de la pantalla y **no quedaba en ninguna parte**: salía de
>   "Averías" (que solo lista pendientes) y el Historial únicamente mostraba las máquinas que
>   pasaron por el taller. Ahora el Historial trae dos bloques: **✅ Averías resueltas**
>   (con quién la reportó, quién la resolvió y las dos fechas) y **🧰 Pasaron por el taller**.
> - **El buscador funciona en 📊 Reporte.** Era la única pestaña que ignoraba la caja de
>   búsqueda: escribías y la lista no se movía.
> - **El reporte ya no se queda corto.** La consulta se cortaba en ~1000 filas, así que el
>   **gasto salía por debajo de lo real**. Ahora trae todo. Además, si falla la carga te
>   **avisa** y puedes reintentar (antes se quedaba en $0.00 en silencio, para siempre).

- **⏳ Averías:** lo que reportan los operadores por QR, **por empresa → máquina** (con su detalle:
  material, cantidad, nota, fecha). Se marca **✓ Realizado** cuando se atiende. **Ya no muestra**
  los tickets internos **"MÁQUINA PARADA"** (el marcador que usa Inspecciones/Control para pintar
  una máquina como parada): esta lista trae **solo averías reales**, sin mezclarse con ese marcador.
  Al reportar por QR,
  además de los materiales predeterminados (**🛞 Caucho · 🛢️ Aceite · 🧴 Filtro · 🔩 Repuesto**) hay
  un botón **✏️ Otro** para **describir a mano** una falla distinta (ej. “no arranca”, “fuga de aceite”).
  Cada **empresa se muestra colapsada** (toca su encabezado para abrir/cerrar sus máquinas) y arriba
  puedes **buscar** por empresa o máquina; al buscar se abren todas para no ocultar resultados.
- **📷 Escanear · reportar avería:** botón arriba del módulo. Escanea el **QR de la máquina** y
  registra la avería directamente (material o **✏️ Otro**, cantidad, nota y foto). Es lo mismo que
  reporta el operador, pero desde la vista del administrador.
- **📊 Reporte (dashboard de averías):** cuarta pestaña. Muestra un **ranking** (gráfico de barras) de
  **qué equipo genera más averías**, con su **total de averías** y el **gasto en $**. Puedes agrupar por
  **🚜 Equipo · 🏢 Empresa · 🏷️ Tipo de maquinaria** y filtrar por tipo. Arriba salen los **totales**
  (total de averías + gasto total). Toca **📄 Exportar reporte (PDF)** para el reporte por empresa → equipo
  (averías, desglose por material —cauchos, filtros…— y gasto).
  - En modo **Equipo**, toca una máquina para ver su **detalle**: empresa, placa/serial, total de averías,
    el **desglose por tipo** (cuántos cauchos, filtros, aceites, repuestos, otros) y **cada avería con su fecha**.
  - El detalle también **cruza con la Inspección de Maquinaria**: muestra la **última inspección** del equipo
    (fecha, inspector, condición general) y los **puntos observados** (🔴/🟠) que detectó. En el ranking por
    equipo aparece un **🔍 N obs.** cuando la última inspección tiene puntos observados.
  - El reporte contempla los **3 casos** y puedes **filtrar** por ellos (con su conteo): **🔧🔍 Avería +
    inspección** (tiene averías y además fue inspeccionado), **🔧 Avería sin inspección** (tiene averías pero
    nunca se le hizo inspección) e **🔍 Inspección sin avería** (fue inspeccionado —a veces con puntos
    observados— pero aún no tiene averías reportadas). Cada equipo del ranking trae su **etiqueta de caso**, y
    el PDF incluye una columna **Caso** con los totales por tipo.

> **💰 De dónde sale el gasto:** el dinero que genera cada equipo se toma del **almacén** — los materiales
> que **salieron del inventario para ese equipo** (cantidad × su costo). Por eso al dar una **salida** en
> Inventario conviene elegir el **🚜 equipo** destino: así el gasto queda bien atribuido en este reporte.
- **✓ Historial:** lo **correctivo** ya cerrado — las **averías resueltas** (con quién la reportó,
  quién la resolvió y las dos fechas) y las máquinas que en su momento **pasaron por el taller**
  porque se dañaron. Las de **servicio programado** no salen aquí, sino en Mantenimiento →
  🧰 En mantenimiento.

**🔴 Paradas viejas sin resolver:** arriba de esta sección aparece un banner rojo cuando una máquina
lleva **más de 4 horas** marcada **"MÁQUINA PARADA"** sin que nadie la libere. Trae el botón
**"✓ Ya está operativa (resolver)"**, que cierra la parada **y** cualquier avería pendiente de esa
máquina. Este aviso vive **solo en Servicio**: una parada es una máquina caída, no un mantenimiento
programado.

**Enviar a reparación y registrar el retorno YA NO se hacen aquí.** Los botones
**"🔧 Enviar a reparación"** y **"✓ Registrar retorno operativo"** viven **solo** en
**🧰 Mantenimiento de Maquinaria** desde el **17-ago-2026**. Lo que se hace en Servicio es **cerrar
el reporte de la avería** (**"✓ Realizado"** en su tarjeta, o la **casilla** del formulario de
**🧾 Servicios**) y **dejar la hoja del trabajo**.

> **⚠️ Esto que decía el manual era mentira, y quedó corregido.** Aquí se leía que al enviar a
> reparación *"la máquina queda **No operativa** en todo el sistema"* y que al registrar el retorno
> *"la máquina vuelve a **Operativa** automáticamente"*. **Ninguna de las dos cosas pasa.** Desde el
> **18-ago-2026 el módulo de Servicio no cambia el estado de ninguna máquina**: quien la pone o la
> saca de operación es **🛠️ Control de Maquinaria**, o el **coordinador desde su panel QR** — que son
> los que de verdad la están viendo. Se hizo así **a propósito, a pedido del cliente**: para que una
> pila de reportes sin cerrar no arrastre el estado de la flota. La **única excepción** es el
> **horómetro**: **"✓ Confirmar mantenimiento"** sigue reiniciando el conteo, como siempre.

### 4.8. Operadores
La lista de operadores. Su vista es **sencilla a propósito**: solo lo que necesitan en el
campo.

### 4.8b. Inspecciones (rondas de inspectores)
Sirve para saber si los inspectores **sí están yendo a las máquinas** a revisar que estén
trabajando. Cada inspector entra con su usuario (**rol inspector**) y su pantalla principal es
**🪖 Revisar** (la lista de todas las máquinas para marcarlas). También tiene 🗺️ Mapa y 🚜 Catálogo.

> **🕐 Control de horómetros en PDF (16/10/2026):** botón **"🕐 Control de horómetros (PDF)"**
> en la vista del inspector — **también en su teléfono**. Descarga la **planilla física de
> siempre** (№ · Empresa · Placa/Serial · Horómetro inicio · Hora inicio · Horómetro final ·
> Hora final · Frente · Observación, con Inspector/Fecha/Día en la cabecera), pero **ya rellena**
> con lo que el inspector registró:
>
> - las **máquinas** son las asignadas a su turno (misma lista que su reporte de jornada);
> - los **horómetros** inicio/final salen de las **lecturas que él mismo cargó** en el teléfono;
> - las **horas** inicio/final, del primer arranque y el último cierre de su jornada;
> - el **frente**, de la **planificación de frentes de maquinaria** de ese día (si tuvo varios,
>   se listan todos);
> - la **observación** es **lo único que escribe** (opcional, máquina por máquina, antes de
>   descargar). Si la máquina quedó averiada/parada se le sugiere el motivo ya registrado y lo
>   puede cambiar: su texto manda.
>
> Lo que no se registró queda **en blanco**, como en el papel — el sistema **nunca inventa un
> número** que termina en un documento. Se elige el día con **◀ ▶** y el turno ☀️/🌙 igual que
> en el reporte de jornada (día de **negocio**: la noche pertenece al día en que arrancó). El PDF
> sale en **formato Carta Vertical (`letter portrait`) bien organizado (12/11/2026)**, con sus 9 columnas distribuidas al 100% del ancho de la hoja vertical sin cortarse. Solo lee: no cambia nada en el sistema.
>
> **👥 Coordinador de inspectores y administradores (16-oct-2026):** también tienen el botón, y
> dentro de la ventana les salen pastillas para elegir de quién es la planilla: **«👤 Yo»** o
> **cualquier inspector del turno** (la lista es exactamente la de inspectores con máquinas ese
> día/turno). Al cambiar de inspector, las observaciones escritas se **limpian** — son de la
> planilla de esa persona, no de la del anterior. El PDF y su firma salen a nombre del inspector
> elegido. El inspector de a pie no ve el selector: solo saca la suya.

> **📄 Mi reporte de jornada (15/08/2026 · cambiado el 27/08/2026):** bloque
> **"📄 Mi reporte de jornada"** con el que se descarga el PDF
> del resumen de **sus** máquinas: cada una con su estado, las horas que trabajó, las de parada
> y el total de la jornada. Es el mismo dato que ve el jefe.
>
> ⚠️⚠️ **DESDE EL 27/08/2026 EL INSPECTOR YA NO LO VE EN SU TELÉFONO** (lo pidió el
> cliente). **El reporte no desapareció.** Sigue estando, con todo lo que se explica abajo, en:
>
> - la **misma pantalla abierta desde una PC** — el propio inspector, entrando por computadora;
> - el **coordinador de inspectores**, tanto en teléfono como en PC;
> - y **📄 Reportes**, de donde lo saca el jefe.
>
> Es la misma limpieza que se le hizo al botón "📚 Histórico por inspector" el 21/08/2026: en la
> pantalla del teléfono estorbaba entre el trabajo del día y el buscador de máquinas.
>
> **Antes solo aparecía al terminar el turno** (cuando ya no le quedaba ninguna máquina en
> curso), así que no podía sacar el de ayer ni revisar el de hoy a media jornada. Ahora:
> - Elige el **día** con **◀ ▶** — hacia atrás lo que necesite; hacia adelante no pasa de la
>   última jornada de ese turno.
> - Elige el **turno** ☀️ Día / 🌙 Noche. Arranca en el suyo; se puede cambiar por si cubrió el otro.
> - Descarga con **📄 Descargar reporte (PDF)**.
>
> **📅 El día ya arranca en la jornada que acabas de cerrar (19/08/2026).** El bloque abre en la
> **última jornada de tu turno**, no en la fecha del calendario:
> - **Turno noche:** la noche del **día en que arrancó (7:00pm)**. Si terminas a las 7:00am y
>   descargas tu reporte, sale la noche que acabas de trabajar — aunque el calendario ya haya
>   cambiado de día. Debajo de la fecha dice **"última noche"**.
> - **Turno día:** el día de hoy (antes de las 7:00am todavía es el de ayer).
>
> **Qué pasaba antes:** el bloque arrancaba en el día de calendario, que **cambia a las 7:00am
> en punto** — justo la hora a la que termina el turno de noche. El inspector descargaba su
> reporte y le salía **la noche que todavía no empieza**: 0 horas, y las máquinas con parada o
> avería pendiente de la noche anterior en **"🟡 Parada"**. El mismo equipo, en el reporte que
> se firma con el jefe (donde la fecha se elige a mano), salía **"✅ Finalizada"** con sus
> horas. **No eran dos cálculos distintos** —los dos documentos salen de la misma cuenta— era
> el **día** que el teléfono estaba pidiendo. Caso real: STEVEEN CAMACHO, noche del
> **18/08/2026**, máquina de placa **FF02700X070391**.
>
> **⚠️ Aviso impreso en el PDF:** si el día y turno elegidos **no tienen ni una hora
> registrada**, el reporte lo dice arriba en rojo ("Esta jornada no tiene NINGUNA hora
> registrada. Revisa que el DÍA y el TURNO sean los correctos"). Así, si alguien navega con
> **◀ ▶** hasta un día sin jornada, se ve el aviso en vez de parecer un turno perdido.
>
> **⏱️ Hoy sí cuenta en vivo; un día pasado, no (17/08/2026).** El reporte de **HOY** suma la
> jornada que sigue abierta, así que el número va subiendo hasta que el inspector la cierre.
> El de un **día anterior** muestra **solo lo que quedó guardado al cerrar**.
> Antes no distinguía: si una jornada se quedaba sin cerrar, el reporte de ese día pasado
> contaba "desde las 7am hasta ahora", se topaba en **12 h exactas por máquina** y daba ese
> número inventado para siempre. Caso real del 16/08: el teléfono decía 137,38 h y el
> Histórico 35,38 h — **102 h de diferencia** por unas 8-10 máquinas que nunca cerraron.
>
> ⚠️ **Ojo con lo que esto significa:** si una jornada se queda sin cerrar, su día saldrá con
> **menos horas de las reales** (o en 0). Eso ya no es un error de cálculo, es un aviso de que
> **esas jornadas hay que cerrarlas** — normalmente porque el cierre automático no corrió.
> Ver [[crons-pg-cron-y-restore]].
>
> Si lo pide **a media jornada**, sale el aviso *"⚠️ Todavía tienes máquinas en curso: el reporte
> sale con lo que hay hasta ahora"* — para que no lo confunda con el cierre definitivo. El día
> que manda es el **día de negocio**: el turno de noche pertenece al día en que arrancó, así que
> un reporte de noche pedido a la 1:00 am sigue siendo el del día anterior.
>
> Este botón **solo lee**: genera el PDF y no cambia nada en el sistema. Se puede pedir las veces
> que haga falta.

> **🎭 Accesos por rol** *(31/10/2026)*. En **Usuarios → 🎭 Accesos por rol** el administrador elige un rol del
> sistema (inspector, coordinador de inspectores, analista, operador, conductor, cocina, coordinador de patio) y
> configura dos cosas, sin tocar código:
> 1. **Vista al entrar en teléfono:** la de siempre · su vista + botón SISTEMA (solo inspector y coordinador de
>    inspectores) · app completa. Se aplica la próxima vez que la persona abre la app; en PC no cambia.
> 2. **Accesos por defecto** de cada módulo (Sin · Lectura · Escritura · Full). Cada módulo dice si está «de
>    fábrica» o «configurado»; «↺ Todo de fábrica» lo devuelve todo.
>
> **Qué manda:** el permiso propio de la persona → su rol personalizado (si tiene, la ficha no le aplica) → esta
> ficha → lo de fábrica. La app y la base respetan el mismo orden. **Control de Pagos, Margen, Usuarios y Nómina**
> no se dan por rol, solo persona por persona. Al guardar avisa a cuántas personas afecta, y si la base no acepta
> el cambio lo dice. Una ficha sin tocar deja todo como estaba.

> **🧾 Factura y comprobante: editar y varias fotos** *(31/10/2026)*. En **Compras → Requerimientos**, la tarjeta
> trae **✏️ Editar / + Fotos Factura** y **✏️ Editar / + Fotos Comprobante** (para quien escribe en Compras). Ahí se
> quita la foto equivocada (✕), se agregan una o varias (📷 cámara o 🖼️ galería/PDF) y se corrige el N°, la fecha y
> la nota. Se guarda también en Por Pagar; **el estado y el monto no cambian**. Quitar una foto solo la desvincula:
> el archivo no se borra. Al **recibir en almacén** también se pueden subir varias fotos de la factura, y ahora
> quedan como la factura del requerimiento. Antes, si el requerimiento ya tenía una foto adjunta (la del
> producto), esa salía como «factura»: ya no pasa, y en los recibidos viejos se muestra la factura de Por Pagar.

> **❄️ Aires acondicionados: historial, fichas y Por Pagar** *(31/10/2026)*. El historial de un aire muestra
> **solo sus mantenimientos**: antes se le colaban los servicios de taller de la máquina vinculada (por eso un aire
> recién creado aparecía con varios mantenimientos que nadie le registró; esos servicios siguen intactos en
> Servicios). **Crear un aire nunca reemplaza a otro**: si el código ya existe avisa y propone otro (CÓDIGO-2), y
> un aire con historial no cambia de código. Si la cuenta por pagar de un mantenimiento no se pudo crear (por
> ejemplo, sin permiso en Cuentas por Pagar) ahora **lo dice** en vez de fingir que se creó. Los adjuntos solo se
> abren si son del almacenamiento del sistema.

> **📜 Solicitudes, cancelar y Histórico** *(31/10/2026)*. Quien pide material ya puede **cancelar su solicitud** o
> **quitarle un renglón** desde 🛒 Pedir Material aunque no tenga permiso de Compras, mientras no haya pasado a
> requerimiento (antes la base lo rechazaba). En **Compras → Solicitudes**, quien escribe en Compras tiene
> **🗑️ Eliminar** en las solicitudes que no avanzaron (ni requerimiento, ni aprobación, ni pago); lo demás se
> rechaza y queda en el histórico. **Editar una solicitud o un requerimiento queda en el Histórico**: renglones
> (qué se agregó, quitó o cambió) y cabecera (título, nota, proveedor, área, condiciones de pago…). Editar el
> destino de una solicitud ya no borra los adjuntos, las condiciones de pago ni el IVA.

> **💰 Ventas: cliente correcto y opciones del papel** *(01/11/2026)*. Al elegir una **empresa del catálogo** como
> cliente ya no se toma otra empresa que tuviera el mismo RIF cargado: el RIF solo une si el nombre también coincide.
> Al **🖨️ Imprimir** una venta (💰 Ventas o 🧰 Ventas de servicio) sale primero **🖨️ Opciones del documento**: ocultar
> los **montos de los servicios** (precio, total, subtotal, total y equivalente en Bs), ocultar el **identificador de
> servicio** (la etiqueta «Servicio» y la unidad «SERV»), y elegir o quitar el **logo** de la izquierda y un segundo logo
> junto al número. Lo oculto no se anuncia en el papel. Cada persona encuentra sus opciones como las dejó la última vez.
> **📦 Retiro de almacén: quién retira** *(02/11/2026)*. En **«📦 Retiro / Despacho físico de almacén»** el buscador ya
> trae a la gente: busca en la **nómina** y en los **choferes/operadores** asignados a máquinas, por nombre, cédula, cargo
> o máquina (antes la lista llegaba vacía). Al tocar a alguien se llenan su nombre, cédula y cargo; si es operador de una
> máquina y aún no elegiste destino, se propone su máquina. Si la persona no está, **escribe sus datos a mano: quedan solo
> en ese retiro** y no se crea ni se cambia ningún empleado de nómina. Si cambias a mano el nombre de alguien elegido de
> nómina, se suelta el vínculo con su ficha. Sin permiso para editar el requerimiento, ahora avisa en vez de fingir que se guardó.

> **📋 Por Pagar: plan de pago para pagos mixtos** *(02/11/2026)*. Cuando una cuenta se paga por partes y en monedas
> distintas (base en $ e IVA en Bs, base en Bs a tasa USDT e IVA a tasa BCV, una parte en Zelle o USDT…), toca
> **«📋 Plan de pago → + Definir cómo se paga»** en la cuenta de Por Pagar, en el formulario del requerimiento (debajo de «Condiciones de pago») o en su tarjeta (lo que
> defina la analista pasa solo a Por Pagar, salvo que Por Pagar tenga su propio plan). Hay **plantillas** de un toque
> y cada parte lleva su monto en $, cómo se paga y, si es en Bs, su **tasa**: BCV (la de hoy, sola), USDT, Euro u otra
> escrita; el sistema calcula los Bs. **No deja guardar si las partes no suman el total.** Al abonar eliges a qué parte
> va el abono y la cuenta muestra ✅ en las partes pagadas. El mensaje y el PDF de pago muestran **«💳 Forma de pago»**
> con cada parte y solo los datos bancarios de los métodos que se usan. Una cuenta ya pagada no cambia de plan.
>
> **📋 Plan de pago también en Servicios y Aires Acondicionados** *(04/12/2026)*. En **Compras → 🧰 Servicios y Mano de Obra** y en **❄️ Aires Acondicionados y Servicios** ahora puedes definir/editar el plan de pago desde el mismo formulario (el mismo selector de Por Pagar). Al guardar/sincronizar con Cuentas por Pagar, el plan se guarda en la cuenta y queda sincronizado: lo que definas en el servicio/aire se ve en Por Pagar, y lo que ya exista en la cuenta se carga al editar.
>
> **💱 La «Forma de pago» siempre usa la tasa del día** *(26/11/2026)*. Antes el WhatsApp y el PDF podían salir con la
> tasa guardada el día anterior aunque la pantalla dijera «actualizado a hoy». Ahora, al abrir **«📲 Mensaje / PDF
> de pago»**, las partes que se pagan en Bs con tasa **BCV** se recalculan solas con la tasa de hoy, y lo mismo se ve
> en «Por pagar». No hay que entrar a Requerimiento ítem por ítem ni guardar nada: lo guardado queda intacto para
> consultar después. Toca el botón enorme **«📅 USAR TASA DE ESE DÍA»** dentro del modal si necesitas ver el pago con
> la tasa con que se armó el requerimiento. Solo se cambian las partes BCV: **USDT, Euro, otra tasa escrita a mano
> y las partes en dólares no se tocan**. Si no hay tasa BCV de hoy, el modal lo dice y usa la guardada, sin inventar
> números. En **Requerimientos** el botón **«🔄 Actualizar todos los ítems y plan BCV a hoy»** está siempre a la vista
> cuando hay tasa. Al pasar requerimientos en lote, si la cuenta ya tenía plan propio en Por Pagar, **no se lo pisamos**
> y el aviso lo dice.
>
> **🔄 Requerimientos: tasa de hoy al entrar, presupuesto original guardado** *(26/11/2026)*. Al abrir un
> requerimiento para editarlo, los precios en Bs de cada renglón **ya aparecen calculados con la tasa BCV del día**,
> sin entrar ítem por ítem ni tocar el botón. Debajo de cada renglón, en amarillo, sale **«📌 Presupuesto original»**
> con el monto, **la tasa con que se armó y la fecha**; así puedes consultar cuándo se hizo y con qué tasa. Si el plan
> de pago tenía otra tasa BCV, también sale **«📌 Plan original»** y se conserva al guardar. El botón enorme
> **«🔄 Actualizar todos los ítems y plan BCV a hoy»** sigue sirviendo para recalcular de un toque; antes de cambiar
> los Bs **aparta el presupuesto anterior**. Abrir el requerimiento **no escribe nada en la base**: solo se guarda
> cuando tocas **«💾 Guardar cambios»**.
>
> **💱 Tasas del BCV: USD, euro, yuan, lira y rublo** *(26/11/2026)*. La tasa que manda en **Requerimientos**, mensajes,
> PDF y **Por pagar** es la que publica el **BCV (www.bcv.org.ve)**. El 26/11 pasó de **924,35** a **926,3592 Bs/$**.
> Las otras cuatro tasas (**EUR 1.016,86449384**, **CNY 139,10968284**, **TRY 18,28126443** y **RUB 11,27635342**
> Bs por unidad) se guardan cada día y aparecen como referencia en el formulario de Requerimientos, junto al botón
> **«🔄 Actualizar todos»**. La fecha **«Valor»** que publica el BCV puede ser del día siguiente: se muestra tal cual,
> sin desplazarla. Si alguien fijó una **tasa manual**, se respeta y no se sobrescribe. Si no se puede consultar el BCV,
> la pantalla lo dice en letras claras y sigue usando la última tasa guardada; nunca inventa un número.

> **📊 Reporte de Compras · S.O.S La Guaira** *(13/11/2026)*. En **Compras**, el botón superior derecho **«📊 Reporte de Compras»**
> genera el documento oficial ejecutivo con los colores institucionales de **S.O.S La Guaira** (`#0A2540` y `#0284C7`).
> **1) Fuente real de compras:** consolida todas las compras pagadas y por pagar de **Cuentas por Pagar** (lo que efectivamente se compró en SOS),
> requerimientos aprobados/recibidos y compras directas de caja. **2) Filtro de fechas:** incluye la opción **«♾️ Todas (Histórico)»**
> para emitir el consolidado general de todas las compras sin importar la fecha, además de atajos rápidos (Hoy, Semana, Mes, Rango libre).
> **3) Filtro por Empresa:** permite filtrar compras de «Todas las empresas» o de una contratista específica (Gobernación, Golden Touch, CVN, etc.).
> **4) Estado de compra:** permite sacar el reporte de «Todas las compras», «✅ Solo Pagadas (lo efectivamente comprado)» o «🕓 Solo Pendientes».
> **5) ¿Qué se oculta?:** pastillas para ocultar secciones (KPIs, distribución depto, resumen por empresa, ranking, top categorías, compras pendientes y notas).
> **6) Columnas opcionales:** conmutadores para prender o apagar en la tabla principal las columnas de Empresa, Proveedor, Maquinaria + Placa (regla estricta del proyecto), Monto en Bs (BCV) y Fecha.
> **7) Logos:** selector de membrete con SOS La Guaira por defecto, Gobernación, Golden Touch o Sin logo.

> **📲 Por Pagar: mensaje y PDF de pago** *(02/11/2026)*. Cada cuenta por pagar tiene **«📲 Mensaje / PDF de pago»**,
> y si marcas varias sale **«📲 Mensaje / PDF de marcadas»**. Arma solo el texto para quien paga: orden, prioridad,
> proveedor, detalle, nota del requerimiento, quién solicita, la analista de compras, quién autorizó, condiciones,
> total en $, lo que falta si ya hubo abonos, el **monto en Bs** (los escritos en el requerimiento, o el equivalente con
> la tasa de hoy) y los **datos bancarios** del proveedor (transferencia, pago móvil, Binance). Se **copia**, se envía por
> **WhatsApp** o se descarga en **PDF**. En ⚙️ Opciones apagas lo que no quieras (incluidos los logos del PDF); lo
> apagado no sale y la pantalla recuerda cómo la dejaste.

> **💱 El monto en Bs del requerimiento no cambia al guardar** *(02/11/2026)*. El total en Bs de la tarjeta del
> requerimiento es la suma de los **Bs que escribiste** en cada renglón (más su IVA). Antes se volvía a calcular con los
> dólares redondeados por la tasa del día y salía con céntimos de diferencia (por ejemplo 150.801,60 en vez de 150.800),
> y cambiaba cada día. Si un renglón se cargó solo en dólares, ese sí se pasa a Bs con la tasa.
> **En Por Pagar** pasa lo mismo: la cuenta que viene de un requerimiento cargado en Bs muestra **esos mismos Bs**
> (lista, ficha, abonar, pagar y reporte PDF); si ya tiene abonos, el saldo en Bs es la parte que falta. Las cuentas
> cargadas en dólares siguen con su equivalente aproximado (≈) con la tasa de hoy.

> **📋 Reporte personalizado de maquinaria: estados reales** *(02/11/2026)*. El estado de cada máquina sale igual que en
> los cubos del Catálogo: Operativa, Averiada, Parada, Esperando instrucciones, Retirada y **«Transferido a otros»** (antes
> no aparecía y una avería ya resuelta podía seguir saliendo). Las pastillas de estado traen «Transferido a otros» en vez de
> «Inactiva». El reporte abre mostrando solo maquinaria; los vehículos se eligen con su pastilla.

> **⛽ Combustible: foto, nota y decimales** *(01/11/2026)*. Quien tiene permiso **full** en Consumos (o en
> Ingresos) ve **«🖼️ Editar foto / nota»** en cada consumo o entrada ya registrados: quita fotos o agrega nuevas
> con **📷 Cámara** o **🖼️ Galería** y escribe una **nota u observación** (opcional). Al registrar también hay un
> campo de nota opcional, y la observación de la entrada desde el Surtidor ya se guarda. Cambiar la foto o la nota
> **no mueve los litros del tanque**. Si no se pudo guardar por permiso, la pantalla lo dice. Los campos de
> **litros, contador, horómetro y montos** abren el teclado con separador decimal (también en iPhone) y aceptan
> **punto o coma**. El **comprobante por WhatsApp** ya no muestra rombos con «?» en lugar de los emojis: cada
> dato va en su línea.

> **🚜 Combustible: uno o varios equipos o tanques** *(02/11/2026)*. En Consumos (lista y 🖨️ Reporte), en el desglose de
> Conciliación y en el parte diario del Surtidor aparece **«🚜 Equipos ▾ Elegir»**: buscas por código, placa, serial o nombre y
> marcas una o varias máquinas, camiones, vehículos o máquinas de apoyo; solo sale lo de esos equipos. En Ingresos y en la tabla
> de Conciliación se eligen **«🛢 Tanques»**. Sin nada elegido salen todos; «✕ Limpiar» vuelve a todos. En la lista de Consumos
> o Ingresos, al elegir algo se ve todo su historial (no solo hoy).

> **🗂️ Consumos viejos sin tanque: asignar sin descontar** *(02/11/2026)*. En Consumos, junto a «⚡ Auto-asignar
> tanques por Conductor» está **«🗂️ Asignar sin descontar (registros viejos)»** (y en cada consumo, «🗂️ Sin descontar»):
> le pone el tanque de su responsable pero **no baja el stock**. Esos consumos muestran «🗂️ Registro viejo» y la
> Conciliación no los cuenta como salida del tanque. Un consumo que ya descontó no se puede pasar a «sin descontar».

> **🆘 Combustible: máquinas de apoyo y horómetro en el parte diario** *(02/11/2026)*. En **📱 Surtidor (Móvil)** →
> Surtir aparece la opción **«🆘 Apoyo»** para echarle combustible a una máquina que **no está en el catálogo**:
> se escribe su **nombre o descripción** (obligatorio), y si se tienen, **placa, serial y empresa**; se le toman
> **una o varias fotos a la máquina** y **una o varias fotos de lo surtido** (cada una con **📷 Cámara** o
> **🖼️ Galería**), y los **litros se escriben a mano**. El tanque se descuenta igual que en cualquier surtido.
> La pestaña nueva **«🆘 Máquinas de apoyo»** (la ve quien ve Consumos) muestra el consumo de esas máquinas por
> rango de fechas, agrupado por máquina con su total de litros y cada surtido con toda su información y sus
> fotos (se agrandan al tocarlas); quien tiene **full** en Consumos puede agregar o quitar fotos. Además, el
> **parte diario** del Surtidor ya trae el **horómetro que cargan los inspectores** (inicial y final de la
> jornada de 7am a 7am) y las **horas trabajadas salen de ese horómetro**, no del contador de la bomba; si el
> inspector no cargó nada, el final cae al horómetro escrito en el surtido. El horómetro solo se lee.
> **🧾 Conciliación: desglose del rango** *(02/11/2026)*. En Combustible → Conciliación, **«🧾 Desglose del rango»**
> toma las fechas desde–hasta que escogiste y muestra, como el parte diario del Surtidor, cuánto se le surtió a cada
> equipo (fecha, hora, placa, serial, tanque, litros, contador de bomba y **horómetro**) y además las **entradas**
> (proveedor, factura, litros y costo), con totales por equipo y por tanque. Se descarga en **PDF**. Cada cosa se prende
> o apaga con su interruptor y la pantalla recuerda cómo la dejaste; lo apagado no sale en el papel. El horómetro es el
> que cargan los inspectores y aquí solo se lee; quien tiene **full** en Consumos puede corregirlo con ✏️ para los
> papeles de combustible, sin tocar lo del inspector.
> **⛽ Combustible: reportes de Consumos y de Entradas** *(02/11/2026)*. En **Consumos** y en **Ingresos** hay un
> botón **«🖨️ Reporte»**: eliges el día (hoy por defecto, «Ayer» o un **rango desde–hasta**) y, con interruptores,
> qué sale en el PDF: gráficas, tabla, placa, serial, horómetro, contador, tanque, operador, precio y monto, nota y
> totales en Consumos; gráficas por tanque y proveedor, tabla, proveedor, factura, tanque, combustible, costos, nota
> y totales en Entradas. Lo que apagas simplemente no sale, y tus opciones se recuerdan para la próxima vez. El
> **horómetro** es el que cargan los inspectores en la jornada (7am a 7am) y aquí solo se lee. Un consumo de una
> máquina de apoyo sin catálogo sale como «🆘 nombre».
>
> **📁 Informes subidos en Combustible** *(24/11/2026)*. **Solo en la versión de PC/web**:
> **Más → ⛽ Combustible → pestaña «📁 Informes subidos»**. En el teléfono **no aparece**.
> La ve quien tenga el permiso propio **«Informes subidos (Combustible)» en Escritura o Control
> total** (el administrador siempre); **no** la regala el permiso de Combustible ni el rol de
> supervisor. Con **«📎 Elegir archivos»** se suben **uno o varios archivos de cualquier tipo**
> (no solo PDF ni fotos), con un **título opcional y editable**; si se deja en blanco, el título
> es el nombre del archivo. Cada fila guarda el **nombre real**, **quién lo subió** (tomado de tu
> sesión) y la **fecha y hora de subida en Caracas**, como **día calendario** (no la jornada
> 7am→7am). Se busca por **título, nombre del archivo o usuario** sin importar tildes, por
> **rango de fechas desde–hasta** y por **quién lo subió**; **«Limpiar filtros»** quita todo.
> **«👁️ Abrir»** muestra el archivo y **«⬇️ Descargar»** lo baja con su nombre original. Con
> **Control total** sale **«Anular»**: pide confirmación, el informe deja de aparecer y el
> archivo **no se borra**. Ojo: el almacenamiento es **público**, cualquiera con la URL puede
> abrirlo; no subas archivos confidenciales.

> **✏️ Editar mi solicitud desde Pedir Material** *(01/11/2026)*. Quien pidió un repuesto **corrige su propia
> solicitud** de compra técnica con el botón **«✏️ Editar mi solicitud»** de 🛒 Pedir Material → Mis solicitudes,
> **sin necesitar permiso de Compras ni de Inventario** (antes la base solo dejaba modificar a esos dos módulos y
> el aviso nombraba la tabla `inventory_requirements`, que se leía como «Inventario»). El botón sale solo si:
>
> - la solicitud es **suya** (la registró con su usuario);
> - sigue **en solicitud**: pendiente o en aclaratoria, y Compras **no la convirtió** en requerimiento;
> - Compras **todavía no le puso precios** (si ya cotizó, el cambio se le pide a Compras);
> - tiene **«Pedir Material / Repuestos» en Escritura** (o Total).
>
> Se puede cambiar el **título**, el **motivo y especificaciones**, el **área** (si el destino es un área) y los
> **repuestos** (nombre, cantidad, unidad y medidas; agregar o quitar renglones). No se cambian precios,
> proveedor, prioridad ni el estado. Cada edición queda en el **Histórico** con el solicitante como autor. Si
> Compras la tomó mientras se editaba, al guardar avisa «Ya no se puede editar». Compras e Inventario siguen
> editando como antes desde **Compras → Solicitudes**. De paso, **responder una aclaratoria** ya no dice
> «enviada» cuando la base no guardó nada.

> **🔓 El coordinador de inspectores ya puede guardar** *(31/10/2026)*. Antes la base solo dejaba registrar
> visitas, cambiar el estado de las máquinas y resolver autorizaciones a un administrador o a un inspector;
> con el rol «coordinador de inspectores» salía «no tienes permiso» al guardar. Ahora ese rol pasa por los
> mismos candados que el inspector, más lo de coordinar. En **Usuarios**, debajo de cada rol del sistema sale
> una línea que dice qué da.

> **📱 Teléfono vs 💻 PC:** cada rol entra a **su propia pantalla**, igual en teléfono que en PC
> (ver 4.25 "Enrutamiento por rol al iniciar sesión" para el mapa completo) — el **inspector**
> (rol `supervisor`) es quien realmente cae aquí, en 🪖 Revisar. El **coordinador de patio** ve su
> propia pantalla (jornada de camiones), no la de máquinas.
> **El administrador**, en teléfono, SÍ entra a esta Vista de Inspector por defecto, pero con un
> botón **🗂️ SISTEMA** arriba que lo lleva a la **app completa** (para volver a Inspectores, recarga
> la página). **Jesús Lozada** también ve ese mismo botón **🗂️ SISTEMA** dentro de su Vista de
> Inspector (excepción puntual, igual que el administrador), aunque su forma de entrar a la app en
> el teléfono no cambia (sigue entrando a Inspectores como siempre).

> **🔄 Sincronización en vivo:** las pantallas de **CHECK MÁQUINA** (asignación de máquina) y la de
> **entrada/salida de camiones en el patio** se actualizan solas al instante en todos los
> dispositivos, sin necesidad de refrescar a mano.

> **✅ CHECK MÁQUINA (administrador o Coordinador de Inspectores):** asigna las máquinas a los
> inspectores; los inspectores **no se asignan solos** (solo ven las que le pusieron). Toca
> **✅ CHECK MÁQUINA**, **1)** elige el **inspector** de una lista buscable, y **2)** busca la
> máquina y toca el **turno** (☀️ Día / 🌙 Noche) para asignársela (o de nuevo para quitársela). Cada
> máquina tiene **dos inspectores** (día y noche). Queda en la **Auditoría** (✅ *se asignó · Día/Noche
> → nombre*). También hay **"Ver todas"**, con el buscador y los chips de segmento (Todas/Pendientes/
> Iniciadas/Paradas/Por avería) de siempre — la lista de resultados está **colapsada por defecto**
> (botón **"Ver resultados (N)"**) para no volcar de golpe las ~200 máquinas; se despliega al tocarlo
> y respeta el chip que tengas elegido.
>
> **🔤/👤 ORGANIZAR POR (21-ago-2026):** debajo del buscador hay dos pastillas, **"🔤 Máquina"** y
> **"👤 Encargado"**. La primera es la de siempre: las máquinas en orden alfabético por su nombre.
> La segunda las **agrupa por encargado**, con el nombre de cada uno de título y la cantidad al
> lado — así puedes asignarle a un inspector todas las máquinas de un mismo encargado de una sola
> pasada, en vez de irlas buscando sueltas. **No filtra ni esconde nada:** salen exactamente las
> mismas máquinas en los dos modos, solo cambia el orden. El mismo encargado escrito de formas
> distintas (*"bruno"*, *"BRUNO "*) cae en **un solo** grupo, y las máquinas **sin encargado**
> cargado quedan juntas al final, bajo **"SIN ENCARGADO"** (esa es tu lista de pendientes por
> corregir en el Catálogo).
>
> **👥 Coordinador de Inspectores (rol nuevo):** además del administrador, cualquier usuario con el
> permiso de módulo **"Coordinador de inspectores"** (se activa desde **Usuarios**, igual que
> cualquier otro permiso) puede coordinar/asignar inspectores — es un permiso ADICIONAL, no le quita
> nada al administrador ni a nadie que ya podía hacerlo.
>
> **📋 Asignación por lotes:** dentro de **✅ CHECK MÁQUINA → 🕓 Pendientes por asignar**, cada
> máquina tiene un check ☐ a la izquierda. Marca varias (o toca **"Seleccionar todas"**) y aparece
> el botón **"📋 Asignar N seleccionadas…"**: elige el turno (☀️/🌙) y el inspector, y se les asigna
> a TODAS las marcadas de una sola vez (en vez de una por una). Al final muestra cuántas quedaron
> bien y cuántas fallaron, si alguna.
>
> **🕓 Pendientes por asignar solo cuenta máquinas EN SERVICIO (04/08/2026):** antes esta lista
> incluía cualquier máquina sin inspector, incluso las **inactivas**, **averiadas**
> (`operational = false`) o **en espera de recepción** — equipos que no están trabajando y por
> tanto no necesitan un inspector asignado ahora mismo (mismo criterio que ya usa el cron de
> MAQUINAS FALTANTES para no auto-asignarles horas). Ahora esas quedan afuera; solo aparecen las
> que sí están activas, operativas y en servicio pero les falta inspector en algún turno.
>
> **🤖 Filtro "Sin encargado real" vs "Sin nadie" (04/08/2026):** dentro de **🕓 Pendientes por
> asignar** hay dos botones. Desde que existe el usuario de sistema **MAQUINAS FALTANTES** (cubre
> automáticamente, cada 15 min, cualquier turno que se quede sin inspector humano, para que la
> máquina no deje de acumular horas), una máquina puede tener "alguien" asignado sin que sea una
> persona real. **"Sin encargado real"** (por defecto) muestra las que no tienen a nadie Y las que
> solo tiene MAQUINAS FALTANTES — la vista útil para ir asignando inspectores de verdad, y la que
> reproduce el reporte externo de "máquinas pendientes por asignar" que arma el sistema.
> **"Sin nadie (estricto)"** muestra solo las que de verdad no tienen NINGÚN inspector (ni
> siquiera el del sistema) — el comportamiento original. Cada tarjeta ahora también muestra el
> **encargado** de la máquina (el campo fijo del catálogo, si lo tiene) y distingue con color si el
> turno lo tiene una persona real (verde), nadie (rojo/naranja "falta"), o solo el sistema
> (naranja "🤖 sin encargado real").
>
> **📅 Relleno retroactivo de agosto (04/08/2026):** `auto_full_shift_placeholder()` solo carga
> horas para "ayer", así que las máquinas que llevaban días sin inspector ANTES de que este cron
> se activara se quedaron sin horas esos días. `supabase/backfill_maquinas_faltantes_agosto.sql`
> (nuevo, corrido una vez) les carga 12h día / 6h noche (12x12 para bolqueta/toronto) desde el
> **01/08/2026** hasta ayer, SOLO a las máquinas que hoy siguen en manos de MAQUINAS FALTANTES, y
> SOLO en los días que no tuvieran ya un registro (nunca pisa datos de un inspector real). Guarda
> respaldo previo en `backup_machine_rounds_20260804_backfill` / `backup_machine_work_segments_20260804_backfill`.
>
> **🟢 El turno DÍA de MAQUINAS FALTANTES ahora se ve "en curso" desde las 7am (04/08/2026):**
> antes, las 12h del turno día aparecían en silencio horas después (recién a la madrugada
> siguiente). Ahora `supabase/auto_start_dia_maquinas_faltantes.sql` arranca la jornada a las
> **7:00am** (como si un inspector real hubiera tocado "Iniciar jornada") — la máquina se ve
> **🟢 en curso** en el CHECK/Inspecciones durante el día, y el cron que ya cierra jornadas
> (`auto_close_jornadas()`) la cierra solo a las 7:00pm con las 12h reales transcurridas. La
> **noche** sigue cargándose de una vez (6h genérico / 12h camión), sin "vivirse" en tiempo real
> — esto solo aplica al turno de la mañana, como se pidió. Nunca toca una máquina que ya tenga
> una jornada abierta o ya tenga horas registradas ese día (de un inspector real o de este mismo
> sistema).
>
> **⚠️ CORRECCIÓN IMPORTANTE (04/08/2026, misma tarde):** todo lo de arriba (12x12, relleno
> retroactivo, arranque a las 7am) se había construido con un usuario "MAQUINAS FALTANTES"
> **nuevo**, creado con un UUID inventado. Se descubrió que en producción **ya existía** un
> usuario real para esto mismo — **"inspector maquinas faltantes"** (id `3b996dc0-…`), con 143
> asignaciones históricas — que es el que en realidad se ve en el Resumen/dashboard de siempre.
> Los 5 scripts (`maquinas_faltantes.sql`, `cap_truck_hours.sql`,
> `auto_start_dia_maquinas_faltantes.sql`, `backfill_maquinas_faltantes_agosto.sql`) se
> corrigieron para usar el UUID **real**. Si ya habías corrido alguna versión vieja hoy, corre
> además `supabase/migrar_a_inspector_faltantes_real.sql` (nuevo) para mover lo que haya quedado
> mal asignado — es seguro, no duplica ni pisa nada. El usuario inventado no se borra, solo queda
> sin usar.
>
> **🔧 Panel "Gestionar Iniciada/Pendiente por supervisor":** en el Resumen de Inspecciones,
> debajo del botón de "Reporte de máquinas por asignar / por iniciar", hay un panel — visible
> **solo para las cuentas con acceso** — que lista las máquinas agrupadas por inspector, con
> checkbox individual/por grupo/todas, cada fila con su propio turno (☀️/🌙 — una máquina con
> inspector de día Y de noche sale 2 veces, cada una independiente), y dos botones para pasarlas
> en bloque entre **✅ Iniciada** y **⏳ Pendiente por iniciar** — el mismo estado de las tarjetas
> de arriba. "Iniciar" arranca la jornada AHORA (como si el inspector tocara "Iniciar jornada",
> sin pedir horómetro); "Pendiente" borra las horas de ese turno y cierra la jornada si estaba
> abierta en ese mismo turno. Tiene sus propios filtros de turno y estado (independientes del
> switch general del dashboard) y **solo funciona para el día de HOY** (no deja tocar días
> pasados, para no arriesgar cortes ya cerrados). Si la máquina ya tenía horas trabajadas hoy,
> "Pendiente" NO las borra sin dejar rastro: quedan guardadas en el historial
> (`machine_work_segments`, igual que cualquier otro cierre de jornada) y en la bitácora de
> **Auditoría**, con quién lo hizo y cuántas horas había. *(08/08/2026: el panel de Ajustes para
> prender/apagarlo y administrar los accesos se eliminó por no usarse — el acceso ahora es fijo,
> solo para las cuentas designadas.)*
>
> **🔵 Círculo de estado** en cada máquina asignada: **🟢 verde** = jornada en curso (trabajando) ·
> **🟡 amarillo** = parada (avería) · **🔴 rojo** = jornada finalizada. Cada máquina muestra además su
> **📍 edificio/referencia** y su **serial/placa**. Si una máquina está **parada**, en su ficha sale
> **🟢 Volver a OPERATIVA** (cierra la avería y quita el "MÁQUINA PARADA" de Control).
> **🔁 Volver a ponerla a trabajar el mismo turno** *(30/10/2026)*: si el inspector paró la máquina y luego le da
> **🟢 Volver a OPERATIVA**, puede **iniciar jornada otra vez** en el mismo turno (antes salía «La jornada de hoy ya
> cerró»). Las horas nuevas se suman a las ya guardadas, y la nueva hora de inicio **no puede ser anterior a la parada**:
> se escribe la hora en que de verdad volvió a trabajar.
>
> **⚡ Eficiencia por inspector — es por HORAS TRABAJADAS, no por máquinas encendidas
> (corregido 08/08/2026):** en **👷 POR INSPECTOR** (debajo del panel anterior), cada barra de
> inspector trae su **% de eficiencia** del turno. **No mide si marcó/tocó cada máquina** — mide
> **cuánto tiempo real trabajaron** sus máquinas asignadas: se suman las **horas ya trabajadas +
> las que lleva corriendo AHORA MISMO** (en vivo, no hace falta esperar a que cierre el turno) de
> todas sus máquinas, y se divide entre las **horas que ya pasaron desde que arrancó el turno** ×
> la cantidad de máquinas asignadas. Por eso, si el turno recién empezó, el % parte bajo y va
> **subiendo solo** a medida que corren los minutos — es normal, no es que "se dañó". **🟢 cerca
> de 100%** = sus máquinas están trabajando casi todo el tiempo disponible. **🟡/🔴 más bajo** =
> hay máquinas paradas, averiadas o sin iniciar durante buena parte del turno. Al tocar un
> inspector, su tarjeta de detalle trae una quinta casilla "Eficiencia" junto a
> Iniciadas/Pendientes/Paradas/Averiadas. El botón **"📄 Reporte de eficiencia (todos los
> inspectores)"** (arriba de las barras) genera el PDF con **la misma fórmula que la gráfica**
> (antes usaba otro cálculo y podían no coincidir — ya se unificó), en una tabla ordenada de
> **menor a mayor eficiencia** — los que necesitan seguimiento aparecen primero — más el detalle
> de cada inspector.
>
> **🧩 Excepción — el cajón MAQUINAS FALTANTES (06/08/2026):** el usuario de sistema
> **MAQUINAS FALTANTES** no es una persona chequeando nada, así que ya **no aparece como barra** en
> **👷 POR INSPECTOR** (se quitó del gráfico por no tener un % de eficiencia real que mostrar). En
> su lugar, debajo de las barras hay una tarjeta plegable **"🧩 Máquinas por asignar (N)"**: al
> desplegarla se ve cada máquina que sigue sin inspector real, con un botón **"Asignar ▾"** que
> despliega los inspectores disponibles — al tocar un nombre, la máquina queda asignada a esa
> persona para ese turno al instante (sin salir de esta pantalla).
>
> **🔴 Avería pendiente = se arrastra día a día (06/08/2026, corrección):** una avería real
> **pendiente** (sin resolver) mantiene la máquina **🔴 averiada** todos los días siguientes, no
> solo el día en que se reportó — ya no "baja" sola a parada o pendiente al día siguiente. Antes
> tanto el teléfono como este resumen solo contaban la avería si era del mismo día; se corrigió
> en **ambas** vistas (teléfono e Inspecciones aquí en PC) para que muestren siempre el mismo
> conteo. Solo se quita marcando la máquina **🟢 Volver a OPERATIVA**. Como la **eficiencia**
> (ver arriba) se calcula por horas trabajadas, una máquina **averiada o parada** todo el turno
> también le baja el % al inspector — no solo las que dejó **sin tocar** (pendientes).
>
> **⏱️ Asignación tardía NO baja la eficiencia (19-ago-2026):** una máquina **asignada DESPUÉS
> de que cerró el turno** (p. ej. se cargó a las **7:30pm**, con el **DÍA** ya cerrado a las 7pm)
> **no cuenta** como ⏳ pendiente de ese turno ni le baja el % al inspector — no pudo trabajarlo.
> Para el **turno en curso** (aún abierto) todo lo asignado sí cuenta normal. La misma máquina sí
> entra al turno siguiente (la del 7:30pm cuenta para la **NOCHE**). Aplica igual en el **tablero**,
> el **reporte de eficiencia** y los **conteos** (misma regla en todos).
>
> **🟡 CAMBIO 28-oct-2026 — «si la marcaron parada, que siga parada»:** la marca **📍 Parada / No
> trabajó** **ya no se resuelve sola** al cerrar el turno. La máquina **sigue parada** (en el
> catálogo, el teléfono y los reportes) hasta que una persona le da **🟢 Volver a OPERATIVA** o le
> **inicia jornada**. Cuando alguien le inicia jornada, la marca se cierra a nombre de esa persona.
> Antes el sistema la vencía a las 7am/7pm y la máquina amanecía «disponible» aunque nadie la
> hubiera puesto a trabajar (por eso había que marcarla parada todos los días). Las máquinas que
> amanecieron disponibles solo por ese vencimiento, sin que nadie las pusiera a trabajar, volvieron
> a quedar **paradas**. El párrafo de abajo queda como historia.
>
> **🟡 Parada "NO TRABAJÓ" = solo por su turno (13-ago-2026, REEMPLAZADO el 28-oct-2026):** a diferencia de la avería, una
> parada marcada por el camino **"📍 Parada / No trabajó"** vale **solo para el turno en que se
> marcó**. Al **cerrar el turno** (día 7pm / noche 7am) esa parada **se resuelve sola** y la
> máquina vuelve a salir **⏳ pendiente por iniciar** al día siguiente — **ya no se arrastra**.
> Así **solo quedan 🔴 averiadas** las que de verdad necesitan **Volver operativa e iniciar
> jornada**. La **parada POR AVERÍA** sí sigue arrastrándose (por su ticket de avería real) hasta
> que se resuelva. Aplica a **ambos turnos**. (Automático vía cron
> `expira_paradas_no_trabajo_al_cerrar_turno.sql`.)
>
> **🟡 "NO TRABAJÓ" anula horas SOLO de tu propio turno (19-ago-2026):** si marcas
> **"📍 Parada / No trabajó"** sobre una máquina que **ya tenía horas acreditadas en tu
> turno** (porque la finalizaste antes o porque la cerró el automático), esas horas se
> **ponen en 0** — es la forma de corregir desde el teléfono cuando la máquina en
> realidad no trabajó. El turno que se anula es **el que está corriendo en ese momento
> por el reloj** (día 7am–7pm, noche 7pm–7am): **nunca el turno del compañero**.
> Marcar "no trabajó" a las 8pm anula **la noche**, jamás el día que ya cerró a las 7pm.
> Si lo que hay que corregir es un turno ya cerrado, eso se hace desde **Control de
> Maquinaria**, no desde el teléfono. Cada anulación deja un **tramo negativo** en la
> línea de tiempo con quién y cuántas horas eran.
>
> *Antes del 19-ago-2026 el turno se tomaba de lo último guardado en la ronda, que
> después de las 7pm seguía diciendo "día": el inspector de **noche** que marcaba "no
> trabajó" le borraba las horas del **día** a su compañero. Esa noche cuatro máquinas
> perdieron su jornada completa, y entre el 10 y el 12-ago se fueron **1.046 horas** en
> 101 casos. Corregido, con prueba automática (`npm run test:parada`).*

**Cómo marca el inspector una máquina (varias formas, todas valen):**
1. Entra con su usuario y contraseña (o desde teléfono, cualquiera cae aquí). Ve **"Mis máquinas asignadas"**.
2. **Asignar:** si la lista está vacía, el **administrador** debe asignarle máquinas con **✅ CHECK MÁQUINA**.
   También hay un botón **📷** para escanear el QR directo.
3. **Desde la lista:** toca la máquina y se abre su ficha de inspección (nombre, empresa, serial/placa).
4. **Escaneando el QR con la CÁMARA del teléfono:** sale una pantalla con el logo y el botón
   **🔓 INICIAR SESIÓN**; entra con su usuario y cae **directo** en la ficha de esa máquina.
5. El sistema toma su **ubicación GPS** y calcula qué tan cerca está de la máquina.

**Botones de la ficha de la máquina:**
- **🟢 INICIAR JORNADA** — campo **"Ingresar horómetro"** (viene **precargado** con el horómetro
  final de la jornada anterior) y un botón **📷 Foto del horómetro** (tómala con la cámara o **carga
  una imagen**). El horómetro y la foto **no son obligatorios**: si los dejas en blanco la jornada
  inicia igual. Guarda la **hora de inicio** y marca la máquina en **Inspecciones**. El botón cambia
  a **🏁 FINALIZAR JORNADA** con un **contador** del tiempo trabajado.
  > **🔴 Máquina averiada / 🟡 parada (13-ago-2026):** si la máquina está **averiada** o **parada**,
  > el botón **INICIAR JORNADA no aparece** — en su lugar sale **🟢 Volver a OPERATIVA**. **Primero**
  > se toca "Volver a OPERATIVA" (eso **cierra la avería** en Servicio) y **después** aparece
  > "INICIAR JORNADA". Antes se podía iniciar jornada directo sobre una averiada, pero la avería
  > quedaba **pendiente** y se **arrastraba**: la máquina volvía a salir **🔴 averiada al día
  > siguiente**. Con este flujo (**averiada → Volver operativa → Iniciar jornada**) ya no reaparece.
- **🏁 FINALIZAR JORNADA** — pide **confirmar** mostrando el **total de horas**, con el campo
  **"Ingresar horómetro"** y su botón **📷 Foto del horómetro** (también sin obligación). Al aceptar,
  las horas (fin − inicio) **se suman a Control de maquinaria** en el turno ☀️ día / 🌙 noche.
  **Regla:** ese **horómetro final será el inicial de la próxima jornada**. La lectura y la foto se
  ven en **Mantenimiento de Maquinaria · ⏱️ Horómetros** (vinculado con ese módulo).
  > **Acumulado del turno (05/08/2026):** tanto en la confirmación como en el aviso final, además
  > del total de la sesión que se está cerrando, se muestra el **acumulado del turno en el día**
  > (lo ya trabajado antes + lo que se acaba de cerrar) — para ver de una vez el total real del
  > turno, no solo el último tramo. Aplica igual en teléfono y en PC.
  > **📝 Motivo de cierre (13-ago-2026 · ampliado 15-ago-2026):** si se finaliza la jornada **antes de
  > la hora de fin** (día <7pm / noche <7am) el sistema exige un **motivo obligatorio**. Ese motivo
  > **se guarda y se muestra**: en la lista **🏁 Cerradas / finalizadas** (por inspector) y en los tres
  > informes — **por firma, por empresa y por jornada** — junto a la máquina. **Desde el 15-ago-2026 el
  > motivo se pide en TODO cierre anticipado, sin excepción:** también en máquinas **"SOS LA GUAIRA"**
  > (siempre activas) y en **camiones** cerrados desde **Patio**, **Asistencia de camiones** o el
  > **escaneo de QR** — antes esos cierres quedaban como `manual_finish` sin motivo y la lista salía en
  > blanco. (Antes solo quedaba en la bitácora; el `source='manual_finish_early'` no lo permitía el
  > CHECK de la tabla y el motivo se perdía — corregido con `supabase/machine_segments_source_finish_early.sql`.)
  > **▶️ Iniciada por / 🏁 Finalizada por (13-ago-2026):** cada jornada ahora muestra **quién la inició**
  > y **quién la finalizó** (nombre y apellido del supervisor/inspector). Aparece **sincronizado en todas
  > las tarjetas** del panel de Inspecciones (lista de máquinas al abrir cualquier categoría y su detalle)
  > y en los tres informes — **por firma, por empresa y por jornada**. El "iniciada por" queda guardado en
  > `machine_rounds.jornada_marked_by` (no se pisa al finalizar) y el "finalizada por" sale del `recorded_by`
  > del tramo de cierre manual. El **cierre automático** de las 7pm/7am no lleva persona (lo hace el sistema).
  > Requiere correr `supabase/machine_rounds_jornada_marked_by.sql`.
- **⛔ Detener la máquina → 🟡 PARADA** — al tocarlo se despliegan **2 caminos** para elegir:
  - **🔧 Por avería** — elige el **material** (🛞 Caucho · 🛢️ Aceite · 🧴 Filtro · 🔩 Repuesto ·
    ✏️ Otro), escribe el **texto de la falla** (obligatorio solo si eliges "Otro") y, opcional,
    una **foto**. Al confirmar (**"🟡 Confirmar PARADA + avería"**) crea la solicitud en
    **Servicio de Maquinaria** y la máquina sigue saliendo **PARADA** en Inspecciones/Control.
  - **📍 Parada / No trabajó** — el texto **"NO TRABAJÓ"** queda **fijo**; opcionalmente escribes
    el **motivo** (sin combustible, sin operador, lluvia…) que aparece **al lado** ("NO TRABAJÓ ·
    &lt;motivo&gt;"). Captura la **ubicación
    GPS** del inspector (botón **"📍 Capturar mi ubicación GPS"**) y el **edificio/referencia**. Al
    confirmar (**"🟡 Confirmar PARADA (no trabajó)"**) **solo** se refleja en Inspecciones/Control
    (**no** crea nada en Servicio de Maquinaria).
  - En ambos casos la máquina queda marcada **🟡 PARADA** y en Control sale **🔴 MÁQUINA PARADA**;
    desde la ficha de la máquina sale **🟢 Volver a OPERATIVA** para revertirla.
  - **📋 Reportar sin detener la máquina → 🛠️ Avería de maquinaria** (sección aparte, más abajo en
    la misma ficha): reporta una falla a Servicio **sin** marcar la máquina como parada — la
    máquina sigue en su estado actual. Es distinto de "⛔ Detener la máquina → 🔧 Por avería", que
    SÍ la marca parada. Desde 05/08/2026 ambas secciones traen un texto corto aclarando cuál hace
    qué, para no confundirlas.

> **Segmentación por estatus (05/08/2026):** arriba de "Mis máquinas asignadas" (y de "Todas las
> máquinas" para admin/coordinador) hay chips con contador para filtrar de un vistazo: **Todas ·
> ⏳ Pendientes por iniciar · 🟢 Iniciadas · 🟡 Paradas · 🔧 Por avería**. Se combinan con el
> buscador de texto. "🔧 Por avería" son las máquinas con una falla real reportada y pendiente
> (distinto de "🟡 Paradas", que puede ser por avería o por un motivo operativo como clima o falta
> de operador).

> **Máquinas inactivas ocultas (05/08/2026):** una máquina marcada **inactiva** o **averiada**
> (`operational`/`active` en `false`, desde el Catálogo) deja de aparecer en la lista operativa del
> inspector — **salvo** que tenga una jornada abierta ahora mismo (así siempre se puede cerrar).
> Al reactivarla desde el Catálogo, reaparece sola, sin ningún paso extra. El **✅ CHECK MÁQUINA**
> (asignación, uso de administrador/coordinador) sigue mostrando el catálogo completo a propósito,
> para poder reactivar equipos desde ahí.

> El inspector puede marcar **cualquier** máquina (no tiene la restricción por empresa del
> operador). El operador, en cambio, solo puede usar equipos de **su** empresa.

**👷 Iniciar la jornada del operador (si no tiene teléfono):** dentro del mismo check-in de la
máquina, el inspector puede arrancar la jornada del operador con **su** teléfono:
1. Toca **"📷 Escanear carnet del operador"** y lee el **QR del carnet** del operador.
2. El sistema valida que sea **operador/chofer/servicios generales/obrero** de la nómina y que tenga cédula.
3. Elige el **turno** con los botones **☀️ Día / 🌙 Noche** (viene sugerido según la hora, pero el
   inspector puede cambiarlo). El turno elegido define si la jornada cuenta como de día o de noche para el pago.
4. El inspector **coteja la cédula** (debe coincidir con el carnet) e ingresa el **horómetro inicial**.
5. Toca **"🟢 Iniciar jornada del operador"**. Queda registrada la jornada en esa máquina (con las
   mismas reglas: 1 máquina por operador al día y máximo 2 operadores por turno) y la marca de
   quién la registró (el inspector). La ubicación del inspector queda como punto de inicio.

> **🔒 No se puede iniciar jornada en una máquina averiada, parada o "Esperando instrucciones":**
> el sistema lo bloquea **tanto si el operador escanea desde su teléfono como si lo hace el
> inspector con el carnet** (ambos caminos usan la misma regla). Si la máquina tiene una avería o
> parada **pendiente**, avisa que primero hay que **resolverla** (marcarla ✅ Operativa desde el
> Catálogo o Control de maquinaria); si está en **⏳ Esperando instrucciones**, avisa que primero
> hay que **sacarla de ese estado** (botón "✅ Ya se decidió" en su detalle, ver 4.4). Cualquiera de
> los dos caminos saca a la máquina del bloqueo.

> **🟢 Iniciar desde el QR ya deja constancia (18/08/2026):** el cliente reportó una máquina
> **iniciada a las 11:30 según la Auditoría** que en **Inspecciones seguía saliendo ⏳ pendiente**.
> Era cierto, y pasaba con **todas** las jornadas arrancadas desde el **QR del operador** o el
> **carnet del inspector**: ese camino guardaba nombre, cédula y horómetro, pero **no guardaba que
> la jornada había arrancado**. Como Inspecciones se fija justamente en ese dato, la máquina salía
> como si nunca hubiera empezado — con el operador trabajando. Desde el 1 de julio le pasó a
> **1.410 rondas**; la mayoría se tapaba sola cuando el sistema les bancaba las horas al cerrar, y
> por eso el problema no saltaba a la vista.
>
> Ya quedó arreglado, y con una ventaja: **los dos caminos de inicio ahora usan la misma regla**
> (antes cada uno tenía la suya). Esa regla es la de siempre, sin cambios:
> - ~~El turno de día arranca a las 7:00am y el de noche a las 7:00pm. Si se marca dentro del
>   margen (hasta las 9:00am / 9:00pm), la jornada se ancla al arranque del turno aunque se marque un
>   poco más tarde → cuenta el turno completo.~~ **Cambió el 02/10/2026** — ver el recuadro de abajo.
> - Si se marca después de las 9:00am / 9:00pm se registra el **retraso** y se avisa al admin.
> - Una jornada de **noche** iniciada **pasada la medianoche** pertenece a la noche que arrancó
>   **ayer** a las 7pm, no al día nuevo.
>
> **⏰ La jornada arranca a la hora real (02/10/2026, a pedido).** Pedido textual: «si comienza a
> las 9am que comience a esa hora, no que se coloque a las 7am». Desde el 02/10 la jornada **empieza
> a la hora en que se marca**, de día y de noche: una máquina iniciada a las 9:00 arranca a las 9:00
> y sus horas se cuentan desde ahí (hasta las 7:00pm son 10 h, no 12). Ya **no se clava** a las 7:00 /
> 7:00pm. El margen de las 9:00 sigue existiendo **solo para el aviso de retraso** al admin. **No es
> retroactivo**: las jornadas ya guardadas conservan el inicio con el que se registraron.
>
> **También se corrigió un estado pegado:** una ronda que nace sin horas queda marcada "parada", y
> al arrancar la jornada nadie la devolvía a **operativa** — quedaban rondas con la jornada abierta
> y el estado en "parada" al mismo tiempo. Importa porque **Control de Pagos lee ese estado**.
>
> **Nada de esto borra ni cambia lo ya registrado:** solo se completan campos que antes quedaban
> vacíos. Las jornadas viejas conservan sus horas tal cual.

> El inspector marca desde **"Mis máquinas asignadas"** (las que se asignó con **✅ CHECK MÁQUINA**)
> o escaneando el QR físico. El check-in aparece de inmediato en el módulo **Inspecciones**
> (Traza por inspector) y **valida la jornada**.

> **Inspector asignado:** se muestra en el **Catálogo** y en **Control de maquinaria** (🪖 Inspector:
> nombre). **Prioridad:** si el inspector se asignó la máquina con **✅ CHECK MÁQUINA** (teléfono),
> ese es el asignado; si no, se usa el del **último check-in** (visita).

> **✅ Máquinas asignadas por inspector (CHECK):** arriba del módulo de **Inspecciones** sale la
> lista de qué máquinas se asignó **cada inspector** con el botón **✅ CHECK MÁQUINA** del teléfono.
> Se **sincroniza en vivo**. En pantalla ves **inspector → sus máquinas** con **sector, referencia,
> serial/placa, empresa** y fecha/hora.
>
> **Dos reportes en Inspecciones:** (1) **📊 Reporte por inspector** (un día y turno: las máquinas
> asignadas con su **estado**, horas del turno, check-in y columnas a elegir); y (2) **📄 Asignaciones por sector** — las
> máquinas que cada inspector se asignó con el CHECK, **agrupadas por sector**, con **turno ☀️/🌙 +
> referencia + serial + placa + empresa**, **sin el estado**. El reporte (2) tiene **búsqueda libre**
> (máquina, placa, serial, empresa, inspector, encargado, edificio) y filtros tipo **check** por
> **inspector** y por **edificio/referencia** (con su propia búsqueda).

> **🔎 Búsqueda en Trazabilidad de ubicaciones (Mapa):** arriba de la trazabilidad hay un buscador
> por **máquina, placa, serial, empresa, encargado, referencia/edificio** y **quién registró**
> (inspector/operador).

> **🏢 Edificio (lista desplegable):** en el check-in, el campo **Edificio** es ahora una **lista
> desplegable** con los sitios oficiales (Residencias Militares, La Iguana, Hotel Litoral Palace,
> Residencias Las Palmas, Rita Mar, Arichuna, Mar de Leva, Puente Caraballeda, Tahiti, Club Caribe,
> La Joya, Opp 22/25/26/27/33, Hotel Albatro, Playa escondida Tanaguarena, Santa Eduvigis). Se elige
> de la lista para que **todos escriban igual**; si el sitio no está, se usa **"✏️ Otro (escribir a
> mano)"**. Ese edificio sale en el reporte **Mapa → 📄 Máquinas por sector**.

> **🛰️ Edificio sincronizado con el GPS + respaldo por lista (20-ago-2026):** al abrir el check-in,
> tomar de nuevo la ubicación o **Actualizar ubicación GPS + edificio**, el **Edificio** se
> **sincroniza con el SECTOR donde cae el GPS** (ej. "Este · Camurí Chico") — así el edificio
> **siempre cuadra con la ubicación real** y ese cambio se refleja **al instante en el Mapa**. **¿El
> GPS no funciona?** Se puede **elegir el edificio de la lista** (desplegable) y **guardar igual** —
> en ese caso la ubicación queda como estaba y solo se actualiza el edificio. **"↻ Volver a tomar
> ubicación"** ahora **fuerza una lectura NUEVA del GPS** (antes repetía la de hasta 2 min y parecía
> no hacer nada) y te muestra el sector detectado.

> La cercanía es **amplia a propósito** (unos 300 m): si la máquina está trabajando y no se
> puede interrumpir, basta con estar "más o menos cerca". Si está lejos, igual se guarda pero
> queda marcado **"lejos ⚠️"**.

> **REGLA IMPORTANTE:** si el inspector **NO marca** una máquina que trabajó ese día, esa
> jornada queda **"sin validar"** y **el operador no cobra**.

**Módulo "Inspecciones" (para el jefe, en Más):** muestra por día quién marcó cada máquina, a
qué hora, con qué estado y qué tan cerca estaba, y sobre todo la lista de **"⛔ Jornadas sin
validar"** (máquinas que trabajaron pero que ningún inspector marcó). Con las flechas ◀ ▶
cambias de día. En **"Traza por inspector"** puedes **tocar cualquier máquina** de la lista y
te lleva a su **ficha en el Catálogo** (con todos sus datos y acciones); el **›** al final de
cada renglón indica que es clickeable.

**🟢 Jornadas de máquina (inspector):** sección dentro de Inspecciones con **todas** las
jornadas que los inspectores inician con **🟢 INICIAR JORNADA** ese día (en curso, finalizadas,
paradas y pendientes por iniciar); las de usuarios admin no se muestran. Trae:
- **🔎 Buscador** por **inspector, máquina o empresa**.
- Agrupado **por inspector** (tarjetas colapsables): cada tarjeta muestra cuántas máquinas
  tiene, cuántas **paradas**, cuántas **por iniciar** y cuántas **en curso**. Botones
  **"▾ Expandir todo"** / **"▸ Colapsar todo"** para abrir o cerrar todas las tarjetas de una vez.
- Cada máquina de la lista trae su **color de estado**: **🟢 verde** = EN CURSO ·
  **🟡 ámbar** = PARADA · **🔵 azul** = POR INICIAR (antes "por iniciar" salía en amarillo/ámbar y
  se confundía visualmente con PARADA; ahora es **azul** para que las tres se distingan de un
  vistazo). Tocar una máquina abre su **detalle** de la jornada.
- **📄 Reporte resumen por inspector, con eficiencia (05/08/2026):** este botón vive hoy dentro de
  **RESUMEN DE INSPECCIONES → 👷 POR INSPECTOR** (ver más abajo), no en esta sección — genera un
  **PDF** con una **tabla de eficiencia** de todos los inspectores al inicio (ver nota de
  eficiencia más abajo) y luego una **sección por cada inspector**: cuántas máquinas tiene
  **asignadas**, cuántas **iniciaron jornada** (en curso o finalizada), cuántas están
  **averiadas/paradas** y cuántas **le faltaron por iniciar**. Para las que faltaron por iniciar,
  trae una **tabla de detalle** con: **Edificio, Modelo/Tipo de máquina, Serial/Placa, Sector,
  Referencia y Empresa asignada**. El estado de cada máquina se calcula **por turno**
  (día/noche) del inspector, con el mismo criterio que usa esta lista en pantalla.

Cada inspector trae un **resumen de cercanía** para saber qué tan confiables fueron sus rondas:
**✓ en sitio** (estuvo cerca, dentro de ~300 m), **⚠️ lejos** (marcó sin estar al lado) y
**• sin GPS** (no se pudo verificar). El botón **"📄 Reporte de inspecciones (PDF)"** genera el
informe del día con ese resumen por inspector, el detalle de cada visita (hora, máquina,
empresa, estado y ubicación) y las jornadas sin validar.

> **📊 Reporte por inspector — cuenta como las tarjetas (14/09/2026) (PDF):** en **Inspecciones →
> Reportes → ✅ Máquinas asignadas por inspector**. Eliges **📅 el día**, **🕒 el turno** (☀️ día,
> 🌙 noche o ambos; abre en el que corre ahora) y, si quieres, **inspectores tipo check** (vacío =
> todos).
>
> Por cada inspector salen **todas sus máquinas asignadas** en ese turno con su **estado** (● en
> curso, ✅ cerrada, ⏳ pendiente, 🟡 parada, 🔴 averiada) y las **horas de ese turno**. Son **los
> mismos números de las tarjetas** de arriba (asignadas, iniciadas, cerradas, pendientes, paradas,
> averiadas y horas reales), y las horas cuadran con el reporte con firma.
>
> - **Check-in:** a qué hora se revisó la máquina por primera vez. Si la revisó **otro inspector**,
>   dice quién (por ejemplo «10:43 a. m. · nombre del otro inspector»); si hubo más revisiones, cuántas (+2). Una
>   máquina **sin check-in sale igual**, con «Sin check-in».
> - **Inició / finalizó:** quién marcó el inicio y quién cerró la jornada. **Motivo:** el de la
>   avería o la parada, o el del cierre anticipado.
> - **🖨️ ¿Qué se oculta?** Pastillas como las del Conteo de equipos: **marca, modelo, placa/serial,
>   empresa, clasificación, encargado, sector, edificio, check-in, inició/finalizó y motivo**. Por
>   defecto salen todas menos clasificación, encargado y edificio. **Ocultan columnas, nunca
>   máquinas**: los totales no cambian. Máquina, estado y horas no se pueden quitar.
>
> **Por qué cambió:** antes este reporte salía solo de los **check-in**, así que no traía las
> máquinas que nadie escaneó (el Inspector SOS no aparecía con sus 72 jornadas) y ponía bajo un
> inspector las máquinas de otro que él revisó. Las horas eran del día completo, no del turno.

> **🚚 Camiones (asistencia): qué columnas salen (14/09/2026).** En **Inspecciones → 🚚 Camiones
> (asistencia)**, arriba del botón **📄 Reporte de asistencia de camiones (PDF)**, están las
> pastillas **¿QUÉ SE OCULTA EN EL PDF?**, iguales a las del Conteo de equipos: **Nº** (el
> enumerado), **marca**, **modelo**, **placa/serial** y **empresa**. Por defecto sale todo; toca las
> que quieras quitar. **Camión, salida, entrada y estado** no se pueden quitar, y ocultar columnas
> no saca ningún camión. Los camiones van por código y, como casi todos se llaman igual, después
> por placa: así el Nº le toca siempre al mismo camión. La lista de la pantalla ahora también
> muestra el número, la marca, el modelo y la placa.

> **🚚 Camiones (asistencia): sin horas en Control no sale (18/09/2026).** En la asistencia salen
> los camiones que ese día tienen **horas en Control** o la **jornada abierta** («🟠 En obra»). Un
> camión al que le dejaron **0 horas en Control no sale**, aunque tenga registrada una salida de
> patio: si el inspector le inició la jornada pero el camión en realidad no salió, con dejarlo en 0
> en Control desaparece de la asistencia de ese día y no cuenta como que hizo viajes.
> - **Ojo:** si la jornada **sigue abierta**, quitarle las horas en Control no la cierra, y al
>   cerrarse (a mano o sola a las 7) vuelve a sumar. Para anularla, márcala **"Pendiente"** en
>   Inspecciones (o finalízala) y después déjala en 0 en Control.
> - **"Con salida"** cuenta los camiones con hora de salida registrada; **"Con movimiento"**, todos
>   los que tienen horas o jornada abierta.

> **🚚 Camiones (asistencia): solo con salida o todos (19/09/2026).** Arriba de las pastillas de
> columnas está **¿QUÉ CAMIONES SALEN EN LA LISTA Y EN EL PDF?**, con dos opciones y cuántos trae
> cada una: **🚚 Todos con movimiento** (lo que salía siempre) y **🟠 Solo con salida**.
> - **Con salida** son los camiones a los que alguien les inició la jornada o que pasaron por el patio.
> - El resto de «con movimiento» solo tiene horas en Control: horas cargadas a mano o, hasta el
>   19-oct-2026, las **12 horas que el sistema ponía solo a las 7:05 p. m.** a las máquinas de día que
>   nadie inició (esa automatización se **retiró**: ver la nota del 19/10/2026). Esos salen con estado
>   **«— sin salida»** (antes decían «En obra», como si estuvieran en la calle).
> - La opción cambia la lista de la pantalla y el PDF. El papel corto lo dice en el subtítulo
>   («SOLO CON SALIDA: 19 de 52») y en el nombre del archivo.
>
> Las horas se calculan con la **misma fórmula** que el **Reporte del día por empresa** y el
> **Control de maquinaria**, así que los números **coinciden** entre los tres.
>
> **Por qué este reporte es el fiel:** agrupa por **quién hizo el check-in de verdad**, congelado
> en el momento de la visita. El **Histórico de Jornadas** atribuye por la **asignación actual**, así
> que cambia el pasado cuando se **reasignan** máquinas; este **no**.

> **🕰️ Histórico → 📜 Histórico por inspector (PDF):** justo **debajo** de "Máquinas asignadas por
> inspector" hay un apartado aparte llamado **Histórico**. Responde otra pregunta: el de arriba dice
> **quién tiene qué hoy**; este dice **quién tuvo qué entonces**.
>
> **Para qué sirve, con un caso real (17-ago-2026):** *César Flames se fue de la empresa y sus
> máquinas se le reasignaron a José Cardona. El 16 la jornada era de César; el 17, de José.* En los
> reportes que atribuyen por asignación, las horas del 16 pasan a mostrarse bajo José y César
> desaparece. **Aquí no**: César sigue apareciendo el 16 con sus máquinas y sus horas, y José el 17.
>
> Se pide por **📆 rango de fechas** (no por un día) y con filtro de inspectores tipo check. Agrupa
> **por inspector** y, dentro, **por fecha**. A quien ya no figure en la lista de inspectores activos
> se le pone el distintivo **"Ya no activo"** con una nota — es el caso de César.
>
> **Tres cosas de leer bien:**
> - **Los nombres salen de los check-in**, que quedan congelados en el momento en que se hacen. Por
>   eso reasignar una máquina **no** cambia lo que dice este documento.
> - **Solo cuentan las horas del TURNO que cubrió.** Una máquina puede trabajar de día **y** de noche
>   el mismo día (el 16-ago-2026 le pasó a 102 de 173 máquinas). Al inspector de día **no** se le suman
>   las horas de la noche: ese trabajo es del nocturno. El turno sale de la **hora del check-in**
>   (día 7am–7pm). Las columnas **"Día (contexto)"** y **"Noche (contexto)"** muestran el día completo
>   de la máquina, para que puedas comprobar de dónde sale la diferencia — pero el total **no** es su suma.
> - **Nada se cuenta dos veces**: si revisó la misma máquina 3 veces en su turno, la columna **"Rev."**
>   dice 3 pero las horas suman **una sola vez**.
>
> **Un límite que conviene saber:** solo aparece lo que el inspector **alcanzó a revisar**. Si tenía 12
> máquinas asignadas y marcó 8, las otras 4 no salen con su nombre, porque no quedó rastro de que
> fueran suyas. Eso se arregla del todo corriendo `supabase/congelar_inspector_en_la_ronda.sql`, que
> guarda el inspector dentro de la ronda el día que se trabaja.

> **🚚 Jornada de camiones (coordinador de patio):** el coordinador de patio **escanea el QR del
> camión** para **iniciar** su jornada; al **escanearlo de nuevo** la **finaliza** (pide confirmar
> con el total de horas). Las horas van a **Control de maquinaria** y la marca aparece en
> **Inspecciones**. En su pantalla ve la lista de **camiones en jornada** (asistencia) con el tiempo
> transcurrido y un botón para finalizar.

### 4.8c. Distribución de comida
Lleva el control de **cuántas comidas** se le reparten a cada persona. Quien reparte es un
usuario con **rol Cocina** (entra con su nombre y contraseña).

**Cómo se registra una comida:**
1. La persona de **Cocina** inicia sesión.
2. Se **verifica** escaneando **su propio carnet** (o por **cédula**). Solo se habilita si su
   **cargo en nómina** es de cocina/alimentación (**ayudante de cocina, alimentación, cocinero,
   cocina**). Si su cargo no es de cocina, **no puede** ingresar cantidades.
3. **Escanea el carnet de nómina** de la persona (el mismo del empleado) o la busca por **cédula**.
4. Ve los datos de la persona (foto, cargo, cédula).
5. Marca **Desayuno**, **Almuerzo**, **Lunch** o **Cena** (las **4 comidas del día**): cada botón se marca **1 sola vez por día** por persona.
6. Queda guardado con la **hora**. Debajo se ve lo ya marcado hoy a esa persona.

> **Tarjetas de conteo en vivo:** arriba de la pantalla de Cocina hay **4 tarjetas** (🌅 Desayuno ·
> 🍽️ Almuerzo · 🥪 Lunch · 🌙 Cena) con lo repartido **HOY**. Suben **solas en tiempo real**: apenas
> escaneas un desayuno, la tarjeta de Desayuno sube **+1** (aunque reparta otra persona desde otro teléfono).

> Debajo se ve lo que ya se le entregó a esa persona **hoy** y el total. Si te equivocaste,
> puedes borrar una entrega con 🗑.

> Si escaneas el **carnet pegado (sticker)** con la cámara del teléfono: estando con sesión de
> Cocina abre **directo** el registro de esa persona; si no has entrado, toca **"🍽️ ¿Eres de
> cocina? Inicia sesión"** y al entrar caes en el registro de esa misma persona.

**Módulo "Distribución de comida" (en Más, para el jefe):** por día muestra **4 tarjetas de conteo**
por comida (🌅 Desayuno · 🍽️ Almuerzo · 🥪 Lunch · 🌙 Cena, empresa + persona) que **suben en tiempo
real**, y debajo el detalle repartido **por empresa** y **por persona**, con sus totales. Con las
flechas ◀ ▶ cambias de día.

**Comida POR EMPRESA (con QR):**
1. En **Distribución de comida** (jefe), toca **"🖼️ QR por empresa (imágenes)"** y descarga el QR
   de cada empresa como **imagen individual** (logo + QR + nombre). Las **empresas desactivadas
   no aparecen**.
2. La cocina **escanea el QR** de la empresa (con la **cámara del teléfono** O desde el botón
   **"Escanear carnet"** dentro de su propia pantalla de Cocina) → se abre la pantalla de comidas
   del día de esa empresa. El **mismo QR se puede escanear varias veces** en el día.
3. Se **verifica** con su carnet/cédula (solo **cargo de cocina/alimentación**).
4. Toca un botón: **Desayuno, Almuerzo, Lunch, Cena** o **🧾 Otros**. Escribe los **platos** que surtió
   y el **costo por plato en $**; se muestra el **total en $ y en Bs** a la **tasa BCV** del día.
   Toca **"Sumar entrega"**.
5. Se puede registrar **cuantas veces** haga falta: **cada entrega se suma** (ya **no** hay tope por
   número de máquinas ni "1 vez por día"). El **sugerido** máquinas × 2 + 15 queda solo de referencia.

> **🧾 Otros (17/09/2026):** platos extra con costo (bolsa de hielo, refresco, postre…). El **nombre**
> del plato es un **catálogo reusable**: la primera vez lo escribes y queda guardado; luego lo eliges
> de la **lista desplegable** y **solo cambias el costo**. El nombre **sale en el PDF** (sección
> "Detalle de Otros por plato").

> **💵 Costo y conversión $/Bs (17/09/2026):** cada entrega (las 4 comidas y Otros) lleva un costo por
> plato en **$**; al registrar se ve el total en **$ y en Bs** a la **tasa del BCV** del día (la misma
> del inventario, automática y ajustable). El resumen del día y el **PDF** muestran el costo total.

> Queda guardado con la **empresa**, la **cantidad**, el **costo**, la **hora** y **quién** la registró;
> en **"Entregas de hoy"** ves cada una y puedes **borrar con 🗑️** si te equivocaste. Es el
> **control de asistencia/entrega** de la empresa.

> **Empresa "solo comidas":** en **Empresas** (admin) puedes marcar una empresa como
> **"🍽️ Solo comidas"**. Esa empresa aparecerá **únicamente en la distribución de comidas** y
> **no saldrá en ningún otro** selector, lista ni reporte del sistema (p. ej. **PNB Canica**).
> Es distinto de **"🚫 Ocultar"**, que la desactiva en todo (incluida la comida).

> **📋 Reportes de comida completos (14/09/2026).** El control por empresa, el reporte por rango y
> el PDF por empresa leían como máximo **1.000 entregas**: una semana con más salía **incompleta sin
> avisar** (ya hubo semanas de 1.259). Ahora traen **todas**. Si la lectura falla (por ejemplo, sin
> señal), la pantalla muestra un **aviso rojo** y el PDF del rango no se genera con datos a medias:
> desliza hacia abajo para reintentar.

> **🍽️ Comidas por tiempo en Reportes (15/09/2026).** Los cuadros **Desayuno / Almuerzo / Lunch /
> Cena** del rango contaban solo lo entregado **por empresa** y dejaban fuera las entregas **por
> carnet**, así que no cuadraban con el **Total** (por ejemplo, la cena en 0). Ahora suman las dos,
> igual que en **Por día**. En el PDF, la fila TOTAL de las entregas por persona también muestra cuánto
> fue de cada comida.

**Control por empresa (asistencia/entrega):** en **Distribución de comida** (jefe) toca la
pestaña **"📊 Control por empresa"**. Elige un **rango de fechas** (o los atajos *Hoy / 7 días /
30 días*) y verás:
- **Totales del rango**: total entregado y cuánto por desayuno, almuerzo, lunch y cena.
- **Resumen por empresa**: cuánto entregó cada empresa por tiempo de comida y en cuántos días.
- Al elegir **una empresa** (filtro de arriba): su **historial día por día** con lo entregado en
  cada comida, la hora y quién lo registró.
- Botón **"📄 Reporte PDF (con opciones)"** para imprimir/llevar el control del rango.


#### 🔁 Reporte por inspector: cuatro sincronizaciones más (25/09/2026)
El cliente reportó que el PDF «no sincronizaba bien» con las tarjetas. Se revisaron las dos
implementaciones regla por regla y se corrigieron en el NÚCLEO compartido (el mismo que usan
el reporte con firma y el recibo del inspector):

- **El usuario de sistema «MÁQUINAS FALTANTES» ya no sale como un inspector** en el PDF (las
  tarjetas lo apartan a su cajón; el PDF lo listaba como una persona más).
- **Una asignación hecha después del fin del turno no cuenta ese día** — la misma regla de las
  tarjetas, ahora también en el núcleo.
- **La jornada de anoche ya no trae sus horas de ayer**: antes, al generar el PDF de madrugada,
  las horas de día de AYER podían salir como horas de HOY. Ahora esa fila solo aporta el estado
  «en curso».
- **La fecha por defecto es el día de negocio** (antes de las 7am, la noche en curso es la de
  ayer): el PDF y las tarjetas hablan del mismo día a cualquier hora.

El PDF sigue siendo una **foto del momento en que se genera** (no se refresca solo como la
pantalla): si los datos cambian, se genera de nuevo.

#### 🙈 Ocultar empresas solo en cocina (03/11/2026)

En **Distribución de comida** (control, con permiso completo) está **«🙈 Empresas que se muestran en cocina»**.
Toca **«🙈 Ocultar»** en las empresas que ya no se usan y **«👁️ Mostrar»** para devolverlas (pestaña «🙈 Ocultas»).

- **No se borra nada** y la empresa **no cambia** en maquinaria, nómina ni compras.
- Solo deja de ofrecerse en cocina: QR por empresa, agregar comidas en el editor y contactos nuevos.
- Sus comidas ya registradas **siguen** en reportes, cobro y facturas.
- Si alguien escanea el QR de una empresa oculta, **se deja registrar** con un aviso.
- Queda quién la ocultó y cuándo.

#### 🧾💵 Facturas de comida y quién pagó (03/11/2026)

**Hacer la factura (oficina, permiso completo).** En **«💵 Cobro de comidas»** elige las fechas y, en cada empresa o
contacto, toca **«🧾 Facturar del … al …»**. Se confirma y queda una factura con **número (COM-0001…)**, a quién, de qué
días, cuántas comidas y **el monto de ese momento**, que ya no cambia. Si después se agregan o corrigen comidas de esos
días, la tarjeta avisa la diferencia. Las comidas sin precio no entran (se avisa antes). La nómina propia (consumo
interno) no se factura.

**Ver si pagó.** Debajo de cada cuenta sale **✅ PAGADA**, **🟡 PAGADA EN PARTE** o **⏳ FALTA POR PAGAR**.
**«🧾 Facturas y pagos»** lista todas (⏳ por cobrar, ✅ pagadas, 📋 todas, 🚫 anuladas), con buscador, totales de lo que
falta por cobrar y lo ya cobrado, y el **📄 PDF** de cada factura con sus pagos.

**Registrar un pago (oficina o cocina).** **«💵 Ya pagó · registrar pago»**:

1. Cómo pagó: efectivo $ o Bs, pago móvil, transferencia, punto de venta, Zelle, USDT u otra.
2. Cuánto, en dólares (trae lo que falta; se puede abonar una parte).
3. Si fue en bolívares, la tasa del día (sale sola) y los Bs que equivalen.
4. La referencia si fue pago móvil, transferencia, Zelle o USDT.
5. El día del pago, la foto del comprobante (📷 cámara o 🖼️ galería) y una nota.
6. La pantalla **«¿Es correcto?»** lo repite todo y, al guardar, dice **«✅ Quedó registrado»**.

La cocina tiene en su teléfono el botón verde **«🧾 Facturas de comida · ¿quién pagó?»**: ve las facturas y registra
pagos, pero no hace ni anula facturas.

**Nada se borra.** Una factura o un pago equivocado se **anula** con motivo (solo con permiso completo) y queda a la
vista, tachado. No deja hacer dos facturas de los mismos días a la misma cuenta ni pagar más de lo que falta.

#### 🧺 Registrar varias comidas de una vez (05/10/2026)

Antes, a una empresa se le registraba **una comida por vez** (desayuno, cerrar, abrir otra vez,
almuerzo…). Ahora hay una **cesta** en dos sitios:

1. **En la pantalla del QR de la empresa** (la de la cocina): el botón **«🧺 Registrar varias de una
   vez»** abre una hoja con todas las comidas —desayuno, almuerzo, lunch, cena y los platos de
   «Hielo, agua y otros»— cada una con su casilla de **cantidad** y su **costo** por plato. Llenas
   las que quieras (vacía = esa no va) y **«✅ Registrar todo»** las guarda todas.
2. **En la corrección del jefe** (Distribución de comida → Por día → agregar **por empresa**): el
   alta usa la misma cesta en vez de elegir una sola comida.

- ⭐ **O pasa toda o no se guarda nada**: si una cantidad está mal o a un «Otros» le falta el plato,
  no se registra ninguna y el aviso dice cuál corregir.
- ⭐ **Si algo falla a mitad** (internet, permiso), el aviso dice qué quedó registrado y qué no, y la
  hoja conserva solo lo fallado para reintentar **sin duplicar** lo que sí entró.
- ⭐ **Cada comida sigue siendo una entrega normal**: en «Entregas de hoy», reportes, cobro y factura
  sale igual que registrada una por una. El registro de una sola comida sigue existiendo.
- Tope por casilla: 200 (el mismo de los contactos).

#### ✏️ Corregir comidas de cualquier día (18/09/2026)
En la pestaña **"📅 Por día"**, quien tiene **permiso COMPLETO** en Distribución de comida ve la
tarjeta **"✏️ Agregar o corregir las comidas de este día"**. Funciona desde el teléfono.

Sirve para el día que se esté viendo, **sea hoy o cualquier día anterior**: párate en la fecha con
las flechas ◀ ▶ y desde ahí puedes:

- **Agregar** lo que faltó, a una **empresa** o a una **persona**.
- **Corregir** la cantidad, el costo por plato, el nombre del plato (en «Otros») o la nota.
- **Borrar** una entrega que se registró de más.

La cocina **no cambia**: sigue registrando lo del día por el QR y el carnet.

> ⚠️ **Lo que NO se puede cambiar al corregir:** la empresa, la persona, el día y cuál comida es.
> Para eso se **borra** la entrega y se **vuelve a agregar**, así queda el borrado y el alta por
> separado en la bitácora, en vez de una entrega que cambió de dueño sin que se note.

> ⚠️ Una persona **no puede tener dos veces la misma comida el mismo día**. Si hace falta cambiar
> esa cantidad, se **corrige** la entrega que ya está; el sistema lo explica si se intenta agregar.

> **📇 Contactos de cocina en días anteriores (22/09/2026).** Antes el buscador de "➕ A una
> persona" solo encontraba gente de **nómina**, y a un contacto de cocina no se le podía agregar
> nada de un día pasado. Ahora el buscador trae **la nómina y la agenda de cocina a la vez**; los
> contactos salen marcados con **📇** y, al elegir uno, dice **a quién se le cobra** (a él o a su
> empresa), igual que en Cocina. A un contacto también se le puede cargar **🧾 Otros** (hielo,
> vasos…) eligiendo el plato de la lista: se cobra al **precio del catálogo**, como todo lo suyo. A
> alguien de nómina "Otros" no le sale. Lo agregado en un día pasado entra en su cuenta y en su PDF
> igual que lo registrado ese día.

#### 🕵️ Quién tocó las comidas (18/09/2026)
En la pestaña **"📊 Reportes"**, la tarjeta **"🕵️ Quién tocó las comidas"** muestra todo lo que se
agregó, corrigió o borró en las fechas del rango: **quién** fue, **a qué hora** y **qué era**.

- De un **borrado** quedan todos los datos de lo que se borró: cuántos platos, de qué empresa o
  persona, y de qué día.
- De una **corrección** queda el *«platos: 12 → 9»*.
- También queda quién **crea un plato nuevo** de «Otros».
- Se filtra por **🗑️ Borrados**, **✏️ Correcciones** o **➕ Agregados**.

#### 📄 Reporte PDF con opciones (18/09/2026)
El botón del PDF abre una ventana con **todo lo que se puede elegir**, y funciona igual desde el
teléfono. Hay dos bloques, y hacen cosas distintas:

**Arriba — QUÉ ENTRA (cambia los totales):**

- Las **fechas**.
- Si entra lo entregado **por QR de empresa**, lo entregado **por carnet**, o las dos cosas.
- Cuáles **comidas** (desayuno, almuerzo, lunch, cena, otros).
- Cuáles **empresas** y cuáles **personas**.

Se pueden marcar **varias a la vez**, y dejarlo **en blanco quiere decir «todas»**.

**Abajo — QUÉ SE OCULTA (no cambia los totales):** las pastillas **🚫**, iguales a las del *Conteo
de equipos*, para quitarle al papel los montos, un cuadro entero, la cédula, la hora, quién registró
o las notas.

Antes de generar, un recuadro dice **cuántas comidas y cuánto** va a salir. Y el propio PDF trae al
final un cuadro de **«Alcance»** con los filtros que se usaron, para poder revisarlo después.

> 💲 **Con monto y sin monto:** la pastilla **"🚫 Montos ($)"** saca la misma hoja **sin una sola
> cifra en $**, para lo que se entrega a quien no debe ver precios. Quien **no** tiene permiso
> completo en Distribución de comida la saca **siempre** sin montos. Una comida **sin precio** ese
> día no suma, y el papel lo dice en vez de poner $0,00.

La columna se llama **«Valor»**: es cantidad × el **mismo precio de la tarjeta de cobro**, así que
los dos dan igual. No es lo que se cobra: eso, sin el consumo interno, sale en **«📄 PDF del
cobro»**. Los platos de **«Otros»** valen su precio de **«🧾 Platos»** (o, mientras no tengan, el
costo que escribió la cocina), igual que en la tarjeta.

> 🏢 **PDF de una sola empresa:** si arriba tienes elegida una empresa, el reporte arranca con **esa
> empresa sola y sin lo entregado por carnet**, para que la hoja que se le da a esa empresa no lleve
> lo que comieron las demás ni las cédulas de otras personas. Al marcar una empresa dentro de la
> ventana pasa lo mismo, y se avisa; lo de carnet se puede volver a encender. Las fechas de la
> ventana solo se pueden **achicar** dentro del rango de arriba: aunque se escriba otra a mano, el
> papel se queda en lo que la pantalla cargó.

#### 💵 Cobro de comidas (15/09/2026)
Debajo del botón del PDF, en la pestaña **"📊 Reportes"**, está la tarjeta **"💵 Cobro de comidas"**.
Solo la ve quien tiene **permiso completo** en Distribución de comida (la cocina no ve montos).
- Usa **el mismo rango de fechas y el mismo filtro de empresa** de arriba: no hay que elegirlos otra vez.
- **Una cuenta por empresa**: lo que se le entregó **por QR** más lo que comió **su gente por carnet**
  (la empresa sale de la **ficha de nómina** de cada persona).
- **Nómina propia (por carnet):** las personas cuya ficha no tiene empresa.
- **Por carnet · sin ficha de nómina:** entregas de personas cuya ficha ya no existe; quedan aparte,
  a la vista, en vez de cargárselas a alguien.
- Tocar una cuenta muestra **cuántas comidas de cada tipo, a qué precio y el monto**.
- **"📄 PDF del cobro"** descarga el total por cuenta y el detalle.
- **"💲 Precios"**: el precio de cada comida (desayuno, almuerzo, lunch, cena). Como las tarifas de
  viajes: un precio **general desde una fecha**, o uno **🔒 blindado** a un rango que manda solo en
  esas fechas. Los precios **no se borran, se anulan** con motivo, y los días anteriores **conservan
  su precio**.
- Una comida **sin precio** para su fecha **no suma** al total, pero se cuenta como **"sin precio"**
  con aviso amarillo para que no se pierda.

#### 🧊 Hielo y agua (23/09/2026)
El segmento que antes se llamaba **"Otros"** ahora se llama **"🧾 Hielo, agua y otros"** y **trae
HIELO y AGUA puestos**, listos para tocar. Al lado de ellos hay un **"➕ Otra opción"** para agregar
las que hagan falta (refresco, postre, vasos…). Está igual **en el teléfono y en la PC**.

**Cómo se registra.** Se **elige** la opción de la lista; no se escribe. Escribirla a mano es como
terminan "yelo" y "hielo" siendo **dos opciones con dos precios distintos en la misma factura**. El
"➕" es para **estrenar** una opción, no para volver a escribir cada día la misma.

**El costo lo pone el usuario.** Una opción nueva **nace sin precio** —el precio es de quien cobra,
no de quien reparte— y se le pone en **"💲 Precios y cuentas" → "🧾 Platos"**, donde queda con su
historial. Mientras no lo tenga se cobra con el **costo por plato** que escriba la cocina al
registrar, y sale avisada en amarillo hasta que se lo pongan.

> **⭐ EN LA FACTURA SALE POR SU NOMBRE.** El renglón dice **"🧾 AGUA"** y **"🧾 HIELO"**, no
> "Otros · Agua": al cliente se le cobra agua, y "Otros" es el nombre de la gaveta del sistema, no el
> de lo que se le entregó. Es así en la tarjeta de cobro, en **"📄 PDF del cobro"** y en el detalle
> entrega por entrega del reporte. El cuadro **"🍽️ Cantidad por comida"** también abre "Otros" en una
> fila por opción — *AGUA 9, HIELO 9* — y esas filas **suman el mismo total** de siempre.

> **Ya no se puede registrar un "Otros" sin decir qué fue.** Antes se podía, y quedaba un renglón de
> factura que no decía nada. Las entregas viejas que quedaron así se siguen viendo: salen como
> **"Otros (sin nombre)"**, para que se note cuáles son.

> **Hace falta correr `supabase/comida_hielo_agua.sql`** para que HIELO y AGUA aparezcan en la lista.
> Si no salen, la pantalla lo dice y se pueden agregar igual con el "➕".

#### 🧾 Platos (18/09/2026)
En **"💲 Precios y cuentas"** hay una pestaña **"🧾 Platos"** para lo que se entrega además de
desayuno, almuerzo, lunch y cena (postre, jugo, bolsa de hielo…). Son los mismos platos que la
cocina elige en **"🧾 Otros"**. Solo con **permiso completo**.
- **"➕ Crear plato":** nombre y precio, **los dos obligatorios**, y desde qué fecha rige. Si ya hay
  un plato con ese nombre (por ejemplo, uno que inventó la cocina), **no se crea otro**: se le pone
  el precio. El plato le sale de una vez a la cocina en "🧾 Otros" y en "✏️ Agregar o corregir".
- **"💲 Precio":** lleva a la pestaña "💲 Precios" con el plato elegido. Se cambia igual que el de
  una comida: desde una fecha o 🔒 blindado a un rango; no se borra, se anula, y lo pasado conserva
  su precio.
- **"✏️ Nombre":** corrige el nombre en la lista **y en las entregas ya registradas** con ese
  nombre, para que los reportes viejos digan lo mismo. Pide un segundo toque. Si la base no deja
  corregir todas las entregas, no cambia nada.
- **"🚫 Quitar de la lista":** deja de salirle a la cocina, pero **no se borra**: sus entregas viejas
  se siguen viendo y cobrando. **"↩️ Devolver a la lista"** lo trae de vuelta.

> **Qué precio se cobra en «Otros»:** el del plato en "🧾 Platos". Mientras un plato no tenga precio
> (por ejemplo, uno que la cocina escribió a mano), se cobra con el **costo por plato que escribió la
> cocina**, y la tarjeta de cobro lo avisa en amarillo **con su nombre** para que se lo pongas. Sin
> precio ni costo, no suma. Al tocar una cuenta, cada plato sale en su renglón con su nombre. Las
> cuatro comidas fijas siguen tomando su precio de "💲 Precios", aunque la cocina escriba otro costo.
> En **"🕵️ Quién tocó las comidas"** queda quién creó un plato, quién le cambió el nombre o el precio
> y quién lo quitó de la lista.

> El cobro **solo lee** lo entregado: no cambia cómo registra la cocina ni los conteos de la pantalla.

#### 📇 Contactos de cocina (21/09/2026)
Para la gente que **viene a comprar comida y no es de nómina**: un vecino, alguien de una empresa
que todavía no tiene carnet, una cuadrilla que pide ocho almuerzos. Se registran en una **agenda que
solo usa Comida**: no entran en nómina, ni en asistencia, ni en carnets, ni en usuarios.

**Dónde se registran.** En dos sitios, con el mismo formulario:
- **Desde Cocina**, cuando la persona está parada en el mostrador: se busca su cédula, y si no
  aparece sale el botón **"➕ Persona nueva"** con esa cédula ya puesta.
- **Desde Distribución de comida**, en **"💲 Precios y cuentas" → "📇 Contactos"**, para corregir,
  buscar y administrar.

**Qué se le pide.** Nombre, apellido y cédula. El **teléfono, el segundo teléfono y la empresa se
pueden dejar vacíos** y no reclama nada.

**La cédula es obligatoria y no hay forma de saltársela.** Es la única llave que impide que la misma
persona entre dos o tres veces y su cuenta salga partida en pedazos. **La base también la exige**, así
que no depende de que la pantalla la pida bien: sin cédula no se registra a nadie, ni desde Cocina,
ni desde la oficina, ni por ningún otro lado.

**No se puede duplicar a nadie.** Mientras se escribe la cédula, el sistema busca **en la nómina y en
la agenda a la vez**:
- **Si ya es de nómina**, no deja crear el contacto: esa persona se atiende **con su carnet**, y su
  comida va a la cuenta que ya tiene.
- **Si ya es un contacto**, abre ese en vez de crear otro.
- Si hay alguien con **el mismo nombre o el mismo teléfono**, lo muestra y pide un **segundo toque**
  para guardar.
- Los puntos y la V no importan: **V-12.345.678** y **12345678** son la misma persona, y la base no
  deja meter las dos.

**Cuántas comidas.** Igual que una empresa: se pone la cantidad y se toca la comida. Y **sin el
candado de "una por día"** que rige para el carnet de nómina: un contacto paga lo que pide, puede
llevarse ocho almuerzos y volver a mediodía por el suyo. Se le avisa que ya pasó, pero no se le tranca.

**A quién se le cobra.** Si el contacto tiene empresa, lo que pida **se le cobra a esa empresa**. Con
**"👤 Que pague él"** se cambia a que pague el contacto. Lo importante: **lo ya entregado no cambia
nunca**. Cada entrega guarda a quién se le cobró en el momento, así que cambiar el interruptor hoy no
reescribe la factura del mes pasado que ya se mandó.

**Quién puede.** Crear y corregir contactos es de quien tenga **escritura o permiso completo** en
Distribución de comida. Si los usuarios de cocina no lo tienen, van a **ver** a los contactos y
poder **entregarles** comida, pero el botón "➕ Persona nueva" no les sale: los da de alta la oficina.

**Cómo se cobran y cómo sacar su factura (21/09/2026).** En la tarjeta **"💵 Cobro de comidas"**:
- El contacto que **paga él** sale como **una cuenta propia, con su nombre** y el ícono 📇, entre las
  empresas y la nómina. Se cobra siempre; no se configura en "👤 Cuentas" ni se le pone encargado
  (viendo "por encargado" cae en *Sin encargado asignado*).
- El contacto que **se le cobra a su empresa** **se suma a la cuenta de esa empresa**, junto con lo
  que ella recibió por QR y por carnet, y su nombre sale en el detalle. Si esa empresa está marcada
  "no se cobra", lo de su contacto tampoco se cobra.
- **Cada entrega guarda a quién se le cobró y a cuál empresa**, con el nombre que tenía ese día.
  Cambiarle mañana la empresa o el interruptor a un contacto **no mueve lo ya entregado**.
- Nada se cobra dos veces: cada comida va a **una sola** cuenta.

Para la **factura en PDF**, en **"📄 Reporte"** hay una tercera casilla en "Qué entra":
**"📇 Contactos de cocina"**, junto a "Entregas por empresa (QR)" y "Entregas por carnet".
- **La de todos los contactos:** deja encendida solo esa casilla.
- **La de una persona:** además, elígela en "Personas" (los contactos van marcados con 📇). El papel
  sale encabezado **"Cuenta de comidas · Su nombre"**, con su cédula, y el archivo lleva su nombre.
- Si a esa persona **parte se le cobra a su empresa**, el papel **no se llama "Cuenta"**: se llama
  "Comidas de…" y arriba dice cuántas paga la empresa y cuántas paga ella, para no cobrarle de más.
- **El papel de una empresa** no trae a sus contactos (llevan nombre y cédula, y esa hoja se le
  entrega a la empresa). Si hay comidas de contactos cobradas a ella, **el reporte lo avisa en
  amarillo** con la cantidad: la tarjeta de cobro sí se las suma.

**Nunca se borra un contacto.** Se **quita de la lista** (pide un segundo toque) y deja de salirle a
la cocina; **"↩️ Devolver"** lo trae de vuelta. Sus entregas y su cuenta se conservan siempre.

**🧾 Hielo, vasos y otros platos para un contacto (22/09/2026).** Antes, a un particular solo se le
podían entregar desayuno, almuerzo, lunch y cena: el botón "Otros" existía solo en Distribución por
empresa, y escribirle "4 bolsas de hielo" en la nota **no cobraba nada** (la nota es texto; el PDF no
la suma). Ahora, cuando la persona abierta en Cocina es un **contacto**, debajo de las cuatro comidas
aparece **"🧾 Otros · elige el plato"** con los platos del catálogo (los de **"💲 Precios y cuentas →
🧾 Platos"**): se pone la cantidad, se toca el plato, y listo.
- **El precio es el del catálogo**, el mismo que pagan las empresas por ese plato. No se escribe a
  mano, así no se teclea mal. Un plato que todavía no tiene precio se registra igual, se cuenta, y
  la tarjeta de cobro lo avisa en amarillo hasta que alguien le ponga precio.
- **Sale sumado en la factura**: en "Cuenta de comidas · Su nombre" el hielo es un renglón más, con
  su cantidad y su valor, dentro del total. Igual en la tarjeta de cobro y en el detalle.
- **Si el contacto se le cobra a su empresa**, el hielo también va a la cuenta de esa empresa.
- **Es solo para contactos.** A la gente de nómina no le sale el botón, y la base tampoco lo acepta.
- Si no hay platos en el catálogo, Cocina lo dice y explica dónde se crean.

> **⚠️ Hace falta correr un SQL** (`sql-comida-contactos-otros-2026-09-22.sql`, ya corrido el
> 22/09/2026). Sin él, al tocar un plato la cocina ve un aviso claro y todo lo demás sigue igual.

> **⚠️ Hace falta correr un SQL** (`sql-comida-contactos-2026-09-21.sql`). Mientras no se corra, la
> pestaña lo dice y **todo lo demás del módulo funciona igual que siempre**: la cocina sigue
> registrando la comida de la nómina sin ningún cambio.

**👤 Cuentas: se cobra y encargado (15/09/2026).** En **"💲 Precios y cuentas"** hay una segunda
pestaña, **"👤 Cuentas"**, con cada **empresa** y cada **departamento de la nómina propia**:
- **"💵 Se cobra / 🏠 No se cobra":** lo que no se cobra es **consumo interno**. Se valora con su precio
  pero **no suma al "Total a cobrar"**: sale aparte, en la línea **"🏠 Consumo interno"**.
  Sin configurar, una empresa **se cobra** y la **nómina propia no**.
- **"👤 Encargado":** a quién se le cobra esa cuenta, elegido del **mismo catálogo de encargados de
  Mangueras**.
- Todo rige **desde la fecha elegida** arriba; lo anterior no cambia y queda quién lo puso.
- En la tarjeta, **"Agrupar por: 🏢 Cuenta / 👤 Encargado"** reparte el cobro por empresa o por encargado.
  El **total es el mismo** en los dos; debajo de cada encargado se ven sus empresas y departamentos.
- **Lunch:** desde el 15/09/2026 tiene **el mismo precio del desayuno** hasta que se defina el suyo en
  "💲 Precios".


#### 🚫 Empleado inactivo no recibe comida (26/09/2026)

Pedido textual: *"cuando se marque en nomina un empleado como deshabilitado o inactivo, no permitas
que desde comidas o distribucion pueda recibir comidas. Que al escanear el carnet salga un msj que
diga EMPLEADO INACTIVO"*.
*(Requiere correr `supabase/comida_empleado_inactivo.sql`.)*

Al escanear el carnet de alguien marcado **Inactivo** o **Suspendido** en Nómina, la pantalla no le
abre la ficha ni le registra nada: sale el cartel

> **🚫 EMPLEADO INACTIVO · NOMBRE — no puede recibir comida.** Así está marcado en Nómina; si es un
> error, se corrige allá.

Vale igual si se busca **por cédula**, si se usa el **torniquete** (entrega rápida) y si se intenta
agregar la entrega desde el **editor de 🍲 Comidas** en cualquier día.

| Estado en Nómina | ¿Recibe comida? |
|---|---|
| **Activo** | ✅ sí |
| **Inactivo** | 🚫 no |
| **Suspendido** | 🚫 no |
| **Otro** | ✅ **sí** |

> **⚠️ Por qué "Otro" sí come.** En Nómina **"Otro" es un grupo aparte** — tiene su propia pastilla
> y su propio conteo, y no se cuenta como inactivo. El pedido nombró *"deshabilitado o inactivo"*,
> así que trancar también a "Otro" dejaría sin comer a **42 personas** que la empresa nunca marcó
> como salida. Si quieres que "Otro" tampoco reciba, se cambia en un minuto.

> **⚠️ Esto no toca nada de lo ya entregado.** Lo que se sirvió, servido está: las **4.343 entregas**
> registradas siguen igual y los reportes y los cobros las siguen mostrando. Lo único que cambia es
> que de ahora en adelante no se registra una comida nueva.

> **📊 A cuánta gente afecta.** Hay **136 empleados** marcados inactivos o suspendidos. De ellos,
> **65 comieron en los últimos 30 días** (515 comidas), algunas **el mismo día** en que se activó
> este candado. A partir de ahora esas 65 personas **no pueden retirar comida**. Si alguna de ellas
> sí trabaja, **lo que hay que corregir es su estado en Nómina**, no el candado.

**El candado vive en la base de datos**, no solo en la pantalla: la comida se registra desde dos
sitios distintos (el mostrador de Cocina y el editor de Comidas), y una regla escrita en una sola
pantalla se olvida en la otra. Un **contacto de cocina** no es de nómina, así que a él no le aplica.

### 4.8d. Inventario (materiales, requerimiento y traslados)
Control de **materiales y herramientas**. El inventario es **GENERAL** (no se separa por empresa
ni por máquina al crearlo). Cada material tiene su **existencia** (cuánto hay) y su **costo
promedio (PMP)**, que el sistema calcula solo con las entradas. El **SKU** es automático e
incremental (INV-0001, INV-0002…). Pestañas: **Existencias, Salida, Nota de
traslado, Gastos, Movimientos y Dotación**.

> **El Requerimiento de compras se movió al módulo COMPRAS** (pestaña **"📝 Requerimiento"**). La
> **recepción del material sigue cargándose al inventario** como siempre.

> **Pedir material / repuesto: cada máquina con su placa y su serial** *(26/10/2026)*. Al elegir
> la máquina, en la ficha del pedido y en el resumen, la máquina sale como **«CÓDIGO · Placa: … ·
> Serial: …»**; si no tiene placa sale **el serial**, así se distinguen dos máquinas con el mismo
> nombre. Solo si no tiene ninguno de los dos dice «Sin placa ni serial».

> **Pedir material / repuesto en modo oscuro** *(28/10/2026)*. En la **Solicitud técnica de compra**,
> lo que se escribe en el recuadro azul de **📐 Medidas y especificaciones** ya se ve en modo oscuro
> (antes el campo era blanco con letra blanca). Igual el recuadro **🏬 ¿Tienes un proveedor
> sugerido?**, la ficha del proveedor propuesto y las tarjetas de aclaratorias y de solicitudes de
> existencia: ahora toman los colores del tema.

> **📸 Fotos de los materiales: cada uno con la suya** *(28/10/2026)*. En **Existencias**, la foto
> de un material es **la que se le subió a él** (📷 Tomar foto / 🖼️ Subir foto en su ficha). Si no
> tiene, se usa la foto que traía **ese mismo renglón** en una compra directa o en un requerimiento.
> La foto **general** de un requerimiento solo se usa si el requerimiento tiene **un solo
> renglón**: antes, la foto de una mascarilla subida a un requerimiento de 16 renglones salía en el
> cloro, el desinfectante y los demás productos de ese pedido. Si la base no deja guardar o quitar
> una foto, ahora lo avisa (antes decía «actualizada» aunque no se guardara). Al editar un material
> solo se carga su foto propia: una foto «tomada prestada» de una compra no se le queda guardada.

> **Compras → 📥 Solicitudes: ✏️ Editar ya guarda** *(28/10/2026)*. Al editar una solicitud (por
> ejemplo, **quitarle un renglón**) salía «Could not find the 'updated_at' column…» y no se guardaba
> nada: la pantalla mandaba un dato que esa tabla no tiene. Ya guarda; y si la base no te deja
> guardar (permiso), ahora lo dice en vez de mostrar «actualizada».

> **📷 Cada foto en su renglón** *(28/10/2026)*. En una solicitud o requerimiento de **varios
> renglones**, la foto que adjuntas a un objeto queda **solo en ese objeto**: una solicitud puede
> tener varias fotos, cada una del suyo. Antes, al crearla desde **Pedir material** o al editarla en
> **Compras → Solicitudes**, la foto del primer renglón se copiaba como «foto de la pieza / muestra
> adjunta» de **toda** la solicitud (y en Inventario salía en los demás productos). Con **un solo
> renglón**, su foto sigue siendo también la de la solicitud. Las solicitudes viejas que ya tenían la
> foto copiada se ven bien: la tarjeta ya no la muestra como si fuera de todos.

> **🛒 Compras directas se guardan otra vez, con o sin foto** *(28/10/2026)*. Desde el 27/10 no se
> podía registrar ni editar ninguna compra directa (parecía que pedía una imagen): la pantalla mandaba
> dos datos de foto que la base no tiene y rechazaba todo. Ya guarda; la foto sigue siendo **opcional**
> y, si la pones, queda guardada igual. En una compra de **varios** renglones, la foto de un renglón
> es solo de ese renglón (ya no pasa a ser la foto de toda la compra ni se copia al primero).

> **💱 Cuentas por pagar en dos monedas** *(28/10/2026)*. Las cuentas se llevan en **US$**, y debajo
> del monto ahora sale **su equivalente en Bs** (monto y saldo) con la **tasa BCV de hoy**. Además,
> cuando un **requerimiento con precios en Bs** se aprueba, su cuenta por pagar y su orden de compra
> pasan esos Bs a **US$ con la tasa BCV del día de la aprobación**, y la nota de la cuenta dice la
> tasa usada y cuánto equivale en Bs. Antes se sumaban los Bs como si fueran dólares (REQ-0169 salía
> por $1.438.530 cuando eran Bs 1.438.530 = $1.619,75).
>
> **📄 Reporte de cuentas: las que marques, todas o agrupadas** *(28/10/2026)*. En **Compras → 💸 Por
> pagar** y **💰 Por cobrar**:
>
> - **Marcar:** cada tarjeta tiene una casilla **☐** a la izquierda; tócala para marcar la cuenta
>   (no abre la tarjeta). Arriba de la lista: **«☑ Marcar todas (de la lista)»** marca todo lo que
>   ves, **«☐ Quitar marcas»** las borra y el contador dice cuántas llevas (y cuántas quedan fuera
>   de la lista de ahora). La marca **no se pierde** al filtrar por empresa o buscar.
> - **Sacar el reporte:** botón **«📄 Reporte»** junto a «+ Nueva» (también lo tiene quien solo
>   puede ver). Eliges **qué cuentas**: «Las que marqué» o «Todas las de la lista» (la lista tal
>   como la ves: empresa(s), búsqueda y pagadas/anuladas visibles).
> - **Agrupar por:** sin agrupar · proveedor/cliente · empresa · estado · vencimiento (vencidas ·
>   por vencer 7 días · al día · sin fecha · pagadas o anuladas) · mes de emisión. Cada grupo trae
>   su **subtotal** y al final va el **total general**.
> - **Columnas:** prende o apaga Proveedor/Cliente, Empresa, Concepto, Documento, Emisión, Vence,
>   Estado, Monto, Abonado, Saldo y el **equivalente en Bs** del saldo. Lo que apagues **no sale en
>   ninguna parte** del papel (ni en la tabla ni en el resumen).
> - **Título propio y logos**, como en los demás reportes.
>
> Arriba del papel va el resumen: cantidad de cuentas y total de monto, abonado y saldo (con su
> ≈ Bs si la columna de Bs está prendida). Los montos van en **US$**; el Bs se calcula con la
> **tasa BCV de hoy** y el papel dice qué tasa usó (si hoy no hay tasa, sale sin Bs). Las
> **anuladas** salen tachadas y **no suman**; una **pagada** ya no suma saldo. Lo elegido (alcance,
> agrupación, columnas apagadas) va en el **nombre del archivo**, no en el papel; pero si el
> reporte es solo una parte de la lista (marcadas o con filtros), el papel dice **«FILTRADO»**.
>
> **📱 Encabezado en teléfonos grandes** *(28/10/2026)*. En los iPhone grandes el título, los botones
> y «Cerrar sesión» se montaban unos sobre otros. Ahora en todo teléfono el encabezado usa su modo
> compacto (🚪 en vez de «Cerrar sesión», sin la línea de la fecha).

> **Movimientos (traza):** además de filtrar por **tipo** (Entradas / Salidas / Consumo / Ajustes),
> tienes **🔎 búsqueda libre** (por producto o motivo) y filtro por **rango de fechas** (Desde / Hasta).
> **"✕ Limpiar"** quita los filtros.

> **Revertir una salida:** abre una **SALIDA** en Movimientos y toca **"↩️ Revertir al inventario"**.
> Pide confirmación, **devuelve la cantidad al stock** y elimina esa salida. El stock se recalcula
> solo (no toca el costo/PMP). Úsalo para corregir salidas hechas por error o materiales devueltos.

**💵 Precios en $ y en Bs (tasa BCV):** en **Existencias**, arriba, se muestra la **tasa del BCV
del día** (Bs por US$). El sistema la **baja automáticamente** cada día; con **🔄 Actualizar** la
refrescas y los **administradores** pueden **fijarla a mano** (por si el servicio falla). Cada
producto muestra su **PMP y su valor en stock en $ y en Bs** al cambio del día. Al cargar un
**costo**, puedes escribirlo en **$ o en Bs** (con el botón **$↔Bs**): el sistema guarda el precio
en **US$** y te muestra el equivalente en la otra moneda.

**🏷️ Tipo de producto y filtro:** al crear/editar un producto puedes ponerle un **TIPO**
(bombona, silla, mecate…) — lo escribes o lo tocas de las sugerencias. El tipo sale en el
**reporte de productos** y en **🔁 Movimientos**, donde sí puedes filtrar por él.

> ⚠️ **Ya NO hay chips "Filtrar por tipo" encima de la lista de productos** (se quitaron el
> 23/08/2026). Si los estás buscando, no es que te falten permisos: no existen. Para acotar la
> lista usa el **buscador**; para filtrar por tipo, la pestaña **🔁 Movimientos**.

**🛢️ Bombonas — carga (vacía / en uso / llena):** en los productos tipo **bombona** aparecen
botones para tildar su carga (🔴 vacía, 🟡 en uso, 🟢 llena) directo en la tarjeta o en el editor
(vuelve a tocar el mismo para quitarlo). Arriba tienes **"Filtrar por carga"** para ver solo las
llenas, en uso o vacías, y **"🛢️ Reporte de bombonas por carga"** genera un PDF con cuántas hay
en cada estado. Si una bombona sale en **"Sin definir"** es porque **aún no le tildaste la carga**
(por eso los contadores 🟢🟡🔴 dan **0**). Cada bombona registrada **cuenta como 1** aunque su
existencia esté en 0; si tiene cantidad mayor, se **suma esa cantidad**.

**🗑 Eliminar un producto:** entra a **✏️ Editar producto** y abajo toca **"🗑 Eliminar
producto"**. Pide confirmación y borra el producto **y todo su historial** de movimientos
(no se puede deshacer).

**Salida** — el documento (nota de salida) que se hace cuando salen materiales:
1. Ve a la pestaña **"📤 Salida"**.
2. Busca cada producto y agrégalo; indica la **cantidad** de cada uno.
3. Elige la **🚜 máquina** (lista desplegable y filtrable) **o el 🚗 vehículo** (la lista de la
   pestaña Vehículos del Catálogo de equipos, filtrable por nombre, placa, marca, modelo, encargado
   o empresa) y los **👷 empleados** que reciben (lista de la nómina, filtrable, se pueden marcar
   varios). Escribe el destino/motivo si quiere.
   Elige también la **🏢 empresa registrada** a la que se carga la salida (lista desplegable y
   filtrable): **se guarda en el movimiento** y sale en la nota. (Sigue el campo de empresa **NO
   registrada** en texto libre para casos fuera del sistema.)
4. Toca **"🧾 Generar nota de salida (PDF)"**: se abre la **vista previa** con logo, fecha, productos y la
   línea de firma autorizado.
5. Toca **🖨️ Imprimir** para guardar/imprimir. **Recién ahí se descuenta del inventario.**

> **Cédula y cargo del empleado en el PDF (05/08/2026):** si elegiste empleados **de la nómina**
> (no texto libre), el PDF de "Nota de salida" muestra una tabla **Recibe** con **nombre, cédula y
> cargo** de cada uno — no solo el nombre. Una persona que reciba **sin estar registrada** (campo de
> texto libre) sigue apareciendo solo por su nombre, porque no es un empleado del sistema y no tiene
> cédula/cargo que mostrar. Esta salida además queda **vinculada al empleado** por dentro (no solo en
> el PDF), lo que alimenta la nueva pestaña **"👷 Dotación"** (ver más abajo) y el historial en su
> ficha.

> **Vehículo destino (07/09/2026):** debajo de la máquina hay un apartado **🚗 Vehículo** con los
> vehículos del Catálogo de equipos (pestaña Vehículos). Antes ahí solo salían las máquinas, porque
> los vehículos viven en otra lista y no aparecían ni buscando la placa. Sirve, por ejemplo, para
> darle salida a un Starlink que va en una camioneta. El vehículo sale en el PDF (línea
> **Vehículo:**), queda en el texto del movimiento (`VEHÍCULO: …`) y queda además **vinculado por
> dentro** (`vehicle_id`): el SQL `supabase/inventory_movements_vehiculo.sql` **se corrió y se
> verificó el 07/09/2026**. Se puede elegir máquina y vehículo a la vez.

> **IMPORTANTE:** la salida se descuenta del inventario **SOLO cuando confirmas**
> (Imprimir/Guardar). Si le das **Cancelar** en la vista previa, **no se descuenta nada** y **no
> se pierde** lo que ya elegiste: productos, cantidades, máquina, vehículo y empleados quedan tal cual para
> seguir editándolos.

**Gastos** — cada material que **sale del almacén es un gasto**. En la pestaña **"💸 Gastos"**
ves el **TOTAL GASTADO**. Cuenta todo lo que sale del almacén: **salidas y consumos** manuales,
**notas de entrega** y **traslados**; cada gasto se valoriza al **PMP** que tenía el material al
salir. Elige el **período** (Hoy, Esta semana, Este mes o Todo) y el total se recalcula solo. Ves
el desglose **por categoría** (toca una para filtrar solo esos gastos; tócala de nuevo para
quitarlo) y con **"📄 Reporte de gastos (PDF)"** obtienes el resumen por categoría más el detalle
de cada salida (fecha, producto, cantidad, costo y gasto) con el total. Las **entradas (compras)**
y los **ajustes NO** cuentan como gasto: el gasto es el material que efectivamente sale.

**📝 Requerimiento (pedir compras al jefe):** está en el módulo **COMPRAS**, pestaña
**"📝 Requerimiento"**. Armas una lista de productos que hacen falta —**del inventario** (los traes)
o **NUEVOS** (los escribes)— con cantidad y **precio estimado** (en **$ o Bs** — el sistema convierte
a dólares con la tasa del día solo para el cálculo interno). Al crear puedes elegir, opcionalmente,
el **PROVEEDOR** (chip "Sin proveedor" o uno del catálogo). Al **📤 Enviar al jefe** queda guardado
como **Pendiente**. El **jefe (administrador)** lo **✅ Aprueba** o lo **❌ Rechaza**. Si se compra,
quien tenga permiso de
**Recibir** (el administrador o alguien con **todos los permisos de Inventario**, desde 04/08/2026)
toca **"📥 Recibir en inventario"**, confirma la **cantidad y el precio real** de cada producto, y el
sistema **crea la entrada** en el almacén (los productos nuevos **se crean solos**); el requerimiento
queda **automáticamente** como **Recibido**. Con **🧾 PDF** puedes imprimir el requerimiento para
pasárselo al jefe — el documento muestra **solo el monto en dólares** (sin Bs ni tasa BCV; esa tasa
es solo referencial dentro del sistema, no sale en ningún reporte impreso). Así todo queda
trazado: quién lo pidió, quién lo aprobó y cuándo se recibió.

> **📦 Responsable (almacenista) y su aviso (17/10/2026, a pedido).** Al crear un requerimiento,
> **quien lo crea sale solo** (como siempre, en *Solicita*), y ahora hay un campo **«Responsable»**:
> pastillas con los usuarios cuyo **rol es de almacenista** (el rol dinámico cuyo nombre contiene
> «almacén», el mismo criterio del resto de Compras). Al **elegido le llega un aviso a su campana
> 🔔** con el código del requerimiento, cuántos productos trae y quién lo pidió — la campana, que
> antes era solo del administrador, ahora también le sale a **cualquier usuario con avisos
> dirigidos a él** (sin avisos propios no se muestra, así que para el resto nada cambia). Elegir
> responsable **no es obligatorio**. El responsable se ve en la lista (*📦 Resp.*), se puede
> cambiar en **✏️ Editar** y sale en el **PDF** junto a *Solicita*; su **nombre queda guardado
> aparte**, así que sobrevive aunque ese usuario se elimine después. **El aviso lo manda la base**
> (un trigger, 18-oct-2026), no la app: así llega aunque quien crea sea un almacenista, y también
> al **cambiar** el responsable en ✏️ Editar. ⚠️ Necesita su **SQL en Supabase** (las columnas y el
> trigger; las políticas de la campana ya estaban); mientras no se corra, el requerimiento **se
> guarda igual** (sin responsable) y el sistema lo dice.

> **👤 Quién lo solicitó, quién lo autorizó, para qué y para qué área (20/10/2026, a pedido del
> cliente).** En **Compras → "📝 Requerimiento" → "Nuevo requerimiento"** hay **cinco campos
> nuevos**, y **todos son OPCIONALES**: un requerimiento sin ellos **se guarda igual que siempre**,
> y los que ya existían **se ven igual**.
>
> - **👤 Solicitado por** — la **persona que pidió la compra**. Se elige de la lista de la
>   **NÓMINA** (salen primero los **activos**, y hay buscador por **nombre, cédula, cargo o área**).
>   **La nómina solo se LEE:** este formulario **no la toca** ni le agrega a nadie. Si la persona
>   **no está** en la nómina, **escribes el nombre a mano** y, al guardarlo, queda registrado en
>   **CONTACTOS** (el catálogo de Compras/Ventas), **sin documento** y **sin** marcarlo como cliente
>   ni proveedor. Si ese nombre **ya existe** (en nómina o en contactos) **no se duplica**: el
>   sistema **avisa** y usa el que ya está.
> - **✅ Autorizado por** — igual que el anterior (misma lista de nómina y misma opción de
>   escribirlo a mano). **Ojo con la diferencia:** esto es quien autorizó la compra **en la
>   realidad**, y **no es lo mismo** que quien la **aprueba dentro del sistema** — eso sigue siendo
>   el **jefe**, con su firma en el PDF.
> - **🚜 Para** — si el requerimiento es para **Maquinaria** o para **Vehículo**.
> - **🏢 Área a la que va dirigido** — administrativo, cocina, almacén, etc. La lista **se arma
>   sola** con las áreas que **ya existen en la nómina** más las que **se hayan usado en
>   requerimientos anteriores**; si falta una, **la escribes**.
> - **📝 Observaciones** — **al final** del formulario, texto libre para cualquier información
>   adicional.
>
> Los cinco **salen impresos en el 🧾 PDF del requerimiento**: los **cuatro primeros** en un bloque
> **arriba de la tabla de productos**, y las **observaciones al final**. **Lo que dejes vacío no sale
> en el papel.**
>
> ⚠️ **No confundir *«Solicita»* con *«Solicitado por»*:** el PDF **ya decía *Solicita***, que es el
> **usuario del sistema** que **registró** el requerimiento, y **eso no cambió**. ***Solicitado
> por*** es la **persona que pidió la compra** (puede ser un operador que ni usa el sistema). Son
> **dos datos distintos** y ahora **salen los dos**.

> **🔢 Los productos van numerados (16/10/2026, a pedido).** Al armar el requerimiento, cada
> producto lleva su **número** (1, 2, 3…) junto a la etiqueta *Del inventario / Producto NUEVO*,
> y el mismo número aparece en el **detalle** del requerimiento ya creado y al **📥 Recibir**.
> Es el mismo que la columna **«#»** del PDF, así que *«el renglón 3»* significa lo mismo en la
> pantalla, en el papel y al recibir. Si **quitas** uno del medio, los de abajo **se recorren
> solos**: nunca queda un hueco ni dos con el mismo número.
Cada requerimiento tiene además **"✏️ Editar"** (cambia título, nota y productos — no si ya fue
recibido) y **"🗑️ Eliminar"** (borra todo el requerimiento, con confirmación), para quien tenga
escritura en Compras (o Inventario).

> **Proveedor → orden de compra + cuenta por pagar:** si le asignas un **PROVEEDOR** al
> requerimiento, al **aprobarlo** se genera automáticamente la **orden de compra** (aprobada) y la
> **cuenta por pagar** de ese proveedor por el total de los ítems. **Sin proveedor**, la orden queda
> en **BORRADOR** y no se crea cuenta hasta que le asignes uno (editando el requerimiento). Los
> proveedores se crean en la pestaña **"🏭 Proveedores"** de Compras. Para **recibir** el material
> en el almacén se sigue necesitando permiso de **Inventario**.

> **🛒 Compras directas (reemplaza a "Solicitudes de pedido"):** para una compra **ya hecha** que
> quieres cargar de una vez, sin pasar por aprobación. En **Compras → "🛒 Compras directas"** toca
> **"+ Nueva"**, elige la **EMPRESA** y el **PROVEEDOR**, agrega los renglones (**producto · cantidad ·
> PRECIO**), **adjunta la FACTURA** (imagen o PDF) y toca **"Registrar compra directa"**. Al guardarla:
> **(1)** cada renglón **entra al inventario** con su precio (recalcula el costo promedio) y **(2)** le
> queda su **código correlativo** (CD-0001, CD-0002…). **NO genera cuenta por pagar:** solo carga la
> factura y pasa al inventario. En la lista, cada compra trae **"📎 Ver factura"** para revisar la
> factura cargada. A diferencia del Requerimiento (que se pide y el jefe aprueba antes de comprar), la
> compra directa es **inmediata**.
>
> **✏️ Editar una compra ya cargada:** si te equivocaste en un precio o una cantidad, entra a la
> compra y corrígela. Al guardar, el inventario **se rehace solo**: se retira la entrada anterior
> y se vuelve a cargar con los datos nuevos, así que el costo promedio queda bien. No hace falta
> borrar nada ni hacer un ajuste a mano. *(Requiere `supabase/compras_directas_editar.sql`.)*
>
> *(Los tres SQL de este submodulo, EN ESTE ORDEN: `supabase/compras_directas.sql` →
> `supabase/compras_directas_editar.sql` → `supabase/compras_directas_sin_cuenta.sql`. El
> último es el que quita la cuenta por pagar, y va después porque reemplaza funciones de los
> otros dos.)*

> **🔢 Renglones numerados (16-oct-2026, mismo pedido que los requerimientos):** al armar una
> compra directa (y también una orden de compra, que usa el mismo editor), cada renglón sale con
> su **número** (1, 2, 3…) en una pastilla, y el detalle de la compra ya guardada numera igual
> (antes era un punto «•»). El número es la **posición**: si quitas el renglón 2, el 3 pasa a ser
> el 2 solo — nunca queda un hueco ni dos repetidos.

> **🧾 IVA en la compra directa (13-oct-2026, traído de LA CANTERA a pedido):** el formulario ahora
> trae el campo **«IVA %»**, que **nace en 16** y se puede cambiar (ponlo en 0 si la compra entera no
> lleva IVA), y cada renglón tiene su cuadrito **«☐ Exento de IVA»**. Abajo sale el resumen:
> **Subtotal**, **Base imponible** (solo cuando hay exentos: el subtotal sin ellos), **IVA** (la
> alícuota sobre la base imponible, nunca sobre los exentos) y **Total**, que es el que se guarda.
> En la lista, cada compra con IVA muestra su desglose («Subtotal … · IVA (16%) … = …») y los
> renglones exentos salen marcados **EXENTO DE IVA**. ⭐ **Las compras viejas no se mueven**: quedan
> con alícuota 0 y su total igualito; al editarlas salen con su 0 real (no se les inventa IVA).
> ⭐ El inventario sigue entrando **al precio del renglón** (sin IVA): el IVA es de la factura, no
> del costo del producto. *(Requiere la columna `alicuota_iva` en la base.)*

> **➕ Proveedor nuevo desde la compra (15-sep-2026):** en el formulario de **🛒 Compras directas**
> (y en **🧰 Servicios**) hay abajo del selector un campo **«Nuevo proveedor…»** con **«+ Crear»**:
> escribes el nombre, se guarda en `suppliers` y queda elegido — ya no hace falta ir a la pestaña
> Proveedores primero. Como la lista de proveedores es larga, arriba de las opciones hay un
> **buscador («🔎 Buscar proveedor…»)** que la filtra mientras escribes.

> **🔽 Categoría y Tipo como desplegable (15-sep-2026):** en cada renglón de **🧰 Servicios**,
> **Categoría** y **Tipo de servicio** se eligen desde una **lista desplegable** (toca el campo y
> se abre la lista completa con buscador). Si lo que necesitas no está, escríbelo arriba y toca
> **«+ Crear y usar»**: queda guardado como opción para la próxima vez.

> **🔢 Punto o coma en Compras (19/09/2026).** En todo Compras (**Requerimiento, Compras directas,
> Servicios, Órdenes y Cuentas**) las cantidades, precios y montos se pueden escribir **con punto o
> con coma**, y valen igual: **12,50 = 12.50**.
> - Si escribes los dos, el **último** es el decimal y el otro separa miles: 1.234,56 = 1,234.56.
> - Un solo signo es decimal: **«1.500» es uno y medio**, no mil quinientos; para mil quinientos
>   escribe 1500. Mira el **total del renglón** mientras escribes: ahí se ve lo que el sistema leyó.
> - Se corrigieron dos fallas: en **🧰 Servicios** el campo no dejaba escribir ni el punto ni la coma
>   (se borraban al teclear); y en **Requerimiento** y **Cuentas** la coma se perdía, así que
>   «12,50» se guardaba como **1250**. Lo ya guardado no cambia: si cargaste montos con coma en
>   Requerimiento o Cuentas antes de esta fecha, revísalos.

> **🧰 Servicios (15-sep-2026, submódulo de Compras):** para cargar **servicios** (recarga de
> bombonas, mantenimiento de aires, cambio de aceite, cambio de pieza…). En **Compras → «🧰
> Servicios»** toca **«+ Nuevo»**, elige **empresa** y (opcional) **proveedor**, y agrega uno o
> varios servicios. Cada uno lleva:
>
> - **Categoría** (mantenimiento de vehículos, recarga de bombonas, mantenimiento de A/C…) y
>   **Tipo** (recarga, cambio de aceite, mantenimiento de limpieza, cambio de pieza…) — **listas
>   que se guardan solas**: la primera vez las escribes y quedan para elegirlas después.
> - **Equipo** opcional del catálogo (buscador por **nombre, placa, serial, marca, modelo o
>   empresa**; al elegirlo se ve su placa/serial/empresa).
> - **Cantidad** y **precio**.
> - Check **«📦 usa un repuesto del inventario»**: si lo marcas, eliges el repuesto y se
>   **descuenta del stock** al guardar; si no aplica (ej. limpieza de A/C) lo dejas sin marcar y
>   **no toca el inventario**.
>
> Se puede adjuntar la factura, trae total y **«✏️ Editar»** (al editar se re-sincroniza el
> descuento de inventario). *(Requiere `supabase/servicios.sql`.)*

> **Cambiar estado a mano (04/08/2026):** quien tenga **todos los permisos de Inventario** (o sea
> administrador) puede tocar el mismo **badge de estado** (arriba a la derecha de cada
> requerimiento, ej. "APROBADO") para desplegar "Cambiar a: Pendiente/Aprobado/Rechazado/Recibido"
> y corregirlo sin pasar por todo el flujo. Ojo: esto **NO** registra entrada de stock — solo
> cambia la etiqueta del documento. Si el material se recibió de verdad y hay que sumarlo al
> inventario, usa **"📥 Recibir en inventario"** en su lugar.

> **Adjuntar un formato (imagen o PDF):** en cada requerimiento toca **"📎 Subir formato"** y elige
> una **imagen** o un **PDF** (cotización, formato firmado, etc.). Queda guardado (**📎 Formato
> adjunto**). Con **"👁️ Ver formato"** se abre la **vista previa** (imagen o PDF) con botón
> **"⬇️ Descargar / Abrir"**. Al **aprobar** un requerimiento que trae formato, la vista previa
> **se abre sola** para revisarlo y descargarlo.

> **🖼️ Imagen por producto (nuevo):** además del formato general, **cada producto** puede llevar su
> **propia imagen** de referencia. En el formulario, dentro de la tarjeta de cada producto, toca
> **"🖼️ Imagen del producto"** (toma foto o elige de la galería); queda una miniatura y puedes
> **cambiarla** o **quitarla**. Al imprimir con **🧾 PDF**, la tabla muestra una columna **"Imagen"**
> con la foto de cada producto junto a su descripción (si ningún producto tiene imagen, la columna no
> aparece). Aplica también al **PDF por lote** y al **Resumen**.

> **Revertir un rechazo (error de dedo):** si un requerimiento quedó **❌ Rechazado** por
> equivocación, el administrador toca **"↩ Volver a pendiente"**: vuelve a **Pendiente** (se limpia
> el rechazo) y se **notifica a los administradores** que quedó pendiente otra vez.

> **Anular un requerimiento YA APROBADO (20/08/2026):** el mismo gerente que lo aprobó puede
> echarlo para atrás con **"⛔ Anular (rechazar)"** en un requerimiento **✅ Aprobado**. Queda
> **❌ Rechazado** y, si al aprobar se había generado **orden de compra** y **cuenta por pagar**, el
> sistema las **anula automáticamente**. No revierte stock ya **recibido** (si ya se recibió en
> inventario, esa entrada se queda). Lo mismo aplica en **Compras**: una **solicitud** ✅ Aprobada
> trae **"⛔ Anular (rechazar)"** y una **orden** ✅ Aprobada trae **"⛔ Anular"** (que también anula
> su cuenta por pagar pendiente).

> **Filtrar y descargar varios de una vez (04/08/2026):** encima de la lista hay un buscador
> "🔎 Buscar" (código, título, nota, solicitante, empresa o producto) y un rango de fechas
> (**Desde** / **Hasta**), combinables con los chips de estatus (Pendientes/Aprobados/etc.). Cada
> requerimiento tiene un checkbox y hay un botón **"Seleccionar todos"** que marca a los que están
> visibles según el filtro activo. El botón **"📥 PDF"** descarga en **un solo documento** (uno por
> página, CON firma) a los que estén marcados; si no hay ninguno marcado, descarga TODOS los que
> quedaron filtrados. El botón **"🧾 PDF"** de cada tarjeta sigue igual para bajar uno solo.
> Al lado hay un botón **"📄 Resumen"** (mismos marcados/filtrados): arma un solo PDF con la misma
> tabla de cada requerimiento pero **SIN firma** y **agrupados uno debajo del otro** (no uno por
> página) — para una vista rápida de todo lo filtrado sin gastar una página completa por cada uno.

**🔁 Nota de traslado (entre máquinas):** pestaña **🔁 Nota de traslado**. Tiene dos vistas:
**🔁 Trasladar** y **📋 Realizados**.
- **Trasladar:** eliges los materiales con stock, defines el **Origen** (máquina, 🚗 vehículo y
  responsable) y el **Destino** (máquina, 🚗 vehículo y responsable), el **📍 lugar/obra** a donde va,
  el **estado del material**
  (**usado / lleno / vacío / dañado**) y un motivo opcional. Al **generar**, se abre la vista previa del PDF;
  al **confirmar**, se **descuenta del inventario** y queda guardado el traslado. Si cancelas, no se
  descuenta nada.
- **Realizados:** ves la lista de traslados. En cada uno tocas **"↩️ Retornar al inventario"**:
  indicas el **estado** con que vuelve (usado/dañado/lleno/vacío) y **cuánto queda disponible**, y eso
  **reingresa la cantidad al almacén** (queda como entrada, sin cambiar el costo promedio).
- **Filtro:** en **📋 Realizados** hay chips para saber si **retorna o no** al inventario:
  **Todos · 📦 Sin retornar** (aún en destino) **· ↩️ Retornados**. Así ves rápido cuáles faltan por reingresar.
- **📄 Reporte:** el botón **"📄 Reporte"** (arriba, visible en ambas vistas) genera un **PDF con
  todos los traslados** —de cualquier estatus— con fecha, origen → destino, lugar, estado, materiales
  y si ya se **retornaron** o siguen **en destino**.

> **Vehículo en el traslado (09/09/2026):** debajo de cada **🚜 máquina** (la de Origen y la de
> Destino) hay un apartado **🚗 Vehículo** con los vehículos del **Catálogo de equipos** (pestaña
> **Vehículos**). Antes solo se podía trasladar entre máquinas y personas, porque los vehículos viven
> en otra lista. **Se pueden elegir máquina y vehículo a la vez:** material montado en una camioneta
> es las dos cosas, y el PDF muestra las dos líneas en la caja que corresponda. El buscador encuentra
> por **nombre, placa, marca, modelo, encargado y empresa**. Mientras no se corra el SQL de las cuatro
> columnas nuevas, **el traslado se guarda igual y el vehículo queda en el PDF** y en el texto del
> movimiento; lo único que falta es poder consultarlo por vehículo más adelante.

> **Cédula y cargo del responsable (05/08/2026):** si el responsable de **Origen** y/o **Destino**
> es un empleado registrado, el PDF de "Nota de traslado" muestra su **C.I. y cargo** debajo del
> nombre, en ambas cajas (Origen/Destino) cuando aplique.

**👷 Dotación (historial de entregas por empleado, 05/08/2026):** pestaña de solo consulta que junta
en un solo listado **todo lo que se le ha entregado a cada trabajador**: herramientas, equipos y
artículos que salieron por **"📤 Salida"** con empleado(s) asignado(s), más la **dotación básica**
(franelas, pantalones, calzado) registrada en **Distribución de uniformes** (ver 4.6c). Una entrega
grupal (varios empleados a la vez) aparece como **una fila por cada empleado**, para que el filtro
por persona sea exacto. Filtros disponibles:
- **👷 Empleado:** buscador desplegable, selección única (o "Todos").
- **Fecha:** rango Desde/Hasta.
- **Tipo/categoría:** chips con las categorías de producto que realmente aparecen en los datos, más
  **"🦺 Uniforme"**.
- **Origen:** **📦 Inventario** o **🦺 Dotación/Uniforme** — estas entregas ya quedan confirmadas al
  generarse (no existe un estado "pendiente"/"aprobado" como en Requerimiento), así que el filtro de
  estatus se resolvió como el origen del dato.

Toca cualquier tarjeta para ver la **cédula, cargo y origen** completos, y **"🧾 Reporte de
dotación"** para bajar un PDF (Fecha · Empleado · Cédula · Cargo · Tipo · Detalle) con los filtros
activos aplicados.

> Este historial depende de que la salida se haya generado **con empleado(s) seleccionados**; las
> salidas antiguas (antes del 05/08/2026) o las que solo tienen máquina/empresa como destino no
> tendrán empleado asociado y no aparecerán aquí.

### 4.9. Autorizaciones
Cuando algo necesita **permiso**, se pide aquí. La persona autorizada lo **aprueba** o lo
**rechaza**.

### 4.10. Traslados
Para mover combustible **de un tanque a otro**. Se descuenta de uno y se suma al otro,
automáticamente.

### 4.11. Mapa
Muestra **en un mapa** dónde está cada máquina (según su última ubicación GPS).
- **Solo las de estado ACTIVO (10/10/2026, a pedido):** el mapa pinta únicamente las máquinas
  **operativas**. Las **dadas de baja** ⬛, las **no operativas** 🔴 y las **en espera** 🔵
  quedan fuera por defecto. **No se borra nada:** aunque a cualquiera se le actualice la
  ubicación, el registro se sigue guardando igual — solo que el mapa no la pinta. En el panel
  🗂️ Capas hay un interruptor **«⚠️ Mostrar también las que NO están en estado activo»**
  (nace apagado) que las trae todas de vuelta, cada una con su color y su rótulo de siempre.
  Enfocar una máquina puntual desde la lista también la muestra, esté como esté.
- **🏷️ Filtro por clasificación (14/10/2026, a pedido):** el mapa **nace mostrando solo las de
  REMOCIÓN Y EXCAVACIÓN** (la clasificación de la ficha, la misma del Catálogo). En el panel
  **«🚜 Tipo de maquinaria»** están las pastillas de cada clasificación con su conteo (Manejo de
  carga, Soporte y servicio, Transporte de escombro, Sin clasificación…): marca las que quieras
  ver o toca **«✅ Todas»**. Es un filtro **solo del mapa** (no toca registros ni el guardado de
  ubicaciones), se cruza con el interruptor de estado activo, y el enfoque puntual se lo salta.
- **📍 Tu ubicación + máquinas cercanas:** el mapa muestra **tu ubicación** (punto azul, si le
  das permiso de GPS al navegador) y con el botón **📍** dentro del mapa te **centra** en ella y
  lista las **máquinas más cercanas** (≤20 km) con su distancia. Además, al **tocar cualquier
  punto del mapa** aparece un globo con las **máquinas cercanas a ese punto**.
- **🧭 Mostrar / Ocultar rutas:** las **rutas** (recorrido de cada máquina) vienen **ocultas**;
  con el botón **"🧭 Mostrar rutas"** (arriba del mapa) las prendes y apagas cuando quieras.
- Con el panel **🗺️ Sectores (zonas)** ves u ocultas las **zonas de La Guaira** (Sector Oeste
  y Sector Este). Cada zona tiene su **color** y sus **límites** (Oeste/Este). El **nombre** de
  la zona aparece al **pasar el cursor** por encima (computadora) o al **tocar** la zona (teléfono).
- Con el panel **🗂️ Capas** prendes y apagas los puntos por **TIPO de equipo** (igual que el
  Conteo: payloaders, jumbos, tractores, cisternas…). Cada tipo muestra cuántas están
  **UBICADAS del total** (ej. **📍 22/25 · faltan 3**) y arriba el total ubicadas/total del
  sistema, para saber cuántas **faltan por ubicar**.
  Usa **"Mostrar todas" / "Ocultar todas"**, o toca un tipo para ver sus máquinas y
  elegir una por una.
- **👆 Click para ver o ubicar (dentro de cada tipo):** toca una máquina **UBICADA** (su nombre /
  **🗺️ Ver en el mapa**) y el mapa se **enfoca solo en ella** (usa **"← Ver todas las ubicaciones"**
  para volver); la casilla **✅/⬜** de la izquierda sigue sirviendo para mostrar/ocultar su pin.
  En **"⛔ Faltan por ubicar"**, tócala y —si eres **administrador**— el mapa entra en **modo ubicar**:
  toca el punto donde está y queda ubicada al instante. Si no eres admin, avisa que solo un
  administrador puede ubicarlas.
- **📍 Ubicar manualmente (solo administradores):** en el panel **"Ubicar manualmente (admin)"**
  eliges una máquina (las que faltan por ubicar salen primero; cada una muestra su **placa/serial**
  y su **empresa** para no confundirlas) y **tocas el mapa** en el punto donde está; queda ubicada
  al instante. Al elegirla, el panel muestra la **placa/serial** y la **empresa** de la máquina.
  **Solo los administradores** pueden reubicar máquinas y eliminar ubicaciones del mapa.
- **📄 Máquinas por sector (Este / Oeste) (reporte PDF):** agrupa las máquinas **ubicadas** por
  su **sector geográfico** (macro **🟢 Este / 🟠 Oeste** y su **sub-sector**, según el GPS de la
  máquina), con su **placa/serial**, el **edificio/referencia** que puso el inspector al ubicarla,
  el **inspector** asignado y la **empresa**. Las que **no están en el mapa** salen aparte como
  **"⛔ SIN UBICACIÓN (faltan por ubicar)"** con su placa/serial.
- **🔎 Buscador del mapa:** la lupa de búsqueda está **limitada a La Guaira** — solo encuentra
  calles, sectores y lugares de la franja costera de La Guaira; lo de otros estados no aparece.
- **🕵️ Monitoreo (solo administradores):** el panel **"Monitoreo · quién ubica"** (colapsable,
  igual que Sectores) muestra **quién colocó** cada ubicación, con su **fecha y hora**. Toca una
  fila para ver esa máquina en el mapa. Sirve para **vigilar quién está haciendo las ubicaciones**.
  *Nota:* solo registra el nombre a partir de ahora; las ubicaciones anteriores salen sin autor.

### 4.12. Reportes
Genera documentos **PDF** para imprimir o compartir, eligiendo el **rango de fechas** y la
**empresa**. Al generarlos se abre una **ventana con la vista previa** y los botones
**🖨️ Imprimir** y **Cancelar**.

#### 🚜 Reporte de equipos (14-sep-2026, reemplazó a ⛽ Combustible)

En la pestaña **🚜 Equipos** sale el **listado de equipos** del catálogo (todos menos los
retirados) con su **tabulador**. Eliges:

- **Jornada** — **6, 12 o 24 horas**, la coloca el usuario y aplica a todo el reporte
  (6 h = media jornada, 12 h = 1 jornada, 24 h = 2 jornadas).
- **Columnas** a mostrar/ocultar **con check** — **Marca, Modelo, Placa, Serial, Jornada, Precio y Monto**
  (el *nombre del equipo* va siempre). Así imprimes el reporte **solo con lo que quieres**; si ocultas
  el **Monto**, también se quitan los totales en dinero.
- **Vista** — **🏢 Agrupar por empresa** o **📋 Listado general** (todos los equipos juntos, sin empresa).
- **Empresas** — marca una, varias o todas.

El **precio/hora** se busca en este orden: (1) el **último monto de Control** (precio congelado más
reciente de sus jornadas), (2) el **precio del catálogo** de la máquina, (3) el **tabulador por
empresa** de su modelo, (4) el **tabulador general** de su modelo — así casi ninguna queda sin
precio; ese valor **÷ 12 = precio por hora**; el **monto = precio/hora × las horas de la jornada**
(6, 12 o 24). Si un equipo aún no tiene precio en ninguna de esas fuentes sale con **«—»** y se
cuenta en el aviso **«⚠️ Sin precio»**. Trae **total por empresa** y **total general**, y se descarga
en **PDF** (con **tarjetas de resumen arriba**: total de equipos, jornada, monto total y, si aplica,
«⚠️ Sin precio: N»).

- **Oxicorte** — check **«🔥 Incluir equipos de oxicorte»**: desmárcalo para que el reporte salga
  **sin** los equipos de oxicorte.

#### 🔎 Total por equipo — buscar UNA máquina (31-ago-2026)

Dentro de **🔧 Jornada**: genera el informe y, en la vista previa, **debajo del botón de descargar**,
hay un bloque **«🔎 Total por equipo»**.

Escribes el **nombre, la placa, el serial, el identificador, la empresa o el encargado** y salen las
máquinas que coinciden. Tocas las que quieras y arriba te da:

**equipos · jornadas · total de horas · total en dinero**, más el desglose ☀️ día / 🌙 noche.

Si no marcas ninguna, suma **toda la flota** del informe. Cada máquina se puede tocar para ver su
detalle **día por día**, y el botón **⬇️ PDF por equipo** imprime exactamente eso.

**Qué días suma:** dos modos — **📅 Todo el rango** (el mismo del informe) o **📆 Días sueltos**, con
una pastilla por cada día que tenga horas para marcar los que quieras (el martes y el jueves
solamente, por ejemplo). Si no marcas ninguno **te lo dice**, en vez de mostrarte un cero que parece
un resultado.

> ⚠️ **Esto NO cambia ni un número del informe.** Es la **misma cuenta** vista por equipo: buscar o
> marcar máquinas no recalcula nada ni saca máquinas del informe de arriba. Está fijado con prueba
> automática.

Tres cosas que conviene saber:

1. **El monto se suma día por día.** Si a una máquina le cambiaron el precio a mitad de semana, cada
   jornada vale lo que valía **ese** día — no el último.
2. **Si alguna jornada no tenía precio**, la máquina lo avisa (*«el monto está incompleto»*) en vez de
   mostrar un total que parece completo.
3. **No muestra abonos ni saldo por pagar.** Esos son de la **empresa**, no de la máquina: ponerlos al
   lado de las horas de un equipo daría una cifra de cobro inventada.

Con **🕒 Solo horas** en *Contenido del PDF*, el bloque también esconde el dinero.

Las máquinas **🔴 averiadas, 🟡 paradas o ⏳ esperando instrucciones** también salen, con **0 horas**,
**$0** y su motivo — para que buscarlas dé un resultado y no parezca que no existen. No suman a los
totales ni cuentan como equipo que trabajó.

> **Resumen del corte (arriba del Informe por jornada):** en la parte superior del PDF salen
> cuatro recuadros con el **Total de horas por corte**, el **Total $**, el **Total abonado**
> (lo ya pagado en el rango) y el **TOTAL PENDIENTE** (*total $ − abonado*). El detalle por
> empresa/máquina y el total general siguen igual, más abajo.

> **Switch 📋 Completo / 🕒 Solo horas / 📊 % Clasificación (Informe por jornada):** antes de generar
> —y también en la vista previa, junto a *Descargar PDF*— eliges el **contenido** del PDF. **Completo**
> es el reporte de siempre (precio/hora, totales `$`, abonos, saldos y fletes). **Solo horas** imprime
> **todos los datos** (empresas, máquinas, días, horas día/noche/total, y las 🔴 averiadas / 🟡 paradas /
> ⏳ esperando con su motivo) **pero sin ningún precio ni monto** — para entregar las horas sin
> mostrar dinero. El archivo sale marcado *"- solo horas"*.

> **📊 % por clasificación (12-sep-2026):** el tercer botón del switch, **📊 % Clasificación**, genera un
> PDF cortito con **solo** la distribución por clasificación en **base 100 %**: las clasificaciones que
> **tienen horas**, con sus horas, su monto y el **%** que representa cada una sobre el total a pagar del
> corte (la fila final suma 100 %). Además, en el reporte **📋 Completo** la tabla *"Total por
> clasificación"* ahora trae una columna **"%"** con lo que representa cada clasificación. El archivo
> sale marcado *"- % por clasificacion"*.

> **🧑‍🔧 SACAR LOS REPORTES POR ENCARGADO (21-ago-2026).** Tres reportes que salían solo por
> empresa ahora se pueden partir por **responsable de la máquina**:
>
> | Reporte | Dónde está el selector |
> |---|---|
> | **Informe por jornada** | Reportes → pestaña **🛠️ Jornada** → *"Agrupar por"*, encima de la lista de empresas |
> | **Reporte del día** | Inspecciones → modal de empresas → *"Agrupar por"* |
> | **Horas de horómetro** | Inspecciones → modal de empresas → *"Agrupar por"* |
>
> Por defecto **siguen saliendo por empresa**, exactamente igual que siempre.

> **⚠️ Agrupar NO es filtrar.** **Filtrar** (los checks de empresa o de encargado) deja máquinas
> **fuera** del reporte. **Agrupar** no saca ninguna: son las mismas máquinas, partidas distinto.
> Se combinan sin problema — puedes filtrar dos empresas *y* agrupar por encargado.
>
> Y en el Informe por jornada, **la plata sigue saliendo por empresa**: fletes, abonos,
> *"TOTAL POR PAGAR"*, *"SALDO POR PAGAR"* y la tabla *"Totales por empresa"* **no cambian**.
> Un flete se le cobra a la empresa, no a la persona que cuida la máquina — y un mismo encargado
> puede tener máquinas de dos empresas distintas.

> **🔎 Filtrar el Informe por jornada por clasificación y por máquina (22/09/2026).** En Reportes →
> **🛠️ Jornada**, debajo de la lista de empresas, hay dos filtros nuevos:
> - **Clasificación (marca una o varias):** las clasificaciones del catálogo, con cuántos equipos
>   tiene cada una. Solo se ofrecen las de las empresas marcadas.
> - **Máquina en específico:** toca para desplegar, escribe código, placa o serial y marca las que
>   quieras (una o varias). Se eligen **por equipo**, no por nombre: si hay tres RETROEXCAVADORA,
>   marcar una no arrastra a las otras dos. Las marcadas se ven siempre arriba, aunque el buscador
>   no las traiga.
> - Se **cruzan** entre sí y con las empresas: una clasificación y una máquina a la vez dan la
>   máquina solo si es de esa clasificación. Vacío = todas. Al cambiar de empresa, lo marcado que
>   quedó fuera se suelta solo.
> - **Esto SÍ saca máquinas y cambia los totales** (no es como "Agrupar por"). Por eso el papel sale
>   con el subtítulo **"FILTRADO POR EQUIPO · …"** y el nombre del archivo lo dice, y **no lleva
>   fletes ni abonos**: son de la empresa entera, y un "saldo por pagar" en un papel de dos máquinas
>   sería un saldo que nadie debe. Las averiadas, paradas y en espera también se filtran igual.

> **👤 Cómo se juntan los nombres del encargado.** El campo se escribe a mano en el Catálogo, así
> que `juan perez`, `Juan Pérez` y `JUAN PEREZ ` son la misma persona y salen en **un solo grupo**:
> no importan mayúsculas, tildes ni espacios de más. La **Ñ sí se respeta** (PEÑA y PENA son
> apellidos distintos). El **título del grupo es la grafía más usada**.
>
> Lo que **no** se puede adivinar son las abreviaturas: `C. NUÑEZ` y `CARLOS NUÑEZ` salen como
> **dos** encargados. Eso se arregla escribiéndolo igual en el Catálogo, no en el reporte.
> Las máquinas sin encargado van todas juntas al final, bajo **"SIN ENCARGADO"**.

> **🐞 Arreglado 21-ago-2026 junto con lo anterior.** El **Check de máquinas** juntaba los
> encargados **ignorando las tildes de forma distinta** a como lo hacían Control de Maquinaria,
> Inspecciones y el reporte de inspectores: `JOSÉ PÉREZ` salía como **dos** personas en una
> pantalla y como **una** en las otras, y dos reportes del mismo día no cuadraban. Ahora los
> cuatro cuentan igual.

> **🔴 Averiadas · 🟡 Paradas · ⏳ Esperando instrucciones (Informe por jornada, 19-ago-2026):**
> debajo de las máquinas que **trabajaron**, cada empresa trae hasta **tres renglones separados**
> con las que **no trabajaron** — en **0 horas** y **sin sumar** a horas ni a $. Antes iban todas
> englobadas en un solo renglón rojo *"PARADAS/AVERIADAS"* y el bloque de espera no existía.
> Ahora se separan como corresponde:
>
> - **🔴 AVERIADAS** — tiene una **avería REAL** pendiente (el repuesto o la falla que reportó
>   el mecánico).
> - **🟡 PARADAS** — está parada **sin avería**: solo el marcador *"MÁQUINA PARADA"* del teléfono
>   (sin operador, sin gasoil, lluvia…).
> - **⏳ ESPERANDO INSTRUCCIONES** — las que están **en espera** en el catálogo (`en_espera`),
>   igual que el renglón del **Reporte del día por empresa**.
>
> El encabezado de cada empresa muestra **los tres números por separado**.
>
> **☀️ Día y 🌙 Noche en esos renglones:** las columnas de horas dicen **qué pasó en cada turno**:
> sale **🔴 AVERÍA** o **🟡 PARADA** con su **motivo** en la columna del turno donde se marcó
> (**día 7am–7pm**, **noche** el resto) y **"—"** en el turno que quedó limpio. Así se ve de una si
> la máquina **se averió de día y se paró de noche**, o si fue en los dos turnos.
>
> *Ojo con las reglas que no cambian:* si una máquina tiene **los dos renglones a la vez**
> (parada + avería, como los guarda el teléfono), **manda la avería** y sale **una sola vez** —
> ninguna máquina aparece en dos bloques. Las del inspector **SOS LA GUAIRA** siguen sin salir
> como averiadas ni paradas, y la que **trabajó** va donde trabajó aunque esté en espera. Quién
> entra al informe y los totales de horas/$ **no cambiaron**: solo cómo se agrupa y se muestra.

**👷 Reporte de INSPECTORES (jornadas de inspección):** dentro de Reportes, elige el tipo
**"👷 Inspectores"**. Muestra, agrupado **por inspector**, sus máquinas asignadas con estado
(en curso/parada/finalizada/por iniciar), horas de día/noche/total, desglose por sector y las
ubicaciones cuando una máquina cambió de sitio. La jornada de día la firma un inspector y la
de noche otro; al final de cada uno va su línea de firma.

> **🟡 Horas paradas (15-ago-2026):** el reporte trae una columna **"Horas parada"** por máquina
> y su desglose por sector, para ver cuánto estuvo detenida cada una. **No lleva el total
> agregado de paradas** arriba (ni el reporte del jefe ni el recibo del teléfono): el dato se
> consulta máquina por máquina.
> Ojo con la diferencia: las **horas trabajadas** de una máquina que trabajó y *después* paró
> **sí cuentan** en el total de la jornada; las **horas paradas** van aparte y **no** suman a la
> jornada (jornada = horas activas).
1. Elige el **Día**.
2. Elige el **Turno**: **☀️ Día**, **🌙 Noche** o **☀️🌙 Ambos**.
3. Debajo aparece **"Inspectores (marca uno o varios)"**: una lista de **checkboxes** con los
   inspectores que tienen jornadas ese día/turno/empresa (se recalcula sola al cambiar la fecha,
   el turno o las empresas marcadas arriba). Hay un checkbox **"👷 Todos"** para marcar/desmarcar
   todos de un tirón (misma mecánica visual que el filtro de empresas), y uno por cada inspector.
   Si la lista sale vacía, avisa *"Sin jornadas de inspección para esta fecha/turno/empresa"*.
4. El PDF generado incluye **únicamente** a los inspectores marcados; si no marcas ninguno
   (queda en "Todos"), salen **todos**.
5. En el PDF, la sección **"🗺️ Máquinas que cambiaron de ubicación"** es una **tabla** (ya no una
   lista) con las columnas: **Máquina/Equipo**, **Ubicación anterior** (sector, referencia y
   coordenadas de origen), **Ubicación nueva** (sector, referencia y coordenadas de destino) y
   **Hora/Fecha** (horario de Caracas) del cambio. Si una máquina cambió de sitio **varias veces**
   en el día, sale **una fila por cada transición** consecutiva.

#### 📍 Histórico de ubicaciones por máquina (22/09/2026)
Nueva pestaña **📍 Ubicaciones** en Reportes: un PDF con **dónde trabajó cada máquina**, en el
**rango de fechas** que elijas, con las horas, el estado, el inspector, marca, modelo, placa y
empresa.

**Son DOS papeles, se elige arriba con "¿Qué PDF quieres?":**
- **📄 Resumido (por sector Este / Oeste)** — el que sale por defecto. **Una línea por máquina**,
  agrupadas en **🟢 SECTOR ESTE** y **🟠 SECTOR OESTE** y, dentro, por área (Macuto, Caraballeda,
  Catia La Mar…), igual que el reporte **"Máquinas por sector"** del Mapa. Cada máquina sale **una
  sola vez, en el sitio donde terminó el rango**, con sus días con registro y sus horas totales; si
  se movió, la celda dice "estuvo en N sitios". Es el que se lee de un vistazo.
- **📆 Día por día (detallado)** — el parte completo: una fila por máquina **y día**. Con toda la
  flota en una semana son cientos de renglones.

**De dónde sale cada columna** (no hay una tabla de "ubicación por día": se reconstruye):
- **Sector (GPS):** el último punto que el inspector guardó con **"Guardar ubicación"** en
  Inspecciones, traducido al sector del mapa (Este · Camurí Chico, Oeste · Aeropuerto…). Si ese día
  nadie lo guardó, vale la del **siguiente día en que sí se guardó** y la celda dice **"registrada el
  DD/MM"** (corrección del 22/09: la siguiente, no la anterior). Solo si no hay ninguna después vale
  la **última anterior** ("desde el DD/MM"); sin ningún punto en el historial, la **ubicación
  actual** del catálogo ("ubicación actual"); y sin GPS en ninguna parte, el **edificio/obra** que
  eligió el inspector ("según edificio/obra"). **"Sin ubicación"** queda solo para la máquina sin
  GPS y sin edificio, y el resumen cuenta cuántas.
- **Cardinal (Este / Oeste) — nuevo el 22/09/2026:** el punto cardinal del litoral al que
  pertenece la máquina. Sale, en este orden: del **GPS del día** (el sector ya viene como "Este ·
  Macuto" u "Oeste · Aeropuerto"); si no hay GPS, del **área que nombra el edificio/obra**
  ("… - CATIA LA MAR" es Oeste, "PATIO - CAMURI CHICO" es Este); si la obra no nombra su área,
  del **cardinal que tienen ahí las demás máquinas** con GPS en esa misma obra; y de último, de la
  columna **Sector de la ficha** del Catálogo, pero solo si dice Este u Oeste (hay fichas con "CDF"
  o "Escuela Naval" escritas ahí, y eso no es un cardinal). Y si nada de eso resuelve, la máquina se
  **reparte entre las áreas que ya salen en el informe** (pedido del 22/09: "no me puede quedar nada
  sin punto cardinal" y "distribúyelas entre cualquiera de las ubicaciones"). Así ninguna queda
  suelta ni en un grupo aparte. El reparto es estable: la misma máquina cae siempre en la misma
  área, aunque reimprimas. Si quieres que salga en su sitio REAL, ponle el edificio en el Catálogo o
  guárdale la ubicación desde Inspecciones.
- **Alcance del informe (corto desde el 22/09):** solo el rango y cuántas máquinas hay al **ESTE**
  y al **OESTE** con sus áreas ("ESTE: 61 máquina(s) · Camurí Chico, Caraballeda…"). Ya **no repite
  los filtros** que elegiste (empresa, clasificación, máquinas) ni las columnas que ocultaste, ni
  las leyendas de las celdas: eso lo sabes tú, que lo marcaste, y está explicado aquí.
- **Edificio / obra:** el que el inspector eligió de la lista, **vigente ese día** según la bitácora.
  Existe desde el 06/08/2026 (con un hueco la semana del 10 al 16 de agosto). Una máquina sin
  cambios en la bitácora sale con el edificio de hoy, marcado con **\***. Y si no tiene ninguno,
  **se le reparte uno de los que ya salen en el informe**, del área que le tocó, para que ninguna
  celda de ubicación quede en blanco (pedido del 22/09).
- **Ninguna celda de ubicación vacía:** desde el 22/09 no existen "Sin ubicación" ni la raya en
  Edificio. La máquina sin GPS y sin obra recibe sector, área y edificio repartidos entre los del
  informe, siempre los mismos para esa máquina. **Ojo: eso la muestra en un sitio donde puede no
  estar.** Para que salga donde de verdad trabaja, ponle el edificio en el Catálogo o pídele al
  inspector que le guarde la ubicación.
- **Inspector y Estado:** del check-in **"Revisé la máquina"** de ese día (Trabajando / Parada / No
  estaba). Si no hubo check-in, el inspector de la ronda y "Trabajó (sin check-in)".
- **Horas:** las de la ronda (día, noche y total, igual que el Informe por jornada).

**Filtros:** empresas, clasificación y máquina en específico (los mismos de Jornada), además del
rango de fechas. Sale **una fila por máquina y día** solo cuando hubo ronda, check-in o punto GPS.

**Pastillas "¿Qué se oculta en el PDF?":** Marca, Modelo, Serial / Placa, Empresa, Sector, Edificio,
Inspector, Estado, Horas y Alcance. **Ocultar columnas nunca saca filas.** El nombre del archivo y el
cuadro de alcance dicen qué se ocultó y qué se filtró.

> ⚠️ El histórico es tan bueno como lo que los inspectores guardan. En agosto se guardaban ~1.200
> puntos por semana; en septiembre bajó a unas decenas. Si un día sale "desde el DD/MM" en muchas
> máquinas, es que ese día nadie tocó "Guardar ubicación".

#### ⚙️ Horómetro de trabajo (modo sombra, 23/09/2026)
Se está preparando el **pago por horómetro de trabajo** (lectura final menos lectura inicial de
cada turno) como alternativa a las horas de jornada. Hoy está en **modo sombra**: **se registra y
se ve, pero no paga nada.** Todas las máquinas siguen cobrando por jornada exactamente como
siempre, y así seguirán hasta que se decida encender el modo máquina por máquina.

**Qué hace ya:**
- El teléfono del inspector y el QR del operador guardan la lectura del horómetro **también** en
  una tabla nueva, aparte de la jornada, al iniciar y al cerrar. Si eso falla, la jornada se guarda
  igual: nunca bloquea ni retrasa el cierre.
- La base marca cada lectura como válida o inválida (final menor que inicial, retroceso respecto a
  la última válida, salto mayor a 24 horas). **Marca, no rechaza**: el inspector no ve ningún
  error nuevo.
- **Control de Maquinaria** muestra, debajo de las horas de cada día, `⚙️ N h` con lo que dice el
  horómetro de trabajo, en rojo con ⚠️ si es inválida. Solo aparece cuando la semana tiene alguna
  lectura; sin lecturas, la pantalla es la de siempre. Solo se muestra, no se edita todavía.
- **Reportes → ⚙️ Horómetro:** PDF «Horómetro vs jornada» por máquina y día: marca, modelo, serial/placa, horas de jornada,
  horas de horómetro, diferencia y estado (cuadra, horómetro mayor, jornada mayor, sin lectura,
  inválida), con una lista de **máquinas listas para encender** (5 días seguidos cuadrando o con
  menos de 3 horas de diferencia). Desde el 27/09/2026 la columna Estado ya **no dice «Inválida»
  a secas: dice la razón real** que anotó la base — «Salto mayor a 24 h», «Menor que la última
  lectura válida», «Final menor que inicial» — y una lectura incompleta dice **qué le falta**
  («Incompleta: falta el final», el caso típico de un número borrado) en vez del genérico «Sin
  lectura». Mismos filtros de empresa, clasificación y máquina que Jornada.

  > **⚠️ «El reporte no toma el rango» — corregido el 02/10/2026.** El reporte **sí** filtraba por
  > las fechas; lo que pasaba es que **solo armaba filas para los días con jornada registrada**. Una
  > lectura de horómetro de un día **sin jornada** en el sistema —por ejemplo, la que Control carga o
  > corrige para un día pasado, que se permite a propósito— **no generaba fila y desaparecía del
  > papel**, y el propio papel lo decía: «una fila por máquina y día con ronda». Por eso parecía que
  > el rango «no traía información».
  > - Ahora esas lecturas **salen con estado «Sin jornada»**: con sus números de **Inicio** y **Fin**
  >   y sus **horas de horómetro**, la celda de jornada en **«—»** (no un 0 que parezca una jornada de
  >   cero horas) y **sin diferencia**, porque no hay contra qué cuadrar. Si además la lectura es
  >   inválida o incompleta, el estado dice las dos cosas («Sin jornada · final menor que inicial»).
  > - **No cuentan para «lista para encender»** ni como «cuadra»: un día sin jornada sigue siendo un
  >   hueco en la racha, igual que antes.
  > - El resumen trae la caja **«sin jornada»** (solo cuando hay alguna) y «días con ronda» ya no las
  >   incluye. Respetan **los mismos filtros** de empresa y equipos que las demás filas.
  > - Con la pastilla **🚫 Horas de jornada** encendida, el papel sigue sin nombrar la jornada por
  >   ninguna parte (ni esa caja ni ese estado).

  > **✏️ El inspector puede corregir el horómetro y fotos que él cargó (02/10/2026, ampliado 22/10/2026).** En la
  > tarjeta de su máquina hay un bloque **«⚙️ Horómetros que cargaste (hoy y ayer)»** con las
  > lecturas de esos dos días (☀️/🌙, inicial y final con indicador 📷 si tiene foto) y un botón **«✏️ Corregir»** por día. Abre
  > el mismo editor de Control, pero en **modo inspector**:
  > - Solo **sus máquinas** (las de su tarjeta), solo **hoy y ayer**, y el **motivo es obligatorio**.
  > - **Fotos inicial y final**: además de corregir los números, puede tomar una nueva foto con la cámara (📷) o subirla desde la galería (🖼️) tanto para el horómetro inicial como para el final si se equivocó al colocarla. Si ya tiene foto, puede tocarla para verla en pantalla completa o usar el botón **✕ Quitar** para removerla.
  > - No tiene el interruptor de **reinicio** (eso es de Control) y **no toca las horas de la
  >   jornada** ni el horómetro de mantenimiento: cambia únicamente la lectura de ese día.
  > - **Lo que Control ya corrigió no se puede tocar**: el editor lo avisa con 🔒 y la base también
  >   lo impide («lo manual manda»).
  > - En el reporte ⚙️ Horómetro la lectura sale marcada **«✎ corregido por el inspector»** con su
  >   motivo, distinto de **«✎ corregido desde Control»**. Todo queda en Auditoría.
  > - **También con la jornada ya finalizada (28/10/2026).** Antes el bloque desaparecía al
  >   finalizar la jornada; ahora sigue saliendo en la tarjeta de la jornada **finalizada** (y
  >   antes de iniciar la siguiente), con el mismo plazo de **hoy y ayer**. No sale con la jornada
  >   **abierta** (al finalizar se guarda el inicial de la pantalla y pisaría la corrección).

  > **🕐 El inspector puede corregir la hora de inicio y de fin de una jornada ya finalizada
  > (28/10/2026).** En la misma zona, con la jornada finalizada, sale el bloque **«🕐 Jornadas que
  > finalizaste (hoy y ayer)»**: cada jornada con su turno (☀️/🌙), su hora de inicio–fin y sus horas,
  > y el botón **«🕐 Corregir hora de inicio / fin»**. Abre una ventana con las dos horas (HH:MM,
  > 24 h, hora de Caracas, como la hora de fin declarada), el **motivo obligatorio** y **Guardar**.
  > - Solo las jornadas que **él mismo finalizó**, de **sus máquinas** en ese turno, de **hoy y
  >   ayer** (el mismo plazo del horómetro).
  > - Las horas van **dentro del turno** (día 7:00 → 19:00; noche 19:00 → 7:00 del día siguiente),
  >   el inicio antes del fin, **nunca en el futuro**, **máximo 12 h** y **sin pisar** otros tramos
  >   del turno (paradas, otro cierre). La ventana muestra antes de guardar cuántas horas quedan y
  >   cuánto cambia el turno.
  > - Al guardar se **corrige el mismo tramo** (no se crea otro ni se borra nada) y las horas del
  >   turno en Control se mueven **solo por la diferencia** (nunca por debajo de 0 ni por encima de
  >   12). En el tramo queda la traza «Corregido por inspector el DD/MM HH:MM: antes HH:MM–HH:MM
  >   (X h) · motivo: …», y el evento queda en Auditoría. Si las horas de Control no se pudieran
  >   ajustar, la corrección se deshace y se avisa en pantalla.
  > - **Lo que Control ya corrigió no se toca**: si Control ajustó ese turno (o lo anuló por «NO
  >   TRABAJÓ»), en lugar del botón sale **«🔒 Corregido por Control: pídeselo a Control»**.
  > - Con la jornada **abierta** en ese turno no deja corregir el tramo ya finalizado: primero hay
  >   que finalizarla. (La hora de **inicio** de la jornada abierta sí se corrige: ver abajo.)

  > **🕐 Corregir la hora de inicio con la jornada todavía ABIERTA (28/10/2026).** Si el inspector
  > se equivocó al tocar **▶️ Iniciar** (puso 9:00 y la máquina arrancó a las 7:30, o al revés), no
  > tiene que finalizar ni esperar: en la tarjeta verde **«🟢 Jornada en curso · desde HH:MM»** sale
  > el botón **«🕐 Corregir hora de inicio»**. Abre una ventana con la hora real de inicio (HH:MM,
  > 24 h, hora de Caracas), el **motivo obligatorio** y **Guardar**.
  > - Solo en **sus máquinas** en ese turno (la misma regla de la corrección de la jornada
  >   finalizada; el coordinador también), con la jornada **abierta**, de **hoy** o la noche de
  >   **ayer** que sigue en curso.
  > - La hora va **dentro del turno de esa jornada** (día 7:00 → 19:00; noche 19:00 → 7:00 del día
  >   siguiente), **nunca en el futuro** y **distinta** de la que ya tiene. Se guarda la hora tal
  >   cual se escribe, **igual que al iniciar** (desde el 02/10 el inicio no se ancla a las 7:00/7:00pm).
  > - **No pisa nada**: no puede quedar antes del fin de otro tramo del mismo turno (la jornada
  >   anterior, o lo trabajado antes de una parada), y no puede **cruzar una parada o avería**
  >   marcada entre la hora vieja y la nueva (hacia atrás, ninguna; hacia adelante, ninguna
  >   pendiente). En esos casos lo dice en pantalla y hay que pedírselo a Control.
  > - Al guardar **solo cambia la hora de inicio** de la jornada abierta: no se tocan las horas ya
  >   cerradas del turno, ni los tramos, ni las paradas, ni la hora en que se tocó «Iniciar» (la que
  >   sale como «marcó HH:MM» y decide si una parada quedó reactivada). Antes de guardar vuelve a
  >   leer la jornada: si mientras tanto la finalizaron, marcaron parada o alguien cambió el inicio,
  >   **no guarda** y avisa. En la jornada queda la traza «Inicio de jornada corregido por inspector
  >   el DD/MM HH:MM: HH:MM → HH:MM · motivo: …» (se agrega a sus notas, no las borra) y el evento
  >   queda en Auditoría.
  > - Desde ese momento el **tiempo en curso**, el **acumulado del turno** y el **🏁 FINALIZAR**
  >   cuentan desde la hora corregida.

#### ⛏️ Frentes de trabajo de la maquinaria — pestaña de Reportes (02/10/2026)

Pedido del cliente: «una cosa son las ubicaciones y otra los frentes». La **ubicación/edificio** la
marca el inspector al revisar la máquina y sale en 📍 Ubicaciones. El **frente** es **dónde trabaja
cada equipo cada día**, y lo asigna la oficina.

> **⛏️ Una máquina = UN frente por día (19/10/2026, a pedido: «las máquinas no pueden tener más
> de un frente»).** En esta pestaña el selector de frente es de **uno solo** (elegir otro desmarca
> el anterior) y **asignar REEMPLAZA**: ponerle un frente a una máquina le quita el que tuviera ese
> día. Si un día viejo quedó con varios (herencia del multi-frente de camiones), en la pantalla, el
> PDF, el historial y la planilla del inspector manda **el más reciente**. ⚠️ Esto es **solo para
> la maquinaria**: los **camiones de Viajes siguen pudiendo tener varios frentes** el mismo día
> (regla del 30/09, pedida aparte).

> **⛏️ EL FRENTE SE QUEDA HASTA QUE LO REASIGNES (19/10/2026, mismo día, a pedido: «como lo que se
> hace con los inspectores: se asigna una maquinaria y se queda ahí hasta que se reasigna»).** La
> asignación de maquinaria ya **no es de cada día**: asignas la máquina a un frente **una vez** y
> **ahí se queda** — hoy, mañana y los días que vengan — hasta que la **reasignes** a otro frente o
> la **quites** con la ✕. La pantalla dice **«Así están los frentes al [fecha]»** y cada máquina
> sale con **desde cuándo** está en su frente. Cambias la fecha y ves **cómo estaban los frentes
> ese día** (el pasado no cambia: reasignar hoy rige de hoy en adelante). La ✕ deja a la máquina
> **sin frente desde la fecha elegida**, sin tocar los días anteriores. El PDF dice **«Frentes
> vigentes al [fecha]»**, y la planilla del inspector usa ese mismo frente vigente. ⚠️ Solo
> maquinaria: en **Viajes** la asignación **sigue siendo diaria**, porque cada viaje congela el
> frente de su jornada y así se paga.

> **🔧 El estado de la hoja es el VIVO del Catálogo (18/10/2026):** antes el «Estado» de esta
> hoja salía solo de la ficha de la máquina, y la **avería que marca el inspector no toca la
> ficha** — una máquina averiada decía «Operativa» (reporte real con la 79669). Ahora se clasifica
> con el **mismo clasificador del Catálogo y el Inicio**: Averiada y Parada (vigentes, respetando
> la reactivación por jornada nueva), En espera, Retirada, Transferida a otros, Inactiva u
> Operativa. La hoja de frentes dice lo mismo que los cubos del Catálogo.

**Dónde:** Reportes → pestaña **«⛏️ Frentes»**. Funciona **igual que el apartado de Viajes de
camiones**, con **todas las máquinas** del catálogo y hablando de «equipos» — pero es **independiente
de viajes** («sin viajes, solo para el reporte de los frentes asignados»): tiene **su propia lista de
frentes y sus propias asignaciones**, en tablas aparte.
- **Crear frentes** (y desactivarlos, editarlos o borrarlos, como en viajes). Esta lista **no es** la
  de viajes: lo que crees aquí no aparece allá, ni al revés.
- **Asignar el frente del día**: eliges la fecha, uno o varios frentes, buscas los equipos (código,
  placa, serial, empresa, marca) y marcas uno, varios o toda una empresa. Abajo, lo asignado con su
  ✕.
- **📄 PDF del día** — la hoja de asignación, **igual de modificable que la de viajes**: los mismos
  checks (numeración, placa/serial, empresa, marca y modelo, conteo por frente, totales, incluir los
  frentes sin equipos), los mismos logos, y lo que apagues no deja rastro.
- **🕘 Historial** de los últimos 45 días; tocas un día y lo abres.

**No choca con viajes.** Son tablas distintas: asignar un frente aquí **no toca ningún viaje** ni la
asignación que ese camión tenga en Viajes, y en Reportes **no** aplica la regla de «los viajes toman el
frente solos» (eso es de viajes). Es **solo para la hoja/reporte de los frentes asignados**, más nada.

**Quién puede.** **Verlo y sacar la hoja del día**: cualquiera que vea Reportes. **Asignar, crear y
quitar frentes**: hace falta el permiso **«Frentes de maquinaria (asignar)»**, que **nace cerrado** —
los administradores lo tienen; a los demás se les da en **Usuarios**. (Reportes está abierto para casi
todos los roles y por eso no sirve de candado.)

#### 💰 Reporte consolidado de pagos — pestaña de Reportes (19/10/2026)

Pedido del cliente: «ver horómetros, pagos por viajes, pagos por pesos y jornada en un reporte
**sumamente versátil**, con su **resumen ejecutivo**, para el jefe».

- **Dónde:** Reportes → pestaña **«💰 Consolidado»** — **solo con el permiso de Control de pagos**
  (nace cerrado: son montos de facturación; Reportes está abierto a casi todos y no sirve de
  candado).
- **No inventa nada:** cada monto sale de su propio control — **jornadas** con la receta exacta de
  Control de pagos (precio congelado de la semana → precio de cada día por historial → precio
  actual; horas cobrables solo si trabajó un turno; monto = precio × horas/12), **horómetros** con
  el cálculo del módulo (cierres incluidos: lo cerrado sale de la foto), **viajes** con sus tarifas
  y tipos congelados, y **peso** con sus tarifas por tonelada.
- **Cada fuente tiene tres posiciones:** SUMA · SE MUESTRA SIN SUMAR (sale en gris, de referencia)
  · OCULTA (ni sale ni suma, sin dejar rastro). Subtotal por fuente, total por máquina y **TOTAL
  GENERAL**. **Agrupar** por empresa (con subtotales), por máquina o global. **Quitar máquinas**
  con el selector — eso sí cambia el total y el papel sale **FILTRADO**.
- **El resumen ejecutivo** (todo con su interruptor, tarjetas ocultables una a una): total
  general, tarjetas por fuente con su **% del total**, máquinas y empresas, **📅 promedio por
  día**, **📊 comparación con el período anterior** (variación % total y por fuente), **🏢 cuánto
  se le paga a cada empresa** (de mayor a menor), **🏆 las 5 máquinas más costosas** y **⚠️ las que
  cobran por dos fuentes a la vez** (jornada+horómetro o viaje+peso: posible pago doble, a la
  vista). Y **tarjetas propias** a mano (ej. «menos anticipo: −$2.000») — solo en ese papel.
- **Solo lee:** no cambia precios, cierres ni viajes. Columnas y logos como siempre; el nombre del
  archivo dice lo cambiado.
- **🏷️⛏️ Orden alfabético, categoría y frente (20/10/2026, a pedido):** el listado va en **orden
  alfabético** (las máquinas A→Z por código, y los bloques A→Z). **Agrupar** ganó dos pastillas:
  **🏷️ Por categoría** (la clasificación del catálogo: Equipo de corte, Manejo de carga…) y
  **⛏️ Por frente de trabajo** (el frente **vigente** de Reportes → Frentes a la fecha final del
  rango — el que desde el 19/10 se queda hasta que lo reasignen; sin asignación sale en «Sin
  frente»), cada bloque con su subtotal. **🚛 Camiones sincronizados (20/10/2026, a pedido):** los
  camiones se asignan en **Viajes de camiones → ⛏️ Frentes** (asignación diaria), y ese histórico
  también alimenta este papel — el consolidado toma la **última asignación anotada** hasta la fecha
  final del rango; si una misma ficha tuviera frente en los dos módulos, manda el de Reportes →
  Frentes. Y junto al filtro de empresas está **🏷️ Solo estas
  categorías**: marca una (o varias) y todo el reporte —total, resumen y papel— sale solo de esa;
  se cruza con los filtros de empresa y de máquinas, cambia el total (FILTRADO) y el archivo dice
  cuál. **⛏️ Solo estos frentes (mismo día, a pedido):** igual pero por frente de trabajo — marca
  uno o varios (también «Sin frente», para ver lo que no está asignado) y sale solo eso; mismo
  comportamiento: se cruza con los demás filtros, FILTRADO, y el archivo dice cuál.
- **🏢 Para una sola empresa (19/10/2026, mismo día, a pedido):** pastillas con las empresas del
  rango — marca una (o varias) y el papel sale **solo de esa**: su tabla, su resumen, sus totales.
  Filtrar **sí cambia el total**, el subtítulo dice **FILTRADO** y, con una sola, el **nombre del
  archivo dice cuál** (ej. «… (solo GOLDEN TOUCH)»). «⬛ Todas» limpia.
- **📏 Lo que respalda cada monto (19/10/2026, mismo día):** debajo de cada cifra sale la cantidad
  que la produjo, **en la unidad de su fuente** — jornadas y horómetros en **horas**, viajes en
  **viajes con tarifa** y peso en **toneladas** — en la tabla, en los subtotales, en el TOTAL y en
  las tarjetas del resumen. Tiene su interruptor («📏 Lo que respalda cada monto»): apagado no deja
  rastro y el nombre del archivo dice «sin cantidades». Además el papel quedó partido en dos
  secciones tituladas (**📊 Resumen ejecutivo** y **📑 Detalle**), el cuadro **🏢 por empresa** ahora
  sale completo (desglose fuente por fuente, n.º de máquinas y **% del total** de cada empresa), el
  🏆 top 5 dice el % del total de cada máquina y el ⚠️ de pago doble ya no muestra solo los íconos:
  dice **cuánto cobra por cada fuente** (ej. 🕐 $1.000 + ⚙️ $500).
- **⚖️🕐 Costo por tonelada y hora promedio (21/10/2026, a pedido del jefe):** dos tarjetas nuevas
  del resumen ejecutivo.
  - **⚖️ Costo maquinaria por tonelada:** divide **lo que factura la maquinaria** entre **las toneladas que movió el acarreo**
    en el rango — el **peso de romana congelado de cada viaje**, con la **misma regla del informe
    operativo de viajes**: entran **todos** los viajes, el que no se pesó cuenta como viaje, suma
    **0 toneladas** y el papel dice cuántos quedaron así. Ejemplo del propio jefe: $25.000 de
    maquinaria entre 2.000 toneladas = **$12,50 la tonelada**. La tarjeta trae la operación completa
    redactada: cuánto facturó la maquinaria, cuántas toneladas, en cuántos viajes.
  - **Regla por máquina (aclarada el mismo día):** jornada y horómetro son **uno u otro**, nunca la
    suma — si la máquina tiene horómetro, **manda el horómetro** (es el exacto: jornada dice 12,
    horómetro dice 11,5 → vale 11,5); si no tiene, vale su jornada. Y **los camiones no son
    maquinaria**: el camión que cobra **por jornada** (no lo llevan por viaje ni por peso) es
    **jornada de acarreo** — su plata no entra al costo de maquinaria, y la tarjeta dice cuántos
    camiones fueron y cuánto sumaron.
  - **🤖 La selección es de TODO el papel (decisión del jefe, mismo día):** el **total general**,
    las tarjetas por fuente y todos los cuadros también aplican uno-u-otro — si una máquina trae
    jornada y horómetro **sumando**, se factura el horómetro y su jornada **no se suma**. El resumen
    trae el cuadro **«🤖 Mandó el horómetro»** con cada máquina y cuánto quedó descartado (este
    papel no inventa ni esconde), y la nota de arriba lo dice. Tiene su interruptor **«🤖 Horómetro
    manda sobre jornada»**: nace **prendido**, y apagarlo (volver a sumar los dos) cambia la plata,
    así que va al nombre del archivo («sumando jornada y horómetro»). Ojo: la jornada solo se
    descarta cuando el horómetro trae **plata** y está **sumando** — un horómetro sin precio o en
    referencia no deja a la máquina facturando cero.
  - **🧾 El desglose es apagable (mismo día, a pedido):** la pastilla **«🧾 El desglose de lo
    descartado»** quita del papel el cuadro «Mandó el horómetro» y la cola de «fuera del cuadro: …
    sin toneladas» del ⚖️ — **la regla sigue aplicando igual**, solo deja de imprimirse el detalle.
  - **⚖️ Frente por frente:** debajo sale un cuadro con el mismo cálculo **por frente de trabajo**
    (los frentes vinculantes): el costo se agrupa por el **frente vigente** de cada máquina y las
    toneladas por el **frente congelado** de cada viaje — los dos lados quedaron sincronizados el
    20/10. Un frente con maquinaria pero **sin toneladas no divide**: queda anotado aparte del
    cuadro, sin inventar un número.
  - **🕐 Hora promedio de maquinaria:** lo facturado por la maquinaria entre las **horas
    facturadas** (por máquina: horómetro si lo hay, si no jornada). Ejemplo del jefe: si las 280 horas costaron $25.000, la hora
    salió a **$89,29** — y no a los $100 del 100 % teórico.
  - Las dos tarjetas **nacen prendidas**, tienen su interruptor en «el resumen ejecutivo, pieza por
    pieza» y también se pueden **ocultar una a una**, como las demás tarjetas.
  - ⚠️ **Honestidad del número con filtros:** si el papel está **filtrado por frentes**, las
    toneladas se cortan por esos mismos frentes. Pero si se filtra por **empresa, categoría o
    máquinas sueltas**, el costo es solo de lo elegido y las toneladas siguen siendo las de **todo
    el rango** — la tarjeta lo advierte, para que el número no se lea como lo que no es.
- **⚖️ El peso manda en el camión (21/10/2026, a pedido):** «si tiene peso, se toma como
  prioridad el peso — eso es para la categoría de remoción de escombros, que serían los
  camiones; y hay varios de esa categoría que solo trabajarían por jornada». En la **selección
  automática** del consolidado, la prioridad por máquina quedó así: en un **camión** (la regla
  compartida de «qué es un camión»), si facturó por **romana** (peso con plata, sumando), sus
  **viajes, su jornada y su horómetro no se suman** — sería cobrar dos veces el mismo acarreo;
  el camión **sin peso** sigue igual que siempre (sus viajes, o su **jornada de acarreo**). En
  las demás máquinas sigue la regla de siempre: **horómetro sobre jornada**. El resumen trae el
  cuadro **«⚖️ Mandó el peso»** con lo que facturó cada camión y lo que quedó descartado (se
  apaga junto con el 🧾 desglose), el ⚠️ de pago doble ya no marca viaje+peso (quedó resuelto),
  el **día por día obedece la misma decisión** del rango, y apagar la selección vuelve a sumar
  todo (el archivo dice «sumando todas las fuentes»). Un peso **en referencia u oculto no
  descarta nada**: nadie factura cero en silencio.
- **⛏️ El mismo frente, escrito de varias maneras (21/10/2026, a pedido: «me salen repetidos,
  acomoda los nombres para que se junten todos… sin que se pierda la información»):** el frente
  de un viaje queda **congelado** en el viaje con el nombre que tenía ese día («RES. CORAL»), y
  el catálogo puede llamarlo de otra forma («RESIDENCIAS CORAL»). Los dos son correctos y
  ninguno se borra —el congelado es lo que vio el listero—, pero el papel los cruzaba perdonando
  solo mayúsculas y acentos: salían **dos renglones del mismo frente**, uno con las toneladas y
  otro con «$0,00 de maquinaria». Ahora el consolidado los **junta solo**:
  - Se perdona lo que no distingue un sitio: **abreviaturas** (RES. = RESIDENCIA = RESIDENCIAS,
    URB., EDIF., QTA., CJTO.), **apóstrofes** de cualquier tipo (EDUARD´S = EDUARD'S), el **&**
    («SUITES & RESORTS» = «SUITES Y RESORTS»), puntos, comas, acentos y espacios de más.
  - Se adoptan las etiquetas viejas a las que les falta algo: **«coral garden» → «RESIDENCIA
    CORAL GARDEN»** (le faltaba el tipo) y **«res. rita sol» → «RESIDENCIA RITA SOL PALACE»**
    (le faltaba el apellido) — pero **solo cuando hay un único frente posible**.
  - **Nunca junta de más.** Un frente que **existe en el catálogo** jamás se mete dentro de otro
    parecido: «RESIDENCIAS CORAL», «CORAL MAR», «CORAL PARK», «CORAL BEACH» y «CORAL GARDEN»
    siguen siendo **cinco frentes distintos**. Y un **tramo** no es un sitio: «CDT Playa
    Escondida» y «CDT Playa Escondida **al** CDF Santa Eduvigis» quedan separados.
  - El renglón sale con el **nombre más completo** del grupo (el del catálogo, no la
    abreviatura), y la pastilla del filtro **⛏️ Solo estos frentes** también sale una sola vez:
    marcarla recoge los viajes que decían el nombre viejo.
  - **No se toca ningún dato:** los viajes, sus pesos y su frente congelado quedan intactos
    —en Viajes de camiones se sigue viendo el nombre con que se registró— y **el total general
    del papel no cambia**: lo que antes salía en dos renglones ahora sale en uno.
- **📅📈 La operación día por día (21/10/2026, a pedido):** «que tenga una **tabla operativa
  diaria** con un desglose del estilo del de viajes de camiones, y **la gráfica** también». Entre
  el resumen y el detalle, el papel trae ahora una sección **📅 Operación día por día**:
  - **El gráfico** (arriba, para leerlo de un golpe): una **barra por día** con lo facturado y una
    **línea encima** con las **toneladas que movió el acarreo** ese día (si en el rango no hubo ni
    una tonelada, la línea cuenta las **máquinas que facturaron** — nunca se dibuja un cero
    inventado). Con **más de 62 días no sale** (serían barras ilegibles) y el papel lo dice.
  - **La tabla:** fecha · día de la semana · 🚜 máquinas que facturaron · **una columna por cada
    fuente** (con su respaldo en horas, viajes o toneladas, igual que el resto del papel) · TOTAL
    del día · ⚖️ toneladas del acarreo · **$/t del día**; y la fila de cierre **TOTAL / PROM.**,
    donde las máquinas son el **máximo del día más cargado** (no se suman: la misma ficha trabaja
    varios días). **Un día sin operación no sale** — un papel de un mes no arrastra filas de ceros.
  - **De dónde sale:** de los **mismos cuatro motores**, corridos con el rango de **un solo día**;
    no se consulta nada nuevo ni se inventa un reparto. Y **la decisión 🤖 horómetro-vs-jornada se
    toma una sola vez con el rango completo** y los días la obedecen: si una máquina trajo
    horómetro un solo día, su jornada no se cobra ningún día — por eso **la tabla suma exactamente
    el TOTAL GENERAL**. Si por los redondeos de la jornada (precio de la semana, redondeo único al
    final) quedara una diferencia, **el papel la canta con el monto exacto** y manda el TOTAL
    GENERAL. Con rangos de más de 62 días el día por día no se calcula y la pantalla lo avisa.
  - **Todo apagable:** pastillas **«📅 Tabla operativa diaria»** y **«📈 Gráfico del día por día»**,
    y dentro de la tabla, columna por columna (día de la semana, máquinas, toneladas, $/t). Lo
    apagado **no deja rastro en el papel**: va al **nombre del archivo**.
- **🏗️🚛 Dos columnas en el papel: Maquinaria y Acarreo (22/10/2026, a pedido):** «a la hora de
  imprimir me salgan dos columnas, una acarreo y una maquinaria… la jornada y horómetro responden
  a maquinaria, y peso y viajes a acarreo; que esas 4 opciones sigan estando y que yo pueda
  activarlas y desactivarlas como ahorita». En el papel, cada tabla con plata (el detalle con sus
  subtotales y TOTAL, el 🏢 cuadro por empresa y la 📅 tabla día por día) y las tarjetas del
  resumen salen con **dos columnas**:
  - **🏗️ Maquinaria** = 🕐 jornadas + ⚙️ horómetros. Su respaldo dice las **horas juntas**.
  - **🚛 Acarreo** = 🚛 viajes + ⚖️ peso. Su respaldo dice **viajes y toneladas** por separado.
  - **Las 4 pastillas de fuentes siguen igual** en la pantalla y siguen mandando qué entra en cada
    columna: una fuente **en suma** entra al monto; **sin sumar** no entra y se dice en gris debajo
    («ref, no suma: ⚙️ $500,00»); **oculta** no existe. Si un grupo queda solo con fuentes sin
    sumar, su columna sale como referencia **(ref)**; si quedan todas ocultas, la columna **no
    sale**. La 🤖 selección automática aplica igual que antes.
  - **El TOTAL no cambia ni un centavo:** es la misma suma, agrupada distinto.
  - Interruptor **«🏗️🚛 En el papel: columnas Maquinaria y Acarreo»** debajo de las fuentes:
    **nace prendido**; apagado vuelve a **una columna por fuente** como antes, y el nombre del
    archivo dice «columnas por fuente».
- **⚖️ Costo por tonelada sobre TODO el acarreo (22/10/2026, a pedido):** debajo del cuadro
  «⚖️ Costo por tonelada, frente por frente» (que sigue igual) sale un cuadro nuevo: la
  **maquinaria de cada frente ÷ las toneladas de TODO el rango** (no solo las de su frente), y
  cierra con la fila **TOTAL** = toda la maquinaria ÷ todo el acarreo — la misma cifra de la
  tarjeta ⚖️. Los renglones suman ese TOTAL (salvo centavos de redondeo), así se ve **cuánto
  aporta cada frente** al costo por tonelada del rango. Aquí **sí entra** el frente con maquinaria
  y sin toneladas propias (el divisor es el de todos). Sin toneladas en el rango no sale (no se
  inventa una división). Tiene su interruptor propio en «el resumen ejecutivo, pieza por pieza»
  y **nace prendido**.
- **🚛⚖️🕐 Camiones con peso: ¿por peso o por jornada? (22/10/2026, a pedido):** «que si quiero
  que esos camiones que tienen peso los quiero en jornada o peso, pueda seleccionar todos o uno
  por uno». Debajo de la 🤖 selección automática sale la lista de los **camiones que facturaron
  por romana** en el rango, cada uno con su pastilla: **⚖️ peso** (lo de siempre: su peso manda y
  su jornada, viajes y horómetro no se suman) o **🕐 jornada** (al revés: se factura su
  **jornada** —o su horómetro si lo trae con plata— y su **peso y sus viajes no se suman**).
  - Uno por uno tocando cada camión, o de golpe con **«⚖️ Todos por peso»** / **«🕐 Todos por
    jornada»**. Nace **todos por peso** (igual que antes).
  - Un camión pasado a jornada que **no tiene jornada** en el rango queda en **$0,00**, pero no
    desaparece: el resumen trae el cuadro **«🕐 Por jornada»** con cada camión, lo que se facturó
    y lo descartado (se apaga junto con el 🧾 desglose).
  - El 📅 día por día obedece la misma elección. Cambia la plata, así que el nombre del
    archivo dice «N camión(es) con peso por jornada». Solo aparece con la selección automática
    prendida y el peso sumando; al calcular otro rango, se sueltan los camiones que ya no están.
- **👤 Agrupar o sacar por encargado + íconos en columnas (22/10/2026, a pedido):** «colocar algo que me
  identifique en la columna a que corresponde si es horometro o si es jornada, usa los logitos de
  informacion para identificarlo, ademas coloca para poder agrupar o sacarlo por encargado».
  - **Identificación con ícono:** en las columnas agrupadas (Maquinaria y Acarreo), el respaldo
    muestra el ícono de su fuente junto a la cantidad (ej. **⚙️ 28 h** para horómetro, **🕐 31 h**
    para jornada, **🚛 12 viajes**, **⚖️ 48,50 t** para peso); si una máquina no trae horas o se
    apagan las cantidades, muestra el ícono de la fuente activa (ej. ⚙️ horómetros). En subtotales
    con varias fuentes se identifican todas (ej. 🕐 40 h · ⚙️ 320,2 h).
  - **👤 Agrupar por encargado:** en «Agrupar» se agrega la pastilla **«👤 Por encargado»**. El detalle
    se parte en bloques por responsable/encargado asignado en el catálogo (`machinery.encargado`),
    cada bloque con su subtotal y cerrando con el TOTAL GENERAL. Las fichas sin responsable caen en
    «👤 Sin encargado». El nombre del archivo dice «por encargado».
  - **👤 Solo estos encargados:** selector de pastillas para filtrar por uno o varios encargados
    (o «Sin encargado»). Cambia el total del papel (sale FILTRADO) y el nombre del archivo dice
    cuál o cuántos se eligieron.
- **⚠️🔁 Los días sin horómetro que la jornada sí cubriría (22/10/2026, a pedido real: un caso del
  JUMBO 330 cuyo horómetro se dañó un día y el reporte «se desconfiguró»).** La selección
  automática decide **por máquina en TODO el rango**, no día por día: si una máquina factura por
  horómetro, su jornada se descarta **entera**. Eso significa que un día puntual sin lectura (el
  aparato se dañó, se olvidó marcarlo) **se pierde en silencio** — ese día queda en $0 por los dos
  lados, aunque la jornada diga que sí trabajó. Dos herramientas nuevas, independientes entre sí:
  - **⚠️ Avisar días sin horómetro que la jornada sí cubriría** — nace **prendida**. Agrega al
    resumen el cuadro **«⚠️ Días sin horómetro que la jornada sí cubriría»**, con cada máquina, el
    día exacto y cuánto decía la jornada ese día. No cambia ni un centavo del papel: es solo para
    que el hueco salte a la vista (en la **tabla diaria** ese día ni siquiera aparece, por eso hace
    falta el aviso aparte) y se corrija a mano con **🔁 Cambio de horómetro** (Control de
    Horómetros), con su motivo documentado — la forma recomendada, porque una persona revisa si la
    jornada de ese día es de verdad la cifra correcta.
  - **🔁 Rellenar esos días automáticamente con su jornada** — nace **apagada** (cambia la plata).
    Con esto prendido, el día sin horómetro usa la jornada de **ese** día específico — el resto de
    la máquina sigue por horómetro, **nunca se suman los dos el mismo día**. Es la única excepción
    a «uno u otro por máquina, nunca mezclado»: pasa a ser por máquina-**y**-día. El cuadro del
    resumen entonces dice **«✅ Días sin horómetro, rellenados con su jornada»** en vez de avisar —
    confirma lo que ya se sumó solo. El ⚠️ de pago doble no lo marca (no es cobrar dos veces: son
    días distintos). La **tabla diaria** y el **TOTAL GENERAL** quedan coherentes entre sí (la
    tabla sigue sumando exacto el total). Cambia la plata: va al nombre del archivo.
  - Las dos piden que el 📅 día por día esté cargado (si no, no hay cómo distinguir qué día tuvo o
    no horómetro) y que la 🤖 selección automática esté prendida.
  - **💲 Máquina con jornada pero sin precio** *(02/11/2026)*. Si la máquina no tiene precio por
    hora en Control, sus horas de jornada valen **$0** (igual que en Control de Pagos). Antes el
    consolidado la escondía y parecía que no tenía jornada; ahora sale con sus horas, en $0, con la
    marca **«💲 sin precio en Control»**, y arriba un aviso dice cuáles son. Para que sume plata,
    ponle su precio por hora en Control de Maquinaria y vuelve a **Calcular**.

#### 🛠️ Reporte personalizado de maquinaria — pestaña de Reportes (09/10/2026)

Pedido del cliente: «un reporte independiente, que **reciba información pero no envíe**; que yo le
pueda cargar o quitar máquinas, colocar o quitar nombres de empresas, cambiar estados y la fecha en
que lo saco… **todo modificable, sin que me dañe nada en el sistema**».

**Dónde:** Reportes → pestaña **«🛠️ Personalizado»**.

**Qué es: un taller de papel.** Al abrirlo, el sistema le **presta** el catálogo — la maquinaria **y los vehículos** (09/10/2026, a pedido), con su filtro
🚜 Máquinas / 🚗 Vehículos en el buscador — como punto de partida (código, marca, modelo, clasificación, serial, placa, empresa, zona, encargado,
horómetro, peso, medidas y el **estado real**: operativa, averiada, parada, esperando instrucciones,
retirada o inactiva). De ahí en adelante **todo es tuyo**:

- **Agregar o quitar equipos** (máquinas y vehículos; el vehículo sale con su 🚗): buscador por
  código, placa, serial, marca o empresa; «agregar
  todas las de la búsqueda»; **filas manuales en blanco** para máquinas que no están en el catálogo;
  ✕ por fila o 🧹 vaciar el papel (pide doble toque).
- **Editar cualquier celda**: empresa (escribe el nombre que necesites), estado (pastillas con los
  estados del sistema **o texto libre**), horómetro, peso, notas… y **reordenar** las filas con ↑ ↓.
- **Encabezado libre**: título, subtítulo, nota, **rango de fechas opcional** en el subtítulo y —
  único papel del sistema con esto — **la fecha de emisión elegible**: la línea «Emitida» del
  membrete sale con la fecha que pongas (los demás reportes siguen con la fecha real).
- **Pastillas de qué se oculta** (resumen por estado, tabla, columna por columna; encargado,
  horómetro, peso, medidas, notas y el cuadro por empresa **nacen ocultos**) y los **cinco logos**
  más la marca en texto, a gusto.

**Qué trae el PDF:** cuadros con el total y el conteo por estado, la tabla de máquinas con las
columnas que dejaste y su fila de TOTAL, y (si lo enciendes) el cuadro de máquinas por empresa.
Lo vacío sale «—».

**Recibe pero no envía.** La pestaña **solo lee**: nada de lo que edites se guarda ni toca el
catálogo, la ficha de ninguna máquina ni nada en la base — no hay botón de guardar, y al salir de la
pestaña el borrador se borra. Un candado de la suite de pruebas vigila que el código no tenga ni un
insert/update/delete.

**Quién puede:** cualquiera que vea Reportes (es solo lectura + papel).

⚠️ **Por lo mismo que es libre**, el papel dice lo que tú escribiste: si cambias un estado o una
empresa, eso es lo que sale — el sistema no lo valida ni lo recuerda.

##### ⛽ 🧭 Consumo de combustible y Este / Oeste del rango (30/10/2026)

Pedido: «que tome información de rango, que se traiga el consumo de combustible y la ubicación Este
u Oeste, y poder colocarlo o quitarlo del reporte».

- **Dónde:** en la misma pestaña, bloque **«📅 Rango de fechas y datos del rango»**: dos
  interruptores, **⛽ Traer el consumo de combustible del rango** y **🧭 Traer la ubicación Este /
  Oeste del rango**. Son las mismas llaves que las pastillas **🚫 Consumo de combustible**,
  **🚫 Este / Oeste** y **🚫 Total de litros** de «¿Qué se oculta en el papel?». Las dos columnas
  **nacen apagadas**: el papel de siempre no cambia hasta que las enciendas.
- **El rango manda:** con cualquiera de las dos encendida aparecen **Desde / Hasta** y el rango sale
  en el subtítulo del papel (unos litros sin su período no dicen nada). Si las fechas están al
  revés, se enderezan.
- **⛽ Litros:** la suma de los **despachos de combustible** a cada máquina en el rango, ambos días
  incluidos — el mismo cálculo que el combustible de Control de Maquinaria y Supervisión. El día es
  la **fecha del surtido** que se registró (la jornada que eligió quien lo cargó), no la hora en que
  se tecleó. Una máquina sin surtidos en el rango sale con **0**. Al pie de la columna va el
  **total de litros**, y en el resumen un cuadro «Litros de combustible» (los dos se apagan con
  «🚫 Total de litros»).
- **📅 Promedio por día** *(03/11/2026)*. Con la columna de combustible sale también **«Promedio por día (L)»**:
  los litros de cada fila (los que trajo el sistema o los que escribiste a mano) **÷ los días del rango elegido**,
  sea cual sea el rango (los dos extremos cuentan: del 01 al 31 = 31 días). Al pie va el **promedio por día del
  total** (total de litros ÷ días) y en el resumen un cuadro «Promedio por día». Se ocultan por separado con las
  pastillas **🚫 Promedio por día** (la columna) y **🚫 Promedio por día del total**; si ocultas la columna pero no
  el del total, este sale junto al total de litros. Un reporte guardado antes en el histórico se reimprime como
  estaba, sin promedio.
- **🧭 Este / Oeste:** sale con la regla del reporte 📍 Ubicaciones — la última ubicación de la
  máquina en el rango (GPS, obra del inspector…), con su área («Este · Macuto»). Si la máquina no
  tuvo actividad en el rango, se usa su ficha de hoy (GPS, obra o la columna Este/Oeste); si nada
  de eso lo dice, la celda queda vacía para que la escribas.
- **Todo sigue siendo editable:** las dos celdas se corrigen a mano en cada fila, y lo que corriges
  **no se pisa** al cambiar las fechas. El total suma lo que quedó escrito.
- Los **vehículos** y las **filas manuales** no traen litros ni Este/Oeste (los despachos son de
  maquinaria): se escriben a mano si hace falta.
- Lo apagado **no deja rastro** en el papel; lo encendido va solo al **nombre del archivo**
  («con combustible», «con este-oeste»).

##### 🧑‍🔧 🏢 Filtrar por encargado y agrupar el PDF por Empresa o por Encargado (12/11/2026)

Pedido del cliente: «así como pusimos en los otros reportes poder agrupar por empresa o por
encargado, o poder sacar la información por un encargado en específico».

- **🧑‍🔧 Filtrar y sacar el reporte por uno o varios encargados:** debajo de **«🏢 Filtrar por
  empresa»** está el bloque **«🧑‍🔧 Filtrar por encargado»**, con buscador (**«🔎 Buscar
  encargado…»**), pastilla **«🧑‍🔧 Todos»**, botones **«☑ Marcar todos»** / **«✕ Limpiar
  encargados»** y una pastilla por cada responsable del catálogo con cuántos equipos tiene
  (**«👤 Nombre · N»** y **«— Sin encargado · N»** al final).
  - Respeta el tipo elegido arriba (Todos / 🚜 Máquinas / 🚗 Vehículos) y las empresas marcadas, y
    acota en cascada las categorías, los estados y la lista de equipos de abajo. El buscador general
    también encuentra por nombre de encargado, y cada pastilla de equipo muestra siempre su
    **Código + Placa** (`Placa: …` o `S/P`) junto con su encargado (`· 👤 Nombre`).
  - Al marcar uno o varios encargados aparece ahí mismo el botón directo **«➕ Seleccionar los N
    equipo(s) de [Encargado]»**, que mete todos sus equipos al papel de un solo toque y enciende la
    columna **Encargado** para que salga en el PDF.
- **🗂️ ¿Cómo quieres agrupar el reporte en el PDF?:** encima de **«🖨️ ¿Qué se oculta en el
  papel?»** hay tres opciones:
  - **📋 Sin agrupar (tabla única):** todas las filas salen en una sola tabla corrida en el orden en
    que las tengas arriba (el modo de siempre).
  - **🏢 Agrupar por Empresa:** parte la tabla principal del PDF en secciones separadas por cada
    empresa (con su encabezado `🏢 EMPRESA · N equipo(s)`, numeración, subtotal de equipos y
    subtotal de litros/promedio por empresa, cerrando con el **TOTAL GENERAL**) y enciende el cuadro
    resumen **«Equipos por empresa»**.
  - **🧑‍🔧 Agrupar por Encargado:** parte la tabla principal del PDF en secciones separadas por cada
    encargado (con su encabezado `🧑‍🔧 ENCARGADO · N equipo(s)`, subtotal por encargado y **TOTAL
    GENERAL** al final, dejando «Sin encargado» de último) y enciende la columna **Encargado** y el
    cuadro resumen **«Equipos por encargado»**.
- **📊 Cuadro por encargado:** en «🖨️ ¿Qué se oculta en el papel?» se sumó la pastilla **«🚫 Cuadro
  por encargado»** (nace encendida = oculta, igual que «🚫 Cuadro por empresa»): tócala para incluir
  al final del PDF la tabla resumen **«Equipos por encargado»** con la cantidad de equipos (y litros
  / promedio diario si el combustible está encendido) de cada responsable.
- **🕒 Histórico:** el filtro de encargados y el modo de agrupación quedan guardados en el
  histórico al imprimir o guardar, se ven en las pastillas del registro y se restauran al tocar
  **«🖨️ Reimprimir como estaba»** o **«✏️ Reusar y modificar»**. Los reportes guardados antes del
  12/11/2026 se reimprimen exactamente como estaban (sin agrupar y sin el cuadro nuevo).

#### 🧭 Punto cardinal (Este / Oeste) en la Lista completa (03/10/2026)

En «🖨️ Qué sale en el reporte» hay un interruptor nuevo **«🧭 Punto cardinal (Este / Oeste)»**,
junto al de la obra. **Nace apagado**: sin tocarlo, el papel sale igual que ayer.

- Encendido, el **detallado** lleva la columna **«Zona»** con Este u Oeste en cada viaje.
- El dato es la **zona de pago congelada en el viaje** (la del CDT ese día, la misma que usa el
  💰 Pago de viajes): los dos papeles nunca se contradicen. Sin zona sale «—», no se adivina.
- **Solo en el detallado**: en el resumido cada fila es un camión, y el mismo camión pudo hacer
  viajes en las dos zonas dentro del rango.

#### 📅 Entradas/Salidas y Escombros: la semana empieza donde tú digas (03/10/2026)

Las hojas de **Control camiones Entradas/Salidas** y **🧱 Transporte de escombros** salen una por
semana del mes. Desde julio la semana se cortaba de **domingo a sábado** (por eso la «Semana 3» de
septiembre decía del 13 al 19); quien cuenta de lunes a domingo esperaba del 14 al 20.

Ahora, en la vista previa, arriba de «Descargar por semana» está **«La semana empieza en»** con las
7 pastillas (Lun…Dom). Tocas una y las semanas se recalculan al momento, para los dos papeles.

- ⭐ **Nace en domingo**: sin tocar nada, las hojas salen exactamente como siempre — una hoja vieja
  se reproduce igualita.
- **Lunes** es el corte de los pagos (lunes a domingo).
- Y **cualquier otro día** también vale: con miércoles, las semanas van de miércoles a martes.

Solo parte las hojas: son planillas para llenar a mano, sin cifras de la base, así que el corte no
cambia ningún dato. Cuando el corte no es el de siempre, el papel lo dice en su línea de arriba y el
nombre del archivo también; en domingo no se agrega nada.

> **📋 Repetir los frentes de otro día (03/10/2026).** En «🕘 Historial de frentes de trabajo» cada
> día tiene a la derecha un botón **«📋 Repetir»**:
> 1. Arriba eliges la **fecha destino** (donde quieres los frentes).
> 2. Abres el historial y pulsas «📋 Repetir» en el día que quieras copiar.
>
> El día que está elegido arriba sale con el botón apagado: un día no se repite sobre sí mismo. Antes
> de escribir nada aparece una **confirmación** con lo que va a pasar: cuántas asignaciones crea y en
> qué frentes, cuántas ya estaban (no se duplican), qué equipos de ese día ya no están en la lista y
> qué frentes ya no se pueden usar — esos **no se copian** y se dicen por su nombre.
>
> ⭐ **Copiar suma, no borra:** lo que el día destino ya tenga se queda; esto solo agrega.
>
> ⚠️ Si al copiar un camión queda con **varios frentes** ese día, sus viajes ya no toman el frente
> solos: hay que elegirlo al registrar o en ✏️ Editar. La confirmación avisa a quién le pasa.
>
> Solo con permiso completo (en maquinaria, «Frentes de maquinaria»). El historial mira 45 días.

> **✏️ El resumen ejecutivo es editable (03/10/2026).** Con el check «📊 Resumen ejecutivo»
> encendido aparece debajo un desplegable **«✏️ Ajustar el resumen ejecutivo»**. Tarjeta por tarjeta
> y cuadro por cuadro se puede:
> - **Esconderla** con su botón 👁️ / 🚫 (lo escondido no deja rastro en el papel).
> - **Cambiarle el título**, el **valor** (escrito a mano) y la **nota** de abajo. Los cuadros —las
>   listas por frente, por tipo, por empresa…— solo se esconden o se renombran: sus filas se cuentan
>   solas.
> - **Agregar tarjetas propias** (hasta 6) con título, valor y nota, para un dato que el sistema no
>   tiene. Salen al final del tablero.
>
> **Lo que dejes en blanco sale con el valor automático:** cada casilla muestra en gris lo que saldría
> si no escribes nada, así una casilla vacía nunca borra un dato. **Escribir un valor no recalcula
> nada**: es el texto que se ve, y los cuadros siguen contando lo que de verdad hay.
>
> **Es del papel, no de los datos:** no cambia asignaciones, viajes, jornadas ni fichas, y no se
> ⚠️ **Al cambiar de día se borran las cifras escritas a mano** (los valores y las tarjetas propias)
> y se queda la forma (lo escondido, los títulos, las notas): el papel de hoy no puede salir con el
> número de ayer.
>
> guarda — «↺ Dejar el resumen como estaba» vuelve al automático. Los valores que ves al editar son
> una **prevista** con lo ya cargado; el papel se arma de nuevo al exportar con los datos del día, así
> que un valor automático puede salir distinto en el PDF (lo escrito a mano sale tal cual).

> **📊 La hoja de frentes con todas las opciones y su resumen ejecutivo (03/10/2026).** En «🖨️ Qué
> sale en la hoja de frentes» —aquí y en Viajes de camiones— hay **ocho opciones nuevas**, que nacen
> **apagadas** (la hoja sale igual que siempre hasta que enciendas algo):
> - **📏 Alto, largo y ancho** — camiones: la tolva de Cubicaje; máquinas: las medidas de la ficha.
> - **🔶 Clasificación por capacidad** — camiones: compacto / media / gran capacidad; máquinas: la de
>   la ficha.
> - **🏗️ Obra / ubicación** — camiones: la obra donde registró viajes ese día; máquinas: la ubicación
>   de la ficha.
> - **⛏️ Frente de trabajo en cada fila** — además del título del bloque.
> - **👷 Chofer** (en maquinaria: **Operador**), **🕘 Turno** y **⚙️ Estado de la máquina**.
> - **📊 Resumen ejecutivo** — un tablero arriba del listado.
>
> **De dónde sale lo del día:** en camiones, de los **viajes** de ese camión en esa jornada; en
> maquinaria, de la **jornada** de ese día (operador de día y de noche, horas de cada turno). La hoja
> de maquinaria sigue siendo sin viajes. Sin dato, sale «—».
>
> **👷 El operador / chofer también se escribe a mano:** al encender ese check aparece la lista de
> equipos asignados con una casilla cada uno. En blanco sale el automático; lo que escribas **manda**
> en la hoja de ese día. Es del papel: no cambia la ficha, los viajes ni la jornada.
>
> **📊 El tablero:** tarjetas (equipos asignados —cuenta equipos, no filas—, frentes en uso, promedio
> por frente, frente con más carga, empresas y, en camiones, viajes del día) y cuadros (por frente,
> por tipo, por empresa, y por estado, clasificación, turno y obra **si su check está encendido**).
> Lo que apagues no deja rastro: con la columna apagada tampoco sale su cuadro.

> **🏢 Toda la maquinaria a nombre de una sola empresa (03/10/2026).** En «🖨️ Qué sale en la hoja
> de frentes» —aquí y en Viajes de camiones— hay un interruptor **«🏢 Toda la maquinaria a nombre de
> UNA sola empresa»**. Nace apagado. Al encenderlo aparece el nombre, con **Golden Touch** propuesto y
> las empresas de la lista como atajos; se puede escribir cualquier otro. Con nombre, la columna
> Empresa lleva ese nombre en todas las filas. Es **solo el papel**: no cambia la ficha de ninguna
> máquina. Si la columna Empresa está apagada, el nombre tampoco sale.


> **🔢 Ordenar el cuadro «… por frente» (05/10/2026).** En el mismo desplegable, arriba, hay
> **«Ordenar … por»** con dos pastillas: **📊 Cantidad** (de siempre: el frente con más equipos
> primero) y **🔢 Número del frente** (1, 2, 3…, leyendo el número con el que arranca cada nombre:
> «08) Costa Brava», «3) Residencias Bahía Mar»). Un frente sin número va al final. Solo cambia ese
> cuadro del tablero; es forma del papel y se queda al cambiar de día.
>
> Para **quitar** el promedio por frente, las empresas o cualquier tarjeta o cuadro, usa el botón
> 👁️ / 🚫 de esa fila en este mismo desplegable.

#### ⚙️ Control de horómetros — el pago por horómetro (02/10/2026)

El hermano de **Control de maquinaria**, pero pagando por **horas de horómetro** en vez de por
jornada. Se abre desde Control con el botón **«⚙️ Control de horómetros →»** (arriba del todo) y
vive en su propio panel. **Los dos controles existen a la vez y no se tocan**: este no lee ni cambia
las horas de la jornada, ni sus precios, ni sus cierres; y quien no lo abra no nota ningún cambio.

**Qué muestra.** Eliges el rango (o *Esta semana / Semana pasada / Hoy*) y sale cada empresa con sus
máquinas: las **horas de horómetro** del rango (final − inicial de cada turno), el **precio por
hora**, y el **monto**. Arriba, el **total a pagar por horómetro**. Hay buscador (código, placa,
serial, empresa, marca), filtro por empresa y «solo las que tienen días por revisar». Entran las
máquinas que tienen alguna lectura (o ajuste) en el rango.

**Las reglas de las horas**
- Un día **sin lectura** vale **0 h** y no es una alerta (no todas las máquinas trabajan todos los
  días). Acá **no** se cae a las horas de la jornada: para ver «hubo jornada pero no hay lectura»
  está el reporte ⚙️ Horómetro vs jornada.
- Una lectura **inválida** (la base la marcó: salto mayor a 24 h, final menor que inicial…) deja
  el **día en 0 h, con alerta**, hasta que se corrija.
- Un turno **incompleto** (inicial sin final) vale 0 h con alerta; el otro turno, si está completo,
  sí cuenta.
- Horas **sin precio** ese día → **$0 con alerta**: no se inventa un precio.

> **📋 Los precios de Control, MIGRADOS como arranque (19/10/2026, a pedido: «que migres los
> precios que ya están y ya solo sería que yo los modifique»).** Las **277 máquinas** que tenían
> precio en Control de maquinaria arrancan en este módulo con ese precio convertido a hora:
> **jornada de 12 h ÷ 12** (ej.: $3.600/jornada → $300/h). A las 71 máquinas que ya tenían
> lecturas, el precio les rige **desde su primera lectura** (los días que valían $0 por falta de
> precio ya valen); al resto, desde el 19/10. Cada precio migrado lleva la nota «Migrado de
> Control de jornadas» en su historial. **No es un enlace**: cambiar el precio en Control después
> NO mueve el de horómetros — de aquí en adelante los precios de este módulo se cambian AQUÍ
> (anular y poner, como siempre). Y las máquinas que ya tuvieran precio propio en horómetros no se
> tocaron. Además, cada fila y el PDF muestran **«📋 Control: $X/jornada»** como referencia (no
> entra en el monto), con su pastilla «🚫 Precio en Control» para quitarla del papel.

**💲 Precios por hora — general y por rango.** En cada máquina, **«💲 Poner / cambiar precio por
hora»**:
- **General**: rige **desde la fecha que elijas en adelante**.
- **🔒 Blindado a un rango**: rige **solo entre dos fechas** y **manda** sobre el general dentro de
  ese rango; al terminar, vuelve el general.
- **Cada día se paga con el precio que regía ese día**: cambiar el precio hoy **no reescribe** lo
  ya trabajado, y una semana puede cruzar dos precios (la fila dice «cambió en el rango»).
- Se puede **aplicar a todas las máquinas de la empresa** que se ven, de una vez.
- Te muestra de **referencia** el precio de la jornada de Control (÷ 12) por si quieres usarlo; es
  solo una sugerencia, no se enlazan.
- Un precio **no se edita ni se borra: se anula** con su motivo, y queda en el historial de la
  máquina con quién lo puso.

**🧾 Acomodar el horómetro de un día — con dos destinos.** Toca el día de una máquina (o
**«🧾 Acomodar el horómetro de un día»** para uno que no tenga lectura), pon inicial, final y el
**motivo (obligatorio)**, y elige **dónde vale**:
- **🧾 Solo para Control de horómetros** — queda como un **ajuste** aparte. **Lo que cargó el
  inspector no se toca**; este control y su reporte de pago usan el ajuste en lugar de esa lectura.
  El día sale marcado 🧾. El reporte ⚙️ Horómetro vs jornada sigue mostrando lo del inspector.
- **✎ Cambiar la lectura del inspector** — cambia la lectura de ese día **en todas partes**
  (también en el reporte ⚙️ Horómetro), marcada «corregido desde Control». Solo lo ve quien tiene
  permiso para corregir horómetros (administradores).
- **↺ Quitar el ajuste** devuelve el día a lo que cargó el inspector. Un ajuste tampoco se edita ni
  se borra: se anula o se reemplaza, siempre con motivo.

> **📷 Las fotos del tablero también se suben (y se reemplazan) desde acá (21/10/2026, a
> pedido: «poder subir la foto del horómetro inicial y la del final desde ahí, y modificar las
> que ya han subido en esos días»).** Debajo de los números salen las **dos fotos de ese
> día/turno** (inicial y final), cada una con sus botones **📷 Cámara** y **🖼️ Galería** (la
> regla de la casa). La foto **se guarda al subirla** —no espera al botón Guardar— directo en la
> **lectura** de ese día/turno, con tu nombre y un motivo (el que hayas escrito, o uno estándar
> que dice que vino de Control). Si ese día **ya tenía foto**, la nueva la **reemplaza en todos
> los papeles** (la anterior no se borra del almacén, solo deja de estar enlazada). Tras subir,
> el sistema **relee la fila y confirma** que la foto quedó: si la base la rechazó, lo dice en
> pantalla en vez de dar un «guardé» falso. Las fotos piden el **permiso del módulo Horómetros**
> (el mismo de «cambiar la lectura del inspector»): sin él, los botones no se ofrecen.

> **🧾 Acomodar también CARGA la lectura cuando no existe (20/10/2026, a pedido: «necesito poder
> cargar el horómetro de inicio y de cierre desde ahí»).** Hasta hoy este modal solo servía para
> corregir una lectura que el inspector YA había cargado. Ahora, si ese día/turno el inspector no
> cargó nada (o cargó solo el inicial), el modal lo dice claramente y lo que escribas en
> **HORÓMETRO INICIAL** y **HORÓMETRO FINAL** **se carga como la lectura de ese día/turno**. Puedes
> cargar el inicial, el final o ambos; si están los dos, el final no puede ser menor que el
> inicial; coma y punto valen igual. **Los dos destinos siguen siendo los mismos**:
> **«✎ Cambiar la lectura del inspector»** crea o corrige la lectura real (la ven el pago por
> horómetro y los reportes, y queda marcada como cargada desde Control), y **«🧾 Solo para Control
> de horómetros»** guarda el ajuste que manda solo en este control, como siempre. El **motivo sigue
> siendo obligatorio** y queda grabado con el nombre de quien lo hizo. Y el aviso del modal sigue
> siendo verdad: esto **no toca Control de jornadas ni sus horas**.

**📄 Reporte de pago por horómetro.** PDF con el **resumen por empresa**, el **pago por máquina**
(horas, precio/h, monto) y los **días por revisar**; el **detalle día por día** (con Inicio y Fin
del horómetro, y los días ajustados marcados con su motivo) viene oculto y se enciende. Tiene sus
pastillas de **«¿Qué se oculta?»** — lo oculto **no deja rastro** en el papel — y sus **logos**
(BCV, SOS, Golden Touch, Plan Venezuela Renace, Jhenzaen). Si filtraste, el papel dice **FILTRADO**.

**➕ Incluir las máquinas sin lecturas en el rango.** Por defecto solo salen las máquinas que tienen
alguna lectura (o ajuste) en el rango. Con este interruptor **encendido** salen también las
**operativas que lista Control** (no las que están «en espera»), con **0 h**, para poder ponerles
precio o acomodarles un día. **No entran al total ni al cierre**: están ahí solo para verlas.

**🔒 Cerrar el rango, con histórico** (como «Cerrar control» de jornadas, pero aparte).
- **«🔒 Cerrar este rango»** guarda la **foto** del pago de ese rango: cada máquina con sus días,
  horas, precio y monto. Incluye **todas** las máquinas con lecturas, aunque tengas un filtro puesto.
- Desde ese momento, **esos días salen de la foto y no cambian**: tocar después un precio, una
  lectura o un ajuste **no mueve lo ya cerrado**. Los días cerrados llevan un 🔒 y no se pueden
  acomodar.
- **Dos cierres no pueden pisarse**: si el rango toca días ya cerrados, no deja y te dice cuál.
- Antes de cerrar te avisa si hay **días por revisar** (valen $0 y así quedarían en el cierre).
- **🗂️ Histórico de cierres**: cada cierre con su rango, total, máquinas, quién lo cerró y cuándo,
  su **📄 PDF** (sale de la foto, no de los datos de hoy) y **↺ Reabrir** con motivo. Reabrir lo
  anula: esos días vuelven a calcularse en vivo. Un cierre **no se edita ni se borra**, y uno
  reabierto no se reactiva — se cierra el rango de nuevo.
- **No toca los cierres de Control de jornadas**: son dos históricos distintos.

**Quién puede.** Lo **ve** quien ve Control de maquinaria. **Pone precios, ajustes y cierres** quien tiene
escritura en Control y **no es analista** (igual que el precio de la jornada). **Cambiar la lectura
del inspector** exige además el permiso de corregir horómetros. La base lo exige igual que la
pantalla, y todo queda en Auditoría con el nombre de quien lo hizo.
  Desde el 25/09/2026 es **igual de ajustable que los demás reportes de maquinaria**: pastillas de
  «qué se oculta en el PDF» (marca, modelo, serial/placa, nombre de empresas, horas de
  jornada, resumen, máquinas listas, detalle por día) y checks de «qué logos lleva el membrete» (SOS, Golden Touch, Venezuela
  Renace, BCV; por omisión BCV + SOS, como salía siempre). Lo oculto **no deja rastro**: al
  apagar las horas de jornada desaparecen también la diferencia, el estado, los colores del
  cuadre y las «listas», y el papel pasa a llamarse «Horómetro de trabajo». Ojo: el PDF solo
  trae horas de horómetro en los días con lectura **completa** (inicial Y final del mismo
  turno); una lectura a medias sale como «sin lectura».
  Y desde el 26/09/2026, un check **«📷 Traer las fotos de los horómetros»** (apagado siempre
  al entrar, nunca predefinido): encendido, al final del PDF va la galería de fotos que subieron
  los inspectores — **organizada por maquinaria** (26/09/2026 tarde): cada máquina con su
  encabezado (código · placa/serial · empresa) y sus fotos en orden (día antes que noche,
  **Inicial antes que Final**), y cada foto con su fecha, turno, el número leído, la **hora en
  que se subió y quién la subió** — de las mismas máquinas y fechas del reporte (respeta el rango, la empresa y el filtro
  de equipos, y la pastilla de ocultar empresas). Apagado, el papel no las menciona.
  Además, el **buscador «🚜 Buscar máquina en específico»** viene **abierto** en este reporte
  (26/09/2026): escribe código, placa o serial, marca una o varias máquinas, y el PDF — y sus
  fotos — salen solo con ellas. Es el mismo filtro de Jornada y Ubicaciones, ahora con botón
  visible en los tres.

- **📎 Fotos adicionales del horómetro, con histórico (26/09/2026 noche).** Pedido del cliente:
  que el inspector pueda subir la foto del horómetro **desde la galería** y **más de una**, y que
  quede el **histórico de quién subió y cuándo**.
  - En el teléfono del inspector, junto a la foto del horómetro de inicio y de cierre, ahora hay
    **botón de 🖼️ Galería** (además de la cámara) y un bloque **«📎 Fotos adicionales del
    horómetro»**: 📷 Tomar foto / 🖼️ Subir de galería, cuantas veces haga falta. Cada foto queda
    en el histórico **con el nombre de quien la subió y la hora**, y el bloque lista las de la
    jornada en curso.
  - **El histórico no se puede editar ni borrar** — ni siquiera un administrador desde la app: una
    foto mal subida se tapa subiendo la buena, y las dos quedan con su quién y su cuándo. Eso es
    lo que lo hace servir de prueba.
  - **En el reporte de horómetros**, con el check de fotos encendido, las adicionales salen en la
    galería de su máquina, detrás de la Inicial y la Final de su jornada, marcadas «Adicional»
    con su hora de subida y su autor. Sin adicionales, el papel sale idéntico al de antes.

**Qué NO hace todavía (fases siguientes, con decisiones del cliente):** pagar por horómetro,
corregir lecturas desde Control, marcar «horómetro averiado» o «sin horómetro físico», reinicio del
aparato. El horómetro de **mantenimiento** (alertas 200/220/250 h) no cambió.


#### 🕓 «En espera (por recibir)» se contrae siempre (10/10/2026)

Con texto en el buscador de Control, la sección se forzaba abierta (para enseñar los resultados) y
la flechita parecía dañada. Ahora la búsqueda la sigue abriendo sola, pero **tu toque manda**: si
la contraes, contraída se queda, con o sin búsqueda. Nada más cambió en Control.

#### 🚜 El pago por horómetro sale por máquina (13/10/2026)

Por **empresa** ya se podía (las pastillas de arriba). Ahora, debajo de las empresas, está el botón
**«🚜 Buscar máquina en específico (marca una o varias)»** — el mismo selector de los reportes de
Reportes: se despliega, buscas por código, placa, serial o marca, y marcas las que quieras con su
casilla. Las **marcadas se ven siempre** arriba (aunque la búsqueda no las traiga) y hay «Limpiar».
Si marcaste alguna empresa, el selector solo ofrece las máquinas de esa empresa.

⚠️ **Esto sí saca máquinas y cambia el total:** la pantalla y el PDF salen marcados **FILTRADO**.
El **cierre 🔒 no se filtra**: siempre guarda la foto de todas las máquinas con lecturas.

#### 👤 El pago por horómetro sale por encargado, y con las columnas a elegir (26/10/2026)

Pedido del cliente: «sacar el reporte de control de horómetro, ya sea por encargado también, y poder
quitar o colocarle los logos, o poder quitar o colocarle columnas, que si placa, serial, o marca y modelo».

- **Agrupar por: 🏢 Empresa / 👤 Encargado** (en la tarjeta de filtros). Por encargado, la pantalla y el
  PDF se parten por el **responsable de la máquina** (el `encargado` de la ficha, la misma regla del Informe
  por jornada: dos grafías del mismo nombre son una persona; los sin encargado van de últimos en
  «SIN ENCARGADO»), con **Resumen por encargado** y **subtotal por bloque**. **Agrupar no es filtrar**: entran
  las mismas máquinas y el **total no cambia**; el papel no dice FILTRADO y el archivo dice «por encargado».
- **📋 Qué columnas de la máquina lleva** (en el reporte, pastillas positivas: encendida = sale): Marca,
  Modelo, Serial / Placa, Empresa (como siempre, encendidas) y **Placa**, **Serial** y **Encargado** (nuevas,
  **nacen apagadas**). Lo apagado **no deja rastro** en el papel: ni columna vacía ni «(oculto)»; lo que se
  cambió va al **nombre del archivo** («con encargado», «sin placa»…). Un cierre viejo cuya foto no traía
  encargado o serial los completa con la ficha de hoy (los montos no se tocan); si no hay dato, sale «—».
- Los **logos** del membrete (BCV, SOS, Golden Touch, Venezuela Renace, Jhenzaen) siguen con sus checks, y las
  mismas opciones valen para el PDF del rango y el PDF de cada cierre del histórico.

#### 🔁 Cambio de horómetro completo — desde Control de Horómetros (10/10/2026)

Pedido del cliente: «cuando un horómetro está malo se coloca uno nuevo que comience de 0; poder
sumarle o restarle horas si en el cambio se perdió una hora; que la secuencia siga; y que el
reporte diga que hubo cambio de horómetro, no choque ni horas de menos».

**Dónde:** Control de maquinaria → ⚙️ Control de horómetros → en cada máquina, botón
**«🔁 Cambio de horómetro»** (solo con el permiso de corregir horómetros).

**Qué se llena:** el día y turno del cambio; la **última lectura del aparato viejo** (opcional,
de recuerdo); **con cuánto arranca el nuevo** (casi siempre 0) y su final si ya cerró el turno;
las **± horas a reconocer** (lo trabajado que el aparato nuevo no marcó — pastillas ➕ Sumar /
➖ Restar, tope 24 h); el **motivo** (obligatorio); y **fotos opcionales** del aparato viejo y del
nuevo (📷 cámara o 🖼️ galería — también quedan en el histórico de fotos y salen en la galería
del reporte).

**Qué pasa al guardar:**
1. La lectura de ese día queda con el aparato **nuevo** y la marca de **reinicio**: **sienta
   base** — la base NO la marca «menor que la última lectura válida» y la secuencia sigue desde
   el nuevo.
2. Las **± horas reconocidas** se suman (o restan) al **pago de ese día** con el precio que
   regía; nunca dejan el día en negativo. El día sale con su 🔁 en el chip.

**En los papeles:** el reporte **⚙️ Horómetro** de Reportes dice en el **Estado**
«**Cambio de horómetro (+X h reconocidas · motivo)**» — no «menor que la última lectura válida»
ni un «jornada mayor» sin explicación —, con su marca 🔁 bajo el código, la caja «🔁 cambios de
horómetro» en el resumen y una nota que explica la marca. El PDF del **pago por horómetro**
también lo dice en el detalle día por día.

**Un cambio no se edita ni se borra:** se **anula** con motivo (↺ en la lista de cambios del
modal, con doble toque). Anularlo quita sus ± horas pero **no** toca la lectura del día (esa se
corrige aparte si hace falta). Los días de un cierre 🔒 no se tocan.

**Un solo cambio por máquina, día y turno** *(03/11/2026)*. Las ± horas de los cambios del mismo día se
**suman**; por eso ya no deja registrar un segundo cambio ese día y turno: avisa que ya hay uno y pide
anularlo primero con «↺ Anular». Si lo que está mal son las lecturas (inicial/final), se usa
**«Acomodar el horómetro»**, no otro cambio. Las «horas a reconocer» son solo lo trabajado que el aparato
nuevo **no** marcó: no se escribe ahí el final del día.

**Quién puede:** registrar y anular, solo quien tiene el **permiso de corregir horómetros**
(módulo Horómetros, escritura). Ver la causa en el reporte, cualquiera que vea Reportes. La base
exige lo mismo que la pantalla y todo queda en Auditoría.

#### ✎ Corregir horómetro desde Control (24/09/2026)
Decisión del cliente: **solo los administradores corrigen, y basta el motivo escrito** (sin foto).

> **⭐ El horómetro se escribe con COMA o con PUNTO, da igual (29/09/2026).** En **todas** las
> pantallas donde se teclea un horómetro: el teléfono del inspector, el QR de la máquina, patio,
> asistencia de camiones, el surtido de gasoil y el modal ✎ de Control.
> - **`720,2` y `720.2` son lo mismo.** Antes cada pantalla lo leía por su cuenta y solo cambiaba
>   la *primera* coma: escribir el número completo —**`7.919,5`**— no servía, y ni el teléfono ni
>   Control decían que el problema era el punto.
> - **Los miles se entienden:** `7.919,5`, `7,919.5` y `7919,5` son el mismo número. Y
>   **`7.919` son 7.919 horas**, no 7 coma 919 — que es justo el caso que el modal trae de
>   ejemplo («tecleó 791,9 y era 7.919»).
> - **Lo que no se entiende se rechaza, no se adivina.** `7.7.7` no es un número y la pantalla lo
>   dice. Un horómetro mal leído se arrastra como el **inicial de la próxima jornada**, así que es
>   preferible volver a teclearlo.
> - **Dejarlo vacío sigue siendo válido** y no es un cero: la jornada arranca o cierra igual.

- Para quien puede corregir, la celda ⚙️ y el lápiz salen **en todas las máquinas y todos los
  días, también en semanas sin lecturas** (25/09/2026): así se puede cargar a mano el horómetro
  de un día pasado que nadie marcó, siempre con su motivo. Para el resto, la pantalla sigue
  mostrando el horómetro solo cuando la semana trae lecturas.
- En **Control de maquinaria**, junto a la celda ⚙️ de cada día aparece un lápiz **✎** (solo
  para quien tenga el módulo `horometros` con escritura; admin lo tiene siempre). Abre el
  editor: turno (día/noche), inicial, final, el interruptor de **reinicio** y el **motivo
  obligatorio**.
- **Reinicio** es para cuando al equipo le cambiaron el aparato y arranca en un número menor
  (hasta 0): con el interruptor marcado, la base no tacha la lectura por «menor que la última».
- Vacío = borrar ese número (por ejemplo, un final que era de otra máquina). Borrar los dos no
  se puede: para eso mejor no tocar nada.
- El candado real está **en la base**: sin sesión, sin el módulo o sin motivo, no guarda —
  esconder el lápiz es cortesía, no seguridad. Cada corrección queda con **quién, cuándo y por
  qué** (en la lectura y en la bitácora de auditoría), y el teléfono del inspector **no puede
  pisarla** después.
- Solo toca la lectura del modo sombra: **ni las horas pagadas ni el horómetro de
  mantenimiento se mueven**.

#### 🕒 La corrección manual se ve en los dos reportes (26/09/2026)

Pedido textual: *"se esta modificando el horometro desde control pero en los reportes por jornada y
por horometro no se refleja, sincroniza eso, cuando es cambio sea manual que se refleje en el
reporte las horas el inicio y el fin"*.

**Por qué no se reflejaba.** El **Informe por jornada** se arma con las rondas (`machine_rounds`),
que es **lo que se paga**; el horómetro de trabajo vive en una tabla **aparte** (modo sombra). Ese
informe **no miraba esa tabla para nada**, así que una corrección hecha en Control no aparecía por
ningún lado. Y el reporte **⚙️ Horómetro** sí la leía, pero mostraba **solo las horas**: se veía un
número distinto sin poder saber de dónde salía ni si alguien lo había tocado.

**Qué cambia:**

- **⚙️ Horómetro** trae ahora dos columnas nuevas, **Inicio** y **Fin** — los números del tablero
  con los que la máquina arrancó y terminó el día — junto a las horas de siempre. Se apagan con la
  pastilla **🚫 Inicio / Fin**.
- **Informe por jornada**: bajo cada máquina sale **🕒 Horómetro: inicio → fin = horas**.
- Lo que se **corrigió a mano** desde Control sale marcado en **azul** con **✎ corregido a mano** y
  **el motivo que escribió quien lo corrigió**, en los dos reportes. El resumen del ⚙️ Horómetro
  cuenta cuántas lecturas se corrigieron.

> **⚠️ Esto no cambia ni un centavo de lo que se paga.** El horómetro de trabajo sigue en **modo
> sombra**: el informe por jornada paga con las horas de la ronda, igual que ayer. El horómetro se
> muestra **al lado**, para poder compararlos.

> **⚠️ Las horas se suman día por día**, no se resta el último número menos el primero. Restar las
> puntas contaría también los días que el papel **no** está mostrando (filtrados por empresa, por
> equipo o fuera del rango), y el total no cuadraría con la suma de los días listados.

> **Una lectura marcada como mala igual enseña sus números.** Es justo lo que hay que ver para ir a
> corregirla.

#### ⚙️ El final olvidado (24/09/2026)

**Y el inicio consciente (25/09/2026), la otra mitad:** si se toca «Iniciar jornada» con el
horómetro inicial **vacío**, el primer toque no inicia: sale «⚠️ Vas a iniciar SIN el
horómetro inicial» y el botón cambia a **«Iniciar SIN horómetro»**. O se escribe el número del
tablero, o se inicia sin él a propósito (aparato dañado o máquina sin horómetro) — y queda en
la bitácora «inició SIN horómetro inicial (avisado)». Nunca bloquea. El QR del operador no lo
necesita: ahí el inicial siempre fue obligatorio.

**Y el cierre consciente (mismo día, 24/09/2026), para que el olvido no pase:** si la máquina
marcó horómetro **inicial** hoy y se toca «Sí, finalizar» con el final **vacío**, el primer
toque **no cierra**: sale el aviso «⚠️ Vas a cerrar SIN el horómetro final» con el inicial a la
vista, y el botón cambia a **«Cerrar SIN horómetro final»**. O se escribe el número ahí mismo,
o se cierra sin él a propósito (tablero dañado, sin acceso) — y en ese caso queda **en la
bitácora** que esa jornada cerró sin horómetro, avisada. Las máquinas que no marcaron inicial
cierran igual que siempre, sin aviso ni paso extra: el horómetro sigue sin bloquear jamás una
jornada.
Caso real del estreno: un inspector cerró la jornada sin escribir el horómetro final, y la
pantalla ya solo le ofrecía iniciar la siguiente — cuyo campo precargado le mostraba el número
viejo, como si «le saliera el de inicio». Ahora:

- Si la jornada de **HOY** cerró con horómetro inicial y sin final, al abrir la máquina el
  inspector ve la caja **«⚙️ La jornada de hoy cerró sin horómetro final»** con el botón
  **⚙️ PONER HORÓMETRO FINAL**: escribe lo que marca el tablero, adjunta la foto y listo.
  **No hay que iniciar otra jornada para eso** (hacerlo pisaría el inicial verdadero).
- **Solo el mismo día** (la noche que cruza la medianoche, hasta las 9:00am). Un final puesto
  días después sin ver el tablero es un número inventado: eso es corrección de Control, con
  motivo obligatorio, cuando se construya ese editor.
- Solo **completa**: si la lectura ya tiene final, el botón no aparece y nada se pisa.
- Va por la misma vía validada del cierre (la base revisa retrocesos y saltos imposibles) y
  **no cambia ni un minuto de las horas ya cerradas**: el pago sigue por jornada.
- Queda **constancia en la bitácora** de quién lo puso, cuándo y en cuál máquina
  (HOROMETRO_FINAL_TARDE), y el horómetro vivo de la ficha se actualiza para que la precarga
  del día siguiente amanezca buena.

#### 🧾 «Otros» siempre con nombre (23/09/2026)
Pedido del cliente: «que la comida no caiga en Otros; si es hielo es hielo, si es vaso es vaso, si
es mango es mango, y la factura lo refleje con el nombre que corresponde».

- Al registrar un «Otros» (por empresa, por contacto o corrigiendo un día anterior) **hay que
  elegir qué fue**: hielo, agua, vasos… Sin nombre no se guarda. El aviso dice: «Para «Otros» hay
  que decir qué fue».
- El candado está **en la base**, no solo en la pantalla: un teléfono que tenga la app sin recargar
  tampoco puede colar un «Otros» sin nombre. Si ves ese aviso y no ves las opciones, recarga.
- **La factura y los reportes escriben el nombre** («Hielo», «AGUA», «Vasos»), nunca «Otros»,
  para todo lo registrado con nombre. Solo las entregas viejas que quedaron sin nombre siguen
  saliendo como «Otros»: esas se corrigen desde el editor poniéndoles el nombre.
- Las opciones salen de la lista de **💲 Precios y cuentas → 🧾 Platos**. Si en la lista hay dos
  nombres para lo mismo (por ejemplo «Hielo» y «Bolsa de hielo»), la factura muestra el que se
  eligió al registrar: conviene dejar uno solo y renombrar (el renombrado corrige también las
  entregas ya registradas).

### 4.13. Usuarios (solo administrador)

> ⚠️ **ARREGLADO EL 27/08/2026 — «elijo un rol al crear y me lo deja en otro».** Hasta esa fecha,
> al **crear** un usuario nuevo, el rol que se elegía podía perderse: el usuario quedaba como
> **conductor** y al entrar abría en la pantalla de **Surtir ⛽**, como si fuera chofer. Entrando
> otra vez al usuario y **cambiándole el rol sí funcionaba** — por eso parecía un capricho.
>
> No era capricho: crear y editar seguían caminos distintos, y el de crear tenía una lista de
> roles que se había quedado vieja. Cualquier rol que esa lista no reconociera se cambiaba por
> "conductor" **sin avisar**. Le pasó dos veces al mismo tipo de rol: primero a **Coordinador de
> Patio** y luego a **Coordinador de Inspectores**.
>
> **Ya no pasa: el rol que eliges es el que queda.** Y si por lo que sea no se pudiera fijar, la
> pantalla ahora **te lo dice** en vez de callarse, avisando que el usuario **sí se creó** (para
> que no lo intentes otra vez y choques con un usuario repetido).
>
> *(Requiere haber corrido `supabase/rol_coordinador_inspectores_enum.sql`. Ese archivo trae
> primero un bloque que solo lee y te dice si hace falta o no.)*
Para crear personas que usan el sistema y **decidir qué puede ver cada una**.

> ## 🗄️ Las cuentas ya no se eliminan (09/09/2026)
>
> Pedido del cliente: *«en los usuarios, se eliminan, esa opción ya no va: que no se eliminen, que
> se activen o desactiven, y que se puedan archivar»*. El botón de **Eliminar** desapareció de los
> dos sitios donde estaba (la lista y el modal de editar).
>
> **Por qué.** Hay **33 enlaces** desde otras tablas hacia la cuenta. **Ocho impedían el borrado**
> (órdenes, despachos, entradas de combustible, traslados, visitas de supervisor), así que el botón
> a veces simplemente fallaba. Los otros **25 eran peores**: dejaban borrar, y después las nóminas,
> las reparaciones, la asistencia y las dotaciones se quedaban **sin autor**, sin avisar a nadie.
>
> **Ahora hay tres estados, y solo se avanza de uno en uno:**
>
> | Estado | Qué significa | Dónde sale |
> |---|---|---|
> | **Activa** | Trabaja con normalidad | Apartado **Activos en uso** |
> | **Inactiva** | Sigue en la lista, apagada | Apartado **Activos en uso** |
> | **Archivada** | Guarda cuándo, por qué y quién la archivó | Apartado **Archivados** |
>
> Para **archivar** a alguien primero hay que **desactivarlo**. Para volver a activar a un
> archivado, primero **sacarlo del archivo** — y queda **apagado**: encenderlo es otro botón. Son
> dos pasos en las dos direcciones, a propósito.
>
> Archivar **pide un motivo obligatorio**: es lo que va a leer quien busque esa cuenta dentro de un
> año. La ficha guarda además **cuándo** y **quién** lo hizo.
>
> **Nadie puede desactivarse ni archivarse a sí mismo.** Y cada botón **aparece solo donde la
> acción es legal**: en una cuenta activa el botón de archivar sencillamente no está, así que la
> regla se ve antes de chocar con ella.
>
> Los archivados **tampoco salen ya** en las listas de escoger supervisor o coordinador.
>
> *(`01_usuarios_archivar.sql` **se corrió y se verificó el 09/09/2026**: devolvió las dos
> funciones, `archivar_usuario` y `desarchivar_usuario`. Ese archivo **no** va en el repositorio,
> porque es público.)*

> ### ✅ Qué significa «desactivar» (corregido el 09/09/2026)
>
> Hasta el 09/09/2026 desactivar **solo ordenaba la lista**: las cuatro puertas de permisos de la
> base (`current_role`, `is_staff`, `is_admin`, `can_write_module`) **no miraban si la cuenta estaba
> encendida**, así que un usuario «desactivado» entraba igual y conservaba todo. Era un agujero que
> ya existía, no algo que trajo el archivo.
>
> **Ya está cerrado.** Las cuatro puertas cuelgan de la misma función, así que se arreglaron todas
> con una línea: una cuenta apagada **no tiene rol**, y por lo tanto no pasa ninguna. Y como
> archivada implica apagada, un archivado tampoco. **Desactivar ahora sí le quita el sistema a la
> persona.**
>
> **Lo que sigue sin hacer, y hay que decirlo:** desactivar **no cierra el login**. La persona puede
> seguir entrando con su clave y encontrarse el sistema **vacío**, porque quien mira eso es la capa
> de permisos, no la de identidad. Tampoco invalida el token que ya tenga en la mano: queda una
> ventana corta en la que sigue leyendo lo que tenga abierto. Cerrarle la puerta de verdad es otro
> trabajo, en otra capa.

> **🔎 El buscador encuentra por cualquier dato (08/09/2026).** Pedido del cliente: *«en el
> apartado de usuarios, en el buscador, necesito poder buscar también por nombre de usuario, o por
> nombre de la cuenta o por cédula, porque solo me está dejando buscar por nombre personal»*.
>
> Tenía razón: el buscador de la lista miraba solo **el nombre de la persona y el rol**. Ahora usa
> **la misma regla que la Edición masiva**, que ya buscaba por todo. Escribe lo que tengas a mano:
>
> | Escribes | Encuentra |
> |---|---|
> | `dorianne` o `perez` | por **nombre y apellido** |
> | `dperez` | por **nombre de usuario** (con el que entra al sistema) |
> | `87654321`, `87.654.321` o `V-87.654.321` | por **cédula**, con puntos o sin ellos, y sirve un pedazo |
> | `inspector`, `admin`, `coordinador de patio` | por **rol**, tanto los fijos como los personalizados |
> | `bloqueado` | los que están **trancados por intentos fallidos** |
>
> No distingue mayúsculas ni acentos (*"martinez"* encuentra a *"MARTÍNEZ"*). Como las dos
> pantallas comparten la regla, lo que encuentras en una lo encuentras en la otra.

**✏️ Edición masiva (21-ago-2026):** en Usuarios, toca **"✏️ Edición masiva → Abrir"** para
cambiarle el permiso de un módulo a **muchas personas de una sola vez**, en vez de entrar y salir
de *"Editar"* una por una.
- **Agrupar por rol:** arriba hay una pastilla por cada rol que **tenga gente**, con su cantidad
  (los roles vacíos no salen). Marca uno o varios. Sin marcar nada = todos los roles.
- **Buscar por cualquier dato:** nombre, apellido, usuario, cédula, rol, o el estado escribiendo
  **"bloqueado"**. No distingue mayúsculas ni acentos (*"martinez"* encuentra a *"MARTÍNEZ"*).
- **Marcar:** toca a cada quien, o **"☑️ Marcar los N"** para marcar todos los que estén a la
  vista. Marcar **suma** a lo ya marcado, así que puedes buscar *"inspector"*, marcarlos todos,
  luego buscar *"operador"* y marcarlos también.
- **Aplicar:** abajo eliges el **módulo** (lista con buscador) y el **nivel** (Sin acceso /
  Lectura / Escritura / Full control), y le das al botón. Pide confirmación antes de guardar.

> ⭐ **El permiso de la persona le gana al rol** (21-ago-2026). Si le quitas el permiso a alguien,
> se lo quitaste — **no importa qué rol tenga**. Antes se tomaba el *mayor* entre el rol y el
> permiso, así que ponerle "Lectura" a alguien cuyo rol daba "Escritura" no le quitaba nada, y para
> bajar a una sola persona había que bajarle el módulo a **todo el rol** (y con eso se lo quitabas
> también a los demás que tienen ese mismo rol).
>
> Lo que ya funcionaba sigue igual: un permiso **mayor** que el rol también se aplica (rol sin ese
> módulo + "Full control" = full). Lo único nuevo es que ahora **también puede bajar**.
>
> ⚠️ **La única excepción: los administradores.** Siempre tienen full control y **ningún permiso se
> lo baja** — la pantalla te lo avisa antes de guardar. A un admin se le cambia el **rol**, no el
> permiso. Es a propósito: así nadie se deja fuera del sistema por error.
>
> 🗄️ **Para que valga también en la base de datos** hay que correr `supabase/permiso_le_gana_al_rol.sql`
> y **enseguida `supabase/permiso_catalogo_corregido.sql`** (el segundo corrige al primero: sin él se
> bloquea de más — ver abajo).
>
> ⚠️ **El permiso de Catálogo manda sobre el CATÁLOGO, no sobre toda la máquina.** Sin permiso de
> escritura en Catálogo no se puede **crear** ni **borrar** una máquina, ni cambiar los datos de su
> **ficha** (código, marca, modelo, serial, placa, empresa, clasificación, encargado, precio, fotos,
> QR bloqueado). Lo que **sí** se sigue pudiendo, si el permiso del módulo correspondiente lo
> permite, es **operarla**: jornadas, cambiar el estado desde Control de Maquinaria, horómetro de
> Mantenimiento, ubicación. Es a propósito: la tabla de maquinaria la escriben varios módulos y
> cerrarla entera dejaba a la gente sin poder trabajar. Sin eso, un **inspector** o un **operador** puesto en
> "Lectura" en el Catálogo deja de ver el módulo en el menú, pero la base todavía lo dejaría
> registrar máquinas si llega por otra vía (un enlace directo, el QR). Con el SQL corrido, la
> puerta queda cerrada de verdad.

**🏷️ Roles del sistema (roles FIJOS):** en Usuarios, toca **"🏷️ Roles del sistema →
Administrar"**. Ahí puedes:
- **Crear un rol** (ej. *Coordinador de Operadores*): le pones un **nombre** y eliges **qué módulos
  ve** (sin acceso / L / E / F por módulo).
- Ver los roles en una **lista buscable** y **quitarlos** (🗑️).

> Todos los roles son **FIJOS**: los que creas navegan por la **app normal** (pestañas + Más)
> mostrando solo los módulos que les marques. **Ya no hay "panel dinámico" aparte.** Así, con
> darle permiso a un módulo (ej. Inspecciones de Maquinaria) ya le aparece, sin configurar más.

**Rol asignado (unificado):** cada usuario tiene **UN solo rol**. En su tarjeta se ve
**"Rol asignado: X"**. Para elegirlo o cambiarlo:
- **Al crear** el usuario: en **"Rol asignado"** se abre una **lista desplegable** con **todos
  los roles** — los **del sistema** (admin, inspector, analista, operador, conductor, cocina,
  coordinador de patio) y los **personalizados** (los que creaste en 🏷️ Roles del sistema).
- **Al editar** el usuario: toca **"Rol asignado → Cambiar ▾"** y elige el nuevo rol.

Un usuario con un rol **personalizado** ve **SOLO** los módulos de ese rol (no ve el resto):
en las pestañas de abajo verá **Inicio** y **Más** siempre, y **Control / Mapa / Catálogo**
solo si su rol tiene ese módulo. (No puedes cambiar **tu propio** rol.)

> **Permisos EXTRA por usuario:** aunque tenga un rol, en **Editar usuario → "Permisos por
> módulo"** puedes **darle acceso adicional** a módulos que su rol no incluye (Lectura /
> Escritura / Full control, o el atajo **"✅ Full a todo"**). El sistema toma **el MAYOR**
> entre lo que da su rol y lo que le marcas aquí, así que ese permiso extra **SÍ** se aplica y
> el módulo le aparece. (Antes se ignoraba: podías darle full control y no le salía.)

**Catálogo de roles:** el administrador **crea, EDITA (✏️) y borra** roles FIJOS. Al
crear/editar eliges el **TIPO**:
- **📋 Módulos** — rol fijo que navega por la **app normal** (pestañas + Más) mostrando solo los
  módulos marcados.
- **📷 Coordinador QR** — el usuario ve un panel con **escáner QR** (surtir gasoil, avería,
  marcar máquina lista). No usa módulos.

No se puede **borrar** un rol si tiene **usuarios vinculados** (el sistema te avisa).

---

### 4.13b. Auditoría (bitácora — quién hace qué)

La ven **todos los administradores** (y quien tenga el permiso). Registra, con **fecha y hora**
(horario de Caracas) y **nombre y apellido** de quien lo hizo, todo lo que pasa en el sistema.
Además de las creaciones/modificaciones/eliminaciones de cada módulo, ahora registra **eventos**
que antes no quedaban:

- **🔑 Inició sesión** — quién entró y **desde qué dispositivo** (📱 teléfono o 💻 PC, con el
  sistema: Android/iPhone/Windows).
- **🚪 Cerró sesión (08/08/2026)** — antes no quedaba registrado; ahora el cierre de sesión también
  aparece en la bitácora.
- **📷 Escaneó** — qué **máquina** se escaneó (código) y a qué hora.
- **🟢 Inició jornada / 🏁 Finalizó jornada / 🟡 Parada** — la máquina, las horas y el motivo.

Se filtra por **día**, por **usuario** y por **tipo**. Tocando un renglón se ve el detalle
completo (quién, qué, a qué máquina, cuándo y desde qué dispositivo).

> **🔎 Buscar por un nombre que la máquina ya no tiene (24/10/2026, a pedido: «si yo busco APP26
> en auditoría me debería salir el día que le cambiaron el nombre»).** El buscador reconocía una
> máquina solo por su ficha **de hoy** (código, placa, serial, identificador, encargado, modelo,
> clasificación, referencia). Si le habían corregido el serial, el viejo ya no estaba en ninguna
> ficha y la búsqueda no traía nada. Ahora también mira el **antes y el después** de los cambios
> de esos mismos campos: escribir el serial, código o placa **viejo** trae **el cambio donde se lo
> quitaron** (con quién y cuándo, y «APP26 → el nuevo» al abrirlo) **aunque haya sido fuera del
> rango de fechas** que tengas puesto, y además la historia de esa máquina dentro del rango. Para
> ver toda su historia, marca *«🕘 Buscar en TODO el historial»* como siempre. Es una búsqueda
> liviana: solo revisa los cambios de máquinas y vehículos, no la bitácora entera.

> **🚜 «¿Quién puso esta máquina retirada?» — filtro propio (20/08/2026):** debajo del contador de
> acciones hay una casilla nueva: **«🚜 Estados de máquina — quién la retiró, reactivó o puso en
> espera»**. Al marcarla la bitácora deja **solo** las acciones que cambiaron el estado de una
> máquina, y cada una sale con su etiqueta de color y en criollo:
>
> | Etiqueta | Qué pasó | Columna real |
> |---|---|---|
> | ⬛ **RETIRADA** (fuera de servicio) | la sacaron de servicio | `operational` sí → no |
> | ✅ **REACTIVADA** (vuelve a servicio) | volvió a trabajar | `operational` no → sí |
> | ⏳ **EN ESPERA** por recepción | quedó esperando que control la reciba | `en_espera` no → sí |
> | 📥 **RECIBIDA** en control | salió de espera | `en_espera` sí → no |
> | 🗑️ **ELIMINADA** del catálogo | dejó de existir para el sistema | `active` sí → no |
> | ♻️ **RESTAURADA** al catálogo | volvió al catálogo | `active` no → sí |
> | 🔒 **QR BLOQUEADO** | al escanearla solo sale el logo | `qr_blocked` no → sí |
> | 💥 **BORRADA de la base de datos** | se borró la fila completa | — |
>
> **El dato ya estaba, pero enterrado.** Una máquina retirada aparecía como *«Fulano modificó
> Máquina · CARGADOR 01 (6 cambios)»* y había que abrir el renglón y leer columna por columna para
> dar con el `Operativa: sí → no` escondido entre los otros cinco. Con cien acciones por día, nadie
> lo encontraba. Arriba sale además el **conteo** (⬛ Retiradas · 4, ✅ Reactivadas · 1), y todo
> esto sale igual en el **PDF**.
>
> **🕘 Sin adivinar la fecha.** Con el filtro marcado se habilita *«🕘 Buscar en TODO el historial»*
> **aunque no escribas nada** en el buscador — nadie se acuerda del día en que retiraron una
> máquina, que es justamente lo que se viene a preguntar. Se puede porque con ese filtro la
> consulta se acota a máquinas y vehículos: la pantalla le pide **menos** a la base de datos, no más.
>
> **📋 Toda la información, al tocar el renglón.** El detalle de una acción sobre una máquina trae
> ahora, además del antes/después campo por campo, **la ficha de la máquina como está ahora mismo**:
> máquina con su placa/serial, identificador, clase y marca, empresa, encargado, zona/referencia,
> estado actual, si el QR está bloqueado, horómetro, y **«Retirada por / Retirada el»** y
> **«Reactivada por / Reactivada el»**. Esos dos últimos los guarda la **propia ficha de la
> máquina**, aparte de la bitácora: sirven aunque el retiro sea **anterior** a que se encendiera el
> seguimiento (18/08/2026).
>
> **⚠️ «Averiada» y «parada» no salen acá, a propósito.** Esos dos no son un campo de la máquina:
> se deducen en vivo de las averías y de las jornadas. Quién marcó una avería se ve en el módulo de
> **Mantenimiento / Averías**.

> **🚜 Retiros y "en espera" — ahora sí quedan registrados (18/08/2026):** el cliente reportó que
> no veía **quién retiraba una máquina** ni **quién la ponía o la sacaba de "en espera"**. Era
> cierto, y por dos motivos distintos:
>
> - **"En espera" no se guardaba en ninguna parte.** Ese interruptor se cambia desde **cinco**
>   pantallas (Equipos, Control de Maquinaria al sacar y al reingresar, el panel QR del
>   Coordinador, y Mantenimiento al cerrar una reparación). Todas escribían directo, sin dejar
>   rastro, y el vigilante que lo habría capturado solo (`trg_audit` sobre `machinery`) estaba
>   **apagado** desde antes del 10/08/2026.
> - **"Retirar" sí se guardaba, pero en otro sitio y solo la última vez.** Queda en la ficha de la
>   máquina, dentro de **Equipos** — no en Auditoría — y como es un campo de la máquina y no un
>   historial, **se sobrescribe**: si una máquina se retira y se reactiva tres veces, solo
>   sobrevive la última.
>
> Se encendió el vigilante de `machinery` (es un **catálogo** de ~200 filas que se editan de vez en
> cuando, así que no pesa). Desde ahora cada retiro, reactivación y cambio de "en espera" queda con
> **quién, cuándo y el antes/después**.
>
> **Y se lee en cristiano.** Antes la sección "Cambios" mostraba el nombre técnico de la columna:
> `en_espera: false → true`. Ahora dice **"En espera: no → sí"**, **"Activa: sí → no"**, **"Fecha
> de salida: ∅ → 18/08/2026"**. Además el cambio se ve **en la propia lista**, sin tener que abrir
> renglón por renglón: si fueron más de dos campos, se muestran los dos primeros y un **"+N más"**.
> Vale igual para el **PDF**.
>
> **Dos límites que conviene tener claros:**
> - **No recupera el pasado.** Lo que se hizo antes de encenderlo no quedó registrado y no se puede
>   reconstruir. Sirve de aquí en adelante.
> - **Las jornadas siguen sin registrarse.** El vigilante de `machine_rounds` se apagó el
>   09/08/2026 porque el sistema se estaba cayendo: los automatismos escriben esa tabla cada 10
>   minutos por cada una de las ~173 máquinas, y eso generaba entre 15 y 20 mil renglones de
>   bitácora **al día**. Mientras siga apagado, **ningún cambio de horas de jornada deja rastro**.
>   La salida es un vigilante que solo registre cuando hay **una persona** detrás y deje pasar el
>   ruido de los automatismos — pendiente de decisión.

> **🔎 A qué se le hizo — más contexto (08/08/2026):** además de máquinas, empleados y usuarios, la
> auditoría ahora también reconoce por **nombre** (no solo por ID) los **pagos de empresa** (nombre
> de la empresa), los **ingresos de combustible** (proveedor), los **traslados** por **vehículo/
> placa** y los **movimientos de tanque** (nombre del tanque) — así ya no queda ningún registro
> mostrando solo un ID crudo sin explicar a qué corresponde. Las **fechas** dentro del detalle de
> "qué cambió" (antes → después) ahora se muestran **legibles y con hora** (ej. 08/08/2026 03:15
> p.m.), en vez del formato crudo de la base de datos.

> **🔽 Filtros avanzados (08/08/2026):** junto al buscador hay un botón **"🔽 Filtros"** que abre un
> panel con **3 pestañas**:
> - **🔎 Filtrar:** accesos rápidos — **📅 Hoy**, **🗓️ Esta semana**, **🗑️ Solo eliminaciones**,
>   **💰 Solo cambios de dinero** — más selección **múltiple** de **MÓDULO** (ver el cuadro de
>   *«Los módulos son las secciones de la app»* más abajo) y **tipo de acción** (➕ Creó ·
>   ✏️ Modificó · 🗑️ Eliminó · 📋 Eventos de app). Se pueden combinar varios módulos y varias
>   acciones a la vez, y se suman al buscador de texto y al rango de fechas de arriba.
> - **📚 Agrupar por:** **Módulo**, **Usuario** o **Día** — en vez de una lista plana, los resultados
>   salen agrupados con encabezados **plegables** (toca uno para abrir/cerrar ese grupo).

> **🗂️ Los módulos son las SECCIONES de la app (07/09/2026).** Pedido del cliente: *«por módulo
> me imaginaba a Control, Inspecciones… la idea es que si busco por módulos, pueda ver los cambios
> que se hicieron en Nómina, o en Inspecciones, o en cualquier otro»*.
>
> Antes los módulos estaban cortados **por tabla de base de datos**, en once cajones, y uno solo
> —*«Maquinaria y flota»*— se tragaba el **Catálogo de equipos**, el **Control de maquinaria**, el
> **Servicio de averías**, el **Mantenimiento** y la flota. No había forma de preguntar *«¿qué se
> tocó en Control?»*. Ahora la lista es **el menú de la app, sección por sección**, en el mismo
> orden y con los mismos nombres:
>
> 🛻 Acarreo / Transporte · 🤝 Aliados · 🚚 Asistencia de camiones · 🚜 Catálogo de equipos ·
> 🍽️ Cocina y distribución de comida · ⛽ Combustible · 🛒 Compras · 🕒 Control de asistencia ·
> 🕐 Control de maquinaria (jornadas) · 💰 Control de pagos · 🏢 Empresas y tarifas · 🏭 Fabricación ·
> 📐 Geodesta · 🪖 Inspecciones (rondas de inspectores) · 🔍 Inspecciones de maquinaria · 📦 Inventario ·
> 🚿 Lavado de maquinaria · 🧰 Mantenimiento de maquinaria · 🧾 Nómina · 🏛️ Obras Públicas ·
> 👷 Operadores y coordinación · 🔧 Servicio de maquinaria (averías) · 👥 Usuarios y permisos ·
> 🚛 Viajes de camiones · 🔔 Avisos del sistema.
>
> Las secciones que dicen **«sin rastro aún»** (Fabricación, Geodesta, Lavado, Obras Públicas y
> Avisos) todavía **no dejan huella en la bitácora**: sus tablas no tienen auditoría. La pastilla
> está para que la lista sea el menú completo, y avisa para que nadie crea que «no pasó nada» ahí.
> **Margen de ganancia** no tiene pastilla propia: lo que edita es el costo en la **ficha** de la
> máquina, así que sale en 🚜 Catálogo de equipos. **Reportes** solo lee, no deja rastro.
>
> ⚠️ **El hueco del 09/08 al 07/09/2026.** Se comprobó en producción que el día de la caída por
> los crons la auditoría quedó **apagada en 32 de las 42 tablas**, no solo en las jornadas. Por eso
> Nómina, Inventario, Compras, Combustible (salvo despachos), las rondas de Inspecciones, las
> averías, Cocina, Aliados, Empresas, Pagos, Asistencia y los permisos de Usuarios **no tienen
> nada entre el 09/08 y el 07/09**, y eso no se recupera. El **07/09/2026** se corrió
> `supabase/auditoria_reencender_tablas_humanas.sql` y se verificó: **42 triggers encendidos**,
> solo el de las jornadas sigue apagado a propósito (esa tabla tiene su trigger de personas). Desde
> ese día esas secciones vuelven a grabar. Se midió antes de correrlo: entre 440 y 830 filas por
> día, un 4 % de lo que tumbó el sistema.
>
> **Cómo sabe de qué sección vino.** La bitácora guarda **qué tabla** se tocó, **no de qué
> pantalla** vino — y a la tabla de máquinas le escriben unas **20 pantallas**. Lo que desempata
> es la **acción**:
>
> | Lo que se hizo | Va al módulo |
> |---|---|
> | Inició / finalizó jornada, marcó **PARADA** | 🕐 Control de maquinaria |
> | Asignó la máquina a un inspector, escaneó su **QR** | 📋 Inspecciones |
> | Creó, editó o **retiró la ficha** de la máquina | 🚜 Catálogo de equipos |
> | Escaneó el **carnet** de un empleado | 👥 Nómina y personal |
> | Entró o salió del sistema | 🔑 Usuarios y permisos |
>
> ⚠️ **No se tocó la base de datos:** ni un trigger nuevo, ni una columna, ni una fila de más. Todo
> se reparte **al momento de mostrarlo**, sobre lo que ya estaba guardado — por eso **lo de antes
> del 07/09/2026 también sale repartido con las reglas nuevas**, sin tener que volver a guardar nada.
>
> **Si ves un solo módulo, revisa los filtros.** Con la pastilla **🚜 Estados de máquina** activa
> solo pasan retiros, reactivaciones y esperas, que son todos del mismo módulo: es normal que
> aparezca uno solo. Apágala para ver el resto.

> **🗂️ Agrupar por módulo, a la vista (20-ago-2026).** La fila **"AGRUPAR POR:"** quedó en la
> pantalla principal, debajo del contador de acciones: **Sin agrupar · 🗂️ Módulo · 👤 Usuario ·
> 📅 Día**, de un solo toque. Antes había que entrar al menú **🔽 Filtros → Agrupar**, y por eso
> casi nadie lo encontraba. Es el mismo ajuste, así que los dos lugares quedan sincronizados.
>
> Al elegir **🗂️ Módulo** aparece además, arriba de la lista, una fila de **totales por módulo**
> (`⛽ Combustible · 14`, `👷 Nómina y personal · 7`…): se ve **dónde se movió más** sin tener que
> abrir cada grupo.
>
> **Y ahora agrupa completo.** Había **once tablas auditadas que no estaban asignadas a ningún
> módulo** y caían todas en **"📁 Otro"** — entre ellas los **viajes de camiones**, los
> **movimientos de combustible**, los **períodos de nómina**, los **proveedores**, **Obras
> Públicas** y los **avisos del sistema**. O sea que medio sistema se veía como "Otro". Ya están
> repartidas, y se agregaron dos módulos nuevos al filtro: **🚛 Viajes de camiones** y
> **🏗️ Obras Públicas** (más **🔔 Avisos del sistema**). Una prueba automática
> (`npm run test:auditoria`) verifica que **ninguna tabla con auditoría vuelva a quedarse fuera**.
> - **⭐ Favoritos:** guarda la combinación **actual** de filtros (texto + módulos + acciones +
>   usuario + rango + agrupación) con un **nombre**, para volver a aplicarla luego **con un toque**.
>   Se guarda **en este dispositivo** (no se comparte entre usuarios).
>
> El **PDF** de auditoría ahora también indica **qué filtros estaban activos** cuando se generó.

> **🕘 Historial COMPLETO de una máquina, inspector o usuario (08/08/2026):** escribe en el
> buscador el código de la máquina, el nombre del inspector, del usuario o lo que necesites
> — y activa el interruptor **"🕘 Buscar en TODO el historial (ignora el rango de fechas)"**
> que aparece debajo. Así el buscador deja de limitarse al rango Desde–Hasta que tengas puesto
> y trae **todo** lo que le haya pasado a esa cosa desde siempre, sin tener que adivinar en qué
> fecha ocurrió. Sin ese interruptor, la búsqueda sigue funcionando igual que antes (dentro del
> rango de fechas elegido).
>
> **🔎 Buscar por cualquier característica:** no hace falta que el nombre exacto esté escrito en
> la bitácora — escribe una **placa**, un **serial**, una **cédula**, el **encargado**, el
> **modelo** o la **clasificación** de la máquina, y el buscador la encuentra igual (resuelve
> el dato contra el Catálogo y Usuarios antes de buscar en el historial).
>
> **📄 PDF con toda la información:** arriba de la lista sale un resumen rápido (➕ Creó · ✏️
> Modificó · 🗑️ Eliminó · 📋 Eventos) sin tener que generar nada. El PDF trae ese mismo resumen
> más quién tuvo más actividad, y por cada acción el **detalle completo**: a qué registro
> afectó y, si fue una modificación, **cada campo que cambió** (antes → después) — lo mismo que
> ves al tocar una fila en pantalla, ahora también impreso.

---

### 4.20. Surtir gasoil (por QR)

Se registra el surtido de gasoil escaneando el **QR de la máquina**, desde: el **Inspector**
(en su check-in), el **Coordinador de Patio** y los **Coordinadores QR**.

1. Toca **"⛽ Surtir gasoil"** y escanea el QR de la máquina.
2. Escribe el **HORÓMETRO** actual y los **LITROS** surtidos.
3. Toca **"Registrar surtido"**.

> La pantalla muestra el **SURTIDO total** (litros echados) y el **CONSUMIDO estimado**
> (horas desde el último surtido × rendimiento L/h de la máquina), para comparar.

---

### 4.21. Coordinador de Patio

Rol para controlar la **jornada y la entrada/salida de camiones** al patio, y reportar averías, por QR.

- **🕒 Jornada de camión** → escanea el **QR del camión** para **INICIAR** su jornada; al
  **escanearlo de nuevo** la **FINALIZA** (pide confirmar mostrando el total de horas). Las horas
  van a **Control de maquinaria** (turno día/noche) y la jornada aparece en **Inspecciones**.
  Debajo se ve la lista de **🟢 Camiones en jornada** (asistencia) con el tiempo transcurrido y un
  botón **🏁 Finalizar** por cada uno.
- **📷 Entrada / Salida** → elige **ENTRADA** o **SALIDA** del camión (queda con la hora).
- **⛽ Surtir gasoil** → horómetro + litros.
- **🛠️ Avería** → reporta la falla (va a Servicio).
- **🚚 Entrada y salida de camiones** → un **CALENDARIO**: cada día muestra cuántos camiones
  entraron (↓) y salieron (↑); toca un día para el detalle. (El administrador también lo ve
  dentro de *Inspecciones*.)

---

### 4.22. Panel Coordinador QR (preventivo, correctivo, almacén…)

Los roles con panel **📷 Coordinador QR** ven botones grandes: escanean el QR de la máquina y:

- **⛽ Surtir gasoil** (horómetro + litros).
- **🛠️ Registrar avería** (va a Servicio).
- **✅ Marcar máquina lista** → cierra las **averías pendientes** de esa máquina y la vuelve
  **Operativa**.

El panel también trae **Cambiar contraseña**, **Huella** y **Salir**.

---

## 4.23. Notificaciones (la campana) 🔔

Arriba a la derecha, junto a la fecha y hora, aparece una **campana 🔔** (solo para el **administrador**). Avisa de lo que va pasando en el sistema sin tener que revisar cada módulo.

Hoy te avisa cuando:

- **📝 Inventario:** alguien monta un **requerimiento**.
- **🛒 Compras:** se crea una **solicitud de compra**.
- **🛠️ Control:** se guarda un **cierre de control** (con el rango de fechas y cuántas máquinas).
- **⏱️ Mantenimiento:** una máquina **cruza un umbral de horómetro** (200/220/250 h) desde su
  último mantenimiento confirmado — también le llega al **supervisor**, no solo al administrador.

El **número rojo** sobre la campana es la cantidad **sin leer**. Toca la campana para ver la lista; toca un aviso para marcarlo leído e **ir directo al módulo**. También hay **"Marcar todo leído"**. Cada quien tiene sus propios "leídos" (que un admin lo lea no lo marca para otro) y se actualiza sola en línea.

---

## 4.24. Inspecciones de Maquinaria (control por equipo) 🔍

Módulo para inspeccionar **cada equipo**: qué herramientas/accesorios tiene y en qué estado, con su **REPORTE DE INSPECCIÓN** en PDF.

1. Entra a **"Más → 🔍 Inspecciones de Maquinaria"**.
2. Busca el equipo por **placa, serial o nombre** y tócalo (son los mismos equipos del **catálogo**, en orden A→Z natural).
3. Ves su **detalle** (placa/serial/empresa) y el **historial** de inspecciones. Cada una tiene **"📄 PDF"** (reimprimir), **"✏️ Editar"** (reabre el formulario con todos sus datos para corregir y regenerar el PDF) y **"🗑️ Eliminar"** (con confirmación).
4. Toca **"📋 REPORTE DE INSPECCIÓN (nueva)"**.
5. Pon **fecha y hora**, agrega los **ítems** (descripción, cantidad, serial/especificación y su **estado** con color 🟢 Bien / 🟠 Regular / 🔴 Falla), las **observaciones** y, opcional, el **inspector** y el **chofer/operador** (para las firmas).
6. Toca **"💾 Guardar y generar REPORTE DE INSPECCIÓN"**: se guarda en el historial y se abre el PDF (nombre **"REPORTE DE INSPECCION - <equipo>"**).

> **Control por equipo:** al hacer una inspección **nueva** se **precargan los ítems de la última**, así solo ajustas cantidades y estados sin reteclear todo.

### Carga masiva por Excel (versión web)

Arriba, junto al buscador, hay dos botones:

- **⬇️ Plantilla Excel:** descarga una plantilla con los encabezados y una hoja **"Máquinas (referencia)"** con los códigos/serial válidos para copiar.
- **⬆️ Carga masiva:** sube la plantilla llena para crear **muchas inspecciones de una vez**.

En la plantilla, **1 fila = 1 ítem** del inventario. En cada fila escribe el **código o serial de la máquina** y su ítem (descripción, cantidad, unidad, serial, estado y **nivel**: *bien / regular / falla*). Varias filas con la **misma máquina** se agrupan en **una sola inspección**; la fecha, hora, inspector, operador y condición general se toman de la **primera fila** de esa máquina.

Al subir el Excel, el sistema muestra una **vista previa por máquina** con su **tipo** y el inventario detectado (nº de ítems y semáforo), marcando **✓ lista** o **✕ error** (por ejemplo, si el código no existe o la máquina no trae ítems). Solo se cargan las **✓ listas**; las que tienen error se **omiten** (corrige la plantilla y vuelve a subirla). Toca **"💾 Cargar N inspección(es)"** para guardarlas todas.

---

## 4.24b. Geodesta (topografía) 📐

Módulo de **topografía**: levanta terreno, genera **curvas de nivel**, calcula **volúmenes de corte/relleno**, **inspecciona** en campo con GPS y foto, y **exporta** a CAD/GIS — todo ligado a las **obras/edificios** del sistema. Coordenadas de trabajo: **UTM SIRGAS-REGVEN 19N (EPSG:2202)**.

**Crear un levantamiento**
1. Entra a **"Más → 📐 Geodesta"** y toca **"＋ Nuevo levantamiento"**.
2. Escribe el **nombre**, elige la **obra/edificio** (catálogo de **Ubicaciones**) y la **tolerancia GPS** en metros; toca **"Crear levantamiento"**.
3. Toca el levantamiento para abrir sus pestañas: **Puntos · Mapa · Superficie · Volumen · Salidas**, y el botón **🧭 Inspecciones**.

**📋 Puntos** — Captura por **GPS** (rechaza tomas menos precisas que la tolerancia), **entrada manual** (N/E/Z o lat/lon) o **importación de CSV/TXT** (`P,N,E,Z,desc`, autodetecta encabezados). Cada punto lleva **capa/código**, se puede marcar como **punto de control (GCP)** o **excluir** (outlier). Exporta el CSV.

**⛰️ Superficie** — Genera el **MDT (TIN)** y sus **curvas de nivel** al intervalo elegido (0.5/1/2/5 m). Guarda **versiones** (para comparar en el tiempo); se dibujan sobre el mapa.

**📦 Volumen** — **Cubicación** de corte/relleno comparando **dos superficies** (avance entre fechas) o una superficie contra una **cota de diseño**. Da **corte, relleno y neto en m³**, con **mapa de diferencias** (🟥 corte, 🟦 relleno) y **reporte PDF**.

**🧭 Inspecciones** — Inspección de terreno con **GPS**, **checklist** configurable, hallazgos, **fotos**, firma y **estado** (pendiente/observado/aprobado), con **acta PDF** y mapa por estado.

**📤 Salidas** — **Perfil longitudinal** entre dos puntos, y **exportación** a **DXF** (AutoCAD), **KML** (Google Earth), **GeoJSON** (QGIS/ArcGIS → Shapefile/GeoPackage) y **LandXML** (proyectista y **guiado de maquinaria**: Trimble/Topcon/Leica). **Reporte técnico PDF** consolidado.

**📵 Campo sin señal** — Si capturas puntos sin conexión, quedan guardados en el teléfono y se **sincronizan solos** al volver la señal (aviso con botón **"Sincronizar"**). Las nubes densas se **agrupan** (clusters) en el mapa.

**Herramientas avanzadas** — 🌡️ **mapa de pendientes** y 🧊 **visor 3D** del terreno (en Superficie); ✂️ **secciones transversales** (en Salidas); 📐 **líneas de rotura** (breaklines) para que el MDT respete bordes de talud/vías/muros; 🛰️ **ortofoto propia** (capa base por URL de tiles XYZ/TMS) en el mapa; ✏️ **dibujar sobre las fotos** de inspección; y 🌊 **geoide N** para convertir la altura del GPS en **cota ortométrica** (sobre el nivel del mar).

> **Acceso por permiso:** módulo **"Geodesta"** en *Lectura* (solo ver), *Escritura* (crear/capturar) o *Full control* (eliminar). También existe el rol **"Geodesta"** para asignarlo directo a un usuario.

---

## 4.24c. Lavado de maquinaria 🚿

Módulo **aislado** para el personal de **lavado**: registra qué máquinas se lavan y lleva la cuenta de **cuántas veces al mes** se lavó cada una. No toca inspecciones, horas ni pagos — solo usa el catálogo de máquinas.

**Acceso:** se le da al usuario el rol **"Lavado de maquinaria"** (o el permiso del módulo en *Usuarios*). El lavador **escanea el QR de inicio**, se loguea con su usuario y cae **directo en su vista de lavado** en el teléfono.

**Vista del lavador (teléfono)** — tablero por estado:
- Dos columnas: **🚿 Por lavar** / **✅ Lavadas**, con un selector de periodo arriba (**Hoy · Semana · Mes**; por defecto Hoy).
- **"Por lavar"** = máquinas activas que todavía NO se han lavado en ese periodo. Al registrar el lavado pasan a **"Lavadas"**.
- **Registrar un lavado** (dos formas): (1) buscar la máquina en la lista y tocarla, o (2) botón **"📷 Escanear QR de máquina"** (el mismo QR que ya trae cada máquina). Se abre **"Registrar lavado"**: eliges el **tipo** (Exterior / Motor / Completo, y puedes **agregar** tipos nuevos), escribes una **observación** (opcional) y adjuntas una **foto** (opcional). Al tocar **"✅ Marcar como lavada"** queda registrado con la hora y tu nombre.

**Panel de PC** (*Más → 🚿 Lavado de maquinaria*) — **"Máquinas lavadas"**:
- Muestra, **por mes** (flechas ◀ ▶ para cambiar de mes), **cuántas veces se lavó cada máquina**, más dos totales arriba (lavados del mes · máquinas lavadas).
- Al **tocar una máquina** se abre el **detalle** con cada lavado de ese mes: fecha, tipo, quién lo hizo, observación y foto.

> Los datos de lavado viven en tablas aparte (`lm_*`) y no afectan a ningún otro módulo. Correr una vez `supabase/lavado_maquinaria.sql` en Supabase para crear las tablas.

---

## 4.25. Notas técnicas

> ⚠️ **Esto NO es para el usuario final.** Son notas de desarrollo fechadas que quedaron dentro
> de un manual escrito para que cualquiera lo entienda. Si buscas cómo usar el sistema, salta esta
> sección entera.
>
> 📌 **El SQL pendiente ya no se lleva aquí.** La lista buena y única está en
> **`supabase/PENDIENTES.md`**. Cualquier mención de «correr esto una vez» que encuentres suelta en
> este manual puede estar caducada; aquel archivo manda. (para quien administra el proyecto)

Pendientes que requieren una acción **manual** (fuera del código) para que algunas funciones nuevas
queden 100% operativas:

- **🔴 OBLIGATORIO — Sincronización en vivo de Inspectores y patio:** ejecutar manualmente
  `supabase/fix_realtime_publication.sql` en el **SQL Editor de producción de Supabase**. Agrega
  `public.machine_inspectors` y `public.truck_yard_logs` a la publicación `supabase_realtime`. Sin
  este paso, las pantallas de **CHECK MÁQUINA** y de **entrada/salida de camiones en el patio**
  siguen sin actualizarse solas en todos los dispositivos.
  - Nota: `supabase/inspector_asignacion.sql` ya intentaba agregar `machine_inspectors` a la
    publicación al final del archivo; si ese script ya corrió en producción, esa parte del fix es
    un no-op inofensivo.
  - La tabla `truck_yard_logs` no tiene un `CREATE TABLE` versionado en el repositorio (se creó
    directo en el SQL Editor de producción); conviene documentar/crear su DDL en un archivo
    versionado para no depender solo de la memoria del entorno de producción.
- **🔴 OBLIGATORIO — Alertas por horómetro:** ejecutar `supabase/horometro_alertas.sql` en
  producción. Agrega la columna `machinery.horometro_base`, hace el **backfill** inicial (las
  máquinas sin mantenimiento registrado arrancan en 0 h acumuladas, igualadas a su horómetro
  actual) y crea el **trigger/función** que dispara la notificación por la campana. Si se prefiere
  otro criterio de arranque para alguna máquina, ajustar manualmente esa columna después de correr
  el script.
  - Los **umbrales** (200/220/250 h) están escritos por partida doble, en
    `supabase/horometro_alertas.sql` y en `src/lib/horometroAlertas.ts`: si cambian, hay que editar
    **ambos** archivos en conjunto.
- **No requieren SQL nuevo** (reutilizan tablas/columnas ya existentes):
  - El filtro de inspectores y la tabla de ubicaciones del **Reporte de INSPECTORES** (usa
    `machine_inspectors.shift` y `supervisor_visits.visited_at`, ya existentes).
  - El **Reporte resumen por inspector** (usa `machine_rounds`, `maintenance_requests`,
    `machine_inspectors` y `machinery`, sin cambios de esquema).
  - Los equivalentes en **Bs (BCV)** de Nómina/Pago a personal y el **Excel de Pago a personal**
    (la tasa BCV ya se guarda en la tabla existente `bcv_rates`).
- **Pendiente de revisión visual** (no bloquea el uso, pero conviene chequear cuando se pueda):
  - El salto de página de la nueva **tabla de cambios de ubicación** del Reporte de INSPECTORES,
    con un caso real de máquina con 2+ cambios de ubicación en el día.
  - El layout de las nuevas líneas en **Bs** dentro de las tarjetas de Pago a Personal (se agregó
    texto/alto extra en varias tarjetas): revisar en el navegador (`npm run web`).
  - El botón **"📄 Reporte resumen por inspector"** se validó con `npx tsc --noEmit` (sin errores)
    pero no se probó todavía en un navegador real.
- **Pendiente de decisión del usuario:**
  - Confirmar si el match de **"JESÚS LOZADA"** para el botón 🗂️ SISTEMA en la Vista de Inspector
    (por nombre completo, sin distinguir mayúsculas/tildes) es suficiente, o si se prefiere
    matchear por **cédula/ID de perfil** en vez de `full_name` (el nombre podría cambiar si se
    edita el perfil).

### Continuidad de turnos / fecha operativa — equivalencia de campos (05/08/2026)

El cliente pidió modelar los turnos con campos `tipo` (DIA/NOCHE), `fecha_operativa`,
`fecha_apertura`, `fecha_cierre` y `estado` (ABIERTO/CERRADO), y corregir el cierre del turno
noche a medianoche. **Esos nombres de columna no existen en el esquema real** — se auditó el
código en vez de crearlos, para no duplicar el modelo de datos ni arriesgar el histórico sin
necesidad. Equivalencia real en `machine_rounds`:

| Pedido | Campo real | Nota |
|---|---|---|
| `tipo` | `jornada_shift` ('day'/'night') | |
| `fecha_operativa` | `round_date` | fecha en que ARRANCÓ el turno, nunca se reescribe |
| `fecha_apertura` | `jornada_start_at` | timestamp de inicio; `null` = jornada cerrada |
| `fecha_cierre` | (no se guarda un timestamp de cierre por separado) | el cierre se infiere de `jornada_start_at = null` + `day_hours`/`night_hours` ya sumadas |
| `estado` ABIERTO/CERRADO | `jornada_start_at is not null` | no confundir con la columna `closed` (esa es un flag de **congelamiento de facturación** en Control de maquinaria, sin relación con si la jornada está abierta) |

**Verificado, ya corregido desde el 03/08/2026:** el cron `supabase/auto_close_jornadas.sql`
cierra el turno DÍA a las 19:00 del `round_date` y el turno NOCHE a las **07:00 del día
siguiente**, con un candado que solo permite cerrar si la hora calculada es exactamente 7 o 19
(Caracas) — nunca a medianoche. El `round_date` se mantiene fijo en la fecha de apertura durante
todo el ciclo nocturno (mismo criterio en el cierre manual desde `SupervisorScreen.tsx`). Los
esquemas **12x6** y **12x12** también ya estaban diferenciados donde corresponde: cualquier
inspector humano real siempre trabaja con horas reales sin tope; el patrón 12x6/12x12 con tope
solo aplica a la maquinaria SIN inspector asignado, cargada por el usuario virtual "MAQUINAS
FALTANTES" (ver 4.8b). No se modificó código para este punto, solo se verificó contra el
comportamiento real y se documentó aquí la equivalencia.

### Enrutamiento por rol al iniciar sesión — mapa completo (corregido 05/08/2026)

**Reporte:** en el teléfono, casi todos los roles caían en la **Vista de Inspector**
(`SupervisorTabs`) en vez de su pantalla correspondiente — solo 3 casos tenían ruta propia en
teléfono (Chofer de combustible, Coordinador de patio, admin/Jesús Lozada con el botón SISTEMA).
El resto (operador, cocina, roles dinámicos, etc.) veía Inspectores igual que un inspector real,
aunque en **PC** esos mismos usuarios sí llegaban a su pantalla correcta. Causa: `RootNavigator`
(`src/navigation/index.tsx`) tenía dos árboles de decisión separados — uno "si es teléfono" (casi
un catch-all) y otro "si es PC" (con toda la lógica por rol) — y el de teléfono nunca reutilizaba
la lógica del de PC.

**Corregido:** se unificó en una sola cadena de condiciones, la misma para teléfono y PC. Mapa
completo de a dónde entra cada quien al iniciar sesión (login normal, sin escanear QR):

| Rol / tipo de panel | Pantalla | ¿Cambió con este fix? |
|---|---|---|
| Rol dinámico, panel **Chofer de combustible** | `FuelDriverStack` (surtir combustible) | No — ya era así en ambos |
| `coordinador_patio` | `PatioStack` | No — ya era así en ambos |
| **admin** / Jesús Lozada, en teléfono, sin tocar SISTEMA | Vista de Inspector + botón 🗂️ SISTEMA | No — ya era así |
| **admin** / Jesús Lozada, en teléfono, tocó SISTEMA (o en PC) | App completa (`Tabs`) | No — ya era así |
| `supervisor` (= **Inspector**) | `SupervisorTabs` (Revisar/Mapa/Catálogo) | No — ya era así en ambos |
| Rol dinámico, panel **Coordinador QR** | `CoordinadorStack` (su panel de escaneo) | **Sí, en teléfono** — antes caía en Inspectores |
| Rol dinámico, **solo módulos de combustible** (Tanques/Ingresos/Consumos/Traslados/Solicitudes) | **Directo a `CombustibleScreen`**, en teléfono | **Nuevo** — antes caía en Inspectores |
| Rol dinámico, módulos mixtos (combustible + otros, o ningún módulo de combustible) | App normal filtrada (`Tabs` + Más) | **Sí, en teléfono** — antes caía en Inspectores |
| `operador` | `OperatorScreen` | **Sí, en teléfono** — antes caía en Inspectores |
| `cocina` | `CocinaScreen` | **Sí, en teléfono** — antes caía en Inspectores |
| `analista` / `conductor` (sin rol dinámico asignado) | App normal (`Tabs` + Más) | **Sí, en teléfono** — antes caía en Inspectores |

Ningún flujo de **QR** (escanear máquina/empleado/aliado/comida) se tocó — esos siguen exactamente
igual, son rutas aparte que se resuelven antes de este mapa. Helper nuevo `esRolCombustible()` en
`src/navigation/index.tsx`: un rol dinámico se considera "solo combustible" cuando **todos** sus
módulos con permiso distinto de "Sin acceso" están dentro de {tanques, ingresos, consumos,
traslados, autorizaciones} — si tiene aunque sea un módulo fuera de ese grupo (ej. inventario,
equipos), ya no aplica la entrada directa y usa la app normal con pestañas.

### Enlaces (linking) por árbol de navegación y URL de inicio por rol (06/08/2026)

**Reporte:** en la versión web, el botón **"atrás" del navegador** podía dejar la app trabada o en
blanco. **Causa:** `src/navigation/index.tsx` armaba UN solo `linking` global mezclando las
pantallas de todos los árboles de rol (Tabs/"Más", SupervisorTabs, PatioStack, CoordinadorStack,
FuelDriverStack, CombustibleStack) como si fueran hermanas de un mismo navegador — ej. "Asistencia"
o "Manual" están anidadas bajo "Más" solo en algunos árboles, pero son pantallas de nivel superior
en otros. Ese descalce rompía la traducción entre URL y pantalla de React Navigation.

**Corregido:** el `linking` ahora se arma POR árbol de navegación (uno por cada fila de la tabla
de arriba), reflejando exactamente las pantallas reales de ese árbol — ya no hay una única config
"superset". Además, al iniciar sesión sin un link directo (el navegador cae en "/"), la app
reescribe la URL a la pantalla de inicio de ese rol, sin recargar:

| Rol / panel | URL de inicio |
|---|---|
| admin / rol genérico | `/inicio` |
| Inspector (`supervisor`) | `/revisar` |
| Coordinador de patio | `/patio` |
| Rol dinámico "Coordinador QR" | `/panel` |
| Chofer de combustible | `/surtir` |
| Rol dinámico solo-combustible, en teléfono | `/combustible-directo` |

Con esto, la barra de direcciones y el historial siempre arrancan desde una URL que sí resuelve a
una pantalla real, así que el botón "atrás" tiene a dónde volver. De paso se agregó al `linking` la
pantalla **"Mangueras hidráulicas"** (ver 3.x), que había quedado fuera por un descuido. No cambió
el comportamiento de "tocar Más = ver el menú" (ya funcionaba bien).

### Seguridad: fuga de sueldos/datos bancarios a sesión anónima (cerrada)

Se encontró y cerró una fuga real: `EmployeeCardScreen.tsx` (la "Ficha del trabajador" que se abre
al escanear el QR de un carnet, **sin login**) leía la fila completa de `employees`, exponiendo
`base_salary`, `bank_account`, `bank_holder`, `bank_cedula` en la respuesta y en el PDF "Ficha
completa" (sección "🏦 Datos bancarios"). `src/lib/jornada.ts` y `MachineQuickScreen.tsx` (inicio de
jornada por cédula, escaneo de carnet de operador) tenían el mismo patrón.

- Los 3 flujos ahora usan la función RPC pública `employee_public_lookup()` (solo columnas no
  sensibles) en vez de leer `employees` directo.
- **🔴 OBLIGATORIO — si no se ha ejecutado ya:** `supabase/fix_rls_anon_nomina.sql` en producción
  (crea la función + restringe `employees_read`, `staff_pay_items`, `staff_payments`,
  `company_payments`, `payrolls`). **El código ya está desplegado asumiendo que esa función
  existe** — si por algún motivo se revierte esa migración, se rompe el escaneo de QR en campo.
- **🔴 OBLIGATORIO — nuevo:** `supabase/fix_rls_anon_nomina_v2.sql` (follow-up, tablas sin uso
  anónimo: `staff_pay_periods`, `staff_pay_payments`, `staff_cargo_tariffs`, `staff_pay_config`,
  `payroll_periods`, `payroll_items`). Puro SQL, sin dependencia de código.

### Tramos de trabajo por máquina (nueva tabla, 03/08/2026)

Se agregó `public.machine_work_segments`: un historial auditable de cada tramo de trabajo
(inicio → fin) de una máquina, EN PARALELO a `machine_rounds.day_hours`/`night_hours` (que
**no se tocó** — siguen siendo la fuente de verdad para nómina y reportes, exactamente igual
que antes). Cada vez que se cierra una jornada (manual, por parada, automática a las 7am/7pm,
o por un ajuste manual de horas en Control de Maquinaria) se guarda un tramo nuevo, sin borrar
ni pisar nada anterior. Se ve desde el botón "🕒 Ver tramos" en Control de Maquinaria (sección
4.5, arriba).

- **🔴 OBLIGATORIO** — ejecutar `supabase/machine_work_segments.sql` en producción (crea la
  tabla; es aditivo, no afecta nada existente).
- Migración 100% aditiva: no se usó `DROP TABLE`, `DROP COLUMN`, `DELETE` ni `TRUNCATE` en
  ningún archivo de este cambio.
- Los días anteriores a esta fecha no van a tener tramos (no se puede reconstruir el detalle
  histórico), pero su total en `day_hours`/`night_hours` sigue siendo válido.

### Ronda de cierre de auditoría (03/08/2026)

- **✓ EJECUTADO (04/08/2026)** — `supabase/fix_realtime_publication_v2.sql`: completa la
  sincronización en vivo para `dispatches`, `fuel_intakes`, `transfers`, `stock_movements`,
  `tanks`, compras (`purchase_requests`, `purchase_orders`, `suppliers`) y nómina
  (`payroll_periods`, `staff_pay_periods`).
- **Opcional/baja prioridad, sin ejecutar** — `supabase/staff_pay_config.sql`: crea una tabla que
  falta en `schema.sql`, pero no bloquea nada en uso (el módulo de Pago a personal no depende de
  ella hoy). Si al pegarlo da `syntax error at or near "-"`, es que el copiado convirtió el `--`
  del comentario en un solo guion (típico al pasar el texto por un editor enriquecido/Notion/Word
  antes de pegarlo) — cópialo directo del archivo o del "Raw" de GitHub. No es necesario para que
  el resto del sistema funcione.
- **✓ EJECUTADO (04/08/2026)** — `supabase/schema_drift.sql`: deja versionadas dos columnas que ya
  existían en producción pero no en el repo (`profiles.cedula`, `machinery.viajes`/`precio_viaje`).
- **⚠️ Probar antes de confiar ciegamente, sin ejecutar** — `supabase/fix_stock_race_condition.sql`:
  agrega bloqueo (`select ... for update`) al validar stock disponible en despachos/traslados, para
  evitar que dos despachos concurrentes dejen un tanque en negativo. Se recomienda probar con dos
  despachos simultáneos en un entorno de prueba antes de confiar en producción.
- **Ya en el código, sin SQL pendiente:** el cierre manual de jornada nocturna ahora cierra contra
  la fecha en que se inició (no contra "hoy"); el horómetro final ya no acepta un valor menor al
  inicial; el reporte "Estado de máquinas" ya trae totales y firma del responsable.

### Bug de sesión: se cerraba sola y botaba al usuario de su pantalla (04/08/2026)

- **Reporte:** a los administradores se les cerraba la sesión sola y, al sincronizar, la app los
  sacaba de la vista en la que estaban.
- **Causa:** en el **teléfono**, Supabase solo renueva el token de sesión mientras la app está en
  primer plano. `AuthContext.tsx` nunca le avisaba a Supabase cuándo la app pasaba a segundo
  plano/primer plano, así que tras dejar la app en segundo plano varias horas el token vencía sin
  renovarse; al volver, la sesión ya no era válida y se cerraba sola (mostrando el login y
  perdiendo la pantalla en la que se estaba).
- **✓ Hecho, sin SQL** — `src/context/AuthContext.tsx` ahora escucha `AppState` de React Native
  (solo en nativo, no aplica a la versión web) y llama a `supabase.auth.startAutoRefresh()` /
  `stopAutoRefresh()` al entrar/salir de primer plano — el fix que la propia documentación de
  Supabase recomienda para React Native.
- **Si sigue pasando en la web (PC/navegador):** la causa más probable ahí es otra — varias
  pestañas abiertas con la misma cuenta (cada renovación de token invalida la anterior; si dos
  pestañas renuevan casi al mismo tiempo, una queda con un token inválido y se cierra sola). Avisar
  si se puede confirmar que pasa en PC (no solo en el teléfono) para atacar esa causa específica.

**Distinto pero relacionado — "al refrescar la pestaña del navegador me saca de la vista donde
estoy" (04/08/2026):** en `src/navigation/index.tsx` ya existía desde el 30/07 un mecanismo que
guarda en `localStorage` la pantalla/pestaña activa y la restaura al recargar la página — pero
tenía una condición que lo **desactivaba por completo en el teléfono** ("ahí la vista la fija el
rol/dispositivo"). Confirmado con pruebas reales en el navegador (Chrome DevTools emulando un
Android): navegar a otra pestaña en Inspectores y recargar siempre volvía a "Revisar", nunca
guardaba nada. **✓ Hecho y probado:** se quitó esa exclusión — ahora también persiste en teléfono,
guardando en una clave de `localStorage` distinta a la de PC (`NAV_STATE_V1_PHONE` vs
`NAV_STATE_V1`, porque el árbol de pantallas es diferente entre PC y teléfono). Probado en vivo:
recargar ahora sí mantiene la pestaña donde estabas.

### Analistas, RBAC, Coordinador de Inspectores y maquinaria no asignada (04/08/2026)

- **Sin SQL pendiente** — Asistencia para analistas: el rol `analista` ya tiene acceso de escritura
  al módulo `asistencia` por defecto (código en `AuthContext.tsx`), sin necesitar una fila manual en
  `module_permissions`. Si un admin le da explícitamente un nivel mayor a un analista puntual, ese
  nivel manda igual.
- **Sin SQL pendiente** — Coordinador de Inspectores: nuevo permiso de módulo
  `coordinador_inspectores` (se activa desde **Usuarios**, como cualquier otro permiso). Es
  ADITIVO: el administrador sigue pudiendo coordinar igual que siempre.
- **🟡 Opcional** — `supabase/fix_user_role_enum_drift.sql`: agrega el valor `'coordinador_patio'`
  al enum `user_role` de forma idempotente (se sospecha que ya existía en producción agregado a
  mano; el script no falla si ya está). Ejecutar si no se está seguro de que ya existe.
- **`supabase/auto_full_shift_no_asignada.sql` — SUPERADO, no ejecutar.** Quedó reemplazado por
  `supabase/maquinas_faltantes.sql` (ver siguiente sección), que sí tiene la definición de negocio
  ya confirmada por el cliente.

**Auditoría RBAC — mapeo de los 8 cargos pedidos a las pantallas ya existentes:**

| Cargo pedido | Estado hoy |
|---|---|
| Inspectores | Ya resuelto — rol fijo `supervisor` (etiqueta visible "inspector"), pantalla `SupervisorTabs`. |
| Personal de Cocina | Ya resuelto — rol fijo `cocina`, pantalla `CocinaScreen`. |
| Chofer de Camión de Combustible | Ya resuelto — `panel_type='chofer_combustible'` (rol dinámico), pantalla `FuelDriverStack`. |
| Coordinador de Patio | Ya resuelto — rol fijo `coordinador_patio`, pantalla `PatioStack`. |
| Administradores | Ya resuelto — rol fijo `admin`, app completa. |
| Coordinadores Preventivos | Requiere que un admin cree un **rol dinámico** nuevo en Usuarios (`panel_type='modulos'`) y le marque los módulos de Mantenimiento correspondientes — no requiere código nuevo. |
| Coordinadores Correctivos | Igual que el anterior: rol dinámico nuevo con los módulos de averías/reparaciones marcados. |
| Almacenistas | Rol dinámico nuevo con el módulo `inventario` (y `compras` si aplica) marcado. |
| Coordinador de Operadores | Rol dinámico nuevo con el módulo `operadores`/`control_maquinaria` marcado. |
| Coordinador de Inspectores | Ya resuelto en esta ronda — permiso de módulo `coordinador_inspectores` (ver arriba), no rol nuevo. |

> **Ojo con el teléfono:** los roles dinámicos (Preventivo/Correctivo/Almacenista/Operadores) que
> un admin cree en Usuarios funcionan bien en PC (ven su panel de módulos), pero **en el teléfono**
> hoy caen en la misma vista de Inspector que todos (no se interceptan aparte, como sí se hizo con
> `coordinador_patio` y `chofer_combustible`). Si alguno de estos cargos necesita trabajar
> principalmente desde el teléfono con su propio panel (no la vista de Inspector), avisar para
> agregar esa intercepción específica en `navigation/index.tsx`.

### Jornadas por turno, filtro "Suyas" y MAQUINAS FALTANTES (04/08/2026)

- **Sin SQL pendiente** — Inspecciones → "Jornadas de máquina": los botones "Expandir todo /
  Colapsar todo / Reporte resumen por inspector" se quitaron. En su lugar hay un filtro
  **☀️ Día / 🌙 Noche** que arranca solo en el turno actual (según la hora de Caracas) y se puede
  cambiar en cualquier momento; se combina con la búsqueda libre.
- **Sin SQL pendiente** — Coordinador de Inspectores (teléfono) → "✅ CHECK máquina → Asignar": al
  elegir un inspector, la lista arranca mostrando **solo sus máquinas** ("👤 Suyas"). Para
  reasignarle una máquina de otro inspector o agregarle una nueva, toca "Todas" y búscala — la
  reasignación funciona igual que antes en cualquiera de los 3 modos.
- **Sin SQL pendiente** — Nómina "Por período": si un empleado que ya estaba incluido en un período
  fue desincorporado (inactivo/suspendido) después, ahora se le ve un badge rojo "Desincorporado"
  junto a su nombre en el detalle del período. Es solo un aviso visual, no cambia el monto ya
  cargado ni quita a la persona de la lista.
- **✓ EJECUTADO en producción (04/08/2026)** — `supabase/maquinas_faltantes.sql`: creó un usuario
  **virtual** "MAQUINAS FALTANTES" (cuenta de sistema, nunca inicia sesión — no borrarlo) y activó
  2 cron jobs, ya corriendo:
  - `assign_missing_to_placeholder()` cada 15 min: a cualquier máquina operativa que le falte
    inspector en el turno día y/o noche, se lo asigna automáticamente a MAQUINAS FALTANTES (se ve
    igual que cualquier inspector real en "Resumen"/"Jornadas de máquina").
  - `auto_full_shift_placeholder()` 1 vez al día (00:15 Caracas): le carga **12h** al turno día y/o
    **6h** al turno noche de "ayer" a toda máquina cuyo turno siga en manos de MAQUINAS FALTANTES
    (18h si le faltan los dos). En cuanto un inspector/supervisor reasigna ese turno a una persona
    real desde la app (como siempre se ha hecho), el cron deja de tocarlo.
  - Impacta horómetro, alertas de mantenimiento y nómina — vale la pena revisar `machine_rounds` /
    `machine_work_segments` (filtrando `source = 'auto_full_shift'`) en los próximos días para
    confirmar que el resultado es el esperado. Para desactivarlo si hace falta:
    `select cron.unschedule('assign-missing-to-placeholder');` y
    `select cron.unschedule('auto-full-shift-placeholder');`.

### Bolqueta/toronto sin asignar: jornada 12x12 (04/08/2026)

Pedido del cliente: las bolqueta/toronto (camiones) que quedan **sin inspector asignado** (y por
tanto caen automáticamente en el usuario virtual **MAQUINAS FALTANTES**) deben trabajar **12x12**
(12h día + 12h noche = 24h), no las 18h (12h día + 6h noche) que traían por defecto. Las bolqueta/
toronto que **sí tienen un supervisor real** asignado deben trabajar con total normalidad — horas
reales, mismo flujo de "Iniciar/Finalizar jornada" que cualquier otra máquina, sin el trato especial
que tenían antes (antes se les forzaba a cerrar a la 1:00am con horas fijas 12/6 sin importar quién
las manejara). Solo el usuario "máquinas sin asignar" se ve afectado por este cambio.

- **🔴 SQL pendiente — correr en este orden en Supabase → SQL Editor:**
  1. `supabase/backup_antes_12x12_camiones.sql` — respaldo de las jornadas/segmentos de camiones
     antes del cambio (por si hay que comparar o revertir).
  2. `supabase/cap_truck_hours.sql` — actualizado: el tope de horas (antes 12 día / 6 noche fijo
     para TODO camión) ahora solo aplica mientras el turno siga en manos de MAQUINAS FALTANTES, y
     el tope de noche sube a 12 (antes 6). Si el turno es de un supervisor real, ya no hay tope.
  3. `supabase/auto_close_jornadas.sql` — actualizado: se quitó el cierre especial a la 1:00am con
     horas fijas para camiones. Ahora un camión con supervisor real cierra igual que cualquier
     máquina (7pm día / 7am noche, horas reales).
  4. `supabase/maquinas_faltantes.sql` — actualizado: `auto_full_shift_placeholder()` ahora genera
     12h+12h (24h) para bolqueta/toronto sin inspector, y sigue en 12h+6h (18h) para el resto de
     maquinaria sin inspector. Al final del script corre una asignación inmediata (no hay que
     esperar los 15 min del cron) para poner al día cualquier máquina que hoy no tenga inspector.
  - No se tocan datos históricos — el cambio solo afecta jornadas nuevas hacia adelante.
  - Impacta horómetro, alertas de mantenimiento y nómina de las bolqueta/toronto sin asignar (pasan
    de acumular 18h/día a 24h/día) — vale la pena revisar los próximos días.

### Cierre final de UI/UX: modo oscuro, skeletons y estados (04/08/2026)

- **Sin SQL pendiente** — Se auditaron sistemáticamente los ~45 archivos con color fijo del
  diagnóstico original (repartidos en 4 lotes en paralelo) y se corrigieron los que realmente se
  veían mal en modo oscuro (fondo claro fijo + texto oscuro fijo, o viceversa): banner "⏰
  Recordatorio de pagos" de Control de Pagos (tenía texto blanco fijo sobre un fondo que en oscuro
  queda casi ilegible), texto de turno "abierta" en Asistencia, alerta de consumo de combustible en
  Control de Maquinaria, y el botón "Enviar a reparación"/badge de avería en Mantenimiento de
  Maquinaria. El resto de colores fijos revisados (pines de mapa, botones sólidos con texto blanco,
  esquemas categóricos de más de 3-4 valores, y todo lo que solo se usa para exportar PDF/Excel) se
  dejaron igual a propósito — no son el mismo bug.
- **Sin SQL pendiente** — Nuevo `SkeletonList` (en `src/components/ui.tsx`) reemplaza el spinner que
  dejaba la pantalla en blanco mientras carga, en las 11 pantallas que blanqueaban TODA la pantalla
  (no solo una lista con su cabecera ya visible): fichas/QR (AliadoCard, AliadoInfo, EmployeeCard),
  Asistencia de camiones, Cocina, Comida, Compras, FoodCompany, las 6 sub-vistas de Inventario,
  Supervisión y Supervisor.
- **Sin SQL pendiente** — El estado de VISITA a una máquina (trabajando/parada/no está), que
  `SupervisorScreen.tsx` y `SupervisionScreen.tsx` definían cada uno por su lado con los mismos 3
  colores hex, ahora vive en un solo lugar (`VISIT_STATUS_META` en `src/lib/statusMeta.ts`) y ambas
  pantallas leen de ahí.
- **Sin SQL pendiente** — Nómina "Por período": el cliente pidió, además del badge "Desincorporado"
  agregado antes, poder filtrar esa misma lista — ahora hay un buscador por nombre y los mismos 3
  chips de "Por persona" (Activos/Todos/Inactivos-Desincorporados) en el detalle del período,
  combinables con el filtro de cargo que ya existía.
- **Sin SQL pendiente** — Nómina "Por período" (ampliación el mismo día): cada persona tiene un
  checkbox y hay un botón "Seleccionar todos" que marca a los que están visibles según el filtro
  activo (p. ej. filtrar a "Inactivos/Desincorporados" y seleccionarlos todos). El botón Excel
  exporta SOLO a los seleccionados si hay alguno marcado; si no hay ninguno, exporta todos
  (respetando el filtro de cargo, como siempre). El PDF del período no cambió, sigue exportando
  todo.
- **Sigue sin hacer, a propósito:** el aumento de fuente de metadatos (10–11px → 12–13px) del
  diagnóstico original — es un cambio transversal a toda la app, alto riesgo de romper
  layouts ajustados y no se puede verificar sin QA visual real; y las notificaciones push
  (`expo-notifications`) — requiere credenciales de push y un Edge Function nuevo, fuera de alcance
  hasta que se confirme que se quiere construir.

---

## 4.26. Fabricación (MRP): Mangueras hidráulicas + maestros de manufactura

**"Más → 🏭 Fabricación"** abre un panel con 4 tarjetas: **Mangueras hidráulicas** (Fase 1, ya en
producción — ver abajo), **Centros de trabajo**, **Recetas (BoM)** y **Rutas de producción**
(Fase 2, maestros de manufactura — ver 4.26b). Todas comparten el mismo permiso de módulo
(`mangueras`, etiquetado "Fabricación" en la matriz de permisos) — no hace falta otorgar accesos
por separado.

### 4.26a. Mangueras hidráulicas (Taller)

Primera fase del módulo de **Fabricación (MRP)**. Lleva el control de cada
**manguera hidráulica** confeccionada o reparada en el taller para la flota: qué máquina la lleva,
qué trabajo se hizo, cuánto costó, si ya está instalada y si su pago ya está autorizado y pagado.

> **Acceso y permisos:** este módulo es **restringido por defecto** ("Sin acceso"), igual que
> Compras o Uniformes — un administrador debe otorgarlo explícitamente desde **Usuarios →
> permisos por módulo** (o en un rol dinámico). Se llega desde **"Más → 🏭 Fabricación → Mangueras
> hidráulicas"**. Los 3 niveles de permiso hacen exactamente esto:
> - **Lectura:** solo puede ver el listado, los filtros y el total invertido. No ve el botón
>   "+ Nueva manguera" ni los botones de acción de cada tarjeta.
> - **Escritura:** además puede **registrar mangueras nuevas**, editarlas, marcarlas
>   **"🔧 Marcar instalada"** y **enviarlas a autorización de pago** ("📤 Enviar a autorización").
> - **Full control:** además de todo lo anterior, es el ÚNICO nivel que puede **aprobar el pago**
>   con el botón **"✅ Aprobar y marcar pagado"** — por ejemplo, se le da este nivel puntual a
>   **Chelia**, igual que se hizo antes con Diana para Uniformes.

**Registrar una manguera nueva:**
1. Toca **"+ Nueva manguera"**.
2. Llena el **Código de la manguera** (la numeración física, ej. "87-AC"), elige la **Máquina**
   (buscador del catálogo de maquinaria existente), la **Descripción del trabajo**, la **Fecha**,
   el **Costo (US$)** y el **Proveedor** (a quién se le paga).
   - 💵 **Proveedor del catálogo:** el proveedor se **elige del catálogo de Proveedores** (puedes
     crear uno nuevo escribiéndolo) y es **obligatorio**.
   - 🧾 **Cuenta por pagar automática:** al guardar, el sistema **crea sola** una cuenta por pagar
     al proveedor por el costo de la manguera, visible en **Más → Cuentas → Por pagar**. Queda
     **sincronizada**: si cambias el costo se actualiza el monto, y cuando la manguera se marca
     **✅ Pagada**, la cuenta se **salda** automáticamente. Convive con el flujo de aprobación
     (Chelia) — es el mismo dato visto desde Cuentas.
   - 🏭 **Máquina o empresa externa (fuera de la flota):** si la manguera **no** es para una máquina
     de la flota, activa el interruptor **"Es para una máquina o empresa externa"**. Se oculta el
     selector de máquina y aparece un campo para **escribir libremente** el nombre de la máquina o
     empresa externa. En la lista y en el reporte PDF sale marcada con **🏭 · Externa**.
   - La **Descripción del trabajo** es ahora un campo de **varias líneas**: escribe el detalle
     completo del trabajo (se desplaza si es largo).

> **Filtrar por origen:** encima de los filtros de estado hay una fila **Todas / 🚜 Flota /
> 🏭 Externas** para separar las mangueras de la flota de las de máquinas/empresas externas. Al
> elegir **🏭 Externas** se limpia el filtro por equipo (las externas no tienen máquina de la flota).
3. Deja el **Estado de instalación** en *En proceso* (o *Instalada*, si ya se montó). Guarda: queda
   con estado de pago **⏳ Pendiente por pagar** automáticamente.
4. Cuando se instale, toca **"🔧 Marcar instalada"** en su tarjeta.
5. Cuando el trabajo esté listo para cobrarse, toca **"📤 Enviar a autorización"**: pasa a
   **📤 Pendiente por autorización**. Esto **genera una alerta (campana)** para los
   administradores, igual que un requerimiento de compra. Solo desde ahí, quien tenga
   **Full control** puede tocar **"✅ Aprobar y marcar pagado"**, que la deja en **✅ Pagado**
   y guarda **quién aprobó y cuándo** (queda visible en la tarjeta: "Aprobado por … el …").
   - 📄 **Autorización (PDF):** con la manguera en autorización o ya pagada aparece el botón
     **"📄 Autorización (PDF)"**, que descarga un documento de la manguera con la **firma del
     Director General (Jesús Lozada)** — para enviárselo a autorizar o archivarlo. Mientras no
     esté pagada sale la línea para firmar a mano; una vez pagada, sale la firma escaneada.

> 💰 **Cuenta por COBRAR automática (a quién se le factura):** además del proveedor, cada manguera
> pide ahora una **Empresa a cobrar**, un **Encargado** (a quién se le cobra — desplegable con opción
> de **agregar** uno nuevo) y un **Margen de cobro (%)** (por defecto 30 %). Tanto la **Empresa a
> cobrar** como el **Encargado** son **listas PROPIAS de mangueras**: podés agregar una empresa o un
> encargado nuevo escribiéndolo y **NO se registran en el catálogo** de Empresas ni en el resto del
> sistema — quedan solo dentro de mangueras. Al guardar, el sistema
> crea sola una **cuenta por cobrar** a esa empresa por **costo + margen**, visible en
> **Compras → 💰 Por cobrar**. Queda sincronizada con la manguera (si cambia el costo/margen se
> ajusta el monto). Los campos aplican también a las mangueras **externas**.
>
> ⚠️ **SI LEISTE ESTE MANUAL ANTES, ESTO CAMBIÓ (23/08/2026).** Hasta esa fecha había una
> **excepción con CHELI**: sus mangueras no generaban cuenta por cobrar, porque el encargado
> estaba marcado "no cobrar" en el catálogo. **Eso se acabó. Hoy TODOS los encargados generan
> cuenta por cobrar, CHELI incluido.** Basta con que la manguera tenga **empresa** y
> **encargado**; el flag "cobrar" ya no se mira. Si venías sin revisar los cobros de CHELI,
> revísalos: ahora están ahí. *(Lo aplica `supabase/mangueras_cobrar_todos_encargados.sql`, que
> además creó hacia atrás las cuentas que faltaban. Si no se ha corrido, hay que correrlo.)*
> - 🧾 **Recibo de cobro (PDF):** cuando la manguera es cobrable, su tarjeta muestra el botón
>   **"🧾 Recibo de cobro"**, que descarga un recibo imprimible con la **máquina** a la que se le
>   hizo el cambio de manguera (código + serial, o el cliente externo), la empresa, el encargado, el
>   costo, el margen y el **monto a cobrar**.
>   - 🚜 **Ficha de la máquina en el recibo:** si la manguera está **enlazada a una máquina de la
>     flota**, debajo del monto a cobrar sale la **ficha de la máquina con su FOTO** — la misma que
>     ves en **Servicio de maquinaria**: tipo, marca, modelo, serial, placa, identificador, empresa y
>     encargado. Así quien recibe el cobro ve de una vez a qué equipo se le hizo el trabajo. La ficha
>     va **en la misma hoja** (el recibo sigue siendo de una página). Las mangueras **externas** (y las
>     de una máquina que no se pudo cargar en ese momento) salen **igual que siempre**, sin ficha: el
>     recibo nunca se deja de generar por eso.

> 🛒 **Aprobación desde Compras:** para que el **gerente** no tenga que entrar al módulo de
> Mangueras, todas las mangueras **pendientes** aparecen también en **Compras → pestaña 🔧 Mangueras**.
> Desde ahí puede **enviar a autorización** y **aprobar el pago** (solo si la manguera está
> **instalada**) sin salir de Compras. La manguera se sigue **creando** en su módulo; Compras solo la
> **refleja** para aprobarla más rápido.

> 🗑️ **Eliminar una manguera NO aprobada:** mientras la manguera **no esté aprobada/pagada**
> (cualquier estado distinto de ✅ Pagado), su tarjeta muestra un botón **"🗑️ Eliminar"** —
> tanto en el módulo de **Mangueras** como en **Compras → 🔧 Mangueras**. Pide **confirmación** y,
> al borrar, elimina también la **cuenta pendiente** (por pagar/cobrar) que había generado, para
> no dejarla colgada sin manguera. Una vez **aprobada/pagada** el botón **desaparece**: ese
> registro ya **no se puede borrar** y queda como constancia contable.

> ✏️ **Editar una manguera YA aprobada:** se puede **corregir** una manguera incluso después de
> aprobada/pagada con el botón **✏️ Editar**. Al guardar, su estatus cambia a **"✏️ Modificada y
> aprobada"** — sigue contando como aprobada, pero deja **constancia** de que se editó. El estado de
> instalación queda **bloqueado** y la **cuenta por pagar sigue saldada**; solo se re-sincroniza el
> **monto** si cambiaste el costo. *(Requiere correr una vez `supabase/mangueras_modificada_aprobada.sql`.)*

**Filtrar por máquina (trazabilidad):**
En la tarjeta **"🚜 Filtro y consulta por equipo"**, busca la máquina por **código, serial o
placa** y elígela. La lista y el recuadro de **total invertido** (en US$ y su equivalente en Bs a
la tasa BCV del día) quedan acotados a esa sola máquina — útil para ver, por ejemplo, todas las
mangueras hechas para una excavadora puntual y cuánto ha costado en fallas de mangueras. Toca
**"✕ Quitar filtro"** para volver a ver todas. También hay chips para filtrar por **estado de
instalación** (En proceso / Instalada) y **estado de pago** (Pendiente / En autorización /
Pagado), y un buscador de texto por código, descripción o proveedor. El **total invertido**
respeta siempre cualquier combinación de filtros activos, con o sin máquina elegida.

**Por empresa y por rango de fechas (13/10/2026, a pedido):** debajo de Flota/Externas hay
pastillas con las **empresas dueñas** de las máquinas con fabricaciones — eliges una y salen solo
las fabricaciones de sus máquinas (las externas quedan fuera, porque no tienen máquina de la
flota). Y el botón **«📅 Filtrar por rango de fechas»** (nace apagado) abre dos calendarios
(desde/hasta, propone del 1.º del mes a hoy) que cortan por la **fecha de la fabricación**.
Los dos filtran la lista, el **total invertido** y el PDF, y el papel **declara** en su
subtítulo la empresa y el rango elegidos.

**Reporte PDF:**
Toca **"📄 Reporte de confección y pago"**: genera un PDF con el listado que estás viendo (con
los filtros aplicados), el **total invertido**, el detalle de cada manguera (código, máquina,
fecha, descripción, costo, proveedor, estado de instalación, estado de pago) y **quién la
registró** y **quién aprobó el pago**.

### 4.26b. Centros de trabajo · Recetas (BoM) · Rutas de producción (Fase 2)

Datos maestros para planificar y costear fabricación. Se llega desde el panel
**"Más → 🏭 Fabricación"**.

**🏗️ Centros de trabajo:** el lugar donde se produce — una máquina, un área o una cuadrilla.
"+ Nuevo centro de trabajo" pide código, nombre, tipo, la máquina asociada (si el tipo es
"Máquina"), capacidad por hora y los costos de mano de obra y de máquina por hora (para costear
después una orden de fabricación).

**📋 Recetas (BoM):** elige un **producto terminado** del inventario (marcado como tal con
`item_kind`) para ver o crear sus versiones de receta. Cada versión tiene una lista de
**componentes** (producto que consume, cantidad por unidad de salida, unidad, % de merma esperada
y sustitutos opcionales). Solo puede haber **una receta "🟢 Activa" por producto** — la base de
datos lo garantiza: si intentas activar una segunda, sale el aviso "Ya hay una receta activa para
este producto — desactívala primero".

**🛣️ Rutas de producción:** elige un producto terminado para ver o crear sus rutas — la secuencia
de **pasos** (cada uno en un centro de trabajo, con minutos estándar) que sigue la materia prima
hasta terminar el producto. Cada paso puede marcarse como **punto de control de calidad**
(📷 Foto / 📏 Medición / ✅ Aprobación) con una nota de especificación. Los pasos se reordenan con
las flechas ⬆️⬇️. Igual que las recetas, solo puede haber **una ruta "🟢 Activa" por producto** a
la vez.

### 4.26c. Órdenes de Fabricación (MO) y Órdenes de Trabajo (WO) (Fase 3)

Convierte los maestros en producción real. Se llega desde **"Más → 🏭 Fabricación"**.

**📦 Órdenes de fabricación:** "+ Nueva orden" pide el producto terminado y la cantidad a
fabricar; la app toma automáticamente la receta y la ruta **activas** de ese producto. En el
detalle de la orden (código **MO-####**, asignado solo):
- Cada insumo de la receta muestra un semáforo 🟢🟡🔴 contra el stock real de Inventario.
- **"📤 Solicitar faltantes"** crea un requerimiento de compra (el mismo módulo de Compras de
  siempre) con lo que falta.
- **"▶️ Iniciar producción"** genera una Órden de Trabajo por cada paso de la ruta.
- **"🔒 Cerrar orden"** registra en Inventario el consumo de cada insumo y la entrada del
  producto terminado — no se puede deshacer, pide confirmación.

**🧰 Órdenes de trabajo:** lista de todas las tareas por centro de trabajo, con filtro por estado
y buscador. Al entrar a una: asignar operario, **iniciar/pausar/reanudar/completar/cancelar**,
registrar avance de cantidad, reportar una falla (la pausa con el motivo) y — si el paso es un
punto de control de calidad — **aprobar o rechazar**, lo que bloquea "Completar" hasta resolverlo.
Cada acción queda en una bitácora con quién y cuándo.

### 4.26d. Kiosco de planta y Reportes de Fabricación (Fases 4 y 5)

**🖥️ Kiosco de planta:** pensado para una tablet en el taller. Elige tu centro de trabajo, luego
la orden de trabajo, y ahí botones grandes: **INICIAR** (pide escanear tu carnet o escribir tu
cédula — no hace falta cuenta propia), **PAUSAR/REANUDAR**, **REGISTRAR CANTIDAD**, **REPORTAR
FALLA/PARADA** (con motivos rápidos) y **FINALIZAR**. Si el paso es de control de calidad y sigue
pendiente de aprobar, el kiosco no deja finalizar — hay que aprobarlo desde "Órdenes de trabajo"
en oficina. Se llega desde **"Más → 🏭 Fabricación → Kiosco de planta"** (permiso propio
`fabricacion_planta`, separado del resto de Fabricación).

**📊 Reportes de Fabricación:** OEE (Disponibilidad × Rendimiento × Calidad) por rango de fecha y
centro de trabajo, con banda de color, y costeo por orden (estimado vs. real, con la diferencia
resaltada) — se puede completar el costo real de una orden ya cerrada si falta. Botón de exportar
en PDF.

---

## 4.27. Acarreo / Transporte 🚛

Módulo para **trasladar maquinaria en chutos y bateas/lowboys**: desde el registro de la flota y
los choferes hasta la orden de acarreo, la ejecución del viaje (check-in/out con fotos y firma) y el
control de costos. Se entra por **"Más → 🚛 Acarreo / Transporte"**. El acceso es **por usuario**
(módulo `acarreo` en la matriz de permisos; un administrador lo habilita en Usuarios). Es
**independiente** de "Traslados", que mueve combustible entre tanques.

### 4.27a. Datos maestros (lo primero que se carga)

- **🚛 Chutos:** camiones de arrastre — placa, capacidad de arrastre (t), kilometraje y estado
  (operativo / en taller / inactivo). Avisa cuántos km faltan para el mantenimiento.
- **🛻 Bateas / lowboys:** remolques — tipo, ejes, capacidad de carga (t) y dimensiones útiles.
- **👷 Choferes:** nombre, teléfono, licencia con vigencia y disponibilidad (disponible, en ruta,
  de reposo, suspendido). Avisa si la licencia está vencida. Se puede enlazar a un usuario del sistema.
- **🚜 Equipos a trasladar:** se toma la máquina del Catálogo y se le carga su **peso y dimensiones**
  (sirven para validar que no supere la carga del remolque). No crea máquinas nuevas.
- **🏢 Clientes y proyectos:** emisor y receptor. Los **externos** (a los que se factura) usan
  tarifario; los internos solo controlan costos.
- **📍 Ubicaciones:** obras, almacenes, talleres, minas y pozos de origen/destino.
- **📄 Documentos y vencimientos:** permisos de carga pesada, pólizas, revisiones técnicas y
  licencias — con su fecha de vencimiento (disparan alertas).

Todo se busca por sus características y las listas salen en orden natural A→Z.

### 4.27b. Órdenes de acarreo y validaciones automáticas

**"Acarreo → 📋 Órdenes de acarreo"** es cada viaje. Se elige **origen y destino**, el
**chuto + remolque + chofer** y los **equipos a trasladar** (multi-selección con búsqueda; muestra
el peso total en vivo frente a la capacidad del remolque). Al guardar, el sistema **valida solo**:

- **Peso:** si la suma del peso de los equipos supera la capacidad del remolque o el arrastre del
  chuto (bloqueo suave). También avisa si algún equipo no tiene el peso cargado.
- **Vencimientos:** si la licencia del chofer o algún documento del chuto/remolque están vencidos.
- **Solapamiento:** si el chofer, el chuto o el remolque ya tienen otro viaje en esa ventana de fechas.

Las alertas rojas son **bloqueo suave**: avisan y, si de verdad hace falta, un **administrador**
puede marcar "Forzar guardado". Los avisos amarillos (vencimientos, solapamiento) no bloquean.

**Estados del viaje:** Programado → En carga → En tránsito → En descarga → **Completado** (o
**Cancelado** con motivo). Desde el detalle de la orden se avanza el estado y cada cambio queda en
la **bitácora**.

### 4.27c. Ejecución del viaje (check-in / check-out)

Desde el **detalle de la orden**, según el estado, aparece la acción que toca:

- **📦 En carga → Check-in de salida:** nivel de combustible, cauchos y fajas/cadenas de amarre OK,
  observaciones y **fotos "antes"/"amarre"**. Al guardar, la orden pasa a **EN TRÁNSITO**.
- **🚚 En tránsito:** registrar **incidencias** en ruta (mecánica, clima, permiso, alcabala). El
  botón **"Llegó"** la pasa a **EN DESCARGA**.
- **📥 En descarga → Check-out de recepción:** estado de la maquinaria a la llegada, **fotos
  "después"** y **FIRMA** (nombre de quien recibe + foto de la firma/recepción). Al confirmar, la
  orden queda **COMPLETADA**.

Cada inspección, foto e incidencia queda guardada en la orden.

### 4.27d. Control de costos y tarifario

- **💵 Costos del viaje** (en el detalle de la orden): registra **combustible** (con litros →
  **rendimiento km/L**), **viáticos** de comida/hospedaje (con **foto del comprobante**), **peajes**
  y otros. Arriba muestra el **total**, los **viáticos otorgados vs. comprobados** y el rendimiento.
- **🧾 Tarifario** (Acarreo → Financiero): precios **por km, por tonelada, por hora o tarifa plana**,
  general o por **cliente/ruta**. Para los clientes **externos**, la orden calcula sola la
  **valorización sugerida** (según la tarifa más específica que aplique) y la puedes **guardar**.

### 4.27e. Documentos PDF y panel (KPIs + alertas)

- **📄 Documentos** (en el detalle de la orden): **Guía de traslado** (para el chofer, con la
  maquinaria y espacios de firma salida/llegada), **Acta de recepción** (estado pre/post con **fotos**
  y **firma** de conformidad) y **Liquidación de viaje** (gastos, viáticos otorgados vs. comprobados,
  combustible/rendimiento e incidencias). Desde la **lista de órdenes**, el botón **"📄 Consolidado"**
  descarga el resumen de los acarreos según el filtro elegido.
- **📊 Panel** (Acarreo → Operación): **KPIs** — total de acarreos, tiempo promedio de tránsito, %
  a tiempo (On-Time), costo por km — y **alertas**: documentos/licencias **vencidos o por vencer**
  (30 días), **mantenimiento** de unidades por km recorridos y **viajes retrasados** en ruta.

---

## 4.28. Guías descargables por rol (PDF)

Dentro de **Más → Manual / Ayuda**, arriba de los temas del manual, hay una tarjeta
**"📄 Guías descargables"** (plegada por defecto — toca el encabezado para desplegarla): un PDF
corto (una "hoja de referencia") por cada rol, con los pasos exactos de la aplicación — pensado
para **imprimir o enviar por WhatsApp** a alguien que trabaja desde el teléfono y necesita el paso
a paso a mano.

> Disponible para **todos los usuarios** (no depende de ningún permiso de módulo): cada quien
> puede descargar la guía de su propio rol, o la de cualquier otro si necesita ayudar/entrenar a
> alguien.

Hay una guía para cada uno de estos roles (no incluye al Administrador: ya tiene acceso al manual
completo y no le hace falta una hoja de referencia de campo), cada una con sus propios pasos y
mockups de pantalla:

- 🪖 **Inspector** — iniciar sesión, escanear la máquina y llevar la jornada (iniciar/finalizar/parada).
- 👷 **Operador** — registrar tu jornada y el combustible, con usuario o identificándote por QR con tu carnet.
- 🍽️ **Cocina** — verificarte y entregar comidas escaneando el carnet (torniquete o por persona).
- 🚚 **Coordinador de Patio** — jornada de camiones, entrada/salida, surtir gasoil y reportar averías.
- ⛽ **Chofer de Combustible** — elegir/escanear la máquina y registrar el surtido.
- 📷 **Coordinador QR** — surtir gasoil, reportar avería y marcar una máquina lista, todo por QR.
- 📊 **Analista** — marcar la asistencia del personal (tu acceso garantizado) y el resto de módulos según tus permisos.
- 🚛 **Listero (Viajes de camiones)** — buscar el camión, registrar un viaje con un toque y corregir la hora de los tuyos.

Toca **"📄 Descargar"** junto al rol que quieras: se genera el PDF al instante (no se guarda nada
en el servidor) y se abre para imprimir/guardar (en PC) o compartir (en el teléfono), igual que
cualquier otro reporte del sistema.

---

## 4.29. Ajustes
Se llega desde **Más → Ajustes**. La **apariencia** (modo oscuro/claro) y la **seguridad**
(contraseña, huella/Face ID) viven en la **tuerca ⚙️** del encabezado, no aquí — ver 5. En
Ajustes solo quedan:

- **Cerrar sesión.**
- **⬇️ Descargar respaldo .sql (23/09/2026)** *(administradores, en computadora)*:
  descarga un archivo **`.sql`** con los datos de **todas las tablas** (máquinas, jornadas,
  empleados, pagos, inventario, ventas, compras, contactos…), **listo para volver a meterlo en
  Supabase**. Desde el **27/09/2026 lo ve TODO administrador** (antes estaba restringido a
  cuentas designadas y el resto de admins abría Ajustes y solo veía «Cerrar sesión»).
  *(Requiere correr `supabase/respaldo_sql.sql`.)*

  > **Antes salía en .json y se dejaba 75 tablas.** El `.json` solo se podía mirar; el `.sql`
  > se pega en **Supabase → SQL Editor** y se restaura. Y la lista de tablas estaba **escrita a
  > mano** en el código: envejecía con cada módulo nuevo, así que de **107 tablas con datos el
  > respaldo solo se llevaba 32** — quedaban fuera `machinery_locations` (7.105 filas),
  > `camion_viajes` (4.448), `cuentas`, `suppliers`, `purchase_orders`, los servicios de
  > maquinaria… Ahora **la lista se lee de la base**, así que se entera sola de cada módulo nuevo.

  > **Antes también se colgaba.** No tenía tope de tiempo: si una consulta se quedaba esperando,
  > la pantalla se quedaba pegada en *"Respaldando 5/45: machine_rounds…"* **para siempre**. Ahora
  > cada consulta tiene **45 segundos**; y desde el **02/12/2026**, las tablas con fotos o
  > documentos pesados adentro (como `actas_recepcion`, ~3 MB por acta) **se bajan en lotes
  > pequeños** (de 2 en 2 filas, mostrando el avance en vivo), **reducen solas el lote** si una
  > consulta se corta por tiempo o peso, y parten los `INSERT` grandes para que no se trabe al
  > restaurar. Si aun así una tabla falla, se marca como fallida y **el respaldo sigue con las demás**.

  > **⭐ Y ya no miente.** Si alguna tabla no se pudo leer, **se dice con su nombre**: en la
  > pantalla y en la primera página del archivo, en mayúsculas. Un respaldo incompleto que parece
  > completo es peor que uno que falla — nadie lo revisa hasta el día que hace falta restaurarlo.
  > Si lees *"⚠️ Respaldo descargado PERO INCOMPLETO"*, vuelve a generarlo antes de confiar en él.

  > **Qué NO trae:** solo **datos**. No trae el esquema (tablas, índices, funciones, triggers ni
  > permisos: eso vive en los archivos de `supabase/`), ni la bitácora `audit_log` (más de 100 mil
  > filas de auditoría, no de datos del negocio), ni las tablas `backup_*`, `bkp_*`, `respaldo_*`,
  > `rls_backup_*` y `permisos_backup_*`, que ya son respaldos viejos guardados dentro de la
  > propia base (los tres últimos prefijos se excluyeron el 27/09/2026, cuando los admins ganaron
  > lectura sobre ellas y habrían empezado a colarse al archivo). **Tarda unos minutos: no cierres la
  > pestaña.** Cada INSERT lleva `on conflict do nothing`, así que restaurarlo sobre una base que
  > ya tiene datos **no duplica nada**: solo mete lo que falta.

> **👤 Con qué cuenta estás dentro (14/08/2026):** al abrir la **tuerca ⚙️** del encabezado, arriba
> a la derecha —al lado del título "⚙️ Ajustes"— se muestra **tu nombre** y, debajo, tu **👤 usuario
> de inicio de sesión** (el mismo con el que entras, máximo 10 caracteres). Sirve para saber de un
> vistazo con quién quedó abierta la sesión, sobre todo en las computadoras y teléfonos que usan
> varias personas. Si dice *"sin usuario asignado"*, es que a esa cuenta todavía no le cargaron el
> usuario: pídeselo al administrador (**Más → Usuarios**).

---

## 4.30. Obras Públicas 🏛️

Módulo **aislado** para los **supervisores externos de Obras Públicas**. Ellos manejan las
**jornadas, averías/paradas, visitas y ubicación** de SUS máquinas asignadas, **sin afectar** el
módulo de inspectores. Lo único que se comparte con el resto del sistema es la **ubicación** (se
ve en el mapa y el catálogo).

- **Asignar máquinas:** desde el **Catálogo → botón 🏛️ Obras Públicas** eliges el supervisor (de
  los usuarios con ese rol) y le asignas máquinas **por lote o individual**. La máquina le aparece
  al supervisor en su teléfono ("🏛️ Mis máquinas").
  > **Cualquier empresa (17-ago-2026):** el listado ya NO está limitado a GOLDEN y LICCIONE. Salen
  > **todas** las máquinas del catálogo (operativas y averiadas), de cualquier empresa. Darle o quitarle
  > una máquina a Obras Públicas es cosa de marcarla acá; ya no hace falta tocar el código.
  > **Acarreo por VIAJES (14-ago-2026):** en el "▾ Detalle" de cada edificio, el m³ acarreado ya
  > NO se teclea a mano — se ingresan los **viajes por tipo de vehículo** y el m³ se **calcula solo**:
  > 🚛 **Camión Volteo Toronto = 18 m³/viaje** · 🚚 **Chuto con Volqueta = 25 m³/viaje** (ej.: 4 viajes
  > Toronto = 72 m³). Hay una tarjeta **"🚚 m³ acarreados totales"** (teléfono y PC) que suma todo el
  > acarreo. Al marcar **"✅ Frente entregado"**, los m³ acarreados deben **cuadrar** con los m³ removidos;
  > si no, sale un aviso con la diferencia.
- **Vista del supervisor (teléfono):** arriba ve una fila de **tarjetas resumen**
  (**m³ removidos hoy · edificios de hoy · máquinas asignadas · trabajando · averiadas · m³ totales · m³ acarreados totales**);
  tocar "Trabajando" o "Averiadas" **filtra** la lista, y tocar "m³ removidos hoy" / "Edificios hoy" /
  "m³ totales" abre el **módulo de m³ por edificio**. Por cada máquina registra **visita (GPS)**,
  **inicia/finaliza jornada**, marca **avería o parada** y **actualiza ubicación**.
- **POR USUARIO (sesión) en el teléfono:** cada supervisor ve y maneja **solo SUS** edificios y m³
  (los del otro le son indiferentes). Los **m³ removidos hoy**, los **edificios de hoy** y el **Reporte
  del día** son de su sesión. Lo **único compartido** entre todos es **m³ totales** (el acumulado global
  de toda la operación). En el **panel de PC** todo se ve **consolidado** (todos los supervisores).
- **m³ removidos (por EDIFICIO, ya NO por máquina):** con el botón **⛰️ Removidos hoy · por edificio**
  se abre un módulo aparte. Elige el edificio (la lista está **agrupada por sub-sector**: El Palmar,
  Los Corales…) y escribe los **m³ removidos hoy** de ese edificio. La **primera vez** de cada edificio
  se teclea además el **m³ acumulados (base)**; luego el acumulado **crece solo** con los removidos de
  los días siguientes (acumulado = base + Σ removidos posteriores). Puedes **editar (✎)** o **borrar (🗑)**
  lo del día. Los **acumulados de todos los edificios/supervisores se consolidan en el panel de PC**.
- **Detalle por edificio (reporte diario):** en cada edificio del módulo de removidos hay un
  **▾ Detalle** que despliega los campos del reporte diario: **m³ acarreados, viajes,
  maquinaria en uso / inoperativa, cuerpos (supervivientes / fallecidos),
  actividades del día** y un interruptor **✅ Frente entregado**. **Maquinaria en uso** y **maquinaria
  por requerimiento** se marcan con **check** (multi-selección) sobre la **lista de máquinas asignadas**
  a ese supervisor (más las externas que agregues). La de **en uso** trae además un **buscador** (por
  **código, serial, placa o empresa**) y muestra en cada máquina su **serial · placa · empresa**.
  Es **opcional** y se guarda con el
  mismo botón **Guardar** (un edificio se guarda aunque no tenga m³ si le pusiste detalle).
- **Enviar por WhatsApp (📤):** el botón **"Enviar reporte por WhatsApp"** arma el **texto del reporte
  del día por edificio** (agrupado por sub-sector, con solo las líneas que tienen dato, y los
  **totales del día** al final) y abre WhatsApp con el mensaje listo para enviar. Usa lo **ya
  guardado**, así que **guarda primero**.
- **Reporte del día (📋 Reporte del día):** es **SOLO LECTURA** — ahí **no se ingresa nada**, **TRAE**
  lo que la supervisora ya cargó hoy por edificio en **⛰️ Removidos hoy**. Muestra los **totales del día**
  (removidos, acumulado, acarreados, viajes, edificios, cuerpos) y el **detalle por edificio** (m³,
  maquinaria en uso/inoperativa/requerimiento, cuerpos, actividades, entregado), con **📤 Enviar reporte
  por WhatsApp** al final.
- **Panel de Obras Públicas (Más → 🏛️ Obras Públicas):** panel de **admin/coordinador** que
  **agrega todo el módulo** (todos los supervisores):
  - **KPIs (solo del DÍA):** máquinas asignadas · trabajando ahora · averiadas/paradas · **m³ del día** ·
    edificios de hoy. **Tocar una tarjeta abre su detalle**: máquinas asignadas → lista con su supervisor;
    trabajando/averiadas → esas máquinas; m³/edificios → los edificios atendidos hoy con sus m³. La vista
    muestra **solo lo del día**; lo único que se mantiene y crece es el **Acumulado desde el inicio**.
  - **📚 Histórico (por día, buscable):** botón bajo los KPIs — cada día queda guardado; se filtra por
    **rango de fechas** y por **todas las características** (edificio, sub-sector, supervisor, maquinaria,
    actividad…). Muestra el registro por edificio de cada día (m³, acarreo, maquinaria, cuerpos, actividades).
  - **Reporte de Actividades:** consolida el reporte del día de todas las supervisoras (m³
    removidos, m³ acarreo, cuerpos, traslado camión) y muestra los **acumulados desde el inicio**.
    El admin ajusta la **base acumulada** con **⚙️ Editar base** (m³ base, cuerpos base y fecha de corte).
  - **m³ removidos hoy por edificio:** lista los edificios tratados hoy con sus **m³ del día** y su
    **acumulado** (base + días posteriores). Es la **suma consolidada de todos los supervisores**.
  - **Gráficos:** distribución por estado · **Acarreo Total** (máquinas activas por día, 7/30). El
    gráfico de Acarreo Total es **interactivo**: al **tocar un día** muestra el **detalle** de ese día
    (máquinas con actividad, con **serial · placa · empresa** y horas).
  - **Registros de acarreo:** muestra los **10 más recientes** (máquina con serial · placa · empresa,
    supervisor, estado y fecha). El botón **📚 Ver histórico completo** abre el histórico **buscable**
    por **rango de fechas** (Desde/Hasta) y por **todas las características** (máquina, serial, placa,
    empresa, supervisor, estado…), con **📤 Reporte del histórico por WhatsApp** de lo filtrado.
  - **Estado de flota en campo** (con su supervisor) y **tabla de últimas visitas**.
  - Filtra por **supervisor** con los chips; toca un **KPI** para filtrar la flota.

> Las horas y estados de Obras Públicas **NO** tocan los reportes ni los pagos del módulo de
> inspectores — son datos aparte (tablas `op_*`). Solo la **ubicación** se sincroniza con el
> mapa/catálogo.

---

## 4.31. Viajes de Camiones (Listeros) 🚛

Bitácora de **viajes de los camiones de volteo** (regreso/entrada de la máquina = un viaje),
registrada en campo por los **listeros** — uno por ubicación, cada uno con su propio usuario. Se
entra por **"Más → 🚛 Viajes de camiones"**. El acceso es **por usuario** (módulo
`viajes_camiones`; un administrador lo habilita en Usuarios, sin necesidad de crear ningún rol
nuevo — ver 4.13). El **nivel** decide qué se ve:

- **Lectura** (13-nov-2026) → vista de **consulta y reportes**: permite ver la bitácora, resúmenes del día, cubicaje y volumen, reportes en PDF y la Lista completa de viajes con sus filtros por frente, formato y listero. El registro y la modificación de viajes quedan completamente deshabilitados.
- **Escritura** → vista del **listero**: buscar el camión, registrar viajes y ver/corregir los suyos.
- **Full** → además, el **panel de la jefa/administración**: todos los listeros combinados, por
  listero individual, resumen, metas, alerta y reporte.

> **🧑‍🔧 Responsables propios de camiones y 📥 viajes ya registrados (23-nov-2026, solo nivel Full).**
> En **Viajes de camiones → Panel de información → ⚙️ Configuración → «🧑‍🔧 Responsables de camiones»**
> se crea un responsable del módulo (nombre y teléfono/cédula/nota opcionales; **no** es un usuario,
> no tiene login y no toca el `encargado` del catálogo) y se le asigna **un camión, varios o todos**
> desde el buscador. Un camión le trabaja a **un responsable vigente a la vez**: cambiarlo **cierra**
> la vigencia anterior y **abre** otra; nada se borra y el historial sigue consultable con 📜.
>
> El responsable queda **congelado en cada viaje** al registrarlo, igual que la placa. Por eso la
> **Lista completa**, el **Informe operativo**, el **Pago por viajes** y el **Pago por peso** pueden
> filtrar por uno o varios responsables (se suman dentro del eje y se combinan con los demás filtros)
> y llevar la columna **«Le trabaja a»**. La **«Sin responsable»** reúne los viajes viejos y los de
> camiones sin asignar. En cambio, la **lista de camiones, las metas y las taras** usan el responsable
> **vigente hoy**, no el congelado.
>
> **Para traer viajes anteriores:** dentro del panel de cada responsable, **«📥 Traer viajes ya
> registrados»**. Se elige **operación** (Miyamoto / TFI / cualquiera — al responsable llamado
> «Miyamoto» se le marca Miyamoto solo), **jornadas** de 7am a 7am (vacío = todo el histórico;
> atajos *Ayer* y *Últimos 7 días*) y **camiones** (los marcados arriba o todos). Primero se toca
> **«👁 Contar viajes»**: dice cuántos viajes **sin responsable** se pueden marcar y cuántos **ya
> tienen** responsable. Después **«📥 Marcar N viaje(s)»** pide confirmación y deja auditoría.
>
> ⚠️ **Regla de oro:** solo se completa el responsable de viajes que **no tenían**. Nunca se
> sobrescribe un nombre ya congelado, no se borra nada, no cambia *«Le trabaja a hoy»* y no toca
> pesos ni pagos. Es **idempotente**: correrlo otra vez no marca nada. Necesita el **SQL aditivo en
> Supabase** y su **respaldo previo** (tabla de copia de los viajes). Para corregir un viaje que ya
> tiene responsable se usa **✏️ Editar viaje**, uno por uno, no esta herramienta.
>
> **🛡️ Operación persistente y respaldo automático (27-nov-2026).** El teléfono del listero guarda
> en memoria su última elección de **🏗️ Operación (Miyamoto / TFI)** para que recargar la página o
> aplicar una actualización no la deje en blanco. Si aun así no hay operación marcada y el CDT es
> compartido, al registrar (o cargar a mano) se toma de respaldo automático el responsable vigente
> del camión si es «Miyamoto» o «TFI», o el formato de tique asignado al listero si lleva ese
> nombre. Además, la tarjeta **📑 Soporte de Medición / Valuación (Miyamoto)** muestra una alerta
> amarilla cuando en el período existen viajes sin operación asignada (con sus folios y placas) para
> que nunca falten viajes en silencio.

### Vista del listero

> **🚚 Un camión que no está en la lista (21-ago-2026).** Cuando el listero busca su camión y no lo
> encuentra, tiene **dos salidas**, en este orden:
>
> **1. Sí está en el catálogo, pero no en su lista.** Al escribir en el buscador, debajo de los
> resultados aparece la sección **"No están en tu lista, pero sí en el catálogo"**, con borde punteado.
> Tócala y ese camión **se agrega a su lista** para poder registrarle viajes.
>
> Esto pasa porque la lista del listero se arma mirando si el **código** dice *"volteo"*, *"volqueta"*
> o *"toronto"*: un camión real con otro código nunca entraba, aunque estuviera bien cargado.
> Agregarlo **no cambia nada en el catálogo**.
>
> **2. No está en ningún lado.** Al final del buscador está **"🚚 El camión no está en la lista"**.
> Ahí escribe **cómo se identifica** (obligatorio) y su **placa, empresa o seña** (opcional), y
> registra el viaje.
>
> ⚠️ **Ese camión se guarda SOLO en ese viaje.** No se crea en el catálogo, no aparece en Control de
> Maquinaria, ni en Mantenimiento, ni en los reportes de flota, ni le llega a los inspectores.
>
> **Cómo lo ve quien supervisa.** Esos viajes salen **siempre marcados**: ícono 🚚 en vez de 🚜,
> etiqueta *"🚚 fuera de catálogo"*, y donde iría la placa dice *"Anotado a mano por el listero"* con
> la seña que escribió. En el PDF, la columna de placa dice **"⚠️ FUERA DE CATÁLOGO"**. Es a propósito:
> un viaje contra un camión anotado a mano **no se puede confundir** con uno de la flota al revisar o
> al cobrar.
>
> En el resumen por camión, **cada camión anotado a mano se cuenta aparte** por su nombre — dos
> camiones distintos no se suman como si fueran uno. Como no tienen ficha caen bajo *"Sin empresa"*
> (no se les inventa una), y **no entran a la alerta** de *"camión sin viaje reciente"*: un camión
> prestado que se anotó una vez no está parado, simplemente ya no está.
>
> Necesita correr **`supabase/viajes_camion_fuera_catalogo.sql`**.

> **🟢 El estado del camión ya no impide registrar** (31-ago-2026). En **este módulo y solo en este**,
> no importa cómo figure el camión: **averiado, parado o en espera de instrucciones, todos salen en el
> buscador y todos aceptan viajes**. La **única excepción son las RETIRADAS** — ver abajo. Y ya no pregunta nada antes de guardar: donde antes
> salía *"este camión figura AVERIADA, ¿de todas formas quieres registrar el viaje?"*, ahora
> **registra y ya**.
>
> El motivo: un viaje es algo que el listero **vio** —el camión entró— mientras que el estado es una
> **anotación de otro módulo**, que puede estar vieja o mal puesta. Cuando las dos cosas se
> contradicen, **gana lo que se vio**. Antes, un camión marcado por error dejaba al listero sin manera
> de anotar viajes que sí ocurrieron, y esos viajes se perdían.
>
> ⚠️ **Esto reemplaza EN PARTE la regla del 18-ago-2026**, que sacaba de la lista tanto las retiradas
> como las que estaban en espera: **las en espera vuelven, las retiradas no**.
>
> **⬛ Las retiradas siguen fuera, y es a propósito** (31-ago-2026, el mismo día). Al quitar el filtro
> entero, la lista del listero pasó de **61 a 89 camiones**: los 28 nuevos eran **retirados**, con
> motivos cargados como *"Fin de contrato"* o *"reemplazo por A74AB3P"*. O sea, camiones que **ya no
> están en la obra** — y dos de ellos, sin placa ni serial, salían como dos renglones idénticos.
>
> Una máquina **averiada o parada sigue en el patio**, y su estado es una anotación que puede estar
> vieja o mal puesta: contra un viaje que el listero **vio**, gana lo que se vio. Una **retirada es
> otra cosa**: es un hecho administrativo, el camión se fue, y no hay viaje observado que lo
> contradiga. Si de verdad hubo un viaje de un camión ya retirado, **la jefa lo carga desde
> «✍️ Cargar viajes a mano»**, que sí tiene el catálogo completo. La puerta no se cierra: se mueve a
> quien puede juzgarlo.
>
> **Pero el estado se sigue viendo, y se guarda.** Quitar el bloqueo no es esconder el dato: en el
> buscador cada camión sigue mostrando su estado con su color (✅ Operativa, 🔴 Averiada, 🟡 Parada,
> ⬛ Retirada, ⏳ Esperando instrucciones), y el camión escogido lo muestra antes de tocar el botón.
> Además el estado queda **congelado en el viaje**, así que la jefa puede revisar después cuáles se
> registraron contra un camión averiado.
>
> ---
>
> **🔍 «Faltan viajes»: qué se encontró y qué se arregló (31/08/2026).** Se revisó el módulo entero
> y se comparó contra la base de datos, viaje por viaje. **Los reportes cuadran**: los viajes que
> faltan **nunca llegaron a entrar**. Pero sí aparecieron caminos por los que un viaje real se
> perdía antes de guardarse. Los arreglados:
>
> - **La lista de camiones se vaciaba sola en hora pico, y este es el peor de todos.** El refresco
>   automático se dispara con el viaje de **cualquier listero de la flota**: con cuatro registrando,
>   la lista de camiones desaparecía y volvía cada pocos segundos. Si el listero tocaba un camión
>   justo en ese momento, **no pasaba nada**: sin error, sin viaje, y él creyendo que ya lo había
>   registrado. Ahora la lista solo se pone en *"cargando"* la primera vez; después se actualiza
>   sin desaparecer.
> - **El botón se quedaba gris diciendo «Buscando el chofer…».** Con el wifi del patio (esa señal
>   que conecta pero no tiene internet) la consulta del chofer se colgaba y el botón de registrar
>   **no se volvía a habilitar en toda la sesión**. Ahora espera 4 segundos y sigue: el viaje entra
>   con el chofer que se pueda. Un chofer que falta se corrige; un viaje perdido no se recupera.
> - **Cambiar de camión rápido le pegaba el chofer del anterior.** Si escogías un camión y cambiabas
>   a otro antes de que respondiera, la respuesta vieja pisaba a la nueva.
> - **La cola de los viajes sin señal se apartaba sola cuando vencía la sesión.** Un viaje guardado
>   en el teléfono se intenta subir cada 30 segundos, y a los 3 fallos se **aparta** (sale en rojo,
>   esperando que alguien lo resuelva). El problema: una **sesión vencida** contaba como fallo, así
>   que con la app abierta en la pantalla de entrar **la cola entera se apartaba en minuto y medio**.
>   Ahora lo que no es culpa del viaje —sesión, señal, servidor caído, el portal cautivo del
>   patio— **nunca lo aparta**: se reintenta hasta que se pueda. Solo se aparta lo que de verdad
>   está mal en el dato (un camión borrado del catálogo, por ejemplo).
> - **Si te bajaban el permiso a solo lectura, los viajes que ya tenías guardados no subían nunca.**
>   Vaciar la cola no es registrar: el viaje ya lo escribió alguien que en ese momento sí tenía
>   permiso.
> - **Una cola dañada se comía la memoria del teléfono.** Guardaba una copia de rescate **nueva en
>   cada lectura** (unas cuatro por minuto, para siempre) hasta llenar el almacenamiento; a partir
>   de ahí **ya no se podía guardar ningún viaje nuevo**. Ahora guarda **una sola** copia, y la
>   cola se cura sola en cuanto se registre el siguiente viaje.
> - **«VOLTEO  88» y «VOLTEO 88» salían como dos camiones distintos** en el resumen (dos espacios
>   contra uno). Ahora los espacios de adentro y las tildes ya no separan; la **ñ** sí, porque es
>   otra letra: *PEÑA* y *PENA* siguen siendo dos camiones.
>
> - **Los viajes guardados en el teléfono ahora suben con la app abierta en cualquier pantalla.**
>   Antes el reintento vivía **dentro** de la pantalla de *Viajes de camiones*: si esa pantalla no
>   estaba abierta, **la cola no se vaciaba**. Ni al arrancar la app, ni al recuperar la señal. Un
>   listero que registró sin cobertura, cerró la app, y al día siguiente entró y se quedó en el
>   inicio, tenía sus viajes guardados y sin subir, **sin ninguna señal de que faltaba algo**.
> - **«El camión no está en la lista» ahora avisa si el camión SÍ existe.** Ese botón sale justo
>   debajo del *"Sin coincidencias"* y ya viene con lo que acabas de escribir. Si buscabas un camión
>   **retirado** (que a propósito ya no sale), a dos toques lo volvías a crear **a mano** — y así
>   queda peor: **sin ficha, sin placa y sin empresa**, marcado *"FUERA DE CATÁLOGO"* en el reporte.
>   Ahora, si lo que escribiste coincide con un camión del catálogo, te lo dice con su placa: si
>   está **en tu lista**, te manda a buscarlo por la placa; si está **retirado**, te dice que le
>   avises a la jefa para que ella se lo cargue con su ficha. **No te bloquea** — si insistes, lo
>   anota a mano igual, porque si el viaje se hizo, el viaje entra. Pero que sea una decisión y no
>   un descuido.
>
> **Lo que NO era del sistema, y hay que resolver en la calle:** el **turno de noche** dejó de
> registrar viajes, y la base confirma que **sí se trabajó** — **1.040 y 911 horas** de operación
> las noches del 29 y el 30 de agosto. El registro a mano de noche viene cayendo **desde el 24 de
> agosto**, no desde el 29. Y hay teléfonos que cortan a media jornada. Eso se arregla con los
> listeros, no con el código.
>
> ---
>
> **🏢 En el panel de la jefa, las retiradas tampoco (31/08/2026).** El mismo arreglo que las sacó
> de la lista del listero las dejaba todavía en dos sitios del panel: **pedían meta diaria** y
> salían en el **resumen por camión con 0 viajes**, o sea contadas como flota parada. Un camión con
> *"Fin de contrato"* no tiene meta que cumplir ni está parado: no está. **Sus viajes viejos no se
> pierden**: si un camión retirado tiene viajes en el rango que estás mirando, su renglón sale igual.
>
> **⏳ Y las que esperan instrucciones tampoco (12/09/2026).** Misma regla y mismo motivo: un camión
> en espera no está trabajando, así que no tiene meta diaria que cumplir, y contarlo en el resumen
> con 0 viajes dice que la obra rinde menos de lo que rinde. Igual que con las retiradas, **si tiene
> viajes en el rango su renglón sale**.
>
> ⚠️ **Esto es solo el panel. La lista del LISTERO no cambia:** ahí las que esperan instrucciones se
> siguen ofreciendo, a propósito, desde el 31/08/2026. Un viaje es algo que el listero **vio**, y
> *"en espera"* es una anotación de otro módulo que puede estar vieja. Si se filtrara también allá,
> un camión mal marcado dejaría al listero sin manera de anotar viajes que sí ocurrieron.
>
> **Y los camiones que el listero «agregó a su lista» ya salen con su placa y su empresa.** Los que
> se agregan desde el buscador (los que existen en el catálogo pero su código no dice
> *volteo/volqueta/toronto*) salían en el resumen, en los filtros y en el PDF **sin placa (—) y bajo
> "Sin empresa"**: se buscaban en la lista corta en vez de en el catálogo completo.
>
> ---
>
> ⚠️ **Registrar un viaje NO le cambia el estado a la máquina.** Este módulo no escribe nada en el
> catálogo de maquinaria, ni le abre jornadas, ni le toca el horómetro. La alerta de *"camión sin
> viaje reciente"* **sí** sigue sin reclamar por los averiados y retirados, que es lo correcto: una
> máquina retirada legítimamente no viaja.

> **📷 Escanear el QR del camión (13/09/2026).** Al lado de «🔎 Buscar camión…» hay un botón
> **📷 Escanear QR**, y otro igual dentro del buscador. Apunta al QR pegado en el camión y queda
> elegido, con su chofer del turno y su estado, igual que si lo hubieras tocado en la lista.
> **Escribir la placa sigue funcionando igual**: son dos formas de llegar al mismo sitio.
>
> El QR no elige nada en tres casos, y te dice cuál: si no es el QR de una máquina del sistema;
> si el camión figura **retirado** (tampoco sale en el buscador); o si el **QR está vencido**.
> Cada QR impreso lleva el serial del camión, y si a esa máquina le cambiaron el serial, el papel
> viejo deja de valer. Es a propósito: un QR viejo pegado en el camión equivocado registraría
> viajes al camión que no es. En ese caso, búscalo por escrito y pide un QR nuevo.

- **Buscar camión:** por código, categoría, marca, modelo, placa o serial, con **chips de estado**
  (✅ Operativa · 🔴 Averiada · 🟡 Parada · ⏳ Esperando instrucciones · ⬛ Retirada) — igual criterio
  que el Catálogo.
  >
  > **⚠️ Corrección (02-sep-2026):** aquí decía que *"si el camión está averiado, parado o retirado
  > sale un aviso antes de registrar"*. **Eso ya no es cierto, y hay dos cosas distintas mezcladas:**
  >
  > - **Averiada, parada o esperando instrucciones → sale en la lista y NO pregunta nada.** Es la
  >   regla que pediste el 31-ago-2026: *"no importa el estado del camión si está averiado o algo
  >   por el estilo, si colocan que se hizo un viaje, lo registre"*. El motivo de fondo: un viaje es
  >   un **hecho observado** —el listero vio entrar el camión— y el estado es una **anotación** de
  >   otro módulo, que puede estar vieja o mal puesta. Cuando se contradicen, gana lo que se vio.
  >   (Hay una prueba automática que vigila esta regla para que no se revierta sola.)
  > - **Retirada → NO sale en la lista del listero.** Eso es otra cosa: son camiones que ya no están
  >   en la obra (fin de contrato, reemplazo). Cuando salían, se registraban viajes de camiones que
  >   no existen — *"se están registrando máquinas que no están"*.
- **Registrar viaje:** un solo botón — **🚛 Registrar viaje**. La hora se toma sola (la del
  teléfono en el momento del toque) y el **chofer** también: es el que el Coordinador de Operadores
  tiene asignado a ese camión en el turno actual (no se escribe a mano).
- **Sin señal:** el viaje se guarda igual en el teléfono y se sube solo en cuanto vuelva la
  conexión — se ve una insignia **ámbar "📤 pendiente"** mientras tanto. Por muchos días que
  pase el listero sin cobertura, nunca se pierde ni se descarta nada.
- **Con señal a medias (22-ago-2026):** ahora **tampoco**. Si el teléfono cree que hay conexión
  pero el envío falla —el wifi del patio da señal sin internet, la sesión venció, el servidor
  tardó de más— el viaje **ya no se descarta**: se guarda en el teléfono igual que si no hubiera
  señal, y se reintenta solo. **Antes ese viaje se perdía** con un aviso rojo que desaparecía a
  los tres segundos, y esa es la causa más probable de los faltantes que se venían reclamando.
- **El aviso ahora dice la verdad.** Si el teléfono no pudo ni siquiera guardar el viaje en su
  propia memoria, sale un aviso rojo pidiendo **no cerrar la aplicación**. Antes decía "quedó
  guardado en el teléfono" sin comprobarlo.
- **Contador en «Mis viajes de hoy»:** el título trae el número — `Mis viajes de hoy · 7`, y si
  alguno sigue sin subir, `7 (2 sin subir)`. La lista ya **no se corta**: se ven todos.
  Antes la caja solo mostraba unos cuatro renglones y no tenía número, así que el listero
  contaba lo que veía y reclamaba viajes que sí estaban registrados.
- **🔎 La placa y un buscador en «Mis viajes» (20/10/2026, a pedido: «que les salga la placa de la
  maquinaria porque actualmente no la tienen, y que tengan un buscador… para saber cuánto lleva o
  lo que lleva»).** Dos cosas en la lista del listero (la «Lista completa de viajes» con filtros
  vive en el panel de **nivel completo**, así que él no la tenía):
  1. **La placa va en el título** de cada viaje, pegada al código — `🚜 CAMION VOLTEO TORONTO ·
     A33AX6M` — porque treinta camiones se llaman igual y con el código solo no se sabe cuál es.
     Es la placa **congelada en el viaje** (la que lleva el ticket), con la de la ficha de
     respaldo para los viajes anteriores a la ticketera; **debajo queda la empresa** (la placa no
     se repite). Un camión anotado a mano no tiene placa: sigue saliendo su seña.
  2. **Un buscador** arriba de la lista: placa, código, empresa, número de ticket o chofer.
     ⭐ **Buscando una máquina, el conteo y las toneladas del título son de esa máquina** — que es
     justo para lo que se pidió. Debajo dice *"Mostrando 3 de 20 viaje(s)"* para que nadie crea
     que perdió viajes, y **✕ Limpiar** vuelve a todos. Si no encuentra nada lo dice así, nunca
     *"todavía no registras viajes"*.
- **⚖️ Y las toneladas que lleva (19/10/2026, a pedido):** al lado del número de viajes, el título
  dice las toneladas del día — `Mis viajes de hoy · 7 · ⚖️ 148,3 Ton` (un decimal, el mismo
  criterio de la columna de cobro). Es la suma de los **netos de romana** de sus viajes, también
  los que siguen en cola esperando señal (su neto se calcula en vivo). **Nada se inventa**: un
  viaje sin pesar suma 0, y si hay alguno, debajo del título lo dice — «las toneladas son de 5
  viaje(s) pesado(s); 2 sin peso» — para que nadie crea que ese total ya incluye todo.
- **⚠️ Viajes que no pudieron subirse:** si un viaje falla por algo que **no** es la señal (el
  camión se borró del catálogo, un dato quedó inválido), el sistema lo reintenta 3 veces y
  después lo **aparta** — pero **la cola sigue subiendo los demás**. El viaje apartado no se
  pierde: sale en rojo con **"⚠️ no subió"**, el motivo del error debajo, y un aviso arriba con
  botón **🔄 Reintentar** para volver a intentarlo una vez resuelta la causa. Reintentar nunca
  duplica un viaje que ya hubiera entrado.
- **Mis viajes de hoy:** el listero puede **corregir la hora** de un viaje propio mientras su
  jornada siga abierta (no puede borrarlo, ni tocar los de otro listero). Si tocó el camión
  equivocado, debe avisarle a su jefa para que lo corrija.

### Panel de información (administración)

> **🎫 Cada viaje tiene su número de ticket (12/09/2026).** Al registrar un viaje, la base le pone
> un número correlativo: **CDT-000001**, **CDT-000002** y así. Sale como pastilla verde en la fila
> del viaje, y es el número que se canta por radio y el que lleva el papel que firma el CDT.
>
> **La placa y la empresa quedan congeladas en el viaje.** Antes se buscaban en el catálogo cada
> vez. Ahora el viaje guarda su propia foto, para que un ticket reimpreso diga **exactamente lo
> mismo** que el papel que ya está firmado, aunque después alguien le corrija la placa a ese camión.
> Los cuatro camiones sin placa cargada salen con su **serial**, y la empresa sale siempre.
>
> ⚠️ **Un viaje sin señal NO tiene número todavía**, y la fila lo dice: el folio lo pone la base
> cuando el viaje llega al servidor. Mientras el viaje esté en cola no hay ticket que entregar. Es a
> propósito: un número provisional se cantaría por radio y después no existiría.
>
> ⚠️ **Los viajes anteriores al 12/09/2026 no tienen número, y no se les va a poner.** Por esos
> 3.384 viajes nunca se emitió un ticket. Numerarlos hacia atrás inventaría papeles que no existieron.
> El primer viaje que se registre desde ahora es el **CDT-000001**.

> **🎫 Tú decides qué sale en el ticket (12/09/2026).** En el panel de información, debajo de
> «Obras y ubicaciones», hay un desplegable nuevo: **🎫 Qué sale en el ticket**. Ahí hay **un
> interruptor por cada dato** (fecha, hora, placa, empresa, CDT, jornada, turno, equipo, marca y
> modelo, serial, chofer, listero, metros cúbicos, estado y nota), **uno por cada logo** (SOS La
> Guaira, Golden Touch, Plan Venezuela Renace y BCV) y la opción de **en qué papel** sale: rollo de
> 80 mm, rollo de 58 mm, o hoja carta con 1, 2, 4 o 6 tickets.
>
> **Arriba de los interruptores está la vista previa**, y cambia mientras marcas. Lo que ves ahí es
> lo que va a salir impreso.
>
> **Vale para todos.** No es una preferencia de tu teléfono: lo que marques es lo que imprimen los
> chamos en el CDT. Por eso se guarda cuando tocas **Guardar** y no a cada clic, y mientras haya
> cambios sin guardar el título del desplegable te lo dice.
>
> **De fábrica salen seis datos**: número del ticket, fecha, hora, placa, empresa y CDT. Todo lo demás
> arranca apagado.
>
> ⚠️ **El número del ticket no se puede quitar.** La casilla se ve, pero no se mueve: un ticket sin
> número no identifica nada, no se puede cantar por radio y no se puede reclamar.

> **✍️ Cada dato del ticket: automático, a mano o quitado (27/09/2026).** Pedido del cliente: que
> cada apartado del ticket sea modificable por quien tiene **control total** del módulo de viajes.
> Ahora cada dato tiene **tres modos**, en el mismo desplegable «🎫 Qué sale en el ticket»:
>
> - **Quitado**: el interruptor apagado, como siempre. El renglón no sale.
> - **🔤 Automático**: el interruptor encendido y sin texto puesto — sale el **dato de ese viaje**
>   (la empresa a la que pertenece el camión, la placa de ese camión, etc.). Es como funcionaba todo
>   hasta hoy, y nada cambia si no tocas nada.
> - **✍️ A mano**: debajo de cada dato encendido hay una línea gris «🔤 Automático · tocar para
>   ponerlo a mano». La tocas, escribes el texto (hasta 80 letras) y ese texto sale **igual en TODOS
>   los tickets**, en lugar del dato del viaje — por ejemplo, que «Empresa» diga siempre lo que tú
>   escribiste, sin importar de quién sea el camión. **Vaciar el texto vuelve al automático.**
>
> La **vista previa** de arriba muestra el texto a mano en el momento, el título del desplegable
> anuncia «✍️ N a mano» para que se sepa sin abrirlo, y como todo en esa tarjeta, **no se guarda
> nada hasta tocar Guardar**.
>
> ⚠️ **El número del ticket es el único sin modo a mano**: es el correlativo que identifica cada
> papel; un número fijo haría iguales a todos los tickets del CDT.
>
> ⚠️ **Ojo con los datos que cambian por viaje.** Un texto a mano en «Placa» o en los pesos imprime
> ese mismo texto en todos los papeles. La opción existe porque se pidió para todos los apartados,
> pero para esos datos lo normal es dejarlos en automático.

> **⚖️ Peso de romana: bruto, tara y peso a pagar (26/09/2026).** Pedido de la encargada del módulo:
> al registrar el viaje, el listero **teclea el peso bruto** que marca la romana del CDT, el sistema
> **resta la tara** de esa placa y arroja el **peso a pagar (neto)** — como en el papel de muestra:
> Peso entrada (bruto) 32.540,00 Kg · Peso salida (tara) 11.340,00 Kg · Peso a pagar (neto)
> 21.200,00 Kg.
>
> - **El peso y la foto son obligatorios.** Sin el bruto y sin la **📷 foto de la romana** (la
>   evidencia de ese número) el viaje no se registra. Los viajes anteriores al 26/09 quedan sin
>   peso y salen con raya: no se les inventa hacia atrás. Desde el 27/09 la foto se puede **tomar
>   con la cámara o subir de la 🖼️ galería** (botón al lado): las dos valen igual, viajan igual en
>   la cola sin señal, y volver a tomar o elegir otra **reemplaza** la anterior antes de registrar.
> - **La tara la carga quien tiene control total del módulo**, de una vez, en «⚙️ Configuración →
>   ⚖️ Tara de romana por camión». Se teclea **en kilos o en toneladas** — la pastilla «Escribo la
>   tara en: Kg / Toneladas» (27/09/2026) dice en qué unidad estás escribiendo, y cambiarla bota lo
>   tecleado sin guardar para que un número pensado en Kg no termine guardado como toneladas —, se
>   **guarda siempre en kilos**, con 💾, y queda anotado quién la cargó. El ✕ la quita (los próximos
>   viajes pedirán tara a mano). Arriba de la lista hay un **🔎 buscador** (27/09/2026): filtra por
>   placa, código, serial, marca, modelo o empresa, y dice cuántos camiones coinciden.
> - **Si el camión no tiene tara cargada** (o es de fuera de catálogo, que no tiene ficha), el
>   listero la teclea a mano y el viaje queda marcado **✍️ tara manual** con su nombre — para que
>   después se sepa cuál número salió del catálogo y cuál de un teléfono.
> - **La tara se congela en cada viaje**, igual que la placa: si mañana re-pesan la tara de un
>   camión, los viajes YA registrados conservan la suya y solo los nuevos usan la nueva. Y el neto
>   **lo calcula la base de datos** (bruto − tara), nunca el teléfono: lo que ves en vivo es un
>   adelanto del mismo cálculo.
> - **Kilos por defecto, toneladas por si acaso.** El interruptor Kg/Toneladas está al lado del
>   campo; todo se guarda en kilos.
> - **Sin señal funciona igual**: el viaje Y su foto quedan guardados en el teléfono y suben juntos
>   cuando vuelva la conexión.
> - **En el ticket** salen los tres renglones si el administrador enciende los checks **⚖️ Peso
>   entrada (bruto) / Peso salida (tara) / Peso a pagar (neto)** en «¿Qué sale en el ticket?»
>   (entran apagados, como todo lo nuevo). Desde el 27/09/2026 el papel imprime el **rótulo
>   completo** — «Peso entrada (bruto)», «Peso salida (tara)», «Peso a pagar (neto)» — en vez del
>   corto «P. entrada / P. salida / P. a pagar», a pedido. ⚠️ Con muchos datos encendidos puede que
>   ya no quepan 4 o 6 tickets por hoja: el propio configurador avisa y dice qué papel usar (los
>   rótulos largos también cuentan para ese cálculo).
> - **En qué unidad salen los pesos del ticket (27/09/2026).** En «🎫 Qué sale en el ticket» (solo
>   control total) está la pastilla **«⚖️ Los pesos del papel, en: Kg / Toneladas»**: en Kg sale
>   «32.540,00 Kg» (como el papel de muestra) y en toneladas «32,540 Ton», con tres decimales para
>   no redondear un papel que se firma. Solo cambia el **texto impreso** — el dato guardado sigue
>   en kilos —, la vista previa lo muestra al momento y el título del desplegable anuncia «⚖️
>   pesos en Ton» cuando está en toneladas. De fábrica: Kg.
> - **En los reportes** (el PDF de la Lista completa de viajes), desde el **28/09/2026** el peso son
>   **tres interruptores separados** en «🖨️ Qué sale en el reporte»: **⚖️ Peso entrada (bruto)**,
>   **⚖️ Peso salida (tara)** y **⚖️ Peso a pagar (neto)** — cada columna se enciende por su cuenta,
>   con sus totales. En el resumido solo existe «Peso a pagar» (bruto y tara son de cada viaje, no
>   de un camión). Los viajes sin peso no suman ni aparecen como cero. En esa misma caja están la
>   pastilla **«⚖️ Los pesos del PDF en: Kg / Toneladas»** (solo cambia el texto — «32.540,00 Kg» o
>   «32,54 Ton» — y el encabezado de la columna lo dice; el dato guardado sigue en kilos) y la
>   sección **«🏷️ Qué logos lleva el membrete»** (BCV, SOS La Guaira, Golden Touch, Plan Venezuela
>   Renace y — desde el 28/09 — **Jhenzaen 2.012 C.A**; arranca como salía siempre: BCV + SOS, lo
>   nuevo entra apagado). Sin tocar nada, el papel sale idéntico al de ayer.
>   **📊 Promedio por viaje de cada camión (29/09/2026).** En esa misma caja hay un interruptor
>   nuevo, **«📊 Promedio por viaje de cada camión»**: agrega —pegada al peso a pagar— una columna
>   con **lo que cargó ese camión en promedio por viaje** (su peso a pagar ÷ sus viajes), en la
>   unidad del reporte. El pie de cada grupo y el **total general** traen su propio promedio,
>   calculado sobre los viajes de ese grupo (no promediando promedios). **Solo sale en el
>   resumido**: en el detallado cada fila ya es un viaje, y su «promedio» sería su propio peso.
>
>   > **Los pesos de ESTE reporte van REDONDEADOS (07/10/2026, a pedido: «en los reportes de
>   > viajes redondea la cifra» y «que sea un solo decimal, ese 22,58 debería ser 22,6»):**
>   > **un solo decimal, sea cual sea la unidad**: «22,6 Ton», «250,5 Ton», «32.540,0 Kg». Es un
>   > papel de control, se lee de un vistazo y no lo firma nadie, y la idea es que toda la columna
>   > se lea igual — el cliente mandó de ejemplo el reporte de otro sistema («325,2 t»,
>   > «1.956,5 t»). Redondea al más cercano, no corta: 20,06 sube a 20,1 y 22,58 a 22,6. El
>   > decimal se escribe aunque dé cero («28,0 Ton», «950,0 Kg»), para que se vea que esa cifra
>   > tiene la misma precisión que las de al lado. Antes iban con dos decimales (28/09/2026).
>   > **El ticket conserva los suyos** («32.540,00 Kg», «32,540 Ton») porque sí se firma en el CDT,
>   > y ahí un redondeo de 5 kg sí importa. Se redondea el **texto** del papel, no el dato: lo
>   > guardado sigue en kilos exactos y los totales se calculan igual que siempre.
>   >
>   > **Los m³ también (07/10/2026):** «247,6 m³» en vez de «247,55 m³», en las columnas, los pies de
>   > grupo, el total y las tarjetas del resumen ejecutivo, y lo mismo en la vista previa de la
>   > pantalla. No se redondearon las **medidas** de la tolva (alto × largo × ancho) ni la
>   > **capacidad** de cada unidad en el reporte volumétrico: esas salen de una cinta métrica, y un
>   > «14 m³» al lado de «2,50 × 5,00 × 1,10» se lee como una cuenta mal hecha. Tampoco la columna
>   > de toneladas del **pago por peso**, que va pegada a su Tarifa y su Monto y tiene que
>   > multiplicar bien en el papel.
> - **Corregir un peso mal tecleado** lo hace quien tiene control total, con ✏️ Editar en el viaje.
>   Desde el 27/09/2026 se pueden corregir **los dos**: el **bruto** y también la **tara de ese
>   viaje** — para cuando la cargaron mal (antes había que borrar el viaje y recargarlo). El peso a
>   pagar se recalcula solo, el sistema no deja que la tara alcance al bruto, y cada corrección
>   queda en Auditoría con el antes y el después. Ojo: esto corrige la tara de **ese viaje**; la
>   tara del catálogo del camión se cambia en «⚖️ Tara de romana por camión» y solo afecta viajes
>   futuros.
> - **La carga manual de la oficina ya puede llevar peso (28/09/2026).** En «✍️ Cargar viajes a
>   mano» hay campos opcionales de **bruto y tara** (con su pastilla Kg/Toneladas), para cuadrar un
>   viaje con el papel de la romana en la mano. Tres reglas: va en **un solo viaje por carga** (una
>   tanda con el mismo bruto repetido sería inventar la romana), van **los dos números o ninguno**
>   (vacío = sin peso, como siempre), y **sin foto** (nadie la tomó y el sistema no la finge). Si
>   dejas la tara vacía se usa la del catálogo; tecleada queda **✍️ manual** con tu nombre.
> - **A un viaje ya cargado a mano se le puede AGREGAR el peso después**, en ✏️ Editar: aparecen
>   los dos campos vacíos, exige bruto y tara juntos, la tara queda ✍️ manual y todo va a
>   Auditoría. ⚠️ A un viaje **del patio** sin peso se le sigue **sin inventar**: esa puerta es
>   solo para los cargados a mano.
> - 🔧 **Arreglo del 26/09 en la noche:** la lista de taras salía con el aviso falso «⚠️ Falta
>   correr el SQL del peso de romana» aunque la base estaba al día (era un error de la app al
>   pedir la lista, no de la base). Si te sale, recarga la página con la versión nueva.

> **🚫 Camiones que NO pasan por romana (26/09/2026).** Para los camiones específicos a los que no
> se les pesa: en «⚙️ Configuración → ⚖️ Tara de romana por camión», cada camión tiene su
> interruptor **⚖️ Pasa por romana / 🚫 No pasa por romana** (solo control total; pregunta antes de
> marcar y queda anotado quién lo marcó).
>
> - A un camión marcado «no pasa», al listero **ni le aparece** la tarjeta del peso: registra con
>   un toque, como antes del cambio. Sus viajes entran **sin peso**, salen con **raya** en reportes
>   y ticket (nunca un cero) y **no suman kilos** de nadie.
> - Al desmarcarlo, los viajes **nuevos** vuelven a exigir peso y foto; los viejos quedan como
>   fueron. La tara guardada **no se borra** al marcar la exención: queda esperando por si vuelve.

> **🖨️ El reporte de taras con todas sus opciones (19/10/2026, a pedido: «hace falta esas
> opciones, así como en frentes y en obras y ubicaciones»).** En «🖨️ Qué sale en el reporte» ahora
> también se apaga y enciende: **1️⃣ numeración (N°)**, **🔢 placa/serial**, **◆ clasificación por
> capacidad** (compacto/media/gran capacidad — nace apagada), **👤 chofer** (el asignado en «👤
> Choferes por camión»; si el de día y el de noche son distintos salen los dos con ☀️/🌙, y si es
> el mismo va el nombre solo — nace apagada), **⚙️ estado** (solo con «Toda la flota»), **📊 el
> resumen de arriba** (las 4 tarjetas) y **📝 la nota al pie**. Y **🏙 toda la
> flota a nombre de una sola empresa**: en la columna Empresa sale el mismo nombre para cada camión
> (ej. Jhenzaen) — solo en el papel, no cambia la ficha de nadie. Como siempre: **lo que apagues no
> deja rastro** en el papel, y el **nombre del archivo** sí dice lo cambiado («sin placa», «con
> clasificación», «a nombre de una empresa» — nunca el nombre de la empresa). Las opciones
> guardadas de antes siguen valiendo.

> **🚦 El listero puede cambiar el estado del camión — con permiso (19/10/2026, a pedido: «que un
> admin o con full control pueda darle el permiso a un listero en específico de colocar el estado
> del camión»).**
> - **Quién lo da:** Viajes de camiones → **⚙️ Configuración → 🚦 Estado del camión desde el
>   teléfono** (solo control total), con un interruptor por listero. La **base** exige full en
>   Viajes para otorgar o quitar (probado suplantando usuarios): esconder la caja no es la única
>   defensa.
> - **Qué puede hacer el listero con el permiso:** al buscar o escanear un camión, junto a la
>   pastilla del estado le sale **«🚦 Cambiar estado»** con **solo los 3 estados básicos**:
>   **🟢 Operativo** (resuelve los reportes pendientes, como el «volver operativa» del inspector),
>   **🔧 Averiado** (motivo **obligatorio**; crea el reporte de avería que cae en Servicio de
>   Maquinaria, con su marcador de parada, igual que el inspector) y **🟡 Parado** (motivo
>   obligatorio; solo el marcador).
> - **Lo que no puede:** en espera, retirada y transferida son de la **oficina** — se rechazan
>   leyendo la ficha, y la base ni le deja escribir en la ficha del equipo. No duplica reportes (si
>   ya hay uno pendiente le actualiza el motivo), no banca horas (la jornada abierta cierra sola a
>   las 7 con sus horas reales) y el camión «fuera de catálogo» no ofrece el botón. El motivo queda
>   firmado «por Fulano (listero)» y todo va a Auditoría. Quien tiene full en Viajes también ve el
>   botón, sin necesidad del interruptor.

> **👤 Choferes por camión (19/10/2026, a pedido: «que yo pueda modificar o colocar los
> choferes»).** En Viajes de camiones → **⚙️ Configuración → 👤 Choferes por camión** (solo control
> total): busca el camión y colócale su chofer de **☀️ día** y de **🌙 noche** — de la lista de
> Empleados activos (cargo operador/chofer/obrero/servicios generales, con buscador por nombre o
> cédula) o escribiendo el nombre a mano. Asignar **reemplaza** al que tuviera ese turno; con ✕ se
> quita. Es la **misma asignación del Coordinador de Operadores**: lo que pongas aquí se ve allá y
> al revés. **Cómo llega a los viajes:** cada viaje **congela** el chofer del turno al registrarse —
> por eso la columna «Chofer» de los reportes salía vacía: nadie les había asignado chofer a los
> camiones. Cambiarlo afecta los viajes que se registren **después**; los ya registrados conservan
> el suyo (se corrigen uno por uno en ✏️ Editar). Una máquina en espera no acepta chofer. Todo
> queda en Auditoría.

> **📄 Reporte de taras por camión (06/10/2026).** Pedido del cliente: un reporte de cuántos
> camiones ya tienen la tara cargada («hasta ahora van 40»), como el de metros cúbicos que ya no se
> usa, y que se pueda sacar **sin el nombre de ninguna empresa**.
>
> - **Dónde:** «⚙️ Configuración → ⚖️ Tara de romana por camión», arriba del buscador (solo
>   control total). La tarjeta **📄 Reporte de taras** dice de entrada cuántos camiones tienen tara
>   (ej. «40 de 63») y trae el botón **🖨️ Generar PDF**.
> - **Qué trae el PDF:** arriba, tarjetas con **camiones con tara (X de N)**, **sin tara**, los que
>   **no pasan por romana** (si hay), y la tara **promedio, mayor y menor**. Debajo, la tabla:
>   N° · Equipo · Placa / serial · Marca / modelo · Empresa · Tara · Cargada por (quién y qué día).
> - **🖨️ Qué sale en el reporte** (desplegable debajo del botón):
>   - **Camiones: Solo con tara / Toda la flota.** «Solo con tara» es el conteo de los que ya
>     están listos. «Toda la flota» agrega a los que **faltan** (salen «Sin tara») y a los que no
>     pasan por romana, con una columna **Estado**: sirve para saber a cuáles falta pesar.
>   - **⚖️ Pesos en Kg / Toneladas** (con un decimal, como los demás reportes de viajes desde
>     el 07/10/2026).
>   - **🏢 Empresa.** Apagado, el nombre de la empresa **no aparece en ninguna parte del PDF**: ni
>     en la tabla ni en el nombre del archivo.
>   - **🏷️ Marca y modelo** y **👤 Quién cargó la tara y cuándo**, cada uno con su interruptor.
>   - **🏷️ Qué logos lleva el membrete:** BCV, SOS La Guaira, Golden Touch, Plan Venezuela Renace
>     y Jhenzaen 2.012 C.A. El reporte no lleva la línea «Banco Central de Venezuela / SOS La
>     Guaira»: lo que va arriba lo deciden los logos que marques.
> - **Para el reporte que se entrega afuera:** apaga **🏢 Empresa**, apaga BCV y SOS y deja
>   encendido solo **Jhenzaen 2.012 C.A**. Las opciones **se recuerdan en ese equipo**, así que la
>   próxima vez sale igual sin volver a marcarlas.
> - Un camión marcado **🚫 no pasa por romana** no cuenta como «con tara», aunque tenga una
>   guardada en espera.
> - El reporte solo **lee**: no cambia ninguna tara ni ningún viaje.
> - Los camiones **fuera de catálogo** no se pueden marcar (no tienen ficha): a esos el peso se les
>   exige siempre — son justo los menos controlados.

> **⚖️ Tarifas POR TONELADA (07/10/2026, a pedido: «permite colocar una tarifa por TON — este 2\$,
> este y oeste 3\$, oeste 2\$ — y que se multiplique por las ton obtenidas; esto se hará solo si
> seleccionan la opción»).** Hasta hoy un tipo de viaje cobraba un precio **fijo por viaje**. Ahora
> cada tipo dice **en qué unidad cobra**:
>
> - **🚚 Por viaje** — lo de siempre, y lo que siguen siendo todos los tipos que ya existían.
> - **⚖️ Por tonelada** — el precio es el de **una tonelada**, y el viaje paga ese precio
>   **multiplicado por las toneladas del peso a pagar** (el neto de la romana: bruto − tara).
>   Ejemplo real: «Este · por tonelada» a \$2 y un viaje de 22,58 Ton = **\$45,16**.
>
> **Ya están creadas las tres que pediste**, al lado de las de siempre y sin tocarlas:
> «Este · por tonelada» \$2/Ton, «Este → Oeste · por tonelada» \$3/Ton y «Oeste · por tonelada»
> \$2/Ton. Las viejas (este \$30, Este → Oeste \$100, oeste \$50) **siguen igual, cobrando por
> viaje**: nada de lo ya registrado ni de lo ya pagado cambia. Elegir por tonelada es elegir esa
> pastilla al registrar — por eso «solo si seleccionan la opción» es literal.
>
> - **Dónde se configura:** «🧾 Tipos de viaje» (panel de información, solo control total). Cada
>   tipo dice «\$2 por tonelada» o «\$30 por viaje»; al crearlo se elige **🚚 Precio por viaje** o
>   **⚖️ Precio por tonelada**; y a uno que ya existe se le cambia la unidad con el botón
>   «⚖️ /Ton» / «🚚 /viaje» — **pregunta antes**, porque multiplica o divide lo que ese tipo cobre
>   de ahí en adelante.
> - **Al registrar**, la pastilla muestra el precio **con su unidad** («\$2 / Ton»), para que
>   nadie lo confunda con un tipo baratísimo.
> - **⚠️ Un viaje con tarifa por tonelada y SIN peso cargado NO se paga.** Sale visible como
>   «Tarifa por tonelada sin peso cargado» y **no cae** a la tarifa por viaje ni a la de zona:
>   adivinarle el peso a un viaje es inventar plata. El patio te lo avisa **antes** de registrar,
>   mientras todavía estás frente a la romana, y te muestra la cuenta con el peso que llevas
>   tecleado.
> - **En el PDF del pago**, la columna Tarifa escribe la cuenta entera —«\$2,00 / Ton × 22,6 Ton»—
>   para que el papel se pueda rehacer con la calculadora del teléfono.
> - **La unidad se CONGELA en el viaje** igual que el nombre y el precio: cambiarle la unidad al
>   tipo mañana no reescribe lo ya cobrado.

> **🧾 Tipos de viaje con nombre: la tarifa Oeste → Este y las que vengan (26/09/2026).** Nueva
> metodología de cobro: además de los viajes del Este y del Oeste, hay viajes **cruzados** (de
> Oeste a Este o viceversa) con su propia tarifa — y mañana pueden inventarse otras. Para no tocar
> código cada vez, existe el **catálogo de tipos de viaje**:
>
> - **Crear un tipo es un formulario** («🧾 Tipos de viaje», en el panel de información, solo
>   control total): nombre libre + tarifa por viaje. Ya están creados **«Oeste → Este»** y
>   **«Este → Oeste»** — solo falta ponerles el precio. La tarifa se puede dejar vacía y ponerla
>   después; **apagar** un tipo lo esconde del listero sin tocar los viajes que ya lo llevan.
> - **El listero marca el tipo al registrar**: si hay tipos creados, junto al peso salen las
>   pastillas «🚚 Normal» (viene marcada) y una por tipo. El toque extra es SOLO para el viaje
>   especial; el viaje de siempre no cambia en nada.
> - **El tipo y su tarifa se CONGELAN en el viaje** al registrarlo: cambiar el precio del tipo la
>   semana que viene no toca lo ya registrado (misma regla que la placa y la tara).
> - **En el pago, la tarifa del tipo MANDA** sobre la tarifa de zona. Un viaje con tipo **sin
>   precio** sale visible como «Tipo de viaje sin tarifa» — nunca se paga con la tarifa de zona
>   por adivinanza; se arregla poniéndole precio al tipo o corrigiendo el viaje. Los viajes SIN
>   tipo se pagan exactamente como siempre: **nada de lo ya pagado cambia**.
> - **En la tarjeta y el PDF del pago**: cada viaje cruzado dice su tipo y su tarifa; el listado
>   por equipo separa el renglón del cruce (la columna Zona dice «Oeste → Este»); y hay un cuadro
>   nuevo «Cantidad por tipo de viaje» con su pastilla para ocultarlo (entra oculto, como todo lo
>   nuevo).
> - **Corregir el tipo de un viaje** (si el listero marcó mal): ✏️ Editar, pastillas de tipo, solo
>   control total; congela la tarifa de HOY del tipo y queda en Auditoría.

> **🖨️ Imprimir el ticket y entregarlo (12/09/2026).** Ya se puede sacar el papel. En cada viaje que
> tenga número aparece **🖨️ Imprimir ticket**, al lado de Editar y Borrar. Se abre la vista previa,
> tocas **Imprimir** y sale el papel para dárselo al camionero.
>
> **El botón lo tiene todo el que vea la fila**, no solo quien puede editar. El listero del CDT es
> justamente quien entrega, y él no puede corregir nada de días viejos.
>
> **Las dos formas de imprimir, como se pidió:**
>
> - **Uno por uno, en el momento**, desde la ticketera de rollo del CDT. Se marca el viaje, se
>   imprime, se entrega.
> - **Toda la ticketera de una**, en hojas, para repartir después. En «Lista completa de viajes»,
>   arriba de la lista, está **🖨️ Imprimir los N tickets de esta lista**. Sale **la lista tal como la
>   tengas filtrada**: si filtraste por CDT y por día, eso es lo que se imprime.
>
> **Antes de mandar te dice cuántas hojas van a salir.** Nadie quiere enterarse de que eran sesenta
> cuando ya están saliendo.
>
> **Queda registrado quién lo entregó, cuándo y desde qué CDT.** Es lo que se pidió: no solo lo que
> marcaron, también los tickets que se dieron. El CDT que se guarda es el **de quien imprime**, no el
> del viaje; el del viaje ya está guardado en el viaje. Si la jefa saca un lote desde la oficina, ese
> ticket no lo entregó nadie en el patio, y así queda.
>
> ⚠️ **Un ticket que ya se entregó sale marcado como REIMPRESIÓN**, en letras grandes dentro de un
> recuadro. Te avisa antes de mandar, y la fila del viaje muestra **✅ entregado** o **🔁 entregado
> ×2**. Reimprimir se puede —a veces hace falta— pero hay que saberlo: dos papeles con el mismo
> número en el patio se cuentan como dos viajes al cobrar.
>
> **🐞 Arreglado 17/09/2026 · tickets que salieron sin quedar registrados.** Si imprimías y te
> ibas **sin cerrar la vista previa** (cerrar la pestaña, volver atrás, o que el teléfono matara el
> navegador), el papel salía pero la entrega **no se guardaba nunca**: el ticket quedaba como no
> entregado. Pasó con los **CDT-000419, 420 y 421**. Ahora la entrega se registra **en el momento en
> que sale el papel**, sin esperar a que cierres la ventana, y también cuenta si imprimes con
> **Ctrl+P** o desde el menú del navegador. Cancelar sigue sin registrar nada, porque ese papel no salió.
>
> **🕐 La hora es la del botón (21/09/2026).** La hora que queda en el historial del ticket es la del
> momento en que tocaste **Imprimir**, tomada en tu teléfono. Antes la ponía el servidor al recibir
> la entrega: si imprimías **sin señal**, la entrega subía después y quedaba con la hora en que
> subió, no con la que salió el papel. Ahora queda la del botón aunque suba horas más tarde.

> **🕘 Ver quién imprimió cada ticket (14/09/2026).** Toca la pastilla **«entregado ×N»** de
> cualquier viaje y se abre su historial, en orden: la primera impresión arriba y después cada
> reimpresión. Cada renglón dice **quién** lo entregó, **fecha y hora de Caracas**, **desde qué
> CDT** y si fue en ticketera o en hoja. Arriba sale el resumen: cuántas entregas, cuántas
> personas y cuántas reimpresiones. Si alguna entrega de ese ticket salió sin señal y todavía
> está en el teléfono, la ventana lo avisa, porque aún no aparece en la lista.

> **🗑️ Borrar una entrega del historial (14/09/2026).** Quien tiene el nivel completo del módulo
> ve **«Borrar»** en cada entrega del historial. Borrarla la **tacha**: deja de contar en
> «entregado ×N», pero sigue en la lista con **quién la borró y a qué hora**. No se puede deshacer,
> y una entrega ya borrada no se puede volver a borrar.
>
> ⚠️ **Si borras un viaje, sus entregas se borran con él**, con el motivo «Viaje borrado».

> **🔒 La base ahora protege lo que la pantalla esconde (14/09/2026).** Antes cualquier usuario con
> sesión podía editar o borrar viajes, cambiar las obras y borrar comidas directo en la base, aunque
> la pantalla no lo mostrara. Ahora la base lo impide: **borrar viajes y tocar obras** solo con
> permiso **completo** de viajes; con permiso de **escritura** solo se editan los **viajes propios**;
> **borrar una comida** solo con permiso completo de Comida o, para la cocina, lo que ella misma
> registró en las últimas 24 horas. Si la base rechaza un cambio, la pantalla **lo dice** (no lo da
> por hecho). Además se cerró un hueco por el que se podía escribir **sin iniciar sesión**.
> Registrar viajes, comidas y jornadas sigue igual para todos.

> **🔢 Un número de ticket usado no se repite nunca (14/09/2026).** Aunque se borre el viaje, su
> número **no vuelve a salir**: el siguiente viaje recibe el número que sigue. Por eso en la lista
> puede faltar algún número (por ejemplo, no hay CDT-000039): es el de un viaje que se borró, y la
> auditoría dice quién lo borró y a qué hora. Antes de este cambio, borrar el último viaje hacía
> que el siguiente repitiera su número; los viajes de antes del 14/09/2026 que quedaron con un
> número repetido solo muestran las entregas de su propio viaje, no las del que se borró.

> ⚠️ **Sin señal el papel sale igual, y la constancia se guarda sola después.** Si se cae la señal
> justo al imprimir, arriba te aparece «*N tickets entregados sin registrar en el servidor*». No se
> pierde nada: sube solo cuando vuelva la señal. El camionero ya tiene su papel.
>
> **Si cancelas la vista previa no se anota nada**, porque ese papel no salió.
>
> ⚠️ **Un viaje sin número no se puede imprimir**, y el botón no aparece. Son los que están en cola
> sin subir y los anteriores al 12/09/2026. El botón de la lista completa dice cuántos quedan fuera
> y por qué.

> **📱 Si el botón 🖨️ Imprimir «no hace nada» en un teléfono (17/10/2026):** en algunos Android
> el navegador **ignora en silencio** la impresión desde la vista previa — tocas Imprimir y no
> sale nada. Ahora el sistema lo detecta solo: si en ~1 segundo no salió el diálogo de impresión,
> el documento se **abre en una pestaña propia** y se manda a imprimir desde ahí (desde esa
> pestaña también se puede **Guardar como PDF**). En los equipos donde ya funcionaba no cambia
> nada: el plan B solo entra cuando el navegador se quedó mudo. Si el teléfono bloquea la pestaña,
> permite las **ventanas emergentes** de soslaguaira.com.

> **📱 Imprimir desde el teléfono con una ticketera Bluetooth (12/09/2026).** Una ticketera de
> rollo por Bluetooth, como la MHT-P11, no aparece sola en el menú de impresión de Android: habla
> el idioma de las impresoras de recibos. Hace falta una app puente, **RawBT**.
>
> 1. Empareja la ticketera en el Bluetooth del teléfono. La clave suele ser 1234 o 0000.
> 2. Instala **RawBT** desde Play Store. En su engranaje elige conexión Bluetooth, la ticketera,
>    y papel de 58 mm. Haz una prueba con el lápiz.
> 3. En los ajustes del teléfono, en Impresión, activa el servicio RawBT.
> 4. En «🎫 Qué sale en el ticket», el papel tiene que decir **Rollo 58 mm**, o 80 mm si la
>    ticketera es ancha.
> 5. En el viaje, toca **🖨️ Imprimir ticket**, luego **Imprimir**, elige RawBT en el menú de
>    Android, y al volver toca **Cerrar**. Ahí queda anotada la entrega.
>
> ⚠️ **La versión gratuita de RawBT agrega una línea al pie de cada papel.** Quitarla es un pago
> de RawBT, no del sistema.
>
> ⚠️ **Si antes te salían hojas en blanco, era un error del sistema y ya está corregido.** La
> página del rollo estaba mal declarada: el navegador la ignoraba y armaba el ticket en una hoja
> carta. RawBT achicaba esa hoja entera al ancho del rollo y la letra quedaba tan chica que la
> ticketera no la marcaba. Ahora la página mide lo que mide el ticket.
> **📏 Si no caben todos los datos, el sistema achica la letra (12/09/2026).** Con muchos datos
> encendidos y 4 o 6 tickets por hoja, el recuadro se llena. El ticket **no se corta**: la letra se
> achica sola hasta que entre todo, incluida la línea de la firma.
>
> ⚠️ **Cuando ni con la letra más chica alcanza, te avisa** — en «🎫 Qué sale en el ticket» y otra vez
> al imprimir — y te dice **en qué papel sí caben**. Por debajo de cierto tamaño el papel no se lee
> parado en el patio, así que antes de achicar más se prefiere avisar.
>
> Con los seis datos de fábrica entran cómodos en cualquier papel. El aprieto empieza con todos los
> datos encendidos y 6 por hoja.

> **🗑️ Borrar un viaje desde «Mis viajes» (12/09/2026).** El tacho estaba solo en «Lista completa de
> viajes», así que quien registraba un viaje de prueba no tenía cómo quitarlo desde donde lo estaba
> viendo. Ahora, **si tienes control total**, el botón de borrar aparece también en tu propia lista.
>
> ⚠️ **Para el listero sigue apagado, y eso no cambia.** Si él pudiera borrar los suyos, podría sacar
> trabajo de la jornada que le están revisando y nadie se enteraría. Lo suyo es corregir la hora.
>
> ⚠️ **Un viaje que está esperando señal tampoco se borra ahí**: todavía no existe en el servidor, así
> que no hay nada que borrar. Lo que ves es una fila local.

> **🏷️ Placa o serial visible al seleccionar camión (22/10/2026, a pedido: «en los listeros cuando selecciono un camión ya no veo la placa por favor colócale la placa o serial ahí»).** Como casi todos los camiones de la flota comparten el mismo código de máquina (*«Camión Volteo Toronto»*), al elegir uno en la pantalla del listero solo se veía ese código genérico y era imposible saber cuál camión físico estaba seleccionado. Ahora:
> - El **botón de selección** muestra el código acompañado de su **placa** y/o **serial** (ej. `🚜 CAMION VOLTEO TORONTO · Placa A74AB3P`).
> - La **línea informativa** debajo del camión también refleja la placa y/o serial junto a la insignia de estado operativo (`✅ OPERATIVA · 🏷️ Placa A74AB3P`).
> - Lo mismo aplica al seleccionar camión en **✍️ Cargar viajes a mano**.

> **📋 Todo el panel son desplegables (12/09/2026).** Antes eran seis bloques largos uno detrás
> de otro y llegar al de abajo era media rueda de ratón; en el teléfono, peor. Ahora cada
> apartado —**Resumen de hoy**, **Cargar viajes a mano**, **Camiones sin viaje reciente**,
> **Obras y ubicaciones**, **Lista completa de viajes** y **Configuración**— se abre y se cierra
> con un toque en su título.
>
> **Cerrado no es escondido:** cada título dice qué hay dentro sin abrirlo (cuántos camiones,
> cuántos viajes, a cuántas horas está el aviso), para no tener que abrir los seis a ver cuál
> tiene lo que buscas.
>
> **Arrancan abiertos** el *Resumen de hoy* y la *Lista completa de viajes*, que es lo que se
> mira todos los días. Y **Camiones sin viaje reciente se abre solo cuando hay alguno**: una
> alerta que hay que ir a destapar no es una alerta. El pliegue **no se guarda**: al salir y
> volver, cada apartado arranca igual.
>
> (Este panel se llamaba *"Panel de la jefa"*. Es el mismo, con otro nombre.)

- **Resumen de hoy:** ranking de viajes por camión (comparado contra su **meta diaria**, si tiene
  una puesta) y total por listero.
- 🙈 **«Camiones sin viaje reciente» está OCULTO desde el 19/09/2026**, a pedido, junto con su
  «umbral de alerta» de Configuración. **Oculto, no eliminado:** todo sigue en el sistema y se
  puede volver a mostrar cuando se pida, sin perder nada (ni viajes, ni metas, ni el umbral
  guardado). Mientras está oculto tampoco consulta la base. Para ver qué camiones no han hecho
  viajes, usa la **Lista completa de viajes** con **🚚 Solo camiones** del día. Lo que hacía:
- **⚠️ Camiones sin viaje reciente:** aviso dentro de la pantalla (no es notificación push) cuando
  un camión lleva más del **umbral configurado** (arranca en 6 horas, se ajusta en
  "Configuración") sin registrar viaje — no incluye camiones averiados, parados o retirados, que
  legítimamente no viajan.
- **✍️ Cargar viajes a mano:** agregar viajes a **cualquier camión, en el día que sea** (31-ago-2026,
  ver abajo).

  > **🧾 La tarifa del viaje, y 💵 «solo por viaje» (07/10/2026, a pedido).** La carga a mano no
  > tenía dónde elegir la tarifa —el registro del patio sí— así que un viaje cargado por la
  > oficina no podía llevar su tarifa con nombre. Ahora el formulario trae dos cosas más:
  > - **🧾 TARIFA DEL VIAJE.** Eliges **💲 Tarifa general** (lo normal, y lo que sale si no tocas
  >   nada): el viaje se paga con la tarifa que le toque **por zona, empresa, grupo o camión** ese
  >   día. O eliges una **tarifa con nombre** (los tipos de viaje, con su precio al lado) y el
  >   viaje **congela esa tarifa**, pase lo que pase con las tarifas después. Si el tipo todavía no
  >   tiene precio, te avisa: el viaje se carga igual y sale «tipo sin tarifa» en el pago.
  > - **💵 Este camión cobra SOLO POR VIAJE.** Para los camiones que no cobran por jornada. Al
  >   cargar, le pone al camión el modo **«por viaje» desde la fecha de la carga**, sin tener que ir
  >   al apartado de pagos aparte. **Nace apagada** a propósito: cambia **todo lo que ese camión
  >   cobre desde esa fecha**, no solo los viajes de esa tanda. No borra el historial — agrega
  >   desde cuándo cobra de cada forma, así que lo ya pagado no se reescribe. Y si no se pudiera
  >   (permiso de pagos), **los viajes igual quedan cargados** y la pantalla te lo dice.
- **Lista completa:** todos los viajes de todos los listeros, filtrable por **empresa**, por
  **listero**, por **camión** y por rango de fecha (Hoy / Esta semana / Este mes / Rango libre /
  Días específicos). Desde ahí puede **editar o borrar cualquier viaje** — el borrado
  queda igual en la auditoría (ver 4.13b), no se pierde el rastro.
- **Configuración:** el **umbral de alerta** (horas) y la **meta de viajes diarios** de cada
  camión, ambos editables en cualquier momento.
- **Compartir / exportar reporte** del rango filtrado, en PDF, igual que el resto del sistema.

### 📐 El PDF del conteo por tipo, con medidas y m³ (09-sep-2026)

En **Reportes → Conteo de equipos → 🔎 Buscar por tipo de equipo**, el botón **«PDF de este conteo»**
cambió en cuatro cosas.

**1. Mismo membrete que Ubicaciones.** Sale con la plantilla del Plan, no con la hoja simple de antes.

**2. Columnas de cubicaje.** Cada equipo lleva **Alto, Largo, Ancho** y **Volumen (m³)**.

| De dónde sale la medida | Cuándo |
|---|---|
| Lo cargado en **Cubicaje y volumen** | Siempre que exista. **Manda sobre todo lo demás.** |
| La **hoja de cubicaje** del 09/09/2026 (11 unidades) | Cuando no hay medida cargada y la unidad se reconoce |
| **En blanco** | Cuando no se reconoce |

> ⚠️ **Lo que no se reconoce queda en blanco, a propósito.** Rellenar con un promedio o con un cero
> sería inventar un número por el que se cobra.

> ⚠️ **Lo medido en el sistema manda sobre la hoja.** Si no, corregir una medida en Cubicaje no cambiaría
> este reporte y los dos papeles dirían cosas distintas del mismo camión.

Las once de la hoja son: Toronto Trakker, Fiat, Iveco Eurotech, Mitsubishi, Renault Ikemaz, Freightliner,
Chuto Trakker, Doble Tolva MAX-400, Doble Cajón, Telescópica Eurotech y Sinotruk (HOWO).

> 🚫 **El listado NO lleva columna de clasificación**, se pidió quitarla. El **cuadro** de cantidad por
> clasificación sí sigue, con su propia pastilla.

**3. ¿Qué se oculta en el PDF?** Pastillas iguales a las de Ubicaciones, **pegadas al botón**: Marca ·
Modelo · Serial/Placa · Encargado · **Metros cúbicos** · Nombre de empresas · Listado por equipo ·
Cantidad por tipo · Cantidad por clasificación · Alcance del informe. Se encienden **varias a la vez**,
ocultan columnas o cuadros pero **nunca equipos**, y los totales no cambian. El nombre del archivo dice
qué se ocultó, para que dos PDF distintos no se pisen en la carpeta de descargas.

> ⚠️ Si apagas el **listado** y los **dos cuadros** a la vez, el botón se apaga y te lo dice: sería una
> hoja con membrete y nada más.

**4. Empresas en específico.** En **«¿Qué empresas salen?»**, al elegir *todas* aparece la lista de empresas
con su cantidad de equipos, para marcar **solo las que quieras**. Sin marcar ninguna salen **todas**, como
siempre. Vale para el PDF de Ubicaciones tácticas **y** para el conteo por tipo, y lo que marques acota
también lo que ves en pantalla: **lo que se ve es lo que se imprime**.

> ⚠️ El filtro se aplica **antes** de repartir por alcance, para que el cuadro de «alcance del informe»
> cuente lo mismo que lista el papel. Aplicándolo después, el papel diría «6 empresas» arriba y listaría 2.


### 📐 Cubicaje y reporte volumétrico (09-sep-2026)

El panel de información quedó partido en **dos sub-pestañas**: **🚛 Viajes** (todo lo de siempre, y es
la que abre) y **📐 Cubicaje y volumen**, que es nueva. Sirve para decir **cuántos metros cúbicos**
cargó cada camión en un día o en un rango, y para armar el reporte quitando y poniendo columnas.

> **📐 Cubicaje también son desplegables (12/09/2026).** Los seis apartados de esta sub-pestaña
> —**Medir una volqueta**, **Capacidad de la flota medida**, **Unidades medidas**, **Cómo se le
> cargan los m³ a los viajes**, **Buscar en el histórico** y **Reporte volumétrico de flota**— se
> abren y se cierran con un toque en su título, igual que los de 🚛 Viajes.
>
> **Cerrado no es escondido:** cada título dice qué hay dentro sin abrirlo (cuántas unidades faltan
> por medir, el promedio de la flota, con qué modo se están repartiendo los m³, cuánto hay guardado
> en el período).
>
> **Arrancan abiertos** *Capacidad de la flota medida* y *Unidades medidas*, que es lo que se mira de
> un vistazo. El pliegue **no se guarda**: al salir y volver, cada apartado arranca igual.
>
> **Los dos avisos de arriba no se pliegan:** el de *"falta correr el SQL"* y el de *"no se pudieron
> leer las medidas guardadas"* siguen siempre a la vista. Una advertencia que hay que ir a destapar
> no advierte.

> ✅ **Las medidas y los m³ quedan guardados para todos, y se pueden buscar después.** Requiere correr
> `03_cubicaje_camiones.sql`, que se entrega aparte y **no** va en el repositorio porque es público.
> Crea **dos tablas nuevas** y **no toca ninguna existente**: el catálogo de vehículos se sigue
> **leyendo** y nunca se modifica.
>
> **Mientras ese SQL no se corra**, la pantalla funciona igual pero las medidas se guardan **solo en
> ese dispositivo** y no hay histórico que buscar. La pantalla lo avisa arriba.
>
> Una volqueta medida **a mano** se queda siempre en el dispositivo, incluso con el SQL corrido: la
> tabla se indexa por el camión del catálogo, y una unidad que no está en el catálogo no tiene con
> qué indexarse. **No se agrega al catálogo**: no aparece en Control de Maquinaria, ni en
> Mantenimiento, ni le llega a los inspectores. Es el mismo criterio del camión *"fuera de catálogo"*.

**1. Medir una volqueta.** Se elige un camión del catálogo (con su buscador) o **➕ Medir nueva
volqueta (manual)**. Se llenan **identificador, marca, modelo, alto, largo y ancho** (en metros; la
**coma decimal vale**: *2,5* se entiende). Los metros cúbicos se calculan **mientras se escribe**
(alto × largo × ancho) y debajo sale su clasificación:

| Clasificación | Rango |
|---|---|
| 🔹 Compacto / Estándar | menos de 18 m³ |
| 🔸 Media capacidad | de 18 a 25 m³ |
| 🔶 Gran capacidad | más de 25 m³ |

Al elegir un camión del catálogo, el identificador, la marca y el modelo **vienen de su ficha**. Si
ya estaba medido, salen sus medidas para corregirlas.

**2. Capacidad de la flota.** Tres tarjetas: **mayor**, **menor** y **promedio**. ⚠️ Las unidades **sin
medir quedan fuera del cálculo** — contarlas como 0 hundiría el promedio y diría que la flota carga
menos de lo que carga. Debajo, cuántas unidades hay de cada clasificación.

**3. Unidades medidas.** La lista de lo medido, con sus dimensiones, su clasificación y **cuántos
viajes tiene en el rango** que esté puesto arriba. Se borran con 🗑️.

**4. Cómo se le cargan los m³ a los viajes.** Se aplica **al mismo rango de fechas** que tengas en
"Lista completa de viajes" (un día, varios días sueltos o un rango). Hay tres formas:

| Modo | Qué hace |
|---|---|
| 📦 **Por capacidad de tolva** | Cada viaje carga lo que mide la tolva. Total = viajes × m³ de la tolva. |
| ⚖️ **Repartir un total** | Escribes **un** total para todo el rango y se reparte **según cuántos viajes** hizo cada camión: quien hizo más viajes se lleva más. |
| ✍️ **Total escrito a mano** | Le escribes el total del rango a cada camión. Manda lo que escribas, no la medida. |

Un camión **sin medir** queda en **0 m³** en el modo de tolva: no se le inventa volumen. En "repartir
un total", si en el rango no hay viajes, todos quedan en cero (no se divide entre cero). Y el
**céntimo que sobra al redondear** se le suma al camión de más viajes, para que el reporte cierre
exactamente con el total que escribiste.

**5. Guardar, que es lo que permite buscar después.** El botón **💾 Guardar el cubicaje de este rango**
graba **una fila por camión y por jornada**, no un total del rango. Eso es lo que hace posible
preguntar después *"¿cuánto cargó este camión el 3 de septiembre?"*.

> ⭐ **Lo guardado MANDA sobre el cálculo**, jornada por jornada. Un reporte de un mes viejo tiene que
> salir **hoy** con los mismos números que salió aquel día. Lo que no se guardó se sigue calculando al
> vuelo, así que el sistema funciona igual sin haber guardado nada.
>
> Las jornadas **sin viajes no se guardan**: una fila en cero diría *"ese día ese camión cargó nada"*,
> y lo cierto es que ese día no trabajó. Son dos cosas distintas.
>
> Si después se le **agregan viajes** a una jornada ya guardada, el sistema **avisa** y sigue mostrando
> el volumen guardado. No lo corrige solo: cambiaría en silencio un número por el que ya se cobró.
> Para actualizarlo se vuelve a guardar el rango.

**6. Buscar en el histórico.** La tarjeta **🔎 Buscar en el histórico** consulta lo guardado, con tres
cortes de un toque: **📅 Por día**, **🗓️ Por mes** y **🚛 Por camión**. Los tres salen de las mismas
filas, así que los tres suman igual. Hay además un buscador para filtrar por camión.

El **período** es el que tengas puesto en "Lista completa de viajes": Hoy, Esta semana, Este mes,
Rango libre o Días específicos. En el corte por día sale también el detalle camión por camión, con
una papelera para borrar el volumen de un día suelto (vuelve a calcularse solo).

**7. El reporte volumétrico.** El botón **📄 Generar reporte volumétrico** saca el documento
*"Análisis Técnico y Capacidad Volumétrica de Flota"*: cabecera azul, las tres tarjetas de mayor,
menor y promedio, las tablas con **alto, largo, ancho, volumen y clasificación en pastilla de color**,
el análisis logístico, las recomendaciones y las notas técnicas. Si hay histórico guardado en el
período, va incluido como una sección más.

Un interruptor decide si sale **segmentado** (volteos por un lado, volquetas y chutos por otro) o en
**una sola tabla**. Segmentado por defecto: un volteo rígido anda por 14-17 m³ y un chuto pasa de 21,
y mezclarlos hace que el promedio no describa a ninguna de las dos familias.

> ⚠️ **El análisis y las recomendaciones NO son texto fijo: se calculan.** Un párrafo escrito a mano
> que diga *"entre 13,80 y 17,64 m³"* queda mintiendo en cuanto se mida otra unidad, y nadie se acuerda
> de ir a corregirlo. Los rangos salen de las mismas filas que se imprimieron arriba.

> ⚠️ **El volumen se calcula, no se copia.** El sistema imprime el resultado exacto de
> alto × largo × ancho. Si un cálculo hecho aparte da otro número, manda el del sistema: se cobra por
> metro cúbico, y copiar una cifra para que "cuadre" con una hoja anterior es la peor de las dos
> salidas.

**5. Qué sale en el reporte.** En la sub-pestaña **🚛 Viajes**, justo encima del botón de exportar,
está **🖨️ Qué sale en el reporte** (se despliega). Son interruptores que **solo cambian las
columnas** del PDF y de la vista previa: **no sacan ni agregan un solo viaje**, el total es el mismo.

- 📐 **Metros cúbicos** — columna de m³ y su sumatoria.
- 🔢 **Conteo de viajes** — en el resumido, las columnas Día, Noche y Viajes. En el detallado cada
  línea **es** un viaje, así que ahí este interruptor no hace nada.
- 🏷️ **Marca y modelo** · 📏 **Alto, largo y ancho** · 🔶 **Clasificación** · 🚗 **Placa / serial**
  · 👤 **Chofer** · 📝 **Listero** · 🌓 **Turno** · ⚙️ **Estado**.

> ✅ **Sin tocar nada, el reporte sale EXACTAMENTE igual que antes.** Todo lo nuevo (m³, marca y
> modelo, dimensiones, clasificación) entra **apagado**. Fecha, hora, empresa y camión **no se pueden
> quitar**: sin ellas la línea no identifica nada.

> ⚠️ **Si apagas el conteo de viajes Y los m³ en el modo resumido**, la tabla queda sin una sola
> cifra: el botón de exportar **se apaga** y te lo dice. Un reporte que no cuenta nada parece un
> reporte y no lo es.

El **subtítulo del PDF** deja constancia de con qué modo se calcularon los m³, porque dos reportes del
mismo rango pueden traer volúmenes distintos y los dos ser correctos.

> 🚫 **Carbozulia Sinotruk (HOWO) no entra en este apartado**, por pedido. No sale en el buscador de
> medición ni cuenta en los indicadores. **Sus viajes se siguen registrando y contando igual** en el
> resto del módulo. Hay un interruptor para volver a mostrarla: un filtro que no se puede quitar es
> indistinguible de un dato que falta.

### 📐 Corregir una medida ya cargada (09-sep-2026)

La lista **📋 Unidades medidas** de *📐 Cubicaje y volumen* dejaba borrar pero no corregir: para
cambiar un número había que volver al buscador de arriba y encontrar el camión otra vez. Con casi
noventa unidades que se llaman **igual**, eso es rendirse. Cambiaron tres cosas.

**1. Cada fila dice de qué camión es.** El título de la fila es ahora el **código del camión y su
placa** (o el serial si no tiene placa). El nombre de la tolva —*"Volteo Toronto Iveco Trakker"*— baja
al renglón de abajo, junto a las medidas.

> ⚠️ **Por qué salían todas iguales.** Una medida que viene de la **hoja de cubicaje** trae como
> identificador el nombre del **modelo de tolva**, no el del camión. Como casi toda la flota es del
> mismo modelo, la lista salía ochenta y nueve veces el mismo texto y sin placa. La medida siempre
> estuvo bien; lo que faltaba era decir **a quién** se le había puesto.

> ℹ️ **Si una fila sale sin placa**, es que esa unidad **no tiene placa cargada en el catálogo**. Se
> arregla en Control de Maquinaria, no aquí: este apartado **lee** el catálogo y nunca lo modifica.

**2. Se corrige en la fila misma.** Al tocar una fila se abren ahí mismo **Alto, Largo y Ancho**, con
los m³ recalculándose mientras escribes y los botones **Cancelar** y **Guardar**. No hay que subir a
ninguna parte. El mismo toque la vuelve a cerrar.

> ⚠️ **Antes esto existía pero no se veía.** Tocar la fila llenaba el formulario de **arriba**, a
> ochenta filas de distancia, y la pantalla no se movía: desde abajo no ocurría nada visible. El
> formulario de arriba sigue estando —sirve para **medir una unidad nueva**—, pero corregir una medida
> ya hecha ya no obliga a buscarla de nuevo.

**3. La lista tiene su propio buscador.** Busca por **código, placa, serial o modelo** dentro de las
unidades ya medidas.

> ⭐ **El buscador solo cambia lo que se ve, no lo que se cuenta.** Las tarjetas de mayor, menor y
> promedio y el **reporte volumétrico** siguen saliendo de la flota entera. Filtrar una lista para
> encontrar un camión no es sacar camiones de la flota, y un promedio que cambiara al escribir en un
> buscador sería un promedio que no se puede citar.

**Una medida “de la hoja” no está guardada.** Las filas marcadas **⚠️ de la hoja, sin confirmar** son
las once medidas que entregó el cliente, reconocidas por el texto del equipo. Sirven para el cálculo,
pero **no están guardadas**: al abrirlas el botón dice **✅ Confirmar**, y al tocarlo se guardan de
verdad y la marca desaparece. Confirmarlas es lo que hace que **no dependan** de que el texto del
catálogo se siga escribiendo igual.

> ⚠️ **Vale la pena revisarlas una por una.** Se reconocen **por el texto** del equipo, porque el
> catálogo no tiene ninguna columna que diga qué tolva lleva cada máquina. Si una unidad sale con la
> medida de otra, se corrige aquí mismo y lo corregido manda para siempre.

### 🚫 Dejar una unidad sin medida (09-sep-2026)

**Poner un cero ya significa algo.** Antes el botón de guardar simplemente se apagaba y no decía por
qué. Es que una tolva de cero por cero no existe, y la base lo prohibe con razón: dos negativos
multiplicados dan un positivo muy creíble.

Pero lo que se quiere decir con un cero es un hecho **real**: *este camión no tiene medida de tolva*.
Y eso era indistinguible de *"todavía nadie la ha medido"*, porque la hoja de cubicaje volvía a
deducirle una medida sola.

> ⭐ Ahora, al escribir un cero en cualquiera de las tres casillas, el botón cambia a **🚫 Dejar sin
> medida** y el contador de m³ lo explica. Se pregunta antes, como en un borrado, porque quita un dato
> que se estaba usando para cobrar.

**Y ahora sí sale del conteo de equipos.** Apartar una unidad en Cubicaje no servía de nada en
*Reportes → Conteo de equipos*: la hoja le volvía a deducir la medida y el papel la seguía imprimiendo,
así que el botón de apartar parecía no hacer nada. Las dos pantallas leen ahora **la misma lista**.

> ⚠️ **Sale EN BLANCO, no en cero.** Es la misma regla que ya valía para lo que no se reconoce: un
> cero diría *"ese camión no carga nada"*, y lo cierto es que **no se sabe cuánto carga**. El equipo
> sigue apareciendo y contando como equipo; lo que desaparece son sus medidas y sus metros cúbicos.

> ⚠️ **Se anota solo en este dispositivo.** La tabla de medidas no admite una fila *"sin medida"*
> —exige alto, largo y ancho mayores que cero— así que no hay dónde más guardarlo sin un SQL nuevo. Lo
> que sí está garantizado es que las dos pantallas de este equipo digan lo mismo.

Apartar vale también contra una medida **ya guardada**, no solo contra la de la hoja. Si solo callara
a la hoja, apartar un camión ya medido no haría nada visible y el botón estaría mintiendo.

### ✅ Las correcciones ya no se deshacen solas (09-sep-2026)

**El síntoma.** Se corregía una medida, el sistema decía *"Medida guardada"*, y al volver a mirar
estaba otra vez como antes. Todas las unidades salían marcadas **⚠️ de la hoja, sin confirmar** por
mucho que se confirmaran.

**La causa.** No era el guardado: **las medidas siempre se guardaron bien**, y estaban en la base todo
el tiempo. Lo que fallaba era **leerlas de vuelta**. El lector de tablas del sistema recorre las filas
ordenando por una columna llamada `id`, y la tabla de medidas no tiene esa columna: su clave es el
camión, porque hay una tolva por camión. La consulta fallaba entera y devolvía cero medidas.

> ⚠️ **Lo que lo volvió invisible.** Ese fallo **se descartaba sin decir nada**, así que una consulta
> rota se veía exactamente igual que *"todavía no hay ninguna medida"*. La pantalla caía a la hoja de
> cubicaje, que es lo correcto cuando de verdad no hay nada guardado, y cada corrección parecía
> deshacerse sola. Mirando la pantalla no había forma de saberlo.

**Qué se arregló.** Las medidas se leen por la columna que sí existe. Y si alguna vez vuelve a
fallar la lectura, **la pantalla lo dice** con un aviso rojo que aclara lo único que importa en ese
momento: guardar sigue funcionando y **no se está perdiendo nada**, solo no se está viendo.

> ℹ️ **Ninguna otra pantalla tenía este problema.** Se revisaron las once tablas que se leen igual
> y todas tienen su columna `id`. Era el único caso.

### 🗑️ Borrar una medida, y dónde quedó la placa (09-sep-2026)

Dos cosas más del mismo apartado.

**La placa sale en todo el apartado, no solo en la lista.** Los totales a mano, el histórico y el
buscador del catálogo también nombraban al camión con el modelo de la tolva. Ahora los cuatro sitios
usan **una sola regla**: código, placa y, si no hay placa cargada, serial. El histórico prefiere el
nombre del catálogo, así que **lo ya guardado también sale con placa** sin tener que volver a guardarlo.

**Borrar una medida de la hoja ahora borra de verdad.** Antes no: la medida de la hoja **no está
guardada en ninguna parte**, se deduce del texto del equipo cada vez que se pinta la pantalla. El
borrado buscaba una fila que no existía —y borrar nada no da error— así que el aviso decía *"Medida
borrada"* y la unidad seguía ahí.

> ⭐ **Ahora se APARTA**, que es lo único que puede significar borrarla: *no vuelvas a aplicarle la
> medida de la hoja a este camión*. Y eso vale **solo en este dispositivo**, porque no hay dónde más
> anotarlo: la tabla de medidas guarda tolvas reales, y su alto, largo y ancho tienen que ser mayores
> que cero. No admite *"ninguna"*.

> ↩️ **Se puede deshacer.** Arriba de la lista aparece un aviso con cuántas hay apartadas y un toque
> las trae de vuelta. Un filtro que no se puede quitar es indistinguible de un dato perdido.

Y borrar la medida **guardada** de un camión que la hoja reconoce **también lo aparta**: si no, la de
la hoja ocuparía su lugar en el acto y el borrado se vería igual de inútil. Al **confirmar** o volver a
medir esa unidad, deja de estar apartada sola.

**Guardar ya no te devuelve al principio de la lista.** Al guardar o borrar, la pestaña entera se
cambiaba por un cuadro de *"cargando"* y volvía a crecer, y con casi noventa unidades eso te dejaba
arriba de todo. Corregir el alto del camión ochenta y aparecer en el uno se lee como que **no se
guardó nada**. El cuadro de carga quedó solo para la **primera** vez que se abre el apartado, cuando no
hay sitio que perder.

### 📄 El reporte volumétrico: logos, activas y orden (09-sep-2026)

Tres cambios pedidos sobre el documento *"Análisis Técnico y Capacidad Volumétrica de Flota"*.

**Los dos logos en la cabecera.** Van el del **Plan Venezuela Renace** y el de **Golden Touch**, sobre
una pastilla blanca. La pastilla no es adorno: el membrete es azul marino y el logo del Plan trae su
texto en azul marino también, así que sin fondo blanco se perdería contra la cabecera.

**Solo las unidades activas.** Una unidad **retirada o en espera de instrucciones** ya no entra. No
describe la capacidad con la que se cuenta **hoy**, e inflaba el total y el promedio de un documento
que se entrega para planificar acarreo. El subtelítulo deja constancia de **cuántas quedaron fuera**,
para que nadie tenga que adivinar por qué el total bajó.

**En el conteo por tipo, orden alfabético y promedios.** En *Reportes → Conteo de equipos*, al ocultar
el nombre de las empresas la lista ya **no** queda en el orden en que vinieron las empresas: se ordena
**alfabéticamente por código** en una sola lista corrida. Y el PDF trae un cuadro con **total,
promedio, mayor y menor** de los metros cúbicos de lo que hayas seleccionado.

> ⚠️ **El promedio excluye lo que no tiene medida.** Contar como cero una unidad sin medir hundiría
> el promedio y diría que la flota carga menos de lo que carga. El cuadro dice **sobre cuántas
> unidades** se calculó.

**Agrupar por categoría.** El conteo se puede agrupar **por empresa** (como siempre) o **por
clasificación** —remoción de escombros y las demás— con un toque, y el PDF sale agrupado igual.

### 🧾 Siete arreglos del registro de viajes (02-sep-2026)

#### 1. 🚫 El mismo viaje ya no entra dos veces

Antes, si el listero tocaba **dos veces** el botón porque *"no pasó nada"*, quedaban **dos viajes de
verdad** y **nadie avisaba**: el sistema le ponía una marca nueva a cada toque, así que los dos
entraban como si fueran distintos.

Ahora el viaje se reconoce por **lo que es**: **mismo camión, mismo listero, mismo minuto**. El
segundo toque **no crea nada**.

> ⚠️ **Si en el segundo toque sale igual el mensaje verde de «registrado», está bien.** Quiere decir
> que el primero **sí entró**. No hay que volver a tocar, ni reclamar un faltante.

#### 2. ✍️ La carga a mano ya no duplica al reintentar

Antes, si la tanda fallaba a la mitad —el aviso decía *"se cargaron 3 de 5"*— y se volvía a cargar la
**misma cantidad**, **los 3 que ya habían entrado se repetían** y el camión terminaba con más viajes
de los que hizo.

Ahora se puede **reintentar sin miedo**: los que ya entraron **se rechazan solos** y solo se cargan
los que faltaban. Es el mismo candado del punto 1, aplicado **renglón por renglón** de la tanda.

#### 3. ⚠️ La casilla de cantidad SUMA, no fija el total

Hay que decirlo con todas sus letras: el número de **"¿Cuántos viajes?"** **se agrega** a los que el
camión **ya tiene** ese día — **no fija el total del día**.

| El camión ya tiene | Escribes | Queda con |
|---|---|---|
| 3 | 5 | **8** (no 5) |

Antes la etiqueta no lo decía y la cuenta se cuadraba al revés. Ahora **la etiqueta lo dice**, y
debajo se muestra **cuántos viajes tiene ya** ese camión ese día y **cómo va a quedar** después de
guardar. Para dejarlo en 5, carga **2**; y si sobran, se borran desde la **lista completa**.

> **Cuándo aparece ese conteo, y cuándo no.** Solo sale si el día que elegiste ya está
> **cargado en la lista de abajo** (por eso con el filtro en *Hoy* aparece para hoy). Si estás
> cuadrando un día viejo que no está en el rango cargado, **la línea sencillamente no se muestra**.
>
> Es a propósito, y es la parte importante: **preferimos no decir nada antes que decir un número
> equivocado.** Un «ya tiene 0» falso te haría cargar de más, y eso es peor que no tener el dato.
> Si quieres que aparezca para un día viejo, primero cambia el **filtro de fechas** de la lista para
> que incluya ese día.

#### 4. 📋 Corregir viajes de cualquier día, y que quede el rastro (solo FULL)

Antes, **pasadas las 7 de la mañana** ya no se podían tocar los viajes de la noche que acababa de
terminar — justo cuando se corrigen, porque la corrección de la madrugada se hace **por la mañana**.
La regla llegaba tarde precisamente cuando más falta hacía.

Ahora quien tiene acceso **Full** puede corregir el viaje **del día que sea**. **Pero queda
registrado:** esas correcciones excepcionales salen en **📋 Auditoría** (ver 4.13b) con su **propia
etiqueta**, para poder ubicarlas de un vistazo entre miles de filas — **quién** la hizo, **cuándo**,
**qué camión** y **de qué fecha a qué fecha** se movió el viaje.

> ⚠️ **Las correcciones normales del día NO generan ese registro especial**, y es **a propósito**: de
> esas ya queda el **rastro de siempre**, y escribir además una fila aparte llenaría la auditoría de
> ruido. Abrir **"✏️ Editar"** y cerrarlo **sin cambiar nada** tampoco escribe nada.

#### 5. 👤 El chofer ya no se pierde en silencio

Cuando la red estaba lenta, el sistema **se rendía a los pocos segundos** buscando quién manejaba y
guardaba el viaje **sin chofer**, sin decir nada. Después nadie sabía si ese camión de verdad andaba
**sin chofer asignado** o si simplemente **no se pudo averiguar**.

Ahora **las dos cosas se distinguen** y se ven distinto: una es *"no había chofer"* y la otra es
*"no se pudo averiguar"*. El viaje **entra igual** en los dos casos: un chofer que falta se corrige
después, un viaje perdido no se recupera.

#### 6. ⏰ Aviso si el teléfono tiene la hora mal

El viaje se guarda con **la hora del teléfono**, y esa hora decide **a qué día y a qué turno**
pertenece (recuerda: **el día va de 7am a 7am**). Un teléfono con la hora corrida manda los viajes de
las 6:45am a la **jornada anterior**, y los de las 6:45pm al **turno de día**. No se rompe nada:
simplemente **aparecen en el día o el turno equivocado**, y el listero jura que los registró.

Ahora, **al entrar a la pantalla**, se compara la hora del teléfono con la del sistema y, si está
corrida más de unos minutos, sale un aviso que dice si va **adelantado** o **atrasado** y **cuánto**,
y pide ajustarla.

> ⚠️ **El sistema NO corrige la hora solo.** Sin internet el **único reloj que existe** es el del
> teléfono — que es justo el caso para el que se hizo el registro sin señal. Hay que arreglarlo **en
> el teléfono**: lo más seguro es ponerle la hora **en automático**.

#### 7. 💾 Guardar una corrección ya no se puede tocar dos veces

En el editor de un viaje, el botón de guardar **se apaga en cuanto se toca** y hasta que termina.
Antes se podía tocar de nuevo mientras trabajaba, y la misma corrección salía **dos veces**.

### 🛡️ La última fuga de viajes, tapada (31-ago-2026)

Quedaba **un** camino por el que un viaje desaparecía sin dejar rastro, y era el peor de todos porque
no daba **ninguna** señal:

1. Un viaje que no puede subirse por un problema de datos (el camión se borró del catálogo, por
   ejemplo) se **aparta** a la lista de rojos tras varios intentos.
2. Si justo en ese momento el teléfono **no podía escribir en su memoria** —memoria llena, navegador
   en modo privado, cookies bloqueadas— el error se ignoraba.
3. Un instante después el viaje se sacaba de la cola por considerarlo *ya resuelto*.
4. No quedaba **ni en la cola ni en los apartados**. Y como el paso siguiente borraba el mensaje de
   error, **el aviso rojo tampoco salía**.

**Ahora:** si no se puede apartar, el viaje **se queda en la cola** y el aviso lo dice. Se reintenta
solo cuando el teléfono vuelve a poder guardar. La cola normal ya tenía esta protección desde el
22-ago-2026; a los apartados les faltaba, aunque el propio código decía tenerla.

> Está fijado con prueba automática: si alguien vuelve a hacer que ese fallo se ignore, tres casos de
> `scripts/test-cola-offline.mjs` se ponen en rojo.

### 🔎 Buscador y placas en los filtros (31-ago-2026)

Dos cosas que iban juntas, las dos en la **lista completa de viajes**.

**1. La placa en cada pastilla.** En la fila **CAMIÓN** cada pastilla decía solo el nombre. Como
todos los camiones de la flota se llaman igual —*"CAMION VOLTEO TORONTO"*— salían **treinta
pastillas idénticas** y no había forma de saber cuál tocar. Ahora dicen:

```
🚜 CAMION VOLTEO TORONTO · A28BC1J   (4)
```

- Si el camión **no tiene placa** cargada, sale su **serial**.
- Si no tiene ninguno de los dos, queda solo el nombre.
- Es la **misma** placa que ya salía en el resumen y en el PDF, sacada del mismo lugar, así que los
  tres siempre dicen lo mismo.

**2. El buscador.** Arriba de los filtros hay una caja **"🔎 Buscar camión por placa, listero o
empresa"**. Escribe un pedazo de la placa (o del nombre del listero, o de la empresa) y las pastillas
se reducen a las que coinciden. No distingue mayúsculas ni acentos. Debajo dice cuántas quedaron
ocultas, y **"✕ Limpiar"** las devuelve todas.

> ⚠️ **El buscador no esconde lo que tengas marcado.** Un filtro marcado sigue a la vista aunque no
> coincida con lo que escribiste. Es a propósito: una pastilla marcada **sigue filtrando la lista de
> abajo**, y si se escondiera, la pantalla mostraría pocos viajes sin nada que explique por qué — el
> mismo problema que ya se corrigió el 22-ago-2026. El buscador solo cambia **qué ves**, nunca qué
> está filtrando: para dejar de filtrar hay que desmarcar la pastilla o tocar **"✕ Limpiar filtros"**,
> que es otro botón.

### ✍️ Cuadrar un día: poner y quitar viajes a mano (31-ago-2026, solo FULL)

Quien tenga **Full control** en este módulo puede arreglar **cualquier dato de cualquier camión, para
el día que sea**. Antes solo se podía **borrar** y **corregir la hora dentro del mismo día**: no había
manera de agregar un viaje a una fecha pasada, porque el botón del listero sella la hora del toque.

> **🏗️ Elegir el CDT de un viaje (16/09/2026, solo permiso completo).**
> - **Al cargar a mano:** en **"✍️ Cargar viajes a mano"** hay una fila **"CDT / UBICACIÓN"**. Por
>   defecto queda **📍 El del listero** (como antes); toca otro CDT para que la tanda quede ahí. La
>   confirmación dice en qué CDT quedan.
> - **Corregir un viaje ya registrado:** en la lista de viajes toca **"✏️ Editar"** en ese viaje, elige
>   el CDT en **"CDT / UBICACIÓN DE ESTE VIAJE"** y guarda. Antes de guardar te dice de dónde a dónde
>   pasa y con qué **zona de pago** queda (la zona la pone el CDT: si pasas un viaje de un CDT del Este
>   a uno del Oeste, se paga como Oeste).
> - **Lo que fue, fue:** cambiar el CDT de un viaje toca **solo ese viaje**. Los demás viajes del camión
>   o del listero, y todo lo ya registrado, siguen donde estaban; y el cambio queda en **Auditoría**.
>   Mover a un listero de obra tampoco mueve sus viajes viejos.
> - Cada viaje de la lista ahora muestra su CDT (**🏗️**). El listero no puede cambiarlo.

> **🔧 Arreglo en el pago (28/09/2026, tarde).** El **💰 Pago de viajes** no estaba tomando las
> tarifas de los **🧾 Tipos de viaje**: la regla del cálculo existía (la tarifa del tipo manda
> sobre la de zona) y el dato estaba sano en la base, pero **la consulta del pago no pedía las
> columnas del tipo**, así que el cálculo nunca las veía y todo caía a la tarifa de zona — 39
> cruces «Este → Oeste» de $100 salían a $50. Corregido: los cruces salen con su tipo y su
> tarifa congelada. Si sacaste un pago de esos días, **vuelve a generarlo**.

> **📝 El PDF de viajes sale sin la marca en texto (28/09/2026).** A pedido, los reportes de la
> **Lista completa de viajes** ya **no** imprimen la línea *«Banco Central de Venezuela / SOS La
> Guaira · Sistema de control interno»* debajo del título ni el pie *«… Documento generado por el
> sistema de control interno»*. Los **logos** del membrete siguen siendo elegibles con sus checks.
> Los **demás reportes** del sistema no cambian: siguen con su marca de siempre.

> **📊 Resumen ejecutivo del reporte (28/09/2026).** En **«🖨️ Qué sale en el reporte»** hay un
> interruptor **«📊 Resumen ejecutivo»**: enciéndelo y el PDF arranca con un bloque de **tarjetas**
> antes de la tabla. Al encenderlo trae las tres de siempre —**Total viajes realizados** (con
> cuántas unidades los hicieron), **Total tonelaje / kilogramos** y **Promedio por viaje**—, y
> debajo aparecen las demás para marcar **las que quieras**:
> - **🚚 Promedio de viajes por camión** — viajes ÷ camiones que salieron.
> - **📐 Total de metros cúbicos**, **📐 Promedio de m³ por viaje** y **📐 Promedio de m³ por
>   camión** — cada una por su cuenta.
>
> Puedes dejar **una, dos, las tres o las siete**: cada tarjeta se marca y se desmarca sola.
>
> - **La unidad la manda el reporte:** con la pastilla en **Toneladas** el bloque dice «TOTAL
>   TONELAJE» y calcula en toneladas; en **Kg**, «TOTAL KILOGRAMOS» y en kilos. No hay dos
>   unidades en el mismo papel.
> - **Ninguna tarjeta inventa un cero:** si ningún viaje del papel trae peso, o los camiones no
>   tienen cubicaje medido, la tarjeta sale con **raya (—) y el motivo escrito** — un «0,00 Ton»
>   se leería como «cargaron cero», que es mentira. Lo mismo con los promedios sin viajes.
> - Si enciendes el resumen y **no marcas ninguna** tarjeta, la caja te avisa y el bloque no sale
>   (un recuadro «Resumen ejecutivo» vacío parecería un error del sistema).
> - **No sale en «🚚 Solo camiones»**, a propósito: ese papel existe para no llevar **ninguna
>   cantidad**, y un bloque de totales arriba lo contradiría.

> **⏱️ Franja de horas y minutos (28/09/2026).** En **«🚛 Lista completa de viajes»**, debajo de las
> pastillas de fecha hay dos casillas nuevas — **DESDE** y **HASTA** — para recortar los viajes de los
> días elegidos a un **rango de horas y minutos**: de 08:00 a 10:15, solo desde una hora, o solo hasta
> una.
> - **Se escribe como quieras:** «8» vale por 08:00 en punto; «830», «0830» y «8:30» valen por 08:30.
> - **Los extremos entran:** un viaje de las 10:15 en punto **sí** sale en «hasta 10:15».
> - **DESDE mayor que HASTA cruza la medianoche:** «de 22:00 a 02:00» trae la noche **con su
>   madrugada**, que es como trabaja la jornada (7am a 7am).
> - La lista, los **chips** de filtros, el resumen y el **PDF** salen todos recortados igual, y el
>   encabezado del PDF **dice la franja** para que el papel no se confunda con el del día completo.
> - Una hora **mal tecleada avisa en rojo y no filtra** (no te vacía la lista en silencio).
>   **«✕ Limpiar filtros»** quita también la franja.
> - El apartado de **m³ (cubicaje) no se recorta por horas**: consulta lo guardado por días completos
>   y su etiqueta lo dice.

> **🎫 Buscar un viaje por su número de ticket (17/09/2026).** En **"🚛 Lista completa de viajes"**, el
> buscador que ya filtraba camión, listero y empresa ahora **también encuentra un viaje por el número
> del ticket**. Escribe **191**, **000191** o **CDT-000191**: da igual con ceros o sin ellos. La lista
> queda solo con ese viaje, y desde ahí puedes **editarlo, reimprimir el ticket o borrarlo**.
> - El número es **exacto**: escribir «19» **no** trae el 191. Es a propósito, porque desde esta
>   pantalla se reimprime el ticket y se cobra: parecerse no alcanza.
> - **Se busca dentro del rango de fechas que tengas puesto.** Si el ticket es de otro día, no aparece:
>   la pantalla te lo dice y solo hay que ampliar el rango (o usar **Este mes** / **Rango libre**).
> - Escribir una placa, un listero o una empresa sigue haciendo lo de siempre: esconder las pastillas
>   que no coinciden, sin recortar la lista.

> **🚜 Máquinas que salen en Viajes (17/09/2026, permiso completo en este módulo).** En el panel de información hay
> un apartado **"🚜 Máquinas que salen en Viajes"**. Ahí decides qué máquinas le salen al listero para
> registrar viajes:
> - Lo **automático** es por el código (volteo, volqueta, toronto), como siempre.
> - **"🚫 Quitar de Viajes"** la saca de la lista del listero y del buscador; **"✅ Poner en Viajes"** la
>   agrega aunque su código no sea de camión. Lo que pongas o quites a mano **manda**, y queda con tu nombre.
> - **"↺ Volver a lo automático"** deshace el ajuste.
> - Arriba filtras por **✅ Salen**, **🚫 No salen** y **✋ Cambiadas a mano**; el buscador busca en todo el catálogo.
> - Quitar una máquina **no borra sus viajes ya registrados ni la saca del pago**. Una máquina que pongas a
>   mano también aparece en **💰 Pago de viajes → Camiones** y en las tarifas, para poder pagarla.

**Agregar.** Tarjeta **"✍️ Cargar viajes a mano"** en el panel de la jefa:

| Campo | Qué hace |
|---|---|
| **Camión** | Se busca por código, placa o serial. Salen **todos**, en cualquier estado. |
| **Día del viaje** | Cualquier día **de hoy hacia atrás**. |
| **Turno** | **☀️ Día (7am–7pm)** o **🌙 Noche (7pm–7am)**. Tocarlo pone su hora de arranque. |
| **Hora del primero** | La hora del primer viaje de la tanda. |
| **¿Cuántos viajes?** | Hasta **30 por vez**. |
| **Chofer / responsable** | Opcional. |
| **A nombre de** | Por defecto tú; se puede atribuir a otro listero. |

Si cargas **más de uno**, se separan **5 minutos** a partir de esa hora, para que después le puedas
corregir la hora a cada uno por separado — apilarlos todos en el mismo minuto los volvería
indistinguibles, y un camión no hace dos viajes en el mismo instante.

> **⛔ «Esos viajes ya estaban cargados» — corregido el 29/09/2026.** La oficina reportó que **no la
> dejaba cargar viajes a mano**: salía ese aviso **en verde** y después el viaje no aparecía por
> ningún lado. **El aviso decía la verdad y a la vez engañaba**: no se duplicó nada… pero tampoco
> se agregó nada.
>
> **Por qué pasaba.** Para que recargar una tanda que falló a la mitad no duplique viajes, cada
> viaje lleva una **huella** hecha de **camión + listero + minuto**. Como la carga manual **arranca
> siempre a la misma hora** (las 8:00), el **segundo** viaje que le cargabas a ese camión ese día
> tenía la **misma huella** que el primero, y la base lo rechazaba. La protección contra el
> duplicado estaba tapando el caso legítimo de «quiero cargarle **uno más**».
>
> **Qué hace ahora.** Antes de guardar, el sistema **mira si esas horas ya tienen viaje** de ese
> camión y ese listero:
> - **Si ya están TODAS** (no entraría ninguno) te lo dice, te muestra a qué horas están, y te
>   ofrece cargar la tanda **a partir de la primera hora libre** — el botón dice **«Cargar desde las
>   HH:MM»**. Si lo que querías era repetir la misma tanda de antes, **dale Cancelar**.
> - **Si solo chocan algunas** (el reintento de una tanda a medias) entran **las que faltan, en su
>   propia hora**, como siempre, y la confirmación te dice cuáles se saltan.
> - Y si aun así no entrara ninguno, el aviso **ya no sale en verde**: dice que **no se agregó
>   ninguno** y qué hacer (cambiar la hora de arranque).
>
> **La protección sigue intacta**: nadie duplica una tanda por darle dos veces. Lo que cambió es que
> ahora **te lo dice antes, con las horas en la mano, y te deja salir del paso**.

> **🕗 EL TURNO Y LA HORA SON LA MISMA COSA (31-ago-2026).** Los dos botones de turno **no son un
> campo aparte**: son un **atajo** que pone la hora de arranque del turno — **☀️ Día → 07:00** y
> **🌙 Noche → 19:00**. Si prefieres una hora exacta, **escríbela**: el turno que se ve marcado
> **se ajusta solo** a lo que diga la hora, así que siempre te está diciendo la verdad.
>
> Se hizo así a propósito. En todo el módulo el turno de un viaje **se deduce de su hora**, no de
> un campo guardado (por eso corregirle la hora a un viaje lo mueve de turno). Si el botón guardara
> un turno por su cuenta, podrías dejar un viaje marcado «noche» con hora de las 8am y saldría en
> los reportes como de día: dos datos peleados por el mismo viaje.
>
> ⚠️ **Aviso al guardar:** si la tanda **cruza las 7pm** —por ejemplo empezar 6:50pm y cargar
> cuatro— **no cae toda en el mismo turno**, y te lo dice antes de guardar. Es el mismo aviso que
> ya existía para las tandas que cruzan las **7am** y se reparten entre dos días.

**Quitar.** En la lista completa, filtras el día y le das **"🗑️ Borrar"** a los que sobren.

#### ⛏️ Frentes de trabajo (28/09/2026)

El **frente** es **de dónde recogen** los camiones el material que después llevan a los CDT/CDF
(las obras/ubicaciones son el **destino**; el frente, el **origen**). Vive como **subsección
dentro de la tarjeta «🏗️ Obras y ubicaciones»** (solo full).

- **Crear frentes** con nombre libre, y **desactivarlos sin borrar**: un frente apagado deja de
  ofrecerse, pero los viajes que ya lo llevan no cambian.
- **Asignar el frente del día**: eliges la fecha (por defecto hoy), **uno o varios frentes**, y
  marcas los camiones — con **🔎 buscador** por placa, código, serial o empresa — uno, varios o un
  grupo de una vez. Abajo se ve lo asignado del día, con su ✕ para quitarlo.

> **⭐ Un camión puede tener VARIOS frentes el mismo día (30/09/2026).** Antes solo podía tener
> uno: ponerle un segundo **borraba el primero en silencio**. Ahora se **suman**.
> - **Asignar suma, ya no pisa.** Puedes marcar 3 camiones y 2 frentes y quedan los 3 camiones
>   recogiendo en los 2. Volver a asignar lo que ya tenía no lo duplica: te dice «ya lo tenían».
> - **La ✕ quita UN frente**, no todos los del camión ese día.
> - **✏️ Renombrar y 🗑️ borrar un frente**, además de 🚫 apagarlo. Antes de borrar, la pantalla
>   te dice **cuántas asignaciones se lleva por delante** y espera tu confirmación ahí mismo.
>   Los **viajes ya registrados no cambian**: cada uno guardó el **nombre** del frente el día que
>   se grabó, así que los reportes y los papeles ya impresos siguen diciendo lo mismo. Si solo
>   quieres dejar de ofrecerlo, usa **🚫 Desactivar**, no borrar.
> - **⚠️ Con varios frentes, el viaje ya no toma el frente solo.** Un viaje se carga en **un**
>   frente, y si el camión tuvo dos ese día el sistema **no puede saber en cuál se cargó ese
>   viaje** — inventarlo sería falsear de dónde salió el material, y ese dato va al papel de pago.
>   Esos viajes salen **sin frente** y se les pone en **✏️ Editar** (o al registrarlos). Con **un
>   solo** frente asignado todo sigue funcionando igual que antes: lo toman solos.
> - Para que esto funcione hay que haber corrido `supabase/frentes_varios_por_camion.sql`; si
>   falta, la pantalla lo dice al intentar ponerle el segundo frente a un camión.
- **Cada viaje congela el frente** de su camión al registrarse (como la obra y la placa), y el que
  se registró **sin** frente lo **toma solo** de la asignación de ese día (ver el recuadro de
  abajo).

  > **⛏️ EL FRENTE DEL DÍA LO TOMAN TODOS LOS VIAJES DE ESE DÍA (29/09/2026, a pedido).** Antes el
  > frente solo se pegaba al viaje **en el momento de registrarlo**, así que si la oficina asignaba
  > el frente **después** —que es lo normal— los viajes de la mañana seguían saliendo «sin frente» y
  > había que entrar a ✏️ Editar uno por uno. **Ya no.** Cuando asignas un frente a un camión para
  > una fecha, **todos los viajes de ese camión y esa jornada que no tengan frente propio lo toman
  > automáticamente**: los que ya estaban registrados y los que vengan después. Vale en la **Lista
  > completa** y en el **💰 Pago de viajes**, para que los dos papeles digan lo mismo.
  > - **Lo que tiene frente propio se queda con el suyo.** Si un viaje ya trae un frente —porque se
  >   registró con él o porque se lo pusiste a mano en ✏️ Editar—, la asignación del día **no lo
  >   pisa**. Así un camión que cambió de frente a mediodía conserva los viajes de la mañana en su
  >   frente, y una corrección hecha a mano no se borra al recargar.
  > - **No se toca la base.** El frente se completa **al leer**, no con un cambio masivo: si mañana
  >   corriges la asignación, los reportes se corrigen solos y nada quedó escrito a la fuerza.
  > - Para **quitarle** el frente a un camión ese día, usa el ✕ de «Asignados ese día».
- **La carga manual también lleva frente**: al elegir camión y fecha se **propone** la asignación
  de esa jornada (si la hubo) y se puede cambiar o dejar «Sin frente».
- **A un viaje ya hecho** el frente se le pone o corrige en **✏️ Editar** (solo full) y queda en
  **🕵️ Auditoría**.
  > **⛏️ Ponerle el frente a un viaje lo deja asignado para esa fecha (29/09/2026).** Cuando le
  > pones un frente a un viaje —en **✏️ Editar** o al **cargarlo a mano**—, ese frente queda
  > **asignado a ese camión para la jornada de ese viaje**. Así no hay que repetir la asignación:
  > **los viajes que se registren después salen con él solos**. Dos detalles a propósito:
  > - **Solo al ponerlo, nunca al quitarlo.** Quitarle el frente a un viaje no deja sin frente al
  >   camión: los que vengan después lo siguen tomando.
  > - **Y los viajes de ese día que estaban sin frente lo toman solos** (29/09/2026): los que ya
  >   tienen uno propio conservan el suyo.
  > **📄 PDF de los frentes del día (29/09/2026).** En la subsección **⛏️ Frentes de trabajo**,
  > junto a «Asignados ese día», está el botón **«📄 PDF del día»**: saca la **hoja de asignación**
  > de la fecha elegida — cada frente con la lista de camiones que recogen ahí (camión, placa/serial
  > y empresa). **No lleva ninguna cifra** —ni viajes, ni toneladas, ni m³— a propósito: para eso
  > está el reporte de la Lista completa, que agrupa por frente.
  >
  > **⛏️ «Por cuáles frentes sale el reporte» (06/10/2026, a pedido).** Encima de los checks hay un
  > desplegable para **elegir uno o varios frentes**: marcas los que quieras y el reporte sale
  > **solo con esos** — la hoja, el tablero de arriba y los totales, todo a la vez.
  > - **Sin marcar ninguno salen TODOS**, exactamente como salía antes: si no tocas esto, tu hoja
  >   no cambia ni una letra. El botón **⬛ Todos** vuelve a eso.
  > - Se puede pedir también **«Sin frente»** (los que no tienen frente puesto) y, con
  >   **⬜ incluir los frentes sin camiones** encendido, un **frente vacío** a propósito. Y al revés:
  >   si pediste un solo frente, ese check **no te cuela** los otros en blanco.
  > - **El nombre del archivo lo dice** («… - solo Frente norte»), para que la hoja de dos frentes
  >   **no te pise** en la carpeta de descargas a la del día completo y no la abras creyendo que
  >   están todos. **El papel en sí no lo dice**, como pediste para los checks el 29/09.
  > - Al **cambiar de día** vuelve solo a «todos»: los frentes de ayer no son los de hoy, y un
  >   filtro heredado te sacaría la hoja vacía sin que se vea por qué.
  > - Si marcas frentes que ese día no tienen nada, la pantalla te avisa **antes** de exportar.
  >
  > **🖨️ «Qué sale en la hoja de frentes» (29/09/2026, a pedido).** Debajo de los asignados hay un
  > desplegable con los **checks** del papel: **1️⃣ numeración**, **🔢 placa/serial**, **🏢 empresa**,
  > **🚚 marca y modelo** (nace apagada), **🔟 cuántos camiones lleva cada frente**, **📋 línea de
  > totales** y **⬜ incluir los frentes SIN camiones**.
  > - **Lo que apagues no deja rastro en el papel** (corregido el 29/09 a pedido): la hoja sale
  >   **como si ese dato no existiera** — ni celda vacía, ni «(oculto)», ni una nota en el subtítulo.
  >   Durante unas horas el subtítulo decía «… · sin placa, empresa, numeración» y **se quitó**.
  >   *(Misma corrección en el 💰 Pago de viajes: su cuadro «Alcance del informe» ya no lleva la
  >   línea «No sale: …». Lo que sí sigue —y debe seguir— es el aviso de que el papel está
  >   **filtrado**, porque eso cambia el total.)*
  > - **Salen SOLO los frentes asignados ese día** (pedido del 29/09). El check «incluir los frentes
  >   SIN camiones» —apagado por defecto— vuelve a listar los que quedaron vacíos, que sirve para no
  >   dejar un frente olvidado.
  > - **🏷️ Los logos también se eligen**: BCV, SOS La Guaira, Golden Touch, Plan Venezuela Renace y
  >   Jhenzaen 2.012 C.A. **Esta hoja nace SIN ninguno** y **sin** el pie «Banco Central de
  >   Venezuela / SOS La Guaira» (pedido del 29/09: *ya no va*). Si alguna vez hace falta, se
  >   enciende con su interruptor: no se borró nada.
  >
  > **🕘 Historial de frentes de trabajo (29/09/2026, a pedido).** En el mismo apartado, un
  > desplegable con los **últimos 45 días** que tuvieron asignación: por cada día, cuántos camiones
  > y qué frentes se usaron (con cuántos camiones cada uno), del más reciente al más viejo. **Toca
  > un día** y se abre arriba: ves su asignación completa y puedes sacarle su PDF.
- **En los reportes:** la Lista completa tiene el interruptor **«⛏️ Frente de trabajo»** (entra
  **apagado**, como todo lo nuevo) y la opción de **agrupar por frente** en el detallado y el
  resumido; el 💰 Pago de viajes tiene su pastilla **«🚫 Frente de trabajo»** para la columna y el
  eje **«⛏️ Frente de trabajo»** para agrupar el PDF. **Agrupar por frente no mueve un centavo**:
  solo parte y rotula distinto.

  > **☑️ «No mostrar los viajes SIN frente» (28/09/2026, a pedido):** la casilla está **con los
  > filtros** (debajo de la ⏱️ franja de horas), **no** en «Qué sale en el reporte» — porque esta
  > sí **saca viajes y mueve el total**, y esa caja promete lo contrario. Antes de marcarla te
  > dice **cuántos viajes dejaría fuera**; marcada, el **encabezado del PDF avisa** «⛏️ SOLO
  > viajes con frente» para que el papel no se lea como el del rango completo. **«✕ Limpiar
  > filtros» también la apaga.**

#### 🏗️ Obras y ubicaciones (12/09/2026)

Los listeros trabajan en **obras** distintas —*CDT Parque del Agua*, *SanteDubi*, *CDF*,
*CDT Playa Escondida*— y ahora el sistema lo sabe, para poder sacar el reporte **por obra**
además de por empresa y por listero.

**Dónde está:** en el panel de la jefa, tarjeta **"🏗️ Obras y ubicaciones"**, encima de
*"Lista completa de viajes"*. Solo la ve quien tiene acceso **full** al módulo.

**Qué se puede hacer ahí:**

- **Crear una obra** — escribe el nombre y toca *"+ Crear"*. No deja repetir una que ya exista,
  aunque se escriba con otras mayúsculas o con espacios de más: *"CDF"* y *"cdf "* son la misma.
- **Renombrarla** con el lápiz. Los viajes ya registrados **conservan el nombre que tenían**.
- **Desactivarla** (🚫) — deja de ofrecerse para asignar, pero sus viajes siguen contando. Es lo
  que conviene hacer con una obra que se cerró.
- **Borrarla** (🗑️) — pregunta antes. **Los viajes no se borran** y siguen diciendo en qué obra
  fueron; los listeros que estaban ahí quedan sin obra.
- **Asignarle una obra a cada listero**, y **moverlo** a otra cuando haga falta. Abajo se lista
  cada listero con su obra, y los que **no tienen ninguna** salen marcados.
- **🧭 Marcar la zona de pago de cada obra (14/09/2026)** con los botones **Este** y **Oeste**.
  Desde ese momento **cada viaje nuevo guarda la zona de su obra**, junto con la **empresa del
  camión** y **cómo se registró** (en el patio, desde la cola sin señal o cargado a mano). Esos tres
  datos los pone el sistema al registrar el viaje y **nadie los puede cambiar después**, porque son
  con los que se va a cobrar. Cambiar la zona de una obra **no toca** los viajes que ya tienen zona.
  **Viajes sin zona (15/09/2026):** si un viaje se registró cuando su obra todavía no tenía zona,
  la toma **automáticamente** en el momento en que se le asigna la zona a esa obra. Solo aplica a
  los viajes de esa misma obra registrados desde el 14/09/2026.
  **Agrupar por obra corregido (15/09/2026):** en la lista completa, **"Agrupar por → 🏗️ Obra"** (en
  *Resumido*, *Solo camiones* y en el PDF) separaba bien los viajes pero **rotulaba todas las obras "Sin
  ubicación"**. Ahora cada grupo sale con **el nombre de su obra**; "Sin ubicación" queda solo para los
  viajes que de verdad no tienen obra. Ningún viaje ni total cambió.

> **⚡ Reportes y búsquedas de viajes más rápidos y completos** *(03/12/2026)*. Los viajes de un rango largo llegan a la pantalla pidiendo **varias páginas a la vez** y, si una se corta por la señal, **se reintenta sola**; si no se logra, **no sale un reporte a medias**: lo dice. Los PDF salen **igual que antes** (mismas columnas, totales, jornada de 7 am a 7 am y nombre de archivo). Dos cambios que se notan: (1) un viaje nuevo de cualquier listero **ya no vuelve a bajar todo el catálogo de máquinas** y la lista de un rango largo **ya no se reinicia** con cada viaje que llega, así que termina de cargar; (2) al tocar **«Compartir / exportar reporte»** el sistema compara los viajes de la pantalla con los de la base y, si no cuadran (llegó, se borró o se corrigió un viaje), avisa **«espera unos segundos y toca de nuevo»** en vez de emitir un papel con más o menos viajes de los que hay.

#### ⚖️ Pago por peso de los viajes de camiones (03/10/2026)

> **🏷️ La columna «Tarifa» (05/10/2026).** En el cuadro camión por camión, si un camión cruzó a las dos zonas con precios distintos, la columna muestra **los dos precios** de menor a mayor: «$2,00 / $3,00 / Ton» (antes decía «varias»). El monto es exacto igual: cada viaje se cobra con la tarifa de su zona.

Apartado **aparte** del 💰 Pago de viajes, a pedido: «un reporte aparte del de viajes (…) de normal se
paga por el peso que cargue el camión».

**Dónde:** Viajes de camiones → panel de información → tarjeta **«⚖️ Pago por peso»**, debajo del pago
de viajes. Solo con permiso completo en Viajes de camiones.

**Cómo se paga cada viaje:** el **neto de la romana** (bruto − tara, calculado por la base) × el
**precio que rige ese día**. El precio se guarda **por tonelada o por kilo**; el sistema convierte.

- ⭐ **Todo camión entra.** No hay interruptor «por viaje / no entra» como en el pago por viaje.
- ⭐ **Nada se inventa.** Un viaje **sin peso** sale «sin peso» en $0 (hay que pesarlo o corregirlo en
  ✏️ Editar). Un día **sin tarifa** sale «sin tarifa» en $0.
- ⭐ **Se respeta el «no facturó»** que se marca en el 💰 Pago de viajes: es un hecho del viaje, no del
  modo de pago. Aquí no se marca ni se quita.
- Un camión fuera del catálogo o un viaje sin empresa se ven, pero no se pagan solos.

**⚙️ Tarifas por peso** (botón de la tarjeta):
- Alcance: 🌐 todos · 🏢 una empresa · 👥 un grupo de camiones · 🚛 un camión. Si a un viaje le tocan
  varias, **manda la más específica** (camión → grupo → empresa → todos).
- Zona: Este, Oeste o **ambas** (lo normal). Una tarifa con zona solo paga viajes de esa zona; una sin
  zona paga cualquiera, incluso el viaje al que le falta la zona.
- Unidad: **por tonelada** o **por kilo**.
- **Desde** una fecha, o **🔒 blindada** a un rango que manda sobre la abierta solo en esas fechas.
  Cada día se paga con el precio que regía ese día: cambiar la tarifa hoy no toca lo anterior.
- No se editan ni se borran: se **anulan con motivo** y quedan en el historial.

**La pantalla:** rango de fechas (Esta semana / Semana pasada / Hoy / Este mes; por jornada 7am a
7am), interruptor **Ton / Kg** para leer los pesos, **resumen ejecutivo** (total a pagar, toneladas
pagadas y pesadas, promedio por viaje, precio medio por tonelada, viajes), **total a pagar** con los
motivos de lo que quedó sin pagar, y cada **empresa → sus camiones → sus viajes** (folio, jornada,
hora, neto, tarifa o motivo, monto).

**📄 PDF con todas las opciones:**
- **Agrupar** por 🏢 empresa, 📍 obra, ⛏️ frente o 🚛 camión. El total no cambia.
- **Filtrar** por obras, empresas, frentes y camiones (con buscador). Filtrar sí cambia el total y el
  papel lo dice: « · FILTRADO» y el cuadro de alcance.
- **Pastillas** de qué se oculta: resumen ejecutivo, camión por camión, viaje por viaje, bruto y tara,
  marca, modelo, serial/placa, encargado, nombre de empresas, frente, cantidad por tipo, por zona,
  **día por día** (el histórico del rango) y alcance. Lo que apagues **no deja rastro** en el papel.
  Nace con resumen, camión por camión y placa; lo demás se enciende a pedido.
- **Logos** a elegir (BCV, SOS La Guaira, Golden Touch); nace sin ninguno y sin la marca del pie.

**Histórico:** elige cualquier rango de fechas. Los pesos existen desde el 14/09/2026.

> Hace falta la tabla `viaje_tarifas_peso` en la base (RLS: solo permiso completo de Viajes de
> camiones ve y crea; nadie edita ni borra, solo se anula). Si falta, la tarjeta lo avisa en ámbar y
> todo sale «sin tarifa».

#### 📊 Reporte Ejecutivo de Compras - Estilo Golden Touch (13/11/2026)

Se incorporó al módulo de **Compras** el nuevo reporte institucional bimonetario ($ / Bs) con el formato oficial de Golden Touch 1127 C.A. (el mismo formato del sistema de pedidos de mina / El Callao).

**Dónde vive:**
- En la barra superior de **Compras** (botón dorado **«📊 Reporte Golden Touch»** visible desde cualquier pestaña).
- En la pestaña **📊 Resumen** de compras (botón directo junto al título).

**Qué incluye el reporte en PDF:**
1. **Membrete Oficial:** RIF J-50129993-5, logo institucional (o selector entre Golden Touch, SOS La Guaira, BCV, Venezuela Renace o Jhenzaen), cintillo de color anaranjado y metadatos de emisión.
2. **Alcance y Tasa BCV:** Muestra el ámbito filtrado, agrupación y la tasa oficial del Banco Central de Venezuela utilizada (en vivo o editable manualmente).
3. **4 Tarjetas de Resumen (KPIs):** Total de compras, compras finalizadas, compras pendientes y total pagado / abonado (con indicación del departamento líder en gasto).
4. **Distribución Top Gasto:** Barras horizontales y porcentajes de participación por cada área solicitante.
5. **Ranking de Departamentos:** Tabla estructurada con cotizaciones movidas, total en USD, total en Bolívares y porcentaje de gasto.
6. **Top Categorías e Ítems:** Tablas con los rubros e insumos de mayor inversión del período.
7. **Compras Pendientes:** Listado de órdenes y compras por liquidar o en proceso con código, fecha, departamento, proveedor, analista, estado y montos.
8. **Trazabilidad Consolidada:** Auditoría completa de compras con desglose pormenorizado de ítems (cantidades, unidades y subtotales), observaciones y notas.
9. **Identificación de Maquinaria:** Todo equipo vinculado refleja obligatoriamente su **código y su PLACA** (ej. `VOLVO-240 [Placa: A01FE8M]`).
10. **Opciones «¿Qué se oculta?»:** Pastillas para apagar independientemente los KPIs, el ranking, las categorías, las compras pendientes o la trazabilidad según la necesidad de la gerencia.

#### 🎛️ Filtros avanzados y columnas personalizables en el Informe Operativo (13/11/2026)

Se agregaron a la tarjeta **«📊 Informe operativo (carga y flota)»** (en Viajes de camiones → Panel de reportes) los mismos filtros avanzados que existen en el resto del módulo de viajes, más opciones para ocultar columnas en el PDF:

1. **Nuevos Filtros:**
   - **Turno:** `Los dos`, `☀️ Día (07:00-19:00)` o `🌙 Noche (19:00-07:00)`, según la hora real del viaje (jornada Caracas UTC-4).
   - **Listeros:** Selector múltiple con contador de viajes y buscador (`🔎`).
   - **Frentes de trabajo:** Selector múltiple con contador de viajes y buscador (`🔎`).
   - **Formatos de ticket:** Selector múltiple con contador de viajes (`Formato Principal`, tickets de frentes o formatos personalizados asignados).
   - **Filtros existentes preservados:** Zonas (Este/Oeste), Obras (CDT), Empresas y Camiones (con código, placa obligatoria y buscador).
   - **Botón `✕ Limpiar filtros (N)`:** Aparece automáticamente cuando hay al menos 1 filtro activo para resetear todos los filtros de una sola vez.

2. **Columnas personalizables en el PDF:**
   - En la sección **¿Qué se oculta?**, nuevas pastillas para controlar el contenido del reporte:
     - `🚫 Viajes (tabla diaria)`: oculta la columna de cantidad de viajes.
     - `🚫 Turnos día/noche (tabla diaria)`: oculta el desglose de viajes en día y noche.
     - `🚫 Flota (tabla empresas)`: oculta la cantidad de camiones distintos en el cuadro por empresa.
     - `🚫 Sin peso (tabla empresas)`: oculta los viajes sin peso en el cuadro por empresa.
     - `🚫 Flota (tabla camiones)`: oculta la empresa asignada en el cuadro por camión.
     - `🚫 Sin peso (tabla camiones)`: oculta la columna de viajes sin peso en el cuadro por camión.

#### 📋 Desglose por día: qué camiones viajaron (13/10/2026)

En las opciones del informe operativo hay una pastilla nueva **«🚫 Desglose: máquinas por día»**.
**Nace apagada** (el papel sale igual que siempre); al desmarcarla aparece, debajo de la tabla
diaria, el cuadro **«Desglose por día: camiones que viajaron»**: una fila por jornada (7am a 7am,
las mismas de la tabla) con la flota del día y la lista de cada camión con su **nombre (código) ·
placa o serial** y, entre paréntesis, **cuántos viajes** hizo esa jornada.

- La placa es la que el viaje **congeló** ese día; los viajes viejos sin placa se respaldan con la
  de la ficha del catálogo, igual que en el cuadro por camión.
- Respeta la pastilla «🚫 Serial / Placa (camiones)»: con ella encendida salen solo los nombres.
- La pastilla manda: el desglose sale aunque quites la tabla diaria, y el nombre del archivo lo
  declara («con maquinas dia»).

#### 🚛 Serial/placa en el cuadro por camión del informe operativo (13/10/2026)

En el cuadro **«Totales por camión»**, cada camión sale «**código · placa o serial**». Dos cosas
nuevas: (1) tiene su **pastilla «🚫 Serial / Placa (camiones)»** — nace mostrándose; enciéndela
para que salga solo el código; (2) los **viajes viejos** (anteriores a la tiquetera, sin placa
congelada) ya no salen pelados: el **catálogo respalda** con la placa o serial de la ficha — pero
la placa que el viaje **congeló sigue mandando**, porque esa es la que llevaba ese día.

#### 📊 Informe operativo de transporte y carga (09/10/2026)

El consolidado ejecutivo del rango que elijas, **sin un solo monto** — es de operación, no de
cobro. Vive en **Viajes de camiones → panel de información → «📊 Informe operativo (carga y
flota)»**, debajo del pago por peso (solo con permiso completo).

**Qué trae:**

- Los **cuadros grandes**: **días transcurridos** del rango (con cuántos tuvieron operación al
  lado — un domingo sin viajes no sale en la tabla, pero ahí no se esconde), toneladas totales,
  viajes totales (con su promedio por día), flota activa máxima (con su día pico) y la
  eficiencia en **toneladas por viaje**.
- La **tabla diaria**: fecha, día de la semana, flota (camiones distintos que trabajaron),
  viajes, viajes sin peso, toneladas y T/viaje — con su fila de TOTAL/PROMEDIO.
- El **gráfico** de barras (carga) con la línea de camiones encima.
- Dos cuadros extra que **nacen apagados**: totales por empresa y por camión.

**Las reglas:**

1. **Entran todos los viajes** registrados, sin mirar modos de pago ni marcas de «no facturó».
2. **Nada se inventa**: las toneladas salen solo del peso de romana congelado en cada viaje; un
   viaje sin pesar cuenta como viaje, suma 0 toneladas, y el papel dice cuántos quedaron así.
   El T/viaje se calcula sobre los **pesados**.
3. La jornada es la de siempre, **7am a 7am**: contra un papel ajeno que corte a medianoche, un
   mismo «día» puede no cuadrar exacto.

**Todas las opciones:** rango libre con atajos (Hoy / Esta semana / Semana pasada / Este mes);
filtros por **zona, obra, empresa y camión** (con buscador) que se cruzan — filtrar cambia los
números y el papel sale marcado «FILTRADO» en el subtítulo (eso no se apaga); el **cuadro de
alcance** obedece su pastilla siempre, hasta filtrado (a diferencia de los papeles de pago,
donde se fuerza porque el filtro mueve plata); pastillas de **qué se oculta** (resumen, gráfico,
tabla, y columna por columna), nombres de empresa anónimos si hace falta; y los **cinco logos**
a elegir (BCV, SOS, Golden Touch, Renace, Jhenzaen) — nace sin logos y sin la marca del pie.

> ⚠️ Con más de **62 días** el gráfico no sale (serían barras ilegibles) y el papel lo dice.
> Hay pesos de romana desde el **14/09/2026**: antes de esa fecha todo sale «sin peso».

#### 🗑️ Eliminar una avería, y el «eliminar» de los informes que no eliminaba (09/10/2026)

**1. Cada avería ya se puede eliminar.** En la lista de averías de Servicio de maquinaria,
debajo de «✓ Realizado», aparece **«🗑️ Eliminar»** (solo con permiso de escritura: marcar
realizado lo puede hacer cualquiera, borrar el rastro no).

> ⚠️ **Eliminar no es lo mismo que Realizado**, y la pregunta lo dice:
> - **✓ Realizado** = se arregló. Queda en el **Historial** con quién y cuándo, y suma al
>   gasto de la empresa.
> - **🗑️ Eliminar** = **no debió reportarse** (repetida, equivocada, de prueba). Desaparece y
>   **no deja historial**.
>
> Si se usa «Eliminar» para cerrar trabajo, el reporte de gasto por empresa queda con huecos
> que después nadie sabe explicar.

Si la avería **ya tiene hoja de servicio**, la pregunta lo avisa con su fecha: esa hoja **no se
borra**, pero queda sin saber a qué avería respondía. El borrado queda anotado en **Auditoría**.

**2. El «Eliminar» de los informes técnicos decía que borraba y no borraba.** Se tocaba el
botón, el informe seguía ahí y no salía ni un mensaje.

**Por qué:** cuando la base rechaza un borrado por permisos **no devuelve error**, devuelve
«cero filas borradas» — y la pantalla daba el borrado por hecho y avisaba de un éxito que no
había ocurrido. Ahora **se comprueba que de verdad se borró algo**: si la base lo rechaza, sale
un aviso rojo que lo dice.

> ⚠️ Eso hace que el problema **se vea**. Para que el borrado **funcione** hace falta además
> darle permiso de borrado a esas tablas en la base; hasta que eso se corra, el aviso rojo
> seguirá saliendo (que es la verdad, en vez de un éxito falso).

#### 💲 Las tarifas de cada fecha ya no se pierden (08/10/2026)

**Qué pasaba.** Casi todo septiembre el Este se pagó a **$30** y el Oeste a **$50**. El 4 de
octubre se **anularon** esas dos tarifas para poner otras, y el reporte pasó a mostrar los
viajes de septiembre **«sin tarifa», en $0**: en el papel solo quedaban los pocos viajes con
tipo propio («Este → Oeste», $100), y por eso parecía que *todos* los viajes eran de $100.
Eran **1.157 viajes del 14 al 27 de septiembre, $36.390**.

**Por qué.** Anular borraba la tarifa de **todas** las fechas, también de los días que ya había
pagado. Y como la forma normal de cambiar un precio es anular y crear otra, cada cambio de
precio borraba el histórico sin avisar.

**Qué cambió:**

1. **Al anular se elige qué pasa con los días que ya rigió:**
   - **📅 Dejó de regir hoy** (lo que propone el sistema): los días que ya había regido
     conservan **ese** precio; de hoy en adelante los viajes toman el que pongas. Es lo normal
     al cambiar un precio.
   - **⚠️ Fue un error: borrar de todas las fechas**: solo para una tarifa que nunca debió
     existir. Los viajes viejos que cobraban con ella quedan **sin tarifa ($0)**.
   - El **motivo pasó a ser obligatorio**, y el historial dice de cada anulada cuál de las dos
     fue y hasta cuándo rigió.
2. **Una tarifa con fecha del pasado avisa antes de guardar**: sale un recuadro ámbar que dice
   a cuántos viajes **ya registrados** les cambia el precio y entre qué días, con el atajo
   «📅 Ponerla desde hoy». Hay que tocar Guardar **dos veces**. No se prohíbe (a veces el
   precio se acordó la semana pasada), pero ya no pasa sin querer.
3. **La fecha «desde» ya no se queda pegada**: antes, con la ventana abierta al cruzar las 7am
   —o al reabrirla otro día— proponía la fecha de **ayer**, y eso repreciaba los viajes de ayer.

> ⭐ **Las tarifas de cada día son las de ese día.** Cambiar el precio hoy no mueve ni un
> céntimo de lo ya trabajado.

#### 🧭 Agrupar el pago de viajes por zona, o todo junto (08/10/2026)

En **«📄 Opciones del PDF»** del 💰 Pago de viajes, **«AGRUPAR POR»** estrena dos pastillas
además de las de siempre (🏢 Empresa, 📍 Obra, ⛏️ Frente):

- **🧭 Zona (Este / Oeste)** — un bloque por zona: todos los viajes del Este juntos con su
  total, todos los del Oeste con el suyo, vengan de la empresa o del camión que vengan. Los
  viajes con **tipo propio** («Este → Oeste») hacen su propio bloque, porque esa es la tarifa
  que de verdad los paga.
- **🌐 Todo junto (global)** — un solo bloque con todo y un único total.

Y hay un **filtro nuevo «🧭 Zonas»** que se cruza con los de empresas, obras y máquinas: marcas
Este y el papel sale **solo** de los viajes al este.

> ⭐ **Agrupar no mueve un céntimo**: el total es el mismo agrupes como agrupes (lo blinda una
> prueba). **Filtrar sí** cambia el total, y entonces el papel lo dice «FILTRADO».

#### 📅 Tarifa solo en un rango, «con tarifa / sin tarifa» y la placa en cada viaje (06/10/2026)

**1. La tarifa solo para un rango (desde → hasta).** En ⚙️ Tarifas y camiones → Nueva tarifa,
debajo del precio está **«¿Desde cuándo rige?»** con dos pastillas:
- **📅 Desde una fecha en adelante** — lo de siempre: rige hasta que pongas otra.
- **🔒 Solo en un rango (desde → hasta)** — aparece el campo **hasta**: esa tarifa cobra solo en
  ese rango (y dentro de él manda sobre la del mismo tipo); al salir, vuelve la de siempre.

El PDF lo toma solo: cada viaje se cobra con la tarifa que regía su día. Esto existía detrás de un
check que parecía un rótulo; ahora está a la vista. Igual en ⚖️ Pago por peso.

**2. Las palabras del papel.** «Viajes pagados» → **«Con tarifa»**; «Sin pagar» → **«Sin tarifa»**.
En este módulo **no se paga nada: solo se lleva el registro de cuánto hay que pagar**. *Con tarifa*
= ya tienen precio y entran al total; *sin tarifa* = no entran (falta tarifa, zona o empresa; abajo
dice cuántos y por qué). El PDF aclara que **no es un comprobante de pago**. En ⚖️ Pago por peso la
columna dice «Sin cobrar», porque ahí lo común es que falte el peso.

**3. La placa en cada viaje.** En el detalle de una empresa, al abrir «ver viajes», cada viaje sale
con su **placa** al lado del código: la lista es de toda la empresa y el código se repite.

> ⛔ **Se quitó «marcar como pagado»** (05/10 se construyó, 06/10 se descartó: «no se va a
> confirmar que se pagó desde el sistema»). Quedó apagado con un interruptor, sin borrar nada, y su
> tabla nunca se creó.

#### 💰 Pago de viajes de camiones (15/09/2026)

> **📄 PDF del pago de viajes: por obra, por empresa y con opciones (21/09/2026).** Debajo de los
> botones de la tarjeta hay un plegable **"📄 Opciones del PDF"**:
> - **Agrupar por:** 🏢 **Empresa** (como siempre) o 📍 **Obra / ubicación**. Por obra, el resumen y
>   cada bloque del papel son de una obra (CDT), con su total. **El total es el mismo** agrupe como
>   agrupe: cada viaje va a un solo bloque.
> - **📍 Obras** y **🏢 Empresas:** toca las que quieras y **sale solo eso**; se pueden marcar varias y
>   cruzar (una empresa en una obra). **Sin marcar nada entran todas**; "✅ Todas" limpia la selección.
>   Cada una muestra cuántos viajes tiene en el rango. "Sin obra" también se puede elegir.
> - **🚜 Máquinas — con buscador (30/09/2026, a pedido):** debajo de las empresas hay una sección
>   **"🚜 Máquinas"** con un **🔎 buscador** (por **código, placa o empresa**) y la lista de camiones que
>   tienen viajes en el rango, cada uno con su **código · placa (viajes)**. Marca **uno o varios** y el
>   papel sale **solo de esos**. Se **cruza** con las empresas y obras de arriba (todo lo marcado tiene
>   que cumplirse: es un «y», no un «o»). **Sin marcar nada entran todas.** El buscador solo recorta lo
>   que se ve; si escondes una máquina que estaba marcada, sigue filtrando y el sistema te lo avisa.
> - **🖨️ ¿Qué se oculta?** Las mismas pastillas del Conteo de equipos: Marca, Modelo, Serial / Placa,
>   Encargado, Metros cúbicos, Nombre de empresas, Listado por equipo, Cantidad por tipo, Cantidad
>   por zona y Alcance del informe. **Encendida = NO sale.** El papel arranca **igual al de siempre**:
>   lo nuevo (marca, modelo, placa, encargado, m³, los cuadros por tipo y por zona, y el alcance)
>   viene oculto y se enciende tocando su pastilla.
> - **Ocultar no cambia el total; filtrar sí.** Abajo dice **"Va a salir: N viajes · $X"** antes de
>   descargar. Si filtraste, avisa en amarillo que es una parte del rango, y **el papel siempre lleva
>   el cuadro de alcance diciendo que está FILTRADO**, aunque lo hayas apagado: un total parcial no
>   puede leerse como el pago completo.
> - **Columna "Empresa" en el listado por equipo (22/09/2026):** cada camión dice **a qué empresa
>   pertenece** (la que tenía el día del viaje), al lado de su código. Sale siempre; agrupando por obra
>   es lo que dice de quién es cada camión. Se esconde junto con la pastilla "Nombre de empresas".
> - **"Nombre de empresas" oculto:** salen como *Empresa 1, Empresa 2…* (en el mismo orden que con
>   nombres, para poder cruzar dos papeles) y el nombre no aparece en ninguna parte de la hoja.
> - Los **m³** salen de Cubicaje (los de un viaje del camión × sus viajes); un camión sin medir sale
>   con raya. La **placa** es la que el viaje guardó ese día. La lista de *camiones que no entran al
>   pago* solo sale en el papel **sin filtrar**.
> - Esto cambia **solo el papel**: la tarjeta de arriba sigue mostrando el pago completo del rango, y
>   el PDF sale de esas mismas cifras, así que no puede dar un monto distinto al de la pantalla.

> **📅 Arranca el 14/09/2026 (cambio del 17/09/2026).** El pago por viaje y sus tarifas ahora cuentan
> **desde la jornada del 14/09/2026** (antes, desde el 15). Los viajes del 14 ya salen en la tarjeta con
> su tarifa.

Desde el **14/09/2026** los camiones de la lista de viajes se le pagan a su empresa **por viaje**, con
la tarifa de la **zona del CDT** (Este u Oeste). Todo vive **en este módulo**: no toca las jornadas, ni
Control de Maquinaria, ni Control de Pagos.

**Dónde:** Viajes de camiones → panel de información → tarjeta **"💰 Pago de viajes"**. Solo la ve quien
tiene **permiso completo** del módulo; los listeros no ven montos.

**Lo que hay que pagar**
- Elige el **rango de fechas** (o los atajos *Esta semana*, *Semana pasada* y *Hoy*). Se cuenta por
  **jornada** (7am a 7am).
- Sale **cada empresa** con sus viajes pagados, los que **no facturaron**, los que quedaron **sin pagar** y
  su **total**; arriba, el **total a pagar** del rango.
- Toca una empresa para ver el pago **por camión** y la lista de **viajes** con su ticket, zona, tarifa,
  quién lo registró y el **estado en que estaba el camión** (solo una observación: no decide el pago).
- Cada viaje **se paga**, salvo que lo marques **"✗ No facturó"** con un motivo; se quita con
  **"✓ Volver a facturar"**, y queda quién la puso.
- La empresa que cobra es **la guardada en el viaje**. Un viaje **sin zona**, **sin tarifa** o de un camión
  **fuera del catálogo** sale como **"sin pagar"**, para que no se pierda.
- **📄 PDF** saca el total por empresa y el detalle por camión del rango.

**⚙️ Tarifas y camiones**
- **Tarifas:** la vigente hoy de cada zona y el historial. Una tarifa nueva rige **desde la fecha que
  elijas en adelante**; con **"🔒 Blindar a un rango de fechas"** rige **solo en ese rango** y manda sobre la
  general. Cambiar una tarifa **no toca los días anteriores**. No se borra: se **anula** con motivo.
- **Tarifas especiales (15/09/2026):** al crear una tarifa eliges **a quién aplica**: **🌐 Todos**,
  **🏢 Una empresa**, **👥 Grupo de camiones** (los que marques, con un nombre; hay atajo **"＋ Solo chutos
  que se ven"** y puedes **reusar un grupo anterior**) o **🚛 Un camión**. Y la **zona**: **Este**, **Oeste**
  o **Ambas zonas**. Con fecha **desde** o **🔒 blindada** a un rango, igual que siempre.
  - Si a un viaje le tocan varias, **manda la más específica**: camión → grupo → empresa → todos. Entre
    dos del mismo tipo, la **blindada**; si no, la de **fecha más reciente**.
  - La tarifa de empresa usa la **empresa guardada en el viaje**.
  - Los **camiones de un grupo se fijan al crearlo**: para cambiarlos, anula la tarifa y crea otra (así lo ya
    pagado no cambia).
  - Al elegir un camión o una empresa, abajo dice **cuánto cobra hoy** con lo ya guardado. En el historial
    puedes filtrar por tipo, y en el detalle de cada viaje sale **"💲 tarifa del camión / del grupo / de la
    empresa"** cuando usó una especial.
> **🚛 Chutos y camiones que no entran al pago (16/09/2026).** La pestaña **Camiones** y el buscador
> de las tarifas solo mostraban volteos, volquetas y toronto, así que a un **chuto con batea o con
> lowboy** no había manera de ponerlo «por viaje» ni darle tarifa propia, y sus viajes **no se pagaban
> ni aparecían** en ninguna parte. Ahora salen todos los camiones (chutos incluidos), y también las
> máquinas **dadas de baja que ya estaban en el pago**, para poder sacarlas. Además, la tarjeta y el
> PDF traen un bloque **"🚫 Camiones que no entran al pago"** con los viajes que quedaron por fuera, y
> el **"sin pagar"** ahora dice el motivo (sin zona, sin tarifa, sin empresa o fuera del catálogo).
> Un viaje marcado **"✗ No facturó"** cuenta como tal aunque además le falte la empresa.
>
> **🚜 Cómo hacer que un camión ENTRE al pago (y por qué aparece en «no entran»).** Un camión solo
> se le paga por viaje si alguien lo puso en ese modo. Los que hicieron viajes pero **nunca se
> pusieron** en el pago salen en el bloque **"🚫 Camiones que no entran al pago"** — es un recordatorio,
> no un error, para que decidas. Para meterlos: **Pago de viajes → ⚙️ Tarifas y camiones → pestaña
> 🚛 Camiones**, busca la empresa y pon esos camiones en **"🚛 Por viaje"** (o **"Todos por viaje"**)
> con la **fecha desde** la que deben cobrarse. Para sacarlos, **"⛔ No entra"** / **"Quitar todos"**.
> Todo rige **desde esa fecha** y no toca lo anterior.
> - **La placa también en ese bloque (30/09/2026):** el bloque «no entran al pago» del PDF ahora
>   muestra la columna **Serial / Placa** cuando el check **«Serial / Placa»** está encendido, igual
>   que el listado de pago. Antes esa tabla no tenía placa y el check no la tocaba.

- **Camiones:** por empresa, cada camión tiene su interruptor **"🚛 Por viaje / ⛔ No entra"** y hay botones
  para toda la empresa (así se quita o se pone un chuto). Rige **desde la fecha elegida**; lo anterior no
  cambia. Un camión sin asignar **no entra** al pago por viaje.
  Tocar la zona marcada la quita. Arriba se avisa cuántas obras activas siguen **sin zona**: sus
  viajes nuevos quedan sin zona de pago. Los viajes anteriores al 14/09/2026 no tienen estos datos.

> **🔀 Mover listeros de obra: escritura y full ya pueden (13/10/2026, a pedido).**
> Antes solo un **administrador** los movía de verdad: un supervisor con control total veía la
> tarjeta, tocaba la obra y el sistema decía que movió — pero la base rechazaba el cambio **en
> silencio** (cero filas, sin error) y el listero rebotaba; y los de **escritura** ni veían la
> tarjeta. Ahora el movimiento va por una **función de la base** que valida el permiso (escritura
> o control total de **Viajes de camiones**) y toca **solo la obra asignada** del listero — nada
> más de su perfil. Con escritura la tarjeta **«🏗️ Obras y ubicaciones»** ya sale y se pueden
> mover listeros; **crear, renombrar, la zona y eliminar obras siguen siendo solo de control
> total**. Al teléfono del listero no se le carga nada de esto, y si la base rechaza un movimiento
> ahora **se dice** con su aviso. *(Requiere la función `asignar_obra_a_listero` en la base;
> mientras no esté, mover sigue siendo solo de administradores, con aviso claro.)*

> **👤 En la lista solo salen los listeros de verdad (13/09/2026).**
> Solo salen los usuarios con el **rol de listero**. Antes salía todo el que tenía acceso al
> módulo, y administradores, almacenistas o usuarios de prueba aparecían como listeros sin obra.
> Quien entra al módulo por un permiso, sin tener ese rol, lo sigue usando igual, pero no aparece
> en esta lista. La **carga a mano** y el **«Lo registró»** de cada viaje no cambian: siguen
> mostrando a todos los que tienen acceso.

> **⚠️ Mover a un listero de obra NO cambia sus viajes ya registrados.** Cada viaje se guardó con
> la obra que ese listero tenía **el día que lo registró**. Si el reporte mirara la obra de hoy,
> mover a alguien cambiaría sus viajes de agosto de sitio y **un informe ya entregado dejaría de
> cuadrar** con el que se saque mañana del mismo rango. Lo que cambia al moverlo son los viajes
> **de aquí en adelante**.

> **Los viajes anteriores a esta función salen en "Sin ubicación"**, y es lo correcto: no hay
> forma de saber en qué obra estaba cada quien en agosto, y rellenarlo con la obra de hoy daría
> un reporte completo y **falso**. Si necesitas el histórico por obra, se puede rellenar con una
> corrección puntual en la base de datos, pero hay que decir quién estuvo dónde y desde cuándo.

**El reporte por obra:** en *"Agrupar por"* hay ahora una tercera pastilla, **🏗️ Obra**, junto a
🏢 Empresa y 👤 Listero. Sale el **resumen por obra**, con su PDF y su propio nombre de archivo.
Y entre los filtros hay chips de **OBRA**, para pedir una o varias.

> **Agrupar no filtra:** el total es **el mismo** en los tres ejes. Cambiar de eje reparte los
> mismos viajes de otra manera, no saca ni agrega ninguno.

**Dos columnas nuevas en "🖨️ Qué sale en el reporte":**

- **🏢 Empresa** — ya salía en el detallado y **no se podía quitar**; ahora sí. Viene encendida,
  así que sin tocar nada el reporte sale igual que antes. Agrupando por listero o por obra,
  aparece también en el **resumido**, para saber de qué empresa es cada camión.
- **🏗️ Obra / ubicación** — viene **apagada**, como todo lo nuevo. Enciéndela y el detallado dice
  en qué obra fue cada viaje. En el **resumido no existe**, a propósito: ahí cada línea es un
  camión, y el mismo camión pudo trabajar en dos obras dentro del rango.

> **🔎 Y para pedirlo por empresas concretas ya existía:** entre los filtros, encima de CAMIÓN,
> está **EMPRESA** con un chip por cada una y su cantidad. Solo aparece cuando hay **más de una**
> empresa en el rango que estés viendo.

#### ✏️ Editar un viaje completo

El botón de la lista completa ahora dice **"✏️ Editar"** (antes *"Editar hora"*) y abre **cuatro**
campos: la **FECHA** (nueva — el día del viaje antes no se podía cambiar de ninguna manera), la
**HORA**, el **CHOFER / RESPONSABLE** y **LO REGISTRÓ**, que reasigna el viaje a otro listero.

- Cambiar de listero **pregunta antes**: el viaje deja de contar para uno y pasa a contar para el otro
  en el resumen por listero.
- Al **listero de campo no le cambia nada**: sigue viendo solo la hora, y solo de sus viajes de su
  jornada.
- ⚠️ **El CAMIÓN no se puede cambiar.** Cambiarle el camión a un viaje no es corregirlo, es *otro*
  viaje: se borra este y se carga el bueno, y así la auditoría conserva las dos cosas por separado.

#### 🏷️ Los viajes cargados a mano se distinguen

Todo viaje cargado desde la oficina sale con la etiqueta **"✍️ cargado a mano"** y guarda **el nombre
de quién lo cargó**. Es a propósito: el reporte tiene que poder responder *"¿esto lo contó alguien en
el patio, o lo cuadraron después?"*, y sin la marca las dos cosas se verían idénticas.

⚠️ **No se pueden cargar viajes a futuro** — solo de hoy hacia atrás, porque un viaje con fecha de
mañana se contaría como trabajo hecho sin serlo.

Todo esto queda además en la **Auditoría** (quién, qué y cuándo), igual que el borrado.

> **No hace falta correr ningún `.sql`.** La tabla `camion_viajes` ya acepta cualquier fecha, chofer
> y listero: lo que faltaba era la pantalla.

### 🏢 Filtrar por empresa y reporte GLOBALIZADO (20-ago-2026)

**Filtro por empresa.** Arriba de los filtros de camión y listero hay una fila **EMPRESA** con un
chip por cada empresa que tenga viajes en el rango, **con su cantidad**. Marca una o varias. La
empresa sale del **camión** (la que tiene en el catálogo de maquinaria), así que no hay que
cargarla en cada viaje. Los camiones sin empresa asignada se agrupan en **"Sin empresa"**.
**✕ Limpiar filtros** borra empresa, camión y listero de un toque.

### ☀️🌙 Ver los viajes por turno (23-ago-2026)

> **Solo en el panel de la jefa.** La vista del listero **no cambia**: él sigue viendo el turno
> escrito en cada uno de sus viajes, y no necesita filtrar nada.

**El filtro.** En la **Lista completa**, arriba de listero/empresa/camión, hay una fila **TURNO**
con dos pastillas — **☀️ Día** y **🌙 Noche** — cada una con su cantidad. Sin marcar nada salen
los dos.

| | Horario |
|---|---|
| ☀️ Día | 7am – 7pm |
| 🌙 Noche | 7pm – 7am |

Es el mismo corte con el que el sistema arma la jornada (ver 4.31, *el filtro por día*): los dos
turnos juntos son **un** día de trabajo.

> **Marcar un turno baja las cuentas de los demás filtros.** Con **🌙 Noche** marcado, los chips de
> listero muestran **solo a quienes trabajaron de noche**, con la cantidad de viajes que hicieron
> **esa** noche. Un listero que no trabajó de noche **desaparece** de la fila — y eso es
> justamente lo que hace útil la lista: dice *quiénes* andan de noche.

**En el resumido.** Cada empresa (o listero) y **cada camión** traen su desglose **☀️ X · 🌙 Y**.
El PDF gana dos columnas, **☀️ Día** y **🌙 Noche**, junto al total de siempre.

**En el resumen del día.** Debajo de cada camión dice si anda **☀️ día**, **🌙 noche** o
**☀️🌙 mixto**, con cuántos viajes hizo en cada turno.

> **"Mixto" no es un empate.** Solo sale si el turno menor pesa **al menos un 20%**. Un camión con
> 30 viajes de día y 1 de noche **sigue siendo de día** — es uno diurno al que se le coló un viaje.
> Sin ese umbral, casi toda la flota saldría "mixto" y la columna no diría nada.

#### ⏰ De dónde sale el turno

De la **hora del viaje**, no de lo que se guardó el día que se registró. En condiciones normales
son lo mismo (al registrar, el sistema guarda el turno que corresponde a esa hora), pero deducirlo
resuelve dos cosas:

- los viajes **viejos**, de antes de que se guardara el turno, ya no salen en blanco;
- si a un viaje se le **corrige la hora** cruzando las 7am o las 7pm, el turno **se mueve con
  ella** en vez de quedarse en el que tenía.

> Cuando lo guardado y la hora **no concuerdan**, la pantalla lo avisa en amarillo con la cantidad
> de viajes afectados. **Manda la hora.**

### 🔎 Los filtros de la lista completa, revisados (22-ago-2026)

> **El número del chip ya no miente.** La cantidad entre paréntesis de cada empresa, listero y
> camión se cuenta ahora sobre los viajes que **ya pasan los otros filtros marcados**. Antes se
> contaba sobre el rango entero: con un listero marcado, los chips de empresa seguían mostrando el
> total de **todos** los listeros y no cuadraban ni con la lista de abajo ni con el PDF.
>
> El chip de un eje **no se filtra a sí mismo** — si lo hiciera, al marcar un listero todos los
> demás caerían a (0) y no habría cómo comparar ni cómo agregar un segundo.

> **Un filtro marcado ya no se esconde.** Si cambias de día y el listero que tenías marcado no
> trabajó ese día, su chip **sigue ahí, en (0)**. Antes desaparecía de la fila: la lista salía
> vacía y no había manera de saber qué la estaba tapando ni dónde desmarcarla.

> **⛏️🎟️👤 Filtrar por uno o varios frentes, formatos y listeros en la Lista completa de viajes (13/11/2026).**
> En **«🚛 Lista completa de viajes»**, igual que puedes sacar el reporte por una o varias empresas o por uno o varios camiones (con su placa), tienes siempre visibles las filas **FRENTE** (`⛏️`), **FORMATO DE TICKET** (`🎟️`) y **LISTERO** (`👤`) alimentadas con los frentes, formatos y listeros ya configurados en el módulo. Puedes marcar **uno o varios** en cada fila (o tocar **«✓ Todos»** para volver a incluirlos todos) y el PDF deja constancia en su encabezado de los frentes, formatos y listeros seleccionados.

**La lista vacía ahora dice por qué.** Ya no todo es *"Sin viajes en el rango seleccionado"*.
Distingue cinco causas, y cada una nombra lo que hay que hacer:

| Lo que ves | Qué pasó |
|---|---|
| *Sin viajes en el rango seleccionado* | de verdad no hubo viajes |
| *hay filtros marcados que no aparecen en este rango (…)* | quedó un filtro puesto de otro día |
| *Sin viajes con esa combinación de filtros* | cada filtro por separado sí tiene viajes, juntos no |
| *No hay ningún día marcado* | estás en **Días específicos** sin elegir ninguno |
| *El rango está al revés* | el **DESDE** quedó después del **HASTA** |

> **📅 Días específicos sin ningún día marcado.** Antes caía al rango de **hoy** por su cuenta y
> mostraba la jornada de hoy **sin decirlo**, lo cual se leía como si esos fueran los viajes de los
> días elegidos. Ahora no muestra nada y lo dice. Arriba de los filtros hay **siempre** una línea
> **📅** con el rango que está en efecto y cuántos viajes trae.

> **⚠️ El rango al revés.** En **Rango libre**, si el **DESDE** queda después del **HASTA** (en la
> web el campo de fecha deja escribir cualquier valor, y además se puede borrar el HASTA), antes
> salían **cero viajes sin decir por qué** — y ese cero se podía exportar en PDF como si fuera un
> día flojo. Ahora no se consulta nada, se explica en rojo y **el botón de exportar se niega**.

> **📄 El encabezado del PDF en "Días específicos".** Ya **no** dice *"del 5 al 22"*: los días
> marcados no tienen por qué ser seguidos, y ese texto hacía leer **18 jornadas donde había 2**.
> Ahora dice cuántas **jornadas sueltas** son y cuáles. Si son más de ocho, dice la cantidad y
> entre qué extremos están.


**Dos formas de ver y de imprimir.** En **VISTA Y REPORTE** eliges:

- **📋 Detallado (viaje por viaje)** — como siempre: una línea por cada viaje. El PDF ahora trae
  además **Empresa** y **Placa / Serial** en cada línea.
- **📊 Resumido (viajes por camión)** — **no desglosa viaje por viaje**. Muestra, y luego imprime:
  - el **TOTAL GENERAL** de viajes y cuántos camiones lo hicieron;
  - por cada **empresa**, su **total de viajes** y cuántos camiones tiene;
  - dentro de cada empresa, el **desglose por camión**: código, placa/serial y **cuántos viajes**
    hizo, de mayor a menor.
- **🚚 Solo camiones (sin cantidades)** *(14/09/2026)* — la lista de los **camiones que salieron**
  en las fechas y con los filtros que tengas puestos, **sin cuántos viajes hizo cada uno** y sin
  metros cúbicos. Se agrupa igual que el resumido (**AGRUPAR POR** empresa, listero u obra), cada
  grupo dice cuántos camiones tiene y los camiones salen **en orden alfabético** —no de más viajes
  a menos, que sería volver a decir quién trabajó más—. En «Qué sale en el reporte» puedes sumar
  marca y modelo, empresa, placa, medidas o clasificación; el conteo y los m³ no salen nunca.

> **🗂️ El detallado también se parte, y «Todos» en cada fila (19/09/2026).**
> - En **📋 Detallado (viaje por viaje)** ahora también está **AGRUPAR POR**: **📄 Sin agrupar** (la
>   lista de siempre), **🏢 Empresa**, **👤 Listero** u **🏗️ Obra**. La lista de la pantalla y el PDF
>   salen partidos en grupos, cada uno con su título, su cantidad de viajes y su total (y sus m³ si
>   están encendidos). El total general es el mismo.
> - Para sacar **solo algunas** empresas, obras o listeros, márcalos en las filas de filtros de
>   arriba: cada fila deja marcar **varias a la vez**, y la pastilla nueva **«Todos / Todas»** (la
>   primera de cada fila) vuelve a traerlas todas sin tocar las otras filas.
> - Ejemplo: marca dos empresas en EMPRESA, elige Detallado y AGRUPAR POR Obra, y el PDF trae solo
>   los viajes de esas dos empresas, partidos por obra. El nombre del archivo dice por dónde se partió.

> Sirve para las tres cosas que se piden a diario: **un camión** (márcalo y te dice cuántos viajes
> hizo), **varios camiones** (marca los que quieras y cada uno sale con su cantidad), o **una
> empresa completa** (márcala y salen todos sus camiones, el número global de la empresa y el
> desglose de cada uno).

> El modo elegido manda tanto en lo que ves en pantalla como en el PDF, y el reporte **imprime en
> su encabezado los filtros con los que se sacó** (empresas, camiones, listeros), para que después
> se pueda auditar sin adivinar. El total de cada empresa **siempre** cuadra con la suma de su
> desglose y con el total general — eso está fijado con una prueba automática
> (`npm run test:viajes`).

> De paso, el Catálogo y Control de Maquinaria ahora muestran el **operador planeado** por el
> Coordinador de Operadores (antes solo se veía dentro de ese módulo) — mismo tratamiento que ya
> tenía el Inspector, para que una reasignación se note en toda la app, no solo ahí.

### 👤 El mismo reporte, agrupado POR LISTERO (22-ago-2026)

Cuando eliges **📊 Resumido**, aparece debajo una segunda fila, **AGRUPAR POR**, con dos opciones:

- **🏢 Empresa** — como venía funcionando: cada empresa con sus camiones.
- **👤 Listero** — cada **listero** con los camiones que **él** registró: *"Junior Cardona — 11
  viajes · 2 camiones"*, y debajo el desglose de cada camión.

> **Agrupar no filtra.** Cambiar el eje **no saca ni agrega ni un solo viaje**: el TOTAL GENERAL
> es idéntico en los dos modos. Es lo único que garantiza que dos reportes del mismo día cuadren
> entre sí, y está fijado con prueba automática (`npm run test:viajes`).

> **El total de camiones cuenta camiones DISTINTOS.** Si un mismo camión lo trabajaron dos
> listeros, aparece en los dos grupos pero se cuenta **una sola vez** en el encabezado. Sumar los
> grupos daría de más.

**Dos detalles que conviene saber para no reclamar de balde:**

> **Dos cuentas de usuario = dos listeros.** El reporte agrupa por la **cuenta**, no por el
> nombre. Si una misma persona tiene un usuario viejo y uno nuevo, sale en **dos renglones**
> aunque se llame igual — y está bien que así sea: el sistema no puede adivinar que dos cuentas
> son la misma persona. Si ves a alguien duplicado, es eso.

> **El corte es por JORNADA, no por día de calendario (22-ago-2026).** En este módulo el «día»
> va de las **7 de la mañana a las 7 de la mañana** del día siguiente: turno de día (7am–7pm)
> más turno de noche (7pm–7am). Los dos juntos son **un** día de trabajo, que es como se cuenta
> y se paga.
>
> Antes cortaba a medianoche y eso **partía la noche en dos fechas**: un listero que trabajó una
> sola noche veía 4 viajes en un día y 3 en el siguiente, y creía que le faltaban. **Ese era el
> reclamo de «registré 7 y el sistema muestra 4».** Ahora marcas un día y salen los 7.
>
> Vale para todo el módulo: «Mis viajes de hoy», el «Resumen de hoy» de la jefa, los filtros de
> día y el PDF, que además **lo dice en su encabezado** para que nadie compare estas cifras
> contra un conteo hecho por calendario.
>
> ⚠️ De madrugada, «hoy» sigue siendo la jornada que arrancó **ayer** a las 7am. Es lo correcto:
> a las 3 de la mañana el listero está en medio de su turno, no en uno nuevo.
>
> ⚠️ Corregir la hora de un viaje puede **moverlo de jornada** si cruza las 7am. El sistema
> avisa antes de guardar y te deja decidir.

**El nombre del listero.** Es el que tenía cuando registró el viaje, no el de hoy. Si a alguien le
corrigen el nombre en su ficha, los viajes viejos conservan el anterior; el reporte los junta
igual (agrupa por cuenta) y rotula el grupo con la forma **más usada**.

---

## 4.32. Cuentas por pagar y por cobrar 🧾

Es la **libreta de deudas** de la empresa. Compras te dice **qué se compró**; esta sección te dice
**qué se debe** y **qué te deben**, con su **fecha de vencimiento** y su **saldo**. Se entra por
*Compras → pestañas 💸 **Por pagar** y 💰 **Por cobrar***, junto a Requerimiento, 🛒 Compras directas, Órdenes,
Proveedores y Resumen.

> **🧾 Categorización Con factura / Sin factura** *(01/12/2026)*. Tanto en **💸 Por pagar** como en
> **💰 Por cobrar**, debajo del buscador aparecen tres pastillas con su conteo en vivo: **«🧾 Todas»**,
> **«✅ Con factura»** y **«⚠️ Sin factura»**. Cuenta como **Con factura** únicamente lo que tiene
> foto o PDF de factura subida (desde Cuentas o desde Almacén/Requerimiento), sin confundirlo con
> comprobantes de pago ni presupuestos. Cada tarjeta muestra su etiqueta **«🧾 Con factura»** o
> **«⚠️ Sin factura»** en la vista plegada, y el filtro aplica en **Actual**, **Kanban**, **Lista** y
> **Reporte PDF**.

> **🔗 Por pagar, requerimiento y orden van sincronizados** *(29/10/2026)*. Una cuenta que nace de un
> requerimiento dice arriba **«🔗 Se sincroniza con REQ-…»**. El **proveedor** se cambia en cualquiera de
> los tres (cuenta, requerimiento u orden) y **gana el último que guarda**; si la cuenta ya está **pagada**,
> el proveedor queda como se pagó (primero se revierte el pago), y si los renglones del requerimiento son de
> **varios proveedores**, se cambia en el requerimiento, renglón por renglón. El **monto** sale de los
> renglones del requerimiento: en la cuenta y en la orden se ve de solo lectura. La empresa pagadora, el
> Nº de factura y las notas ya no se borran al guardar.
> **🔺 Prioridad:** ya aceptada la solicitud, en *Compras → Solicitudes* se toca 🔺 Alta / 🔸 Media /
> 🔹 Baja (o «Quitar ✕»); también en ✏️ Editar del requerimiento. Es la **misma** prioridad de Por pagar y
> se copia sola en los dos sentidos.
> **🏍️ Motorizado responsable:** en el formulario del requerimiento se elige de la lista de almacenistas o se
> escribe el nombre a mano; sale en el detalle. Necesita el SQL del 29-oct; mientras no se corra, el
> requerimiento se guarda igual y avisa que la prioridad o el motorizado no se guardaron.
> **🧾 La pestaña Órdenes se ocultó** *(29/10/2026)*: repetía lo del requerimiento y Por pagar (cada
> requerimiento aprobado genera su orden solo, por dentro). El proveedor, la recepción y la anulación se
> hacen en el requerimiento o en Por pagar. Nada se borró: el 📊 Resumen de gasto sigue contando las órdenes.
> **💲 Por pagar cobra lo mismo que dice el requerimiento** *(30/10/2026)*. Cada renglón guarda su precio
> dos veces (el estimado y el precio en US$). Si alguna vez quedaban distintos, la tarjeta del requerimiento
> mostraba el precio en US$ y Por pagar sumaba el estimado viejo, así que el monto no cuadraba (un caso real:
> $343 más IVA en el requerimiento y $204,12 en Por pagar). Ahora **todo usa la misma regla**: la tarjeta,
> Por pagar, el editor de ítems de Por pagar, la orden y los PDF. Si un monto no te cuadra, abre
> ✏️ Editar en el requerimiento y vuelve a guardar: la cuenta se recalcula sola (salvo que ya esté pagada).
> **❄️ Aires acondicionados: se cargan a mano y se pueden eliminar** *(29/10/2026)*. La lista ya no inventa
> las 37 unidades de relleno: muestra solo los aires que se carguen con **«+ Unidad»**. Cada aire tiene
> **🗑️ Eliminar**, y marcando varios (☑) sale **«🗑️ Eliminar los N marcados»**; siempre pide confirmar.
> Eliminar quita el aire de la lista, pero sus mantenimientos ya registrados y sus cuentas por pagar se conservan.
> **🔒 Aprobación de pagos: la decide el sistema, no el nombre** *(30/10/2026)*. Solo pueden **aprobar** un pago
> los administradores y las personas designadas en la configuración del aprobador; si otra persona lo intenta,
> el sistema lo rechaza con un aviso. Una cuenta **«Esperando aprobación»** no se puede marcar pagada (ni con
> el comprobante) hasta que la aprueben. La configuración de quién aprueba solo la cambian los responsables de
> sistemas. Cada aprobación queda registrada con quién la hizo y cuándo.

**Dos pestañas arriba:**
- **💸 Por pagar** — lo que la empresa le debe a sus **proveedores**.
- **💰 Por cobrar** — lo que las **empresas** le deben a la empresa.

Las dos funcionan **exactamente igual**; lo único que cambia es de qué lado está el dinero.

**Los tres totales de arriba** (son de TODAS las cuentas de esa pestaña, no de lo que estés
buscando):
- **Total pendiente:** todo lo que falta por pagar/cobrar.
- **Vencido:** lo que ya se pasó de la fecha (y cuántas cuentas son).
- **Por vencer:** lo que vence dentro de los **próximos 7 días**.

**Registrar una cuenta** (botón **"+ Nueva"**):
1. Toca **a quién** — el **proveedor** (si es por pagar) o la **empresa** (si es por cobrar). Se
   elige de la lista, **no se escribe**: así, si mañana corrigen ese nombre, todas sus deudas
   quedan corregidas solas. Si el proveedor no aparece, créalo primero en *Compras → Proveedores*.
2. Escribe el **concepto** (por qué se debe) y, si tienes, el **Nº de factura o control**.
3. Pon el **monto** en dólares.
4. Pon la **fecha de emisión** y la de **vencimiento** (formato **AAAA-MM-DD**). Para el
   vencimiento hay botones rápidos: **Hoy · 15 días · 30 días · 60 días**. Si la dejas vacía, esa
   cuenta **nunca vence**.
5. **Guardar cuenta**.

**Cómo se lee la lista:** lo más urgente sale **arriba** (primero lo 🔴 **vencido**, luego lo 🟠
**por vencer**, después lo 🕓 **pendiente**). Cada tarjeta muestra el nombre, el concepto, cuándo
vence (**"hace 3 día(s)"** / **"HOY"** / **"en 12 día(s)"**) y el **saldo**. Lo **vencido** además
lleva una **franja roja al lado izquierdo** para que salte a la vista.

**Toca una cuenta** para desplegarla y ver el monto original, lo abonado, el saldo, la nota y el
historial de abonos. Ahí abajo están los botones:
- **✅ Marcar pagada** — pide confirmación. Si todavía queda saldo, te lo advierte antes.
- **💵 Registrar abono** — para cuando se paga **en partes**: monto, fecha, método (efectivo,
  transferencia, cheque…) y referencia. El saldo baja solo. Cuando el saldo llega a **cero**, la
  cuenta pasa a **pagada** sola, sin que tengas que tocar nada más.
- **✎ Editar** — corrige cualquier dato de la cuenta.
- **⛔ Anular** — para lo que se registró por error. **No se borra**: deja de sumar en los totales
  pero queda en el historial como anulada.
- **↩ Volver a pendiente** — en las pagadas o anuladas, por si fue un error.
- **🧾 Recibo de cobro / de pago** — genera un **PDF** de esa cuenta con el membrete: contraparte,
  concepto, Nº de factura/control, monto original, abonado y **saldo** (con el total **en letras**,
  ej. *"Son: DOSCIENTOS… CON 17/100 DÓLARES"*), el historial de abonos y líneas de firma. Muestra
  **"Saldo por cobrar/pagar"** si aún debe, o **"Total cobrado/pagado"** si ya está saldada. Es
  **solo lectura** (no cambia la cuenta), así que está disponible aunque solo tengas permiso de
  lectura.

**🔎 Buscador:** por nombre, concepto, factura o nota. Por defecto solo se ven las cuentas
**vivas**; con el botón **"Mostrar también pagadas y anuladas"** aparecen todas.

> **Acceso:** el módulo **nace cerrado** — nadie lo ve hasta que un administrador le dé el permiso
> **"Cuentas por pagar y cobrar"** desde *Usuarios*. Con **lectura** solo se consulta; para
> registrar, abonar o marcar pagada hace falta **escritura**.

> ⚠️ **Antes de usarlo hay que correr una vez** `supabase/cuentas_por_pagar_y_cobrar.sql` en
> Supabase (SQL Editor): crea las tablas `cuentas` y `cuenta_abonos`. Ese script **no modifica
> nada** de lo que ya existe. Un detalle a tener en cuenta: a partir de ahí **no se podrá borrar
> un proveedor ni una empresa que tenga cuentas registradas** (la base lo impide a propósito, para
> no perder el rastro de una deuda); primero hay que anular o eliminar sus cuentas.

### Proveedores: plantilla y carga masiva por Excel 📊 *(03/12/2026)*

En *Compras → 🏭 **Proveedores*** hay tres botones nuevos:

- **📥 Plantilla vacía** — descarga un Excel con la hoja **Proveedores** (solo los encabezados),
  una hoja **Instrucciones** y otra **Ejemplos**. Las filas de ejemplo **no** están en la hoja de
  carga: así nadie crea proveedores falsos sin querer.
- **⬇️ Descargar base actual** — baja **todos** los proveedores en ese mismo formato. Se puede
  corregir en Excel y volver a subir.
- **📤 Carga masiva** — lee el archivo y muestra una **vista previa** con cada fila, si es nueva o
  si actualiza, y los errores. **Nada se guarda hasta confirmar.**

**Las columnas** son: `rif`, `nombre`, `nombre_comercial`, `contacto`, `telefono`, `correo`,
`direccion`, `condicion_pago`, `moneda_preferida`, `notas` y, al final, `id`.

- **`rif` y `nombre` son obligatorios.** El RIF se puede escribir con o sin guiones y puntos
  (`J-50129999-3` y `J501299993` son el mismo).
- **`condicion_pago`:** `CONTADO`, `CREDITO_15`, `CREDITO_30`, `CREDITO_60` o `CONTRA_ENTREGA`.
  Vacío al crear es **CONTADO**; al corregir, vacío deja la condición que ya tenía.
- **`moneda_preferida`:** `USD`, `VES`, `EUR` o el código de tres letras que uses. Vacío al crear
  es **USD**; al corregir, vacío deja la moneda que ya tenía.
- **`id`:** lo pone el sistema al descargar la base. **No se cambia.** Sirve para distinguir
  proveedores que comparten RIF (hoy hay varios en la base real). Sin `id`, la fila se busca por
  RIF; si hay **más de un proveedor con ese RIF**, se marca con error y no se puede adivinar cuál
  es. Para actualizarlo, descarga la base y usa su `id`.

**Al corregir, una columna opcional vacía NO borra el dato anterior.** Por ejemplo, dejar
`telefono` vacío conserva el teléfono que ya tenía; para borrarlo se hace en su ficha.

**Es todo o nada:** si **una sola fila** queda mal (sin nombre, con una condición o moneda que no
se entiende, con un `id` que ya no existe o con un RIF repetido sin `id`), **no entra ninguna**. La
vista previa dice la fila y el motivo; se corrige el archivo y se vuelve a subir. La base también
lo valida por su cuenta, así que no se puede saltar esa regla.

Los mismos datos nuevos están en el **formulario del proveedor**: nombre comercial, persona de
contacto, condición de pago, moneda preferida y notas. Se ven también en la lista y el buscador
encuentra por nombre comercial o contacto.

---

## 4.33. Servicio de Fletes 🚚

Se entra por *Más → 🚚 **Servicio de Fletes*** (o *Acarreo / Transporte → Servicio de Fletes y
Viajes*). Registra los fletes de cada camión —empresa, fecha, nº de viajes y precio por viaje— y
saca el **comprobante PDF** de cada uno o el **reporte consolidado**.

**Cada flete es de uno de tres tipos (26/10/2026):**
- **💸 Por pagar** — se le paga al **fletero**. Suma al **Total por pagar**. Tiene estado
  ⏳ Pendiente / ✅ Pagado.
- **💰 Por cobrar** — se le cobra al **cliente u obra**. Suma al **Total por cobrar**. Tiene estado
  ⏳ Pendiente / ✅ Cobrado.
- **🚫 Exento** — el flete **queda registrado** (camión, empresa, viajes y un precio **de
  referencia**) pero **no se cobra ni se paga**. **No suma** al Total por pagar ni al Total por
  cobrar de este módulo: tiene su **propio contador** (fletes y viajes exentos) al lado de esos
  totales. **No tiene estado** pendiente/pagado, y el precio puede quedar en 0.

**Dónde se elige el tipo:** en **➕ Registrar Flete** / **✏️ Editar** y en **📥 Importar desde
Viajes** (tres botones). Para ver uno solo, usa las pastillas de arriba: **🔄 Todos · 💸 Por pagar
· 💰 Por cobrar · 🚫 Exentos**. Con «Exentos» se esconde el filtro de estado (no aplica), y
«Solo pendientes» / «Solo pagados» no muestran exentos.

**En papel:**
- **📄 Comprobante (PDF)** de un exento: dice **SERVICIO EXENTO · NO SE COBRA NI SE PAGA**, el
  estado sale como **EXENTO** y el monto como **valor de referencia**, sin «total a pagar» ni
  «total a cobrar».
- **📑 Reporte consolidado (PDF):** los exentos salen en una **tabla aparte** («Fletes exentos ·
  no se cobran ni se pagan») con su propio total y una tarjeta que dice cuántos son. **No se
  suman** al total por pagar, al total por cobrar ni a la fila de totales. Si en lo filtrado no
  hay exentos, el reporte sale como siempre.

> El tipo se guarda al principio de la nota del flete: no hubo que correr nada en Supabase.

### 📍 Origen y destino del flete (27/10/2026)

Antes, los fletes importados de viajes salían en el comprobante con «Punto de origen no
especificado» y «Zona de disposición autorizada». Ahora cada flete puede llevar su **ruta**:

- En **➕ Registrar Flete / ✏️ Editar** y en **📥 Importar desde Viajes** está el recuadro
  **«📍 Ruta del flete (opcional)»** con dos campos: **Origen / carga** y **Destino / bote**.
  Se escriben a mano y se pueden cambiar o borrar cuando quieras.
- **🚚 Traer de Traslados y salidas:** abre la lista de traslados registrados en ese módulo.
  - Arriba salen los del **mismo chuto ese día** (se compara la placa del camión del flete —si es
    compuesta, «CHUTO/LOWBOY», cada parte— con la placa del chuto o del lowboy del traslado, y la
    fecha del flete con la del traslado).
  - Debajo, **los otros traslados de ese día** (por si la placa se escribió distinto).
  - Con el **buscador** se encuentra cualquier otro por lugar, equipo, placa, fecha o número.
  - **Toca uno** y su origen y destino pasan a los campos. Si ese día el chuto hizo varios, el
    botón **«Usar las N rutas del día»** las pone todas, en el orden en que se registraron
    («HOTEL / RESIDENCIA» → «RESIDENCIA / CALLE»).
  - Lo traído **se revisa y se puede cambiar antes de guardar**. Traslados y salidas solo se
    LEE: no se le cambia nada.
- La ruta sale en la **tarjeta del flete** (📍 origen → destino), en el **📄 Comprobante (PDF)**
  y entra en el **buscador** de la lista.

> ⚠️ El traslado no guarda hora ni tique: si ese día hubo varios, el sistema **no adivina** cuál
> viaje fue cuál; te los muestra y eliges tú. Si la placa del chuto se escribió mal en el
> traslado, no aparece arriba: búscalo con el buscador.

> 🔒 Arreglo de paso: antes, **cambiar el estado** (⏳ Pendiente ↔ ✅ Pagado) o **editar** un flete
> rehacía su nota con pocos datos y borraba sin aviso la ruta, el chofer, la cédula y la
> modalidad. Ahora se conserva todo lo que el flete ya tenía; solo cambia lo que tocaste. Lo
> escrito a mano con «[», «]» o «|» se guarda como «(», «)» y «/» para no dañar los viajes
> vinculados. Tampoco hubo que correr nada en Supabase.

## 4.34. Centro de Operaciones 🏭

*(23/10/2026, a pedido: «que ella lleve su registro sin que sume en los viajes del módulo de
viajes» y «que ese módulo pueda recibir información pero no enviarla». Al día con el
📅 Parte diario del 24/10/2026, con los arreglos de 📄 Reportes y del propio Parte diario del
25/10/2026, con la revisión final del 26/10/2026 y con la maquinaria según inspección del
26/10/2026.)*

Un **mini sistema para operar un sitio** (el primero es un CDT, pero sirve para cualquier sitio):
la persona encargada anota lo que **entra**, lo que se **mueve** dentro y lo que **sale**, con su
propia flota, sus propias listas y sus propios papeles en PDF. Se entra por
**Más → 🏭 Centro de Operaciones** (en la web, el enlace `centro-operaciones`), y se abre en el
**📅 Parte diario**: la hoja de cada día.

> ⭐ **La regla de oro: recibe, no envía.** Lo que se anota aquí **no suma en 🚛 Viajes de
> camiones** ni en ningún otro módulo: no cambia viajes, ni jornadas, ni pagos, ni reportes del
> sistema. Y al revés: **nada de otro módulo cambia, borra ni bloquea** un registro de aquí. El
> módulo solo **lee** del sistema para **sugerir** (el catálogo de máquinas, los frentes y las
> obras) y para **mostrar lo que dice inspección** de las máquinas del catálogo (🚜); si esa
> lectura falla, se sigue escribiendo a mano. Lo que copia del sistema queda
> **congelado como texto**: si mañana cambian una ficha en el Catálogo, lo anotado aquí no se mueve.
> La **marca de estado** que el sitio le pone a una máquina (🚜) y los **km de los destinos**
> también viven solo aquí: inspección y el resto del sistema **no se enteran** (ver 🚜 Maquinaria).
>
> Por eso los viajes de aquí y los de Viajes de camiones son **dos libretas distintas**: no se
> cruzan ni se suman, aunque sea el mismo sitio y la misma fecha.

**Quién lo ve y cómo se da el permiso (administrador)**

El módulo **nace cerrado**: nadie lo ve hasta que un administrador le da el permiso
**«Centro de Operaciones»** desde **Usuarios** (permisos por módulo). No hace falta crear un rol.
El nivel decide qué se puede hacer:

| Nivel | Qué puede hacer | Pestañas que ve |
|---|---|---|
| **Lectura** | Ver todo y sacar los reportes, **incluido el 📅 Parte diario** (sin botones de cambio) | 📅 Parte diario, 📋 Registros, 🚛 Flota y 📄 Reportes |
| **Escritura** | Además, **cargar** (en el 📅 Parte diario y en ✍️ Carga libre) y **corregir** renglones (y vincularlos a una unidad) | + ✍️ Carga libre |
| **Full control** | Además, **borrar**, **marcar el estado de las máquinas** (🚜 en el Parte diario) y administrar sitios, flota, listas y textos | + ⚙️ Ajustes, y cambia la 🚛 Flota |

(Lectura y Escritura también pueden usar **📲 Avisar a inspección** en 🚜 Maquinaria: no escribe
nada en el sistema.)

Las pestañas van en este orden: **📅 Parte diario · 📋 Registros · 🚛 Flota · 📄 Reportes ·
⚙️ Ajustes · ✍️ Carga libre** (cada quien ve las de su nivel; se abre la primera).

- La encargada del sitio va con **Full control**: es su módulo y puede hacer todo en él.
- Con el permiso del módulo se ven **todos** los sitios.
- **🔐 Acceso a un solo centro** *(03/11/2026)*. Un administrador entra a **⚙️ Ajustes** del centro → **«🔐 Quién
  entra a …»**, busca a la persona y toca **«＋ Dar control total»**. Esa persona entra al Centro de Operaciones con
  **control total**, pero **solo a ese centro** (o a los que le den): no ve los demás, no crea centros nuevos ni cambia
  las listas «de todos los sitios» (sí las ve). No hace falta darle el permiso del módulo en Usuarios. **«Quitar»** le
  saca el acceso sin borrar nada de lo que cargó. La base lo exige también, no solo la pantalla.
- ⚠️ La tarjeta está en **Más**. Los roles fijos **supervisor**, **operador** y **coordinador de
  inspectores** entran a pantallas sin «Más» y **no verían la tarjeta** aunque tengan el permiso:
  la persona necesita un rol que llegue a «Más». Un rol de app con solo este módulo cae en «Más»
  con una sola tarjeta.
- Sin el permiso, la pantalla dice *«No tienes acceso a este módulo»*. Y la base lo exige
  también: sin el nivel, **no guarda**, y la pantalla lo avisa en vez de fingir que guardó.

**Arriba: el sitio.** Con **un solo sitio** activo, su nombre sale arriba (📍) y no se pregunta
nada; con **varios**, salen como pastillas 📍 para elegir. Si todavía **no hay sitios**, quien
tiene Full ve *«Crea el primer sitio»* con el botón **⚙️ Abrir Ajustes**; los demás ven
*«Todavía no hay sitios»*. Si lo que falla es **la carga de los sitios** *(26/10/2026)*, no sale
ninguno de esos dos avisos (invitarían a crear un sitio repetido): solo el error con el botón
**🔄 Reintentar** (*«Para intentar de nuevo, toca Reintentar (o desliza hacia abajo en el
teléfono)»*). El sitio elegido **se queda**: si aparece otro (lo crea alguien en
⚙️ Ajustes), no cambia solo; y el 📅 Parte diario y ✍️ Carga libre dicen arriba en qué sitio se
escribe (*«📅 Parte diario · 📍 …»*, *«✍️ Nuevo renglón · 📍 …»*). No hay tiempo real: **todas las
pestañas** se **actualizan al entrar y al deslizar hacia abajo** (y con los botones
**🔄 Actualizar**). Si una carga falla, la pestaña **lo dice** (*«⚠️ No se pudo cargar…»*) en vez
de mostrar una lista vacía falsa, y junto al error va **🔄 Reintentar** (en la computadora,
deslizar hacia abajo no hace nada).

### 📅 Parte diario (la primera pestaña, la que se abre)

*(24/10/2026.)* La **hoja diaria** de la encargada, con sus bloques **en el orden de su hoja**:
**1 · 📊 Reporte General**, **2 · 🚪 Entrada por patio**, **3 · 🚚 Salidas de agregados**,
**4 · 🔩 Acero**, **5 · ♻️ Aluminio y plástico**, **6 · 🚜 Maquinaria** y **7 · 🧱 Bloques**.

**La jornada, arriba** (*«JORNADA (7AM A 7AM)»*). Como en todo el sistema, un día va de las 7 de
la mañana a las 7 de la mañana siguiente. Se abre en la jornada de **hoy**; **◀** va al día
anterior y **▶** al siguiente, **sin pasar de hoy** (en hoy, ▶ se apaga: una jornada que no ha
empezado no tiene nada que anotar). También se elige en el calendario, que **no deja elegir un
día futuro**, y **↩ Volver a hoy** regresa. Todo lo de abajo es de la jornada elegida. **La
jornada se queda** *(25/10/2026)*: ir a ⚙️ Ajustes, a 🚛 Flota o a otro sitio y volver ya no la
devuelve sola a hoy, y al volver los bloques se recargan (así se ven los km o el factor recién
puestos). **Y si estaba en hoy, sigue a hoy** *(26/10/2026)*: si la pantalla queda abierta (o la
app vuelve del segundo plano) pasadas las 7 de la mañana, el Parte diario **pasa solo a la nueva
jornada** y lo avisa (*«Empezó la jornada del …: el 📅 Parte diario pasó a hoy.»*). Si se eligió
otra fecha a propósito, se respeta; y si hay algo **sin guardar**, no se muda (lo escrito caería
en otro día): se queda en su jornada y el aviso pide tocar **↩ Volver a hoy** al terminar. Con
Lectura sale *«👁️ Solo lectura: tu permiso es de Lectura.»*

**Plegar no borra.** Cada bloque se abre y se cierra tocando su título (▼ / ▲); el 1 y el 2 vienen
abiertos y los demás cerrados. **Cerrar un bloque no borra lo escrito ni lo pegado sin
guardar**: solo lo esconde. Cerrado, el encabezado dice lo importante *(25/10/2026)*:

- el Reporte General, sus cifras (*«137 viajes · 2.468,35 t · corte 19:00 · ⚠️ 1 aviso(s)»*, o
  *«Sin Reporte General de esta jornada»*);
- cada bloque de salidas, cuántas hubo ese día (*«3 salidas ese día»*, *«Ninguna salida ese
  día»*); el del acero agrega *«⚖️ 2 pendientes de pesaje»*, en amarillo;
- la maquinaria, sus conteos (*«✅ 5 · 🔧 1»* y, solo si hay, *«· ⛔ 1 · ❔ 1 · ⚠️ 1 · 🔎 2 sin
  verificar»*; en amarillo si alguna no coincide con inspección o no se pudo comparar);
- **«✏️ sin guardar»**, en amarillo, cuando quedó algo escrito o pegado sin guardar *(los siete
  bloques, desde el 26/10/2026)*: el texto pegado del Reporte General; los patios escritos (también
  los de **otra jornada**, que no se ven: la tarjeta dice *«✏️ Hay patios escritos sin guardar en
  la jornada del …: vuelve a ese día para guardarlos»*); una salida nueva o una corrección a medias;
  las toneladas escritas en ⚖️ Pendientes de pesaje; el estado o la nota de una máquina elegidos y
  sin guardar; y lo escrito en 🧱 Bloques. Escribir lo mismo que ya está guardado no cuenta.

**Antes de salir, pregunta** *(26/10/2026)*. Si hay algo «✏️ sin guardar» y tocas otra pestaña u
otro sitio, sale **«Quedó algo sin guardar»**: *«En el 📅 Parte diario quedó algo escrito sin
guardar: 2 · 🚪 Entrada por patio, 4 · 🔩 Acero. Si sales ahora, se pierde. ¿Descartarlo?»*, con
**Descartar** (sales y se pierde) o **Seguir aquí** (te quedas para guardarlo). Al volver, el Parte
diario se monta de nuevo y recarga; la jornada elegida se queda. Salir de la pantalla entera (atrás,
o a otro módulo) no pregunta.

**Si algo no carga**, el bloque lo dice: *«⚠️ … — toca Reintentar (o desliza hacia abajo en el
teléfono)»*, con el botón **🔄 Reintentar** al lado (en la web, deslizar no hace nada).

> **Lo del Parte diario son renglones del módulo**, como los de ✍️ Carga libre: salen en
> 📋 Registros, en el Excel y en los papeles de 📄 Reportes. Cada patio queda como una **entrada**
> del día (y cuenta en los viajes recibidos); las salidas, como **salidas** con su material,
> cifras, destino y vehículo; la producción y las ventas de bloques van en **piezas** y **no
> suman** viajes, toneladas ni m³ (en ✍️ Carga libre y en 📋 Registros salen como *«🧱 Producción
> · 120 bloques»*). El **Reporte General** pegado **no** se vuelve renglones: queda aparte, como la
> referencia del día. Lo que ✍️ Carga libre anota hacia un patio se ve **aparte**, debajo de ese
> patio (ver el bloque 2).

#### 1 · 📊 Reporte General (pegado de WhatsApp)

El Reporte General del día llega por WhatsApp: **se copia y se pega**, no se transcribe.

1. En WhatsApp, copia el mensaje **completo**.
2. Pégalo en el recuadro **«PEGA AQUÍ EL REPORTE GENERAL DE WHATSAPP»** (Escritura o Full).
3. Toca **🔎 Leer**. Debajo sale **«LO QUE SE LEYÓ (TODAVÍA NO ESTÁ GUARDADO)»**: la jornada y el
   corte, los viajes y las toneladas totales, si **✅ empresas y frentes suman el total** o
   **⚠️ las sumas no cuadran**, y las dos tablas, **Por empresa** y **Por frente** (nombre,
   viajes, t y la fila **Suma**).
4. Revisa los **⚠️ Avisos** y las **📝 Líneas que no se leyeron** (abajo se explican).
5. Toca **💾 Guardar en la jornada del …** (o **💾 Reemplazar el de la jornada del …**, si ese día
   ya tiene uno). **Limpiar** quita lo pegado.

**No se guarda** *(25/10/2026)*, y el botón se apaga con el motivo en rojo:

- un texto del que solo se leyó la fecha: *«No se reconoció un Reporte General (no trae los
  totales ni las tablas de empresas y frentes): revisa que copiaste el mensaje correcto.»*;
- un reporte de una jornada **posterior a hoy** (una fecha mal escrita en el mensaje): *«La fecha
  del reporte (jornada del …) es posterior a hoy: revisa el mensaje.»*; tampoco ofrece cambiar
  arriba a ese día.

**Qué lee:** la **fecha de corte** y su **hora** (*«7:00 PM»*, *«19:00»*, *«7 pm»*…), los **viajes
totales**, el **total neto** en toneladas y las filas de las secciones **«Por Empresa»** y
**«Por Frente»** (también *«Por Transportista»*, *«Por Obra»*…), escritas como
*«TRANSPORTISTA UNO: 9 viajes | 210,40 TNS»* (o con las toneladas primero). Aguanta lo que hace
WhatsApp: negritas, emojis, viñetas, rayas, espacios de más, y el *«[fecha, hora] Fulano:»* que
se antepone al copiar varios mensajes (esa hora es la del mensaje, no la del corte). Las cifras
se leen con punto o con coma (*«2.468,35»* y *«2,468.35»* son lo mismo); los viajes van en número
entero.

**Los avisos**, en palabras y con sus números. Por ejemplo:

- *«Las empresas suman 135 viajes, pero el total dice 137: faltan 2 viajes.»* (y lo mismo con las
  toneladas, y con los frentes);
- que no se encontró la **fecha** o la **hora** de corte (sin hora, la jornada es la fecha escrita);
- que el reporte **no trae** los viajes totales o el total de toneladas (entonces usa la suma de
  las empresas, y lo dice);
- que **falta** una de las dos secciones, o que viene **vacía**;
- un **nombre repetido** en una sección (se suman sus viajes y sus toneladas);
- una **sección desconocida** (*«Por Material:»*): sus líneas quedan sin leer y nunca se cuelan en
  empresas ni frentes;
- una fecha escrita como mes/día, que se voltea y se avisa.

**Las líneas que no se leyeron** se muestran tal como venían, para revisarlas: **no entraron en
las tablas**. Nada se pierde en silencio.

> **La jornada del reporte manda.** Un corte **a las 07:00 o antes** cierra la jornada
> **anterior**: un corte del 25/10 a las 7:00 es de la jornada del 24/10, y la pantalla lo explica
> con 🕖. El reporte se guarda **en su jornada**, no en la elegida arriba: si no coinciden, lo
> avisa con el botón **«Cambiar arriba a la jornada del …»**, pide confirmar al guardar y, ya
> guardado, **cambia sola la fecha de arriba** para que se vea. Sin fecha de corte **no se puede
> guardar** (*«Revisa que copiaste el mensaje completo»*).

> **Uno por día.** Hay **un Reporte General por sitio y jornada**. Si ese día ya tiene uno (aunque
> lo haya pegado otro equipo hace un momento), pregunta *«Ya hay un Reporte General de ese día:
> ¿reemplazarlo?»* y muestra los dos, con su **hora de corte**: *«Guardado: corte 19:00 del
> 24/10/2026 · 137 viajes · 2.468,35 t»* y *«Nuevo: corte …»*. Si el nuevo es de un corte
> **anterior** al guardado, lo advierte (*«⚠️ El nuevo es de un corte ANTERIOR al guardado…»*),
> para que un corte de la tarde no pise sin querer al que cierra el día. Si cambias el texto
> después de leerlo, hay que tocar **🔎 Leer** otra vez antes de guardar. Si la base rechaza
> (permiso o conexión), **lo pegado sigue ahí** para intentar de nuevo; solo se limpia al guardar
> bien.

**Debajo, «GUARDADO EN LA JORNADA DEL …»:** el reporte de esa jornada con sus tablas, los **avisos
que traía al pegarlo** y quién lo pegó (*«🕓 Pegado por … el 24/10/2026 19:05 · reemplazado por …
el …»*). **🗑️ Borrar**: solo Full y con confirmación (se puede volver a pegar). Pegar, reemplazar
o borrar un Reporte General queda en **📜 Auditoría**, sección «Centro de Operaciones». Con
Lectura se ve lo guardado, sin el recuadro de pegar.

#### 2 · 🚪 Entrada por patio

Cuántos viajes entraron **por cada patio** ese día, **de 7am a 7pm**: un campo por cada patio de
la lista **⛰️ Patios** del sitio (se crean en ⚙️ Ajustes → 📚 Listas de apoyo; si no hay ninguno,
la tarjeta lo dice).
Escribe los viajes y toca **💾 Guardar patios (n)** (n = cuántos patios cambiaron).

Debajo, la línea que compara tu conteo con el Reporte General de esa jornada:

- *«Patios 140 · Reporte 137 · diferencia +3»* (la diferencia es patios − reporte, con su signo);
- *«Patios 137 · Reporte 137 · sin diferencia»*;
- *«Patios 140 · sin Reporte General de ese día»*;
- *«Patios 140 · no se pudo cargar el Reporte General»*, con el botón **🔄 Reintentar el Reporte
  General**.

> **La diferencia es información, no un error.** Solo tú sabes por qué patio entró cada camión:
> tu conteo no tiene por qué coincidir con el reporte, y nada se pinta en rojo. La línea cuenta
> también lo escrito sin guardar (y lo dice).

- Se guarda **solo lo que cambiaste** (un campo vacío vale 0): si otro equipo anotó otro patio
  mientras tanto, no se lo pisa. No deja guardar hasta que cargue lo guardado de ese día.
- **Lo escrito no se pierde:** se queda **por jornada** aunque refresques o vayas a otro día y
  vuelvas; si la base rechaza, sigue escrito con el aviso.
- **La fila del patio** *(25/10/2026)*: cada patio queda como **un renglón de entrada** del día
  hacia ese patio **sin ningún otro dato** (sin transportista, origen, camión, placa, material,
  toneladas, m³, hora, capacidad ni observación); se ve en 📋 Registros. **💾 Guardar patios solo
  toca esa fila.**
- **Lo de ✍️ Carga libre va aparte:** una entrada anotada en Carga libre hacia un patio (con su
  camión, sus toneladas, su transportista, su hora o su nota) **no se pisa ni se borra**, y
  **tampoco va en el campo ni en la suma**. Debajo del patio se lee *«+3 viajes de ✍️ Carga libre
  hacia este patio (no van en este campo ni se suman)»*. Cada renglón cuenta una sola vez en los
  papeles: **en el campo no vuelvas a escribir esos viajes**.
- No corrijas la fila del patio desde ✍️ Carga libre: si le pones una hora o una nota, deja de ser
  la del patio (pasa a verse como de Carga libre), y si después vuelves a escribir el número en el
  campo, en los papeles contarían las dos. El número del patio se cambia aquí.
- Si un patio tenía **dos filas** ese día, la primera queda con lo escrito y las demás en **0**: no
  se borra nada y no hace falta Full.
- Si un patio existe **🌐 para todos los sitios** y también **en el sitio** con el mismo nombre, se
  ve **un solo campo** (el del sitio) *(26/10/2026)*, y «Guardar patios» ya no lo da por
  «repetido». Si el del sitio está desactivado, queda el general.
- **Guardado a medias:** si unos patios entran y otros no, el aviso dice cuántos y cuáles (*«Se
  guardó 1 de 3 patios («Patio A»); «Patio B» y «Patio C» no: …»*) y agrega *«Se volvió a leer lo
  guardado: lo que no entró sigue escrito.»*
- Si ese día hay entradas sueltas, sin detalle, hacia un lugar que **no es** un patio de la lista,
  se nombran debajo y **no se suman** (se corrigen en ✍️ Carga libre).
- Si los patios no cargan: **🔄 Reintentar**.
- Con Lectura se ven los números, sin campos.

#### 3 · 🚚 Salidas de agregados (triturado, arrocillo, polvillo…)

1. **Material:** de la lista de materiales del sitio (el acero, el aluminio, el plástico y el
   material de los bloques —aunque no se llame «Bloques»— tienen su propio bloque). Debajo dice su
   factor: *«Factor 1,2 t por m³ (de la lista)»* o, si el material no tiene, *«Sin factor en la
   lista: se usa 1,2 t por m³»*.
2. **Cantidad:** escribe **una sola cifra** y elige si es **m³, t o kg**; el sistema saca las otras
   dos en vivo: *«= 8,00 m³ · 9,60 t · 9.600 kg»* (t = m³ × factor; kg = t × 1.000). Se guardan los
   m³, las toneladas y en qué unidad se escribió. *(25/10/2026)* En **kg** va un número entero: si
   la cifra trae decimales, avisa en vivo (*«⚠️ Se leyó 2,75 kg. Si son 2.750 kg, escríbelo sin
   punto: 2750.»*, porque un solo punto es el decimal). Y una cantidad **mayor que 0 que al
   convertirse da 0** no se guarda (*«la cantidad convertida da 0: revisa la cifra y la
   unidad»*).
3. **Destino:** de la lista **📥 Destinos** (o escrito). Debajo, sus km: *«📍 18,5 km desde el sitio
   (quedan guardados en la salida)»*, o *«📍 Ese destino no tiene km en la lista: la salida queda
   sin km. Los km se ponen en ⚙️ Ajustes.»*
   **Los km se congelan en cada salida:** si mañana se corrigen los km del destino, las salidas ya
   anotadas no cambian.
4. **Vehículo:**
   - **🚛 Nuestro:** toca la unidad de la flota (hasta 12 pastillas; con más, se busca por código,
     placa o chofer) **o escribe su placa**: si es la de una unidad activa de la flota, **se
     vincula sola y trae su chofer**, como tocar su pastilla (guiones, espacios y mayúsculas no
     cuentan; si dos unidades tienen la misma placa, no adivina). Salen **solos su placa y su
     chofer** (el de la 🚛 Flota), y se pueden corregir; corregir la placa de la unidad elegida la
     suelta (lo escrito no se borra). Si no está en la flota, la placa queda escrita tal cual. Una
     unidad averiada lleva 🔧, según el estado que **rige** en 🚜 Maquinaria (también una del
     catálogo que inspección tiene averiada).
   - **🏢 Externo:** solo el nombre de la **compañía** (de la lista de transportistas o escrito).
5. **Viajes** (1 por defecto, de 1 en adelante) y **observación** (opcional).
6. **💾 Anotar salida** (debajo dice en qué jornada se anota).

#### 4 · 🔩 Acero

El acero sale con su camión y sus **m³**; las **toneladas llegan días después**, con la nota de
entrega.

1. **Quién se lo lleva** *(25/10/2026)*: botones con las empresas de la lista **🚚 Transportistas**
   del sitio (hasta 4; primero las que ya se llevaron acero entre las pendientes de pesaje y las
   salidas del día) y **🚛 Nosotros**, u **otra empresa**
   escrita. La empresa que se lleva el acero se agrega **una vez** en ⚙️ Ajustes → 📚 Listas de
   apoyo → 🚚 Transportistas, y desde ahí sale como botón (si la lista está vacía, la pantalla lo
   recuerda). No hay ningún botón fijo de una empresa.
2. **El camión:** con **Nosotros** se elige **nuestra unidad** (placa y chofer salen solos, como en
   los agregados); con otra empresa, se escribe el camión (placa o cómo se llama).
3. **m³ al salir** (obligatorio), **viajes** y **observación**.
4. **💾 Anotar salida.** Sale **«esperando pesaje»** y **sin toneladas**.

**⚖️ Pendientes de pesaje:** debajo, el acero del sitio de **cualquier día** que sigue esperando
la nota de entrega (el que más espera va primero). Escribe las toneladas de la nota y toca
**✅ Completar toneladas**: la salida queda **confirmada**. Mientras espera, en los papeles **sí
cuenta** sus viajes y sus m³, pero no sus toneladas. Al corregirla con ✏️ aparece también el campo
**TONELADAS (NOTA DE ENTREGA)**: con toneladas queda confirmada; vacío, sigue pendiente.

#### 5 · ♻️ Aluminio y plástico

1. **Material:** pastillas **Aluminio** o **Plástico**, u otro de la lista.
2. **Cantidad** en **t** o en **kg** (los kg se pasan a toneladas con 3 decimales, sin perder
   kilos: 1.234 kg → *«= 1,234 t»*). No lleva m³. El aviso de los kg con decimales y el de la
   cantidad que da 0 son los mismos de los agregados.
3. **Empresa:** **🚛 Nosotros** u otra (la compradora o la que se lo lleva).
4. **Destino** (opcional; con sus km congelados, si está en la lista), **viajes** y **observación**.
5. **💾 Anotar salida.**

**Lo que vale para las tres salidas:**

- Debajo de cada bloque, **«📋 Salidas … del …»**: las de ese día, con **✏️** para corregir
  (Escritura o Full; **Cancelar** para salir sin guardar) y **🗑️** para borrar (**solo Full**,
  con confirmación). Cada salida sale en **un solo** bloque, según su material; las anotadas en
  ✍️ Carga libre que no son acero, aluminio ni plástico salen en agregados, para que ninguna quede
  sin verse.
- **Las de ✍️ Carga libre** *(25/10/2026)* se ven con su empresa (y su camión y su placa, si los
  traen) y con su estado si no están confirmadas (*«❓ Por confirmar (no suma)»*, *«⚖️ Esperando
  pesaje»*), pero **sin ✏️**: dicen *«✍️ Anotada en Carga libre: se corrige en ✍️ Carga libre.»*
- Con **Lectura** se ven las listas del día y los pendientes de pesaje, **sin formularios**.
- **Sin las listas y la flota cargadas no se anota** (el factor, los km y las unidades saldrían
  mal): *«No se pudieron cargar las listas y la flota (factor, km y unidades): toca 🔄 Actualizar
  antes de anotar.»* Mientras tanto, las ayudas dicen *«no cargó»* en vez de un factor, unos km o
  una flota vacía que no son ciertos.
- **✏️ en otra salida pregunta** *(26/10/2026)* si en el formulario quedó algo sin guardar
  (*«Hay algo escrito sin guardar»*, con **Descartar** o **Seguir escribiendo**). ✏️ en la que ya
  se está corrigiendo no hace nada.
- **Corregir una salida de agregados conserva sus cifras** *(26/10/2026)*: si solo cambias la
  observación, el destino, el vehículo o los viajes, sus m³ y sus toneladas **se quedan como se
  guardaron**, aunque el factor del material haya cambiado después en ⚙️ Ajustes. Solo si cambias
  el **material**, la **cifra** o la **unidad** se calcula de nuevo, con el factor de hoy. La línea
  del factor lo dice: *«Factor 1,25 t por m³ (el guardado en esta salida; si cambias el material, la
  cifra o la unidad, se usa el de ahora).»*
- Corregir una salida **no la cambia de día**: si mueves la jornada de arriba mientras corriges y
  no habías cambiado nada, la corrección se cierra sola; si tenía cambios, pregunta **«Salida a
  medio editar»** con **Descartar cambios** o **Seguir editando** (si sigues, se guarda en su
  día).
- Los avisos que mandan a ⚙️ Ajustes o a 🚛 Flota (*«Los km se ponen en ⚙️ Ajustes»*, *«Las
  unidades se agregan en 🚛 Flota»*, *«Se agregan en ⚙️ Ajustes → 📚 Listas»*) agregan, a quien no
  tiene Full, *«Pídeselo a quien administra el módulo.»*: con Escritura no se entra a esas
  pantallas.
- Si la base rechaza (permiso o conexión), **lo escrito queda en el formulario** y la lista se
  actualiza por si sí entró. Mientras guarda, ✏️ y 🗑️ se apagan.

#### 6 · 🚜 Maquinaria (según inspección)

*(26/10/2026.)* Las unidades **activas** del sitio con el estado que **rige ahora**. Cada una dice
de dónde viene: **📚 catálogo** (vinculada a una máquina del sistema) o **✍️ solo del sitio** (una
propia, alquilada o externa).

> ⚠️ **Lo más importante.** Lo que marques aquí **se queda en este módulo**: no le llega a
> inspección, ni a Control de Maquinaria, ni al catálogo. **Si marcas averiada una máquina del
> catálogo y nadie le avisa a inspección, el resto del sistema (el Catálogo, el Inicio, las
> jornadas, las horas, el pago de los operadores y los reportes por inspector) la sigue contando
> —y pagando— como operativa.** Para eso está **📲 Avisar a inspección**: arma el mensaje de
> WhatsApp y lo mandas tú; el sistema no puede garantizar que inspección se entere. Y al revés: si
> la marcas disponible y inspección la tiene averiada, el operador no podrá iniciar su jornada con
> el QR hasta que inspección resuelva la avería.

**Quién manda.**

- En las máquinas **📚 del catálogo** manda **lo que registran los inspectores**, que siguen
  inspeccionando igual desde su teléfono (no ven nada nuevo). Se lee como **«según inspección»**:
  *«🔴 Averiada · según inspección, desde el 20/10 08:38 a. m. — falla hidráulica»*, *«✅ Disponible
  · según inspección · 🟢 trabajando ahora»* (o *«· trabajó hoy»*), *«✅ Disponible · según
  inspección · 🟡 parada desde hoy 07:10 a. m. — sin volqueta»*.
- **Si tú la marcas** (solo Full), **manda tu marca** —*«🔧 Averiada · la marcó el sitio hoy
  06:10 a. m.»*— **hasta el primer hecho nuevo de inspección** sobre esa máquina: una avería real
  reportada o resuelta, una jornada iniciada por una persona, o que la oficina la devuelva a
  servicio desde el Catálogo. Entonces vuelve a mandar inspección sola, y durante esa jornada la
  fila lo explica: *«↪️ Tu marca 🔧 Averiada de hoy 06:05 a. m. quedó atrás: inspección registró una
  jornada a las 07:25 a. m.»* (una parada o un cambio de turno no cuentan como hecho nuevo).
- Mientras manda tu marca, debajo sale **«🔎 Inspección: …»** para comparar, y **«⚠️ no coincide
  con inspección»** si no coinciden.
- Si la oficina tiene la máquina **en espera, retirada o transferida**, manda la oficina: va a
  **⛔ No disponibles (oficina)**, la fila lo dice (*«⏳ Esperando instrucciones — lo maneja la
  oficina (Control de Maquinaria)»*), las pastillas se apagan y una marca tuya queda *«🏭 … en
  pausa mientras la oficina la tenga así»*. Si
  esa máquina sigue trabajando en el sitio, se da de baja y se agrega como propia en 🚛 Flota.
- Las **✍️ solo del sitio** solo tienen **su estado** (el que les pongas, con su «desde»): no hay
  inspección que comparar.

**Los grupos**, con los conteos arriba (*«✅ 8 disponibles (🟡 1 parada) · 🔧 2 averiadas ·
⛔ 1 no disponible (⏳ 1 en espera)»*): **🔧 Averiadas**, **✅ Disponibles** (una **parada** —no
trabajó ese turno: sin volqueta, sin operador— cuenta como disponible, con su número a la vista),
**⛔ No disponibles (oficina)** (en espera, retiradas, transferidas) y **❔ Sin dato**. En cada grupo
van primero las que no coinciden.

- **🔎 Leyendo inspección** *(26/10/2026)*: mientras se lee por primera vez, las del catálogo salen
  en ese grupo (*«🔎 Leyendo inspección · 4»*, y en los conteos *«🔎 4 leyendo inspección»*) con sus
  pastillas apagadas unos segundos. Si inspección no responde en **15 segundos**, sale el aviso con
  **🔄 Reintentar** y ya se puede marcar («sin verificar»). Las del sitio se marcan siempre.

- **❔ Sin dato:** si no se pudo leer inspección (sin señal, o no respondió en 15 segundos), una
  máquina del catálogo sin tu marca
  sale **«❔ Sin dato»** —**nunca «Disponible»**— y una con tu marca, **«sin verificar»**. Arriba
  sale el aviso con **🔄 Reintentar**. Una máquina que ya no está en el catálogo del sistema lo dice
  (*«⚠️ Ya no está en el catálogo del sistema»*) y solo cuenta tu marca.
- Arriba se ve cuándo se leyó: *«🔎 Inspección leída a las 06:42 a. m.»*, con **↻ Actualizar**. Si
  cambia el turno (7 a. m. / 7 p. m.) con la pantalla abierta: *«↻ Cambió el turno: toca aquí para
  actualizar lo que dice inspección.»*
- **«⚠️ 2 no coinciden con inspección»** filtra a esas; **Ver todas** vuelve (y el filtro se apaga
  solo cuando no queda ninguna). **↻ Actualizar** y **🔄 Reintentar** siempre leen de nuevo; al
  volver a la pantalla, una lectura de hace menos de 10 segundos se reutiliza.

**Lo que se puede hacer** (marcar, cambiar la nota y soltar: **solo Full**, porque la base solo se
lo permite a Full):

- Tocar **✅ Disponible** o **🔧 Averiada** abre el editor. Si es la misma marca que ya manda, solo
  cambia la **nota** (*«Solo cambia la nota: la marca sigue con su misma hora.»*). Si es otra, o la
  misma después de que quedó atrás, es una **marca nueva**, que vale **desde ahora** (*«Vale desde
  ahora y hasta que inspección registre algo nuevo de esta máquina.»*). Una pastilla se ve
  encendida solo si esa marca es la que manda.
- **Marcar una «❔ Sin dato»** avisa *(26/10/2026)*: *«No se pudo leer inspección: marcas sin saber
  lo que dice. Vale desde ahora; cuando se lea, si no coincide, lo verás con ⚠️.»*
- **Si lo que marcas no coincide con inspección**, el editor lo dice antes de guardar (*«Inspección
  la tiene ✅ Operativa: esto no le llega; avísales con 📲.»*) y al guardar el aviso verde insiste
  (*«UNI-03: 🔧 Averiada · no coincide con inspección: toca 📲 Avisar a inspección.»*). La línea gris
  de arriba lo recuerda: tu marca no le llega a inspección, ni a Control de Maquinaria, ni al
  catálogo, **ni a las horas ni al pago de los operadores**.
- **📝 Agregar nota / Cambiar la nota** aparece también cuando tu marca está «sin verificar»:
  edita **solo la nota**, sin volver a marcar. Si mientras escribes la marca deja de mandar
  (inspección registró algo, o la oficina la tiene), el editor lo dice y no guarda.
- Si inspección registró algo de esa máquina **mientras tenías la pantalla abierta**, la marca **no
  se guarda**: lo dice, la pantalla se actualiza y la nota sigue escrita. También frena si el hecho
  es posterior a tu marca anterior (*«…, después de tu marca anterior: tu marca no se guardó…»*) o
  si llegó otro más después del que ya te mostró (*«…: otro hecho más, después del que ya viste;
  …»*); el mismo hecho no te vuelve a frenar. Si esa revisión no responde en 8 segundos, la marca
  se guarda igual: «Guardando…» nunca se queda colgado.
- **↩️ Que mande inspección** (pregunta antes) quita tu marca y su nota: desde ese momento manda
  inspección.
- **🧹 Quitarla** *(26/10/2026)*: si tu marca ya quedó atrás, en vez de «↩️» la fila dice *«Tu marca
  🔧 del 20/10 ya no cuenta · 🧹 Quitarla»*. Solo limpia la lista (inspección ya manda): el diálogo
  *«🧹 Quitar la marca»* lo dice, nombra el hecho y no cambia el estado.
- En una máquina que **ya no está en el catálogo**, quitar la marca avisa que quedará **«❔ Sin
  dato»** hasta que la vuelvas a marcar (inspección no la ve).
- **📲 Avisar a inspección** (en cada máquina que no coincide) y **📲 Enviar las N diferencias a
  inspección** (arriba) abren WhatsApp con el mensaje armado —*«Lo que DICE EL SITIO y no coincide
  con inspección: • UNI-03 (placa AAA-001): en el sitio 🔧 AVERIADA desde hoy 06:10 a. m. — caucho
  espichado. Inspección: ✅ Operativa.»*— y tú eliges el chat. **No escribe nada en el sistema** ni
  guarda un «avisado»: el ciclo lo cierra inspección cuando registra el hecho.
- Con una nota escrita sin guardar, abrir otra máquina o **Cancelar** pregunta (*«Hay una nota
  escrita sin guardar»*: **Descartar** o **Seguir escribiendo**).
- **Lectura y Escritura** ven todo (los grupos, el «no coincide», el «quedó atrás») con las
  pastillas apagadas (*«Solo quien tiene Full en el módulo cambia el estado (avisar a inspección sí
  puedes).»*), y **sí pueden usar 📲 Avisar**.

Es el estado **de ahora**: si miras otra jornada, la pantalla lo recuerda. Sin unidades: *«No hay
unidades activas en este sitio. Las unidades se agregan en 🚛 Flota.»* Plegado, el encabezado dice
*«✅ 8 · 🔧 2»* y, solo si hay, *«· ⛔ 1 · ❔ 1 · ⚠️ 1 · 🔎 3 sin verificar»*, en amarillo si alguna
no coincide o no se pudo comparar.

#### 7 · 🧱 Bloques (la cantera)

Para el sitio que produce bloques. El material es el **«Bloques»** de la lista de materiales (o
el que tenga **días hasta estar disponible**). Lo producido **se vende 7 días después**, o los
días que diga el material (se cambian en ⚙️ Ajustes → Materiales).

- **🧱 Producción del día:** cuántos bloques se produjeron (número entero) y una observación →
  **💾 Anotar producción**. Dice desde cuándo se venden: *«Lo producido el 24/10/2026 se vende
  desde el 31/10/2026.»*
- **📤 Ventas y salidas del día:** cuántos bloques salieron, **a quién o a dónde** (opcional) y una
  observación → **💾 Anotar venta**. Mientras revisa el inventario, el botón dice *«Revisando el
  inventario…»* y un doble toque **no anota dos veces**. Si son **más de los disponibles** ese
  día, pide confirmar (*«¿son bloques aún en curado o la fecha está mal?»*).
- Anotan Escritura y Full. Cada renglón lleva **🗑️** (solo Full, con confirmación); no tienen ✏️.
- **📦 Inventario de bloques al …:** **✅ Disponibles para la venta** (solo cuenta lo que ya
  terminó el curado) y **⏳ En curado**; *«Producidos … · vendidos …»*, las **🗓️ próximas
  liberaciones** (qué día se libera cuánto) y los **avisos** (una venta antes de terminar el
  curado, un renglón **de ese día** sin cantidad…). Se calcula con las piezas de los días anteriores
  más las del día elegido, sin bajar todo lo viejo. En un sitio que no trabaja bloques sale el
  botón **📦 Calcular el inventario**.
- Al cambiar de día, la lista dice *«Cargando…»* hasta tener lo de ese día (ya no se ven un
  instante los renglones del anterior).
- **Cada producción se libera en la fecha que se le puso al anotarla** *(25/10/2026)*, aunque
  después cambien los días del material: los días nuevos valen para lo que se anote desde
  entonces (si hay producciones con otros días, un aviso lo dice).
- El material de los bloques no se ofrece en agregados ni en aluminio y plástico, aunque no se
  llame «Bloques».

### ✍️ Carga libre (Escritura o Full; la última pestaña)

*(Hasta el 24/10/2026 se llamaba «✍️ Cargar» y era la primera pestaña. Funciona igual; solo
cambió de nombre y de lugar.)* Un **renglón por anotación**, para lo que no va en el 📅 Parte diario (por
ejemplo, las entradas camión por camión con su transportista, los movimientos internos o un
«otro»). Paso a paso:

1. **Tipo:** ⬇️ Entrada · 🔁 Interno · ⬆️ Salida · ✳️ Otro.
2. **Fecha (jornada 7am a 7am):** por defecto, la jornada en curso. Como en todo el sistema, un día
   va de las 7 de la mañana a las 7 de la mañana siguiente. Se aceptan fechas de los años **2000 a
   2100**, pero **no una jornada futura** *(26/10/2026)*: el calendario no la deja elegir, y
   guardarla da *«La jornada del … todavía no empieza: no se anota en una jornada futura (hoy es la
   del …)»*.
3. **Hora (opcional):** de **00:00 a 23:59** (por ejemplo 06:30 o 14:05). Una hora **antes de las
   7:00** es la madrugada siguiente y sigue siendo de la jornada elegida; la pantalla lo recuerda
   con 🌙.
4. **Unidad y placa:** toca una unidad de la flota del sitio (salen hasta 12 pastillas 🚛; si hay
   más, escribe el código o la placa para encontrarla) o **escríbela a mano** si no está dada de
   alta. Si la **placa** que escribes es de una unidad **activa** de la flota, el renglón **se
   vincula solo** y lo dice: *«🔗 Vinculada a …»*, con **Desvincular** al lado (guiones, espacios,
   puntos y tildes de la placa no cuentan: *«A12-BC»* es *«A12BC»*). Elegir una unidad trae también
   su capacidad. Si elegiste una unidad a mano (por ejemplo, una sin placa) o estás corrigiendo un
   renglón de una unidad dada de baja, escribir en **PLACA** no le quita la unidad ni su capacidad.
5. **Transportista, origen, destino y material:** se escriben o se eligen de las sugerencias (se ven
   hasta 5; escribe para ver otras), que cambian según el tipo:
   - **Entrada:** de un frente u obra (los del sistema y la lista de orígenes) → a un **patio**
     (los **⛰️ Patios** de ⚙️ Ajustes).
   - **Interno:** de patio → a patio.
   - **Salida:** de patio → a un destino externo.
   - **Otro:** cualquiera de los dos en cada lado.

   Lo que se elige de la lista sale siempre escrito igual en los papeles; también se puede
   escribir un nombre que no esté en ella. En el teléfono, una sugerencia se elige **con un
   toque**: deslizar la página con el dedo por encima de ella ya no la elige.
6. **Cifras** (con punto o con coma; debajo de cada campo se ve el número que se leyó):
   - **Capacidad (m³):** la de la unidad; se puede cambiar.
   - **Viajes:** **1 por defecto**. Sirve de las dos maneras: **un renglón por cada pesada**
     (viajes = 1) o **el total del día en un solo renglón** (por ejemplo, viajes = 12). No hace
     falta una pesada por renglón. Va en número entero y **solo se deja vacío si el renglón está
     «Por confirmar»**.
   - **Toneladas:** opcional.
   - **m³:** opcional. **Vacío = viajes × capacidad** (se ve como «Calculado» y en la lista como
     «(calc.)»).
7. **Estado:**
   - ✅ **Confirmado** (por defecto): suma en todo.
   - ❓ **Por confirmar:** **no suma** a viajes, toneladas ni m³; se avisa aparte. Sin número de
     viajes sale como **«(+N pendiente)»** (N = cuántos renglones); con número, como
     **«(+V por confirmar)»** (V = esos viajes). Por ejemplo: *«8 (+1 pendiente)»*.
   - ⚖️ **Esperando pesaje:** **sí cuenta sus viajes y sus m³**, pero no sus toneladas ni el
     promedio t/viaje mientras no se confirme. Si escribes toneladas con este estado, la pantalla
     lo advierte y ofrece **✅ Pasar a confirmado**.
8. **Observación** (opcional).
9. **💾 Guardar** o **➕ Guardar y otro**. *«Guardar y otro»* deja **todo puesto** (tipo, fecha,
   hora, unidad, transportista, origen, destino, material, capacidad y estado) y solo limpia viajes
   (vuelve a 1), toneladas, m³ y observación: así se carga una serie rápido.

**Debajo, «📋 Lo cargado el …»:** todo lo anotado ese día, con su total. ✏️ abre el renglón en el
formulario para corregirlo (Escritura o Full); 🗑️ lo borra (**solo Full**, pide confirmación y **no
se puede deshacer**; lo borrado queda registrado en 📜 Auditoría, sección «Centro de Operaciones»).
Mientras se está guardando, ✏️ y 🗑️ se apagan. Si 🗑️ no puede borrar (el renglón ya no existe o
falta el permiso), avisa *«No se borró: …»* y la lista se actualiza. La lista va en el orden de la
**jornada**: la madrugada (antes de las 7:00) después de las 23:00, y lo que no tiene hora al final.
*«viajes por confirmar»* solo sale en lo que está «Por confirmar». Al cambiar la fecha, la lista
dice *«Cargando…»* hasta tener ese día (ya no muestra el anterior); si falla, lo dice en la
tarjeta: *«⚠️ No se pudo cargar lo del …: … Toca 🔄 Actualizar.»*

**No se tira lo escrito sin preguntar** *(26/10/2026)*: con algo sin guardar en el formulario,
tocar ✏️ en otro renglón o **Cancelar** pregunta **«Descartar lo escrito»** (*«Lo escrito en el
formulario no se ha guardado. ¿Descartarlo?»*), con **Descartar** o **Seguir aquí**. En un renglón
nuevo, cambiar solo la fecha no cuenta como escrito.

> **Cada renglón se corrige donde nació** *(26/10/2026)*. Lo anotado en el 📅 Parte diario —las
> salidas de agregados, de acero y de aluminio y plástico, y la producción y las ventas de
> bloques— **no tiene ✏️** aquí ni en 📋 Registros: la fila dice dónde se corrige (*«🔩 Se anotó
> en 📅 Parte diario → 🔩 Acero: se corrige allá, no aquí.»*, *«🧱 Se anotó en 📅 Parte diario →
> 🧱 Bloques: se corrige allá, no aquí.»*; los bloques, allá, se borran con 🗑️ y se vuelven a
> anotar). Y al revés: lo anotado aquí se ve en el Parte diario, pero se corrige aquí. 🗑️ sigue
> disponible para Full. La producción sale *«🧱 Producción · … · 120 bloques»* y una venta de
> bloques muestra sus bloques.

> **Si se cae la conexión al guardar**, lo escrito **no se pierde**: queda como **borrador en ese
> equipo** y la pantalla lo avisa (si el equipo no deja guardarlo —ventana privada, memoria llena—
> lo dice y pide **no cerrar la pantalla**). «Lo cargado el …» se actualiza enseguida, por si el
> guardado sí entró. Al volver a ✍️ Carga libre sale *«📝 Se recuperó lo que no se pudo guardar la
> última vez. Revisa lo cargado ese día (abajo) antes de guardarlo: si aquel guardado sí entró,
> quedaría doble.»* El borrador se borra solo después de guardar bien **ese** renglón (si en medio
> corriges otro con ✏️, el borrador espera). No se envía solo: hay que tocar **Guardar** otra vez.
> (No hay importador de Excel: se carga a mano.)

### 📋 Registros

Para **buscar, filtrar, corregir y exportar** lo anotado (lo del 📅 Parte diario y lo de
✍️ Carga libre).

- **Rango:** pastillas **Hoy · Esta semana** (desde el lunes) **· Este mes**, o **Desde / Hasta**
  con el calendario. Son **fechas de jornada** (7am a 7am).
- **🔎 Buscador:** unidad, placa, transportista, origen, destino, material u observación.
- **🎛️ Filtros:** tipo (incluida **🧱 Producción**), estado, unidad, transportista, origen,
  destino y material (salen los que tienen algo en el período); **✕ Quitar los filtros** los
  limpia. El mismo nombre escrito con otras mayúsculas, tildes o espacios cuenta como uno solo.
- **Totales** de lo filtrado: 🚛 Viajes (con sus «(+N pendiente)»), ⚖️ Toneladas, 📦 m³,
  📊 t/viaje (solo **entradas confirmadas** con viajes y toneladas) y 🧾 Renglones; si hay varios
  tipos, una línea por tipo. La producción de bloques (en piezas) no suma viajes, toneladas ni m³:
  su línea dice *«🧱 Producción: 2 renglones · 120 bloques»*, y la de las salidas agrega
  *«· 40 bloques»* si hubo ventas de bloques.
- La lista va con **lo más reciente arriba**, en el orden de la **jornada** (la madrugada, antes de
  las 7:00, queda encima de las 23:00 de su fecha; lo que no tiene hora, arriba de su día), de 100
  en 100 (**«Mostrar 100 más»**). ✏️ corrige (Escritura o Full; **← Volver a los registros** para
  salir sin guardar, y si cambiaste algo pregunta antes **«Descartar lo escrito»**: **Descartar** o
  **Seguir aquí**) y 🗑️ borra (solo Full, con confirmación). Lo anotado en el 📅 Parte diario
  (salidas y bloques) no tiene ✏️: se corrige allá.
- **Mientras carga otro rango** *(26/10/2026)*, la lista dice *«Cargando…»* (o el error, con
  *«Toca 🔄 Actualizar»*), los totales salen en «—», y el 📥 Excel y 🔗 Vincular esperan
  (*«Espera a que carguen los registros del rango»*): nunca muestran ni exportan el rango anterior.
- **📥 Excel** (desde la computadora, en la versión web): lo filtrado, un renglón por fila en el
  orden de la jornada y la fila **TOTAL** al final, con una columna **«Bloques»** (después de m³,
  sin total) para las piezas. Sigue la regla del listado *(26/10/2026)*: las toneladas de lo que
  no está confirmado («esperando pesaje», «por confirmar») y los m³ de lo «por confirmar» van en
  blanco, así que **sumar la columna da el TOTAL**. Los filtros no van dentro del archivo: su nombre
  dice *(filtrado)*.
- **🔗 Vincular a unidad** (Escritura o Full): toca **☑️ Seleccionar**, marca uno o varios renglones
  (o **«Todo lo filtrado»**), toca **🔗 Vincular a unidad** y elige la unidad activa de la flota.
  **Lo escrito en cada renglón no cambia**: solo queda amarrado a esa unidad. Sirve para lo que se
  anotó a mano, con otro nombre o sin placa: así cuenta para esa unidad en el 📄 Corte por unidad.
  Antes de confirmar **avisa** cuántos de los elegidos **ya estaban vinculados a otra unidad**
  (pasarán a la elegida) y cuántos **no se ven con los filtros de ahora**. Si se vinculan muchos y
  se corta a la mitad, dice cuántos quedaron. (Un renglón suelto que lleva la placa de una unidad
  ya vinculada cuenta para ella solo; guiones, espacios y tildes de la placa no cuentan.)

### 🚛 Flota (la ven todos; la cambia solo Full)

Las **unidades** del sitio (camiones, máquinas). Hay dos maneras de agregarlas:

- **➕ Del catálogo:** buscador sobre el **catálogo completo** del sistema por código, placa,
  serial y empresa. Al elegir una máquina **se copian sus datos** (código, descripción, placa,
  serial, marca, modelo y empresa) y quedan editables; se le agregan la capacidad en m³ (mayor que
  cero), el chofer y una nota.
  Desde ahí viven **congelados** aquí: el catálogo **no se toca nunca**. Si la ficha cambió en el
  catálogo, **🔄 Actualizar desde el catálogo** muestra antes **qué cambia** y lo vuelve a copiar
  (la capacidad, el chofer y la nota no se tocan; lo ya anotado conserva su texto).
- **➕ Propia:** una unidad que **solo existe en este módulo** (una que no está en el catálogo).
  **No aparece** en Control de Maquinaria, ni a los inspectores, ni en Viajes, ni en ningún reporte
  del sistema.

Cada unidad lleva su marca **📚 Catálogo** o **✍️ Propia**. El **código** es obligatorio; dos
unidades activas del mismo sitio no pueden tener la misma placa (tampoco al **reactivar** una dada
de baja), y una máquina del catálogo no entra dos veces al mismo sitio.

- **👷 Chofer** *(24/10/2026)*: el de la unidad. **Se copia solo** en cada salida del 📅 Parte
  diario con vehículo nuestro (y ahí se puede corregir para esa salida). En la lista se ve junto a
  la capacidad y la nota.
- El **estado** (disponible / averiada) **no va aquí**: se cambia en el 📅 Parte diario →
  🚜 Maquinaria.
- Si la flota no carga: *«⚠️ No se pudo cargar la flota: … — toca Reintentar (o desliza hacia abajo
  en el teléfono)»*, con el botón **🔄 Reintentar** *(26/10/2026)*.

> **Dar de baja no es borrar.** **⏸️ Dar de baja** hace que la unidad **deje de ofrecerse al
> cargar**, pero **sus renglones se conservan** y siguen saliendo en los papeles con el texto con
> que se anotaron. Vuelve con **↩️ Reactivar**; las dadas de baja se ven con **«Ver las dadas de
> baja»**. Una unidad no se borra nunca. *(26/10/2026)* Al reactivar una **📚 del catálogo**, vuelve
> a seguir a inspección (*«… reactivada: su estado vuelve a ser el de inspección.»*: una marca de
> antes de la baja no revive); una **✍️ solo del sitio** conserva su último estado con su fecha, y se
> avisa para revisarlo (*«… reactivada · su último estado: 🔧 Averiada desde el … — cámbialo en el
> Parte diario si ya no es así.»*, que dura 8 segundos en pantalla).

### ⚙️ Ajustes (solo Full)

Si los ajustes no cargan: *«⚠️ No se pudieron cargar los ajustes: … — toca Reintentar (o desliza
hacia abajo en el teléfono)»*, con el botón **🔄 Reintentar** *(26/10/2026)*.

- **📍 Sitios:** **➕ Crear sitio** (nombre y nota), **✏️ Editar** y **⏸️ Desactivar /
  ↩️ Reactivar**. En **✏️ Editar** se cambian el nombre, la nota y el **📡 GPS del sitio** (latitud
  y longitud, por ejemplo 10,1234 y -66,5678: las dos o ninguna); sirve para sugerir los km hasta
  cada destino. *(25/10/2026)* Se pueden **pegar las dos juntas**, como las copia Google Maps
  (*«10.1234, -66.5678»*), en cualquiera de los dos campos: se reparten solas (también en el GPS de
  los destinos). Un sitio **no se borra**: desactivado deja de salir en el selector, pero su flota,
  sus listas, sus textos y sus registros siguen ahí. No puede haber dos sitios activos con el
  mismo nombre.
- **📚 Listas de apoyo**, por clase: 🚚 Transportistas, 📤 Orígenes, 📥 Destinos, 🪨 Materiales y
  **⛰️ Patios** (antes «Terrazas»: es la misma lista; ✍️ Carga libre ya dice «Patio», y solo el
  consolidado conserva «terraza a terraza»). Se agrega un nombre para **este sitio** o **🌐 para
  todos los sitios**, se edita con ✏️ y se desactiva / reactiva. Si un nombre 🌐 de todos y uno
  del sitio se llaman igual, **en ese sitio manda el del sitio** (sus km y su factor). Desactivar un nombre lo quita de las sugerencias; los
  renglones que ya lo llevan lo conservan. Las contratistas viven en esta lista, **no** en las
  Empresas del sistema. Los patios sirven de origen y de destino, y son los campos de la 🚪 Entrada
  por patio. Dos clases llevan datos propios *(24/10/2026)*:
  - **📥 Destinos → ✏️ Editar:** el **📡 GPS del destino** y los **🛣️ km por carretera desde el
    sitio**. **📏 Sugerir km en línea recta** calcula la distancia del GPS del sitio al del destino
    y la pone en el campo, avisando que es **en línea recta: por carretera es más**, así que hay
    que confirmar los km de verdad (si falta un GPS, dice cuál). Cada salida guarda los km del
    destino de ese momento. Un destino 🌐 de todos los sitios comparte sus km: si cada sitio queda a
    otra distancia, desactívalo y crea el destino en cada sitio con sus km. En la lista se ve
    *«📡 … · 🛣️ 18,5 km por carretera»* o *«🛣️ sin km»*.
  - **🪨 Materiales → ✏️ Editar:** el **⚖️ factor (t/m³)**, que convierte m³ ↔ t en las salidas de
    agregados (vacío: se usa 1,2, y la lista lo dice: *«⚖️ sin factor (en agregados se usa
    1,2)»*; el aluminio y el plástico van en t o kg y no lo necesitan), y los **⏳ días hasta estar
    disponible**, que son **solo para el material de los bloques**: el que se llama «Bloques» o,
    si ninguno se llama así, el primero que tenga días (la lista lo marca *«🧱 material de los
    bloques»*; los bloques curan 7). En los demás materiales, vacío. Un material 🌐 de todos
    comparte su factor y sus días: si un sitio necesita otros, desactívalo y créalo en cada sitio.
- **📝 Textos fijos de los papeles** (por sitio): título del consolidado, título del corte por
  unidad, presentación, consideraciones y los **logos del membrete** (por defecto, solo Golden
  Touch; valen para todos los papeles). 📄 Reportes los trae puestos; ahí se cambian para un papel en
  particular **sin tocar** estos. Si un texto no se guarda, el aviso dice cuáles sí quedaron.

### 📄 Reportes: los cuatro papeles

La pestaña abre en el **📄 Reporte completo** *(25/10/2026)*, el primero de la lista.

1. **Reporte completo** — todo el 📅 Parte diario del sitio en un período de **jornadas enteras**
   (desde–hasta, de 7am a 7am), en siete secciones: **Reporte General desglosado** (por empresa y
   por frente: viajes, toneladas y % sobre los viajes; en un rango, la suma de los días y qué
   jornadas no tienen Reporte General); **entrada por patio** contra el total del Reporte General
   de esas mismas jornadas, con la diferencia en tono neutro; **salidas de agregados** (por material
   y destino: m³, t, viajes, km y si fue vehículo propio o externo); **acero** (m³, y t o
   «pendiente de pesaje»); **aluminio y plástico**; **maquinaria** *(26/10/2026)*: el estado **al
   momento de emitir**, con la hora junto al título (*«Estado al emitir: 26/10/2026, 06:45 a. m.»*),
   y la nota de que no es el de cada jornada; tarjetas por grupo (Disponibles con sus paradas,
   Averiadas, No disponibles (oficina), Sin dato si hay, y Total); y las columnas **Estado (sitio)**
   (con «según inspección», «marcado en el sitio, dd/mm hh:mm» o, en una propia, «desde dd/mm») e
   **Inspección** (lo que dice el sistema con motivo y desde, o **«— solo del sitio»**; esta columna
   sale solo si el sitio tiene máquinas del catálogo), con un **«≠»** donde no coinciden y su
   leyenda abajo. Una marca que quedó atrás o en pausa no sale como vigente. Si al emitir no se pudo
   leer inspección, **el PDF sale igual**, con el aviso *«No se pudo leer el estado de inspección al
   emitir: se imprime lo marcado en el sitio.»* y las del catálogo sin marca en «Sin dato»; la
   pantalla también lo avisa *(26/10/2026)*: el botón dice **«🔎 Leyendo inspección…»** mientras
   lee, y si no se pudo, queda un aviso fijo debajo (*«… El papel salió con lo marcado en el sitio;
   vuelve a tocar 📄 PDF para intentarlo otra vez.»*). Con la sección 🚜 oculta, la vista previa no
   lee ni avisa nada de inspección. Sin horas trabajadas ni nombres de inspectores; y **bloques**
   (producción y ventas del período, disponibles al corte y en curado con su fecha de liberación).
   Una sección sin datos dice *«Sin registros en el período»*. Con este papel no se ven la hora de
   corte, los filtros, el buscador, el orden ni el resumen ejecutivo: se ocultan secciones y se
   eligen los logos, el título, el subtítulo y la emisión.
2. **Consolidado del sitio** — a una fecha de corte, que puede llevar **hora**: párrafo de
   presentación; tarjetas de **viajes recibidos, toneladas netas y promedio t/viaje**; **recepción
   por transportista** (viajes, % y toneladas); **movimientos internos** de terraza a terraza, en m³
   por la capacidad del camión; **salidas / despacho** (material, destino, capacidad, viajes y
   estado, incluido «esperando pesaje»); **desglose por frente u obra de origen** (viajes, % y
   toneladas), y un **resumen de salidas** en texto con el total de m³ (viajes × capacidad). Las
   **ventas de bloques** (en piezas, sin viajes) no entran aquí ni en los viajes por unidad: salen en
   el Reporte completo.
3. **Corte por unidad** — una o varias unidades, **una hoja cada una**, en un período: tipo de
   unidad, placa, período y fecha de emisión; tarjetas de **internos**, **externos** (con su
   «(+N pendiente)») y **total**; **detalle diario** (fecha, internos, una columna por destino de
   salida o una sola «Salidas», y observaciones; un día puede salir **«Por confirmar»** sin
   número); los totales con **«N días evaluados»**, y las **consideraciones** en texto libre. Los
   días sin anotación pueden salir en 0 o esconderse.
4. **Listado detallado** — los renglones con las **columnas que elijas**, agrupados **por día, por
   unidad o por tipo**. Si algún renglón trae piezas (bloques), aparece la columna **«Cantidad»**.

**🚛 Las unidades del corte** *(25/10/2026)*. Se eligen tocando sus pastillas (una hoja por cada
una), o con los atajos **Las que trabajaron (n)** —las que tienen **viajes internos o salidas** en
el período, con su hora de corte—, **Todas (n)** y **Ninguna**. Las demás (las que **solo trajeron
material** o no trabajaron) **se siguen ofreciendo**, marcadas **«(sin viajes del corte)»**: si
se eligen, salen con su nombre y en cero.

**Las opciones** (checks y pastillas):

- **Rango**, **fecha de corte con hora** (un renglón sin hora entra si su fecha está en el rango) y
  los **filtros**. *(26/10/2026)* Una hora de corte **a las 07:00 en punto cierra la jornada** del
  «hasta», igual que cualquier hora antes de las 7 y que el Reporte General: el papel dice *«corte
  el <día siguiente> a las 07:00 a. m.»*, suma la jornada **entera** (también la madrugada y lo que
  no tiene hora) y el nombre del archivo lleva ese día; la pantalla lo explica con 🕖. Con las
  07:01 o más tarde, corta ese mismo día a esa hora. Así un minuto (06:59 contra 07:00) ya no mueve
  el papel un día entero.
- **Filtro de tipo** *(25/10/2026)*: en el **consolidado**, lo que el filtro deja fuera **no
  sale** (sin rastro, como lo apagado): sin las **entradas** se van las tarjetas, la recepción por
  transportista y el desglose por frente; sin los **internos**, los movimientos internos; sin las
  **salidas**, las salidas y su resumen. Así el papel nunca dice *«Sin entradas en el período»* o
  *«0 viajes recibidos»* de un sitio que sí recibió. El nombre del archivo sí lo dice (por
  ejemplo, *«solo salidas»*). El filtro de transportista no esconde secciones.
- **¿Qué se oculta?** — cada sección y cada columna.
- **Logos** del membrete (Golden Touch por defecto). *(25/10/2026)* Son del sitio y **valen para
  todos los papeles**: lo que se guarda desde uno pasa enseguida a los demás (salvo donde ya se
  haya escrito otra cosa).
- **Textos editables:** título, subtítulo, presentación, consideraciones y **fecha de emisión**.
  Con Full, **💾 Guardar como texto fijo** guarda en los ajustes del sitio el título (y la
  presentación o las consideraciones, según el papel) y los logos; el subtítulo y la emisión no
  se guardan; el listado no tiene texto fijo, y en el Reporte completo solo se guardan los logos.
- **Resumen ejecutivo editable:** esconder una tarjeta, renombrarla, ponerle el valor y una nota a
  mano, y hasta **6 tarjetas propias**; lo que dejes vacío vuelve al cálculo automático. Al cambiar
  el rango, los filtros, el buscador o las unidades del corte, **los valores a mano y las
  tarjetas propias se limpian** (eran cifras de lo que se veía); lo escondido, los títulos y las
  notas se quedan.
- **Orden** (más viajes primero o A→Z) *(25/10/2026)*: sale **solo donde actúa**: en el
  consolidado y en el listado agrupado por unidad. En el corte las hojas van en el orden en que se
  eligieron, y en el listado por día o por tipo, en el orden de la jornada.
- **Agrupación** del listado (por día, por unidad o por tipo).

> **El corte de varias unidades** *(25/10/2026)*. Cada hoja, desde la segunda, abre con el **título
> del papel** y **la misma fecha de emisión** del membrete (sin repetir el logo). En el resumen, con
> varias unidades **no se ofrece el valor a mano** (saldría igual en todas las hojas): los
> títulos, las notas y las tarjetas propias sí van en cada hoja. Las tarjetas que se ven en la
> pantalla son las de la primera hoja.

> **Las opciones no se anuncian en el papel.** Lo que ocultas **no deja rastro** (ni el título de
> la sección), y los filtros y opciones **no se imprimen**: van al **nombre del archivo** (y a un
> aviso en la pantalla, antes del PDF). La participación % va con un decimal y la fila de totales
> dice 100 %. Un período sin nada sale con ceros y la leyenda **«Sin registros en el período»**.

> **Qué recuerda el equipo** *(25/10/2026)*. Las opciones de cada papel (lo oculto, el orden, la
> agrupación, los días sin anotación y las columnas por destino) se recuerdan **en ese equipo**.
> Del resumen ejecutivo solo se recuerda **lo escondido y los títulos**, y solo en el **mismo
> sitio**; **las notas ya no se recuerdan** (hablaban de las cifras de otro período), ni los
> valores a mano, ni las tarjetas propias. Los textos fijos y los logos vienen de ⚙️ Ajustes.

> **Las cuentas son las mismas en todos lados.** 📋 Registros, el Excel y los papeles usan la
> misma regla para viajes, m³, pendientes y a qué unidad pertenece cada renglón: no pueden
> contradecirse. Una unidad dada de baja o un renglón sin unidad vinculada **siguen saliendo** con
> su texto.

**Lo que viene después:** los pagos del sitio, los materiales con su costo y el enlace con el
💰 Reporte consolidado de pagos son fases posteriores, que se construyen y publican por separado
cuando se decidan. Hoy el módulo no paga ni calcula costos.

---

## 5. Cosas que sirven en TODAS las secciones

> **👑 Un ADMINISTRADOR tiene acceso a todo (27/09/2026).** Es la regla de la casa y se
> reforzó en todo el sistema: el respaldo de la base, el panel de activar/desactivar máquinas
> por supervisor, el registro de Cocina (entra verificado con su nombre, sin carnet de
> cocina), el botón «Iniciar jornada» del Catálogo, la casilla «Autorizado bajo orden del
> Gerente General» (para el admin es opcional; para la almacenista sigue siendo obligatoria),
> editar cualquier viaje en Viajes de Camiones, ver TODAS las máquinas en Coordinador de
> Operadores aunque tenga un alcance configurado, y leer las tablas de respaldo y el contador
> de folios en la base. Además: si al entrar falla la carga del perfil, el sistema **reintenta
> 3 veces** en vez de dejarte como usuario sin permisos en silencio; y **asignarle un rol
> personalizado a un admin ahora ADVIERTE** que eso lo degrada (antes lo hacía sin avisar).

- **🔎 Buscar:** escribe parte del nombre, serial o empresa.
- **🏢 Filtrar por empresa:** toca el selector de empresa para ver solo esa.
- **📅 Rango de fechas:** en los reportes, elige "desde" y "hasta".
- **Guardar:** el botón **verde** o **azul** confirma. El **rojo** detiene o cancela.
- **Volver:** la flecha **←** de arriba.
- **🔢 Números:** los campos de **cédula, dinero, horas, litros y kilómetros** solo aceptan
  **números** (no dejan escribir letras).
- **🖨️ Imprimir:** los reportes se abren en una **ventana con vista previa** y los botones
  **Imprimir** y **Cancelar**.
- **🔄 Actualizaciones:** cuando se publica una versión nueva del sistema, aparece abajo una
  **barra azul** que dice *"Sistema en proceso de actualización"*. Toca el botón **ACTUALIZAR**
  y la página se refresca con la versión nueva. Ya no hace falta refrescar a mano.
- **🕒 La "fecha de hoy" siempre es la de Caracas:** en TODAS las pantallas (móvil y web), cuando
  el sistema calcula "la fecha/hora de hoy" (por ejemplo, la fecha por defecto de un nuevo período
  de nómina, un abono, un filtro de fecha o un envío a reparación), usa el **horario de Caracas
  (America/Caracas)**, **no** el reloj/zona horaria del dispositivo del usuario. Es una garantía
  del sistema: no cambia según la configuración del teléfono o el navegador de quien lo usa.
- **✅ Avisos de éxito/error:** ahora aparecen como un **mensaje flotante** (verde = éxito,
  rojo = error) en la parte de la pantalla, en vez del cuadro de diálogo de antes, que en la
  versión web **no se veía**. Ya funciona igual en el teléfono y en la computadora.
- **🔽 Deslizar hacia abajo para refrescar:** en varias pantallas de lista (Supervisor,
  Supervisión, Inventario, Compras, fichas/QR, entre otras) puedes **deslizar hacia abajo**
  para recargar la información sin salir ni volver a entrar.

---

## 6. Preguntas frecuentes

**No veo una sección.**
Tu usuario no tiene permiso para esa parte. Pídeselo al administrador.

**Me equivoqué al anotar las horas.**
Vuelve a tocar la opción correcta (—, Medio o Completo). Se corrige y se guarda solo.

**¿El nivel del tanque se escribe a mano?**
No. Se calcula solo con los ingresos, consumos y traslados.

**Cerré el control sin querer.**
No pasa nada: lo cerrado queda guardado en el **Histórico**. Puedes seguir anotando la
semana siguiente.

**Se ve distinto en el teléfono y en la computadora.**
Es normal: se acomoda a la pantalla. Funciona igual en ambos.

---

## 7. Recomendaciones para el día a día

1. Anota el trabajo de las máquinas **el mismo día**; así nada se olvida.
2. Revisa que cada turno tenga su **operador**.
3. Antes de **cerrar el control**, revisa el reporte para confirmar las horas.
4. Sube la **foto** y la **ubicación** de las máquinas nuevas.
5. Cuando llegue una máquina, recíbela desde **En espera** con su **fecha de entrada**.

---

> Este manual es general y se irá ampliando con las secciones nuevas (empleados y fichas,
> nómina, compras, inventario y ganancias) a medida que estén listas.

### 4.27-bis. 📇 Contactos (compras, ventas) (23/09/2026)

**Una sola lista de a quién se le vende y a quién se le compra.** Se llega por
**Más → 📇 Contactos**. Antes eran dos listas sueltas que no se hablaban: los **clientes**
vivían en Ventas y los **proveedores** en Compras, así que la misma empresa estaba dos veces,
escrita de dos maneras, y su cuenta salía partida en dos.
*(Requiere correr `supabase/contactos.sql`.)*

> **Los 55 proveedores que ya tenía Compras están aquí**, con su rubro y su RIF. No se copiaron
> ni se duplicaron: quedaron **espejados**. Se edite donde se edite —en 📇 Contactos o en la
> pestaña Proveedores de 🛒 Compras— el nombre y el RIF terminan **iguales en los dos sitios**.
> Compras, Cuentas y Mangueras siguen funcionando exactamente igual.

**Cliente y proveedor son dos marcas, no dos listas.** Un contacto puede ser **👤 Cliente**,
**🏭 Proveedor** o **las dos cosas** — a mucha gente se le vende y se le compra. Marcarlo como
proveedor es lo que hace que salga para elegirlo en Compras.

**Los datos.** Si es **persona** (V, E o P): **nombre** y **apellido**. Si es **empresa**
(J o G): **razón social**. En los dos casos, su **cédula o RIF**, y opcionalmente teléfono,
correo, dirección y **rubro** (ferretería, repuestos, aceites… es como Compras los filtra).

> **⭐ Una cédula o un RIF no entra dos veces.** El sistema **avisa antes de guardar** y **dice a
> nombre de quién** ya está, y la base lo impide además por su cuenta. **"J-50.129.99-35" y
> "J501299935" son el mismo RIF**: se comparan solo los dígitos, así que no se cuelan duplicados
> por escribirlo distinto.

> **El documento se puede dejar en blanco.** Hay proveedores reales que hoy no lo tienen cargado;
> si fuera obligatorio, se quedaban fuera del catálogo **y con ellos sus compras**. Entran sin él
> y salen **avisados en amarillo**, con su propia pastilla **"⚠️ Sin cédula/RIF"**, para
> completarlos cuando se tenga a mano. **Escribirlo a medias sí se rechaza**: "no lo tengo" y "lo
> escribí mal" no son lo mismo.

> **⚠️ Ojo con tres proveedores.** **DPE Grupo Digital Print**, **Ferretería Albamar** y
> **Ferretería El Puerto Marítimo** venían los tres con el **mismo RIF J-501299935**. Tres
> empresas distintas no pueden compartir RIF: alguno está mal copiado. El sistema **no eligió por
> nadie**: el primero se quedó con el RIF y los otros dos entraron **sin documento**, para que una
> persona lo corrija. Salen en la pastilla "⚠️ Sin cédula/RIF" junto con los cinco que nunca lo
> tuvieron (AVZ-Import 2024, Defcom Venezuela, Distribuidora DUV Ultra Video, Distribuidora HID
> Venezuela y Tornillería Global).

> **Deshabilitar, no borrar.** Con **🚫** el contacto deja de salir para elegirlo (y, si es
> proveedor, también deja de salir en Compras), pero **no se borra**: sus ventas, compras y
> cuentas siguen con su nombre. Con **↩️** vuelve. Borrarlo se llevaría por delante el nombre
> impreso en papeles ya emitidos.

**Desde una venta también se agrega.** En **💰 Ventas → ＋ Nueva venta**, el buscador de cliente
trae **"＋ Agregar persona o proveedor"**: se registra ahí mismo, **sin abandonar la venta**, y
queda elegido de una. Es el **mismo formulario** del módulo, así que el contacto queda escrito
igual sin importar por dónde se creó. Lo que escribiste en el buscador se aprovecha: si buscaste
"PEDRO", el nombre ya viene puesto.

#### 🚜 Máquinas de un contacto (23/09/2026)

Cada contacto tiene **su propia lista de máquinas**, y se llega por el botón **🚜** de su
tarjeta en 📇 Contactos (el número al lado dice cuántas tiene).
*(Requiere correr `supabase/contacto_maquinas.sql`.)*

**Si el contacto es una empresa ya registrada**, el desplegable le **propone las máquinas de esa
empresa** sacadas del catálogo de equipos: se tocan y quedan copiadas a su lista. Para que eso
funcione hay que **enlazarlo** con la empresa, en el formulario del contacto — *"¿Es una empresa ya
registrada?"*. Es opcional: sin enlazar, las máquinas se cargan a mano.

**El buscador busca por todo:** código, descripción, tipo, marca, modelo, serial, placa,
identificador, referencia, **encargado**, zona, sector y ubicación. Si escribes el nombre de un
**encargado**, salen sus máquinas *aunque no sepas de qué empresa son* — y arriba hay pastillas con
los encargados que existen, para no tener que acordarse del nombre exacto. De cada máquina,
**"› Ver todos los datos"** muestra todo lo que tiene cargado.

**Una máquina que no existe también se carga:** **"➕ Registrar una máquina que no está"**. Basta con
**una** cosa que la identifique —el código, la descripción, el serial o la placa—; lo demás es
opcional. Se pide poco a propósito: una pantalla que exige diez campos termina con diez campos
llenos de "X", y una "X" no se nota mientras que un vacío sí.

> **⭐ Es una lista APARTE y no toca el catálogo de equipos.** Registrar o copiar una máquina aquí
> **no crea ni modifica nada** en 🚜 Catálogo de equipos: sus jornadas, sus horómetros y sus
> inspecciones siguen exactamente igual. Lo que se elige del catálogo se **copia**, y desde ese
> momento la copia tiene vida propia.

> **Por qué se copia en vez de apuntar.** Una máquina que hoy es de una empresa mañana se le
> alquila a otra, se retira, o le cambian el encargado. Si la venta apuntara a la ficha viva, **un
> papel firmado el mes pasado cambiaría de contenido** solo porque alguien corrigió el catálogo. La
> copia congela lo que se acordó, igual que la venta congela el nombre y el RIF del cliente. Si
> borran la máquina del catálogo de equipos, la copia **se queda completa**.

**En las ventas.** Al agregar un renglón de **🧰 Servicio** aparece **"🚜 ¿A cuál máquina?"**
(primero hay que elegir el cliente: las máquinas son suyas). La máquina elegida **sale impresa** en
la factura o la nota de entrega, con su serial y su placa. Es opcional, pero conviene: un servicio
de maquinaria que no dice a cuál máquina fue es lo que después no se puede cobrar ni reclamar.

#### 🧰 En una venta: el cliente o proveedor y su máquina (23/09/2026)

Pedido textual: *"en servicios en ventas, que se pueda escoger el cliente o proveedor, y que se
coloque la maquina, si es una empresa interna se muestra la lista, si es externa se agrega la
maquina sin que afecte el catalogo"*.

**1. A quién se le factura: cliente O proveedor.** El selector de la venta trae las **pastillas
📇 Todos / 👤 Clientes / 🏭 Proveedores** con su cuenta al lado, y el buscador trabaja **dentro**
de la pastilla elegida. Es **una sola lista**, no dos: a mucha gente se le vende *y* se le compra,
y tenerla dos veces es tener su cuenta partida en dos. Debajo del nombre se lee qué es
(*👤 Cliente · 🏭 Proveedor*) y un **🏢** marca a los que son una **empresa interna**.

**🏢 Empresas del catálogo, con su encargado.** La cuarta pastilla del selector no filtra la lista
de contactos: muestra **las empresas que ya se tienen en catálogo** —las mismas con las que trabaja
maquinaria— **con su encargado**, su RIF y cuántas máquinas tiene cada una. Se busca **por nombre,
por RIF y por encargado**, que es como uno se acuerda de una empresa cuando no recuerda la razón
social exacta. Las que ya están registradas como contacto llevan un **✅**.

Al tocar una, el sistema **resuelve a qué contacto corresponde** y la deja elegida:

1. Si ya hay un contacto enlazado a esa empresa, **lo usa**.
2. Si hay uno con el **mismo RIF**, es el mismo: solo le faltaba el enlace, y se lo pone.
3. Si hay uno con el **mismo nombre**, igual.
4. Si no hay ninguno, **lo crea** como cliente, con la razón social y el RIF de la empresa, ya
   enlazado — así sus máquinas salen de una en el renglón de servicio.

> **⚠️ Por qué no crea uno cada vez.** Dos fichas de la misma empresa es **su cuenta por cobrar
> partida en dos**: la mitad de lo que debe en una y la otra mitad en la otra. Por eso busca antes
> de crear, y por eso el RIF repetido nunca entra dos veces.

Si el contacto que le corresponde está **deshabilitado**, no lo resucita solo: avisa para que lo
habilites en 📇 Contactos. Elegir una empresa **no escribe nada en el catálogo de empresas**.

**2. La máquina, desde el propio renglón de servicio.** En **"🚜 ¿A cuál máquina?"**, arriba del
buscador, está ahora la pregunta **"🏢 ¿Es una empresa interna?"**:

- **Si es interna** (COSTA BRAVA, ALBAMAR…), se **enlaza ahí mismo** desde una lista buscable —por
  **nombre o RIF**— que dice **cuántas máquinas tiene cada empresa** y pone arriba las que tienen.
  Al enlazarla, el desplegable **se llena con sus máquinas** del catálogo de equipos y se copian de
  un toque.
- **Si es de afuera**, no se enlaza nada: se usa **"➕ Registrar una máquina que no está"** y la
  máquina queda **solo en la lista de ese contacto**.

> **⚠️ Esto es lo que antes obligaba a abandonar la venta.** El enlace con la empresa solo se podía
> hacer en la ficha completa del contacto, así que si faltaba, el desplegable salía vacío y había
> que salirse de la venta a medias —perdiendo lo tecleado— para poder volver a empezarla.

> **⭐ Enlazar NO toca el catálogo de equipos.** Se escribe en la ficha del contacto, no en
> 🚜 Catálogo de equipos: decir de qué empresa es alguien no le quita ni le pone una máquina a
> nadie. Las **retiradas** no se proponen y las empresas **ocultas** no se ofrecen para enlazar.

La empresa también se enlaza (o se desenlaza) desde el botón **🚜** del módulo 📇 Contactos: es el
mismo selector.

### 4.28. Ventas (material, servicios, factura y nota de entrega)

Módulo para **vender**: material que sale del inventario y servicios. Se llega por
**Más → 💰 Ventas** y tiene cuatro pestañas: **💰 Ventas**, **📊 Historial**,
**👥 Clientes** y **🧰 Ventas de servicio**. *(Requiere correr `supabase/ventas.sql`.)*

**Registrar una venta:**
1. En **💰 Ventas** toca **"＋ Nueva venta"** y elige el **cliente** (buscador por nombre,
   cédula, RIF, teléfono, correo o dirección).
2. Marca con un check qué documento se emite: **🧾 Factura** o **📄 Nota de entrega**. Las
   **dos llevan precio**; la nota de entrega no es documento fiscal. Cada una lleva su
   **correlativo propio** (FAC-0001 / NE-0001).
3. Agrega renglones: **"＋ 📦 Material"** trae el producto del **inventario** con su
   **precio referencial** (el costo promedio) ya cargado —y **se puede cambiar**— y te
   muestra la existencia disponible. **"＋ 🧰 Servicio"** lo trae del catálogo.
4. Marca o desmarca **"Cobrar IVA (16%)"**: el IVA es **opcional en cada venta**. Apagado,
   el precio es el total.
5. Elige la condición: **🟢 Contado** (con su método de pago) o **🟠 Crédito**.
6. Toca **"Registrar venta"**: el material se **descuenta del inventario** y el sistema
   ofrece **imprimir** el documento.

> **💵 Métodos de pago:** Bolívares (efectivo), Transferencia, Pago móvil, Zelle, USDT y
> Dólares (efectivo). Los montos van en **$** y siempre se ve el **equivalente en Bs** con
> la **tasa del BCV** del día (la misma del inventario). Con *Bolívares* o *Pago móvil* se
> ve directo cuánto cobrar en Bs. La tasa usada **queda guardada en la venta**: si mañana
> cambia el dólar, el papel ya impreso **no** cambia de monto.

> **🟠 Ventas a crédito:** generan **solas** una **cuenta por cobrar** a ese cliente en el
> módulo de **Cuentas** (con su concepto, el número del documento y el monto), donde se le
> registran los abonos como a cualquier otra. Si luego editas la venta, la cuenta se ajusta
> sola; si la pasas a contado, la cuenta queda **anulada** (no se borra: se conserva por
> auditoría).

> **✏️ Editar ventas, selección múltiple, búsqueda/filtros y reflejo vivo desde Por cobrar (01/12/2026):**
> - **Editar venta (`✏️ Editar`):** disponible en **💰 Ventas** y en **🧰 Ventas de servicio** al desplegar una venta. Permite corregir cliente, tipo de documento, fecha, renglones, cantidades, precios, IVA, condición (contado/crédito), método de pago y nota conservando su correlativo `VTA-####`, ajustando inventario y actualizando su cuenta en **Por cobrar**.
> - **Enviar a Por cobrar (individual o varias a la vez):** marca una o varias ventas con su casilla `☑️` (o usa **«☑️ Seleccionar visibles»**) y toca **«📤 Enviar a Por cobrar»**. Si seleccionas ventas de contado, el sistema pregunta antes de cambiarlas a crédito y crearles su cuenta por cobrar; también puedes descargar el **«📄 PDF seleccionadas»**.
> - **Reflejo automático Por cobrar → Ventas:** cada abono parcial, cobro completo (**Marcar pagada**), ajuste de monto/vencimiento o anulación registrado en **Compras → Cuentas → Por cobrar** actualiza al instante el estado y saldo pendiente visible en **Ventas** (`🟠 Pendiente`, `🟡 Abonada · Resta`, `✅ Cobrada`).
> - **Buscador y filtros en la pestaña Ventas:** barra de búsqueda instantánea (cliente, documento, código, artículo, servicio, máquina, placa, método) + pastillas rápidas por estado de cobranza + botón **«⚙️ Filtros»** (rango de fechas, tipo de documento, método de pago y cliente).

> **👥 Clientes — una cédula o RIF no entra dos veces.** Cada cliente se guarda con su
> **letra** (V, E, J, G o P) y sus números. El sistema **avisa antes de guardar** si ese
> documento ya existe y **dice a nombre de quién**, y la base lo impide además por su
> cuenta. **"V-12.345.678", "V12345678" y "v 12345678" son la misma persona**: se comparan
> solo los dígitos, así que no se cuelan duplicados por escribirlo distinto. Se puede marcar
> **"🏭 También es proveedor"**. El buscador busca por **todas** las características.

> **🧰 Servicios — se llenan solos.** La primera vez que vendes un servicio que no está, lo
> escribes en el selector y tocas **"＋ Crear"**: queda guardado con su precio referencial y
> la próxima vez lo eliges de la **lista buscable** (por nombre, descripción o precio).
> También se administran desde la pestaña **🧰 Servicios**. El precio del catálogo es
> **solo la referencia**: en cada venta se puede cambiar.

> **📊 Historial.** Todas las ventas, filtrables por **rango de fechas** y por **todas las
> características**: texto libre (cliente, documento, renglón vendido, método…), tipo de
> documento, condición (contado/crédito), método de pago y cliente. Arriba los **totales**
> (ventas, total, contado y crédito) y abajo el detalle **agrupado por cliente**, con lo que
> se le ha vendido a cada quien y cuánto de eso es a crédito. Todo se descarga en **PDF**.

> **🖨️ El documento.** Factura y nota de entrega salen con el logo, un **sello grande** que
> dice cuál de las dos es (para no confundirlas de un vistazo), el número, los datos del
> cliente, la tabla de renglones con cantidad/unidad/precio/total, el subtotal, el IVA (si
> lleva), el **TOTAL en $** y su **equivalente en Bs** con la tasa usada, la condición de
> pago y **dos firmas** (entregado por / recibido conforme). Se reimprime cuando quieras
> desde la lista de ventas.

---

#### 🧰 Ventas de servicio (24/09/2026)

Pedido textual: *"vuelve esto como ventas, pero sera ventas de servicios, con todo el formato pero
servicio, atado a una maquina, con su historico, con todo"* y *"cada servicio nuevo se volvera una
lista desplegable buscable"*.

La pestaña **🧰 Ventas de servicio** dejó de ser un simple catálogo: **es una venta completa**, con
todo el formato de 💰 Ventas —a quién se le factura, 🧾 factura o 📄 nota de entrega con su
correlativo, renglones con cantidad y precio editable, IVA opcional, contado con su método o
crédito que genera sola su cuenta por cobrar, el equivalente en Bs congelado a la tasa del día y el
papel imprimible— **pero solo de servicios, y cada renglón va atado a una máquina**.

**＋ Nueva venta de servicio:**

1. **Cliente o proveedor** — el mismo selector de 💰 Ventas, con sus pastillas y las 🏢 empresas
   del catálogo.
2. **＋ 🧰 Agregar servicio** — abre la **lista desplegable buscable** de servicios (busca por
   nombre, descripción y precio). ¿No está? Se escribe una vez abajo, **queda en el catálogo** y
   desde ese momento aparece en esa misma lista para elegirlo siempre.
3. **🚜 ¿A cuál máquina?** — **obligatorio**. Salen las del cliente: las suyas ya guardadas, las
   del catálogo de equipos de su empresa interna para copiarlas, o una que no existe.
4. Cantidad, precio, IVA, condición, método y nota. Se registra y se imprime.

> **⚠️ Por qué la máquina es obligatoria acá.** Un renglón sin máquina **no aparece en el histórico
> de ninguna**, y un servicio de maquinaria que no dice a cuál máquina fue es lo que después no se
> puede cobrar ni reclamar. Un servicio que de verdad no va contra una máquina se factura en
> 💰 Ventas, que no la exige.

**El histórico.** Arriba van el buscador —*servicio, máquina, serial, placa, cliente, documento*— y
el rango de fechas, y debajo las tarjetas con **ventas, servicios, máquinas, facturado y a
crédito**. Cuatro vistas:

- **📋 Ventas** — cada venta de servicio, con sus renglones y sus máquinas, imprimible y borrable.
- **🚜 Por máquina** — cuánto se le ha facturado a **cada máquina**, en cuántas ventas y cuándo fue
  el último servicio. **Al tocar una, se ve solo lo suyo.**
- **🧰 Por servicio** — qué tipo de servicio deja más, y el detalle renglón por renglón.
- **⚙️ Tipos de servicio** — el catálogo de siempre (el de *"NUEVO SERVICIO"*), buscable, para
  editar o borrar los tipos.

> **⭐ Se guarda en la MISMA tabla de ventas.** No hay una contabilidad aparte: una segunda tabla
> sería **un segundo correlativo** (dos FAC-0001 el mismo mes), una segunda cuenta por cobrar del
> mismo cliente y dos totales que nunca cuadran. Lo que cambia es la pantalla, no la plata.

> ⚠️ Una venta MIXTA no sale acá. Si lleva material *y* servicio, su plata ya se cuenta en
> 💰 Ventas; contarla otra vez sería facturado inflado en un tablero y no en el otro. Se mira
> completa en 💰 Ventas.

---

#### 💼 Presupuestos de maquinaria y cotizaciones de alquiler (22/10/2026)

Integrado como una nueva pestaña en el módulo de **Ventas** para gestionar ofertas y cotizaciones formales emitidas a clientes desde cualquiera de las empresas del grupo (GOLDEN TOUCH, JHENZAEN, etc.):

- **Encabezado y membrete oficial:** Permite elegir qué empresa del grupo emite la oferta, con su logo, RIF y correlativo automático (`PRES-0001`, `PRES-0002`...).
- **Datos del cliente y obra:** Selector vinculado a la libreta de Contactos con autocompletado de RIF/C.I., persona de contacto, teléfono, correo y nombre de la obra o proyecto.
- **Renglones de maquinaria y modalidades flexibles:** Permite agregar múltiples equipos (seleccionándolos directamente del catálogo con sugerencia de su tarifa horaria o por descripción libre). Cada equipo puede cotizarse bajo cualquiera de las modalidades y cambiarse en cualquier momento:
  - *Por Hora (h)*
  - *Por Día / Turno (8 horas)*
  - *Por Semana*
  - *Por Mes (tarifa mensual con base de horas garantizadas)*
  - *Flete / Movilización en Lowboy*
  - *Horas Standby / Espera en sitio*
  - *Por Viaje / Acarreo*
  - *Servicio puntual o personalizado*
- **Cálculo financiero y moneda:** Totales en dólares ($ USD) con IVA opcional del 16% y su contravalor en Bolívares (Bs.) calculado a la tasa oficial del día del BCV.
- **Cláusulas comerciales de alquiler:** Formulario rápido con opciones para detallar:
  - *Suministro de combustible:* Por cuenta del cliente en obra o incluido en tarifa.
  - *Operador:* Operador certificado incluido o equipo en seco.
  - *Mínimo garantizado:* Horas mínimas diarias o mensuales.
  - *Flete:* Movilización por cuenta del cliente o incluida.
  - *Mantenimiento y repuestos:* Preventivo a cargo del arrendador; correctivo por mal uso por el cliente.
  - *Forma de pago y vigencia:* Anticipo, valuaciones periódicas y días de vigencia de la oferta.
- **Ciclo de vida y estados:**
  - *Borrador / Emitido:* Oferta enviada a la espera de respuesta del cliente.
  - *Aceptado:* El cliente aprobó la oferta.
  - *Rechazado / Vencido:* Seguimiento y archivo histórico comercial.
- **Documento imprimible (PDF):** Genera una cotización ejecutiva de alta calidad con membrete, tabla de renglones, resumen económico, términos y condiciones del alquiler y líneas de firma y sello de ambas partes.

### 4.29. Caja (el dinero del día: entradas, egresos y arqueo)

Controla el efectivo y los cobros del día. Se llega por **Más → 💵 Caja** y tiene cuatro
pestañas: **💵 Caja**, **📜 Movimientos**, **📁 Cierres** y **🏷️ Categorías**.
*(Requiere correr `supabase/caja.sql`, y antes `supabase/ventas.sql`.)*

> **⭐ TODO LO QUE ENTRA ES POR VENTAS.** En esta pantalla **no hay botón para agregar un
> ingreso**, y no es un olvido. El dinero entra **solo de dos maneras**:
>
> 1. **Venta de contado** → entra **completa el día de la venta**, por su método de pago,
>    apenas la guardas en 💰 Ventas.
> 2. **Venta a crédito** → **NO entra al vender.** Entra el día que registras el **abono**
>    en el módulo de **Cuentas**, y **solo por lo que se abonó**.
>
> Así la caja muestra **plata real**: si el cliente no paga, la caja no dice que sí. Nadie
> puede teclear un ingreso — lo impide la propia base de datos.

**🔓 Abrir la caja.** Se abre con el **fondo**: el efectivo con el que arranca la gaveta, uno
en dólares y otro en bolívares. Solo efectivo, porque una transferencia no se «abre con
saldo», se cuadra contra el banco. Hay **una sola caja abierta a la vez** en todo el sistema.
Mientras está abierta ves el saldo, el detalle por método de pago y la lista de movimientos.

**➖ Registrar egreso.** Es **lo único que se carga a mano**:

| Campo | Qué es |
|---|---|
| ¿En qué se gastó? | El concepto |
| Categoría | Compra menor, combustible, viático, transporte, repuesto, pago a proveedor, retiro a bóveda/banco, otro… (y las que agregues en 🏷️ Categorías) |
| ¿Con qué se pagó? | Uno de los seis métodos |
| Monto | En dólares; debajo se ve el equivalente en Bs a la tasa BCV |
| Fecha y nota | La nota es opcional (Nº de factura, a quién se le pagó…) |

Un egreso se puede borrar con 🗑. Una entrada no, porque no la pusiste tú.

**🔒 Cerrar caja (arqueo).** Cuentas lo que hay y lo escribes al lado de cada método. El
sistema te dice al instante **«✓ Cuadra»**, **«Sobra X»** o **«Falta X»**. Al cerrar se emite
el **ACTA DE CIERRE** en PDF y la caja queda guardada en **📁 Cierres** para reimprimirla.

> **⚠️ Lo que dejes VACÍO sale como «sin contar», NO como faltante.** Son cosas distintas: no
> contar el Zelle no significa que falte todo el Zelle del día. Contar **cero** sí es contar,
> y ahí sí se reporta el faltante.

> **💱 Cada método se cuadra en su propia moneda**, y esto importa al contar:
>
> | Se cuenta en **dólares** | Se cuadra en **bolívares** (contra el banco) |
> |---|---|
> | Efectivo en $ · Zelle · USDT | Bolívares · Pago móvil · Transferencia |
>
> Si se convirtiera todo a dólares, una diferencia de dos bolívares aparecería como un
> faltante de centavos imposible de rastrear.

**📜 Movimientos.** El historial completo, filtrable por **rango de fechas** y por todo lo
demás: texto libre (concepto, cliente, categoría, método, fecha), entradas o salidas, de
ventas o de cobros, y por método de pago. Arriba salen el saldo del filtro, el neto por
método y los egresos por categoría.

> **🗓️ ¿Y si se vende con la caja cerrada?** Esa venta **no se pierde ni se rechaza**: el
> movimiento queda suelto y lo **absorbe la próxima apertura** de caja, así que sale en ese
> arqueo. En la pantalla de caja cerrada se avisa cuántos hay y cuánto suman.

> **🔐 Permisos.** El módulo **nace cerrado** (maneja dinero). Un admin tiene que darlo desde
> **Usuarios → permisos por módulo → «Caja»**. Con **lectura** se ve todo pero no se abre, ni
> se cierra, ni se cargan egresos.

#### 💵 Cuánto dinero hay y las entradas por ventas (24/09/2026)

Pedido textual: *"la parte de caja, se veran las entradas de dinero que vengan de las ventas, hazlo
asi. Y que se refleje con tarjetas cuanto dinero hay"*.

**Cuatro tarjetas con cuánto dinero hay**, cada una en **su propia moneda**:

| Tarjeta | Qué junta | Se cuenta en |
|---|---|---|
| 💵 **Efectivo en $** | dólares en efectivo | $ |
| 💶 **Efectivo en Bs** | bolívares en efectivo | Bs |
| 🏦 **Banco (Bs)** | transferencia + pago móvil | Bs |
| 💳 **Digital ($)** | Zelle + USDT | $ |

Cada una muestra **cuánto hay ahora** (fondo de apertura + lo que entró − lo que salió) y, debajo,
el desglose. Una tarjeta en cero **igual se muestra**: que no haya efectivo es información, no un
hueco en la pantalla.

Abajo, **EN TOTAL HAY** suma los dólares por un lado y los bolívares por el otro, y agrega el
equivalente **a la tasa de hoy** — rotulado como referencia.

> **⚠️ Por qué no es un solo número.** La plata está en cuatro sitios distintos y cada uno se busca
> en un lugar distinto cuando falta. Un total único escondería que hay **$300 en Zelle y cero en la
> gaveta**, que es justo lo que hay que saber antes de pagar algo en efectivo. Y si **no hay tasa
> BCV** del día, los bolívares **no se convierten**: se informan aparte, para no inventar un número.

**💰 Entradas por ventas.** Arriba de la lista sale cuánto entró, separado en **ventas de contado**
y **cobros de crédito**, con su total en $ y en Bs, y debajo **cuánto entró por cada método de
pago** (en la moneda de ese método). Si todavía no ha entrado nada, lo dice y explica de dónde va a
entrar.

**Pastillas sobre los movimientos:** *Todo · 💰 Ventas · 🧾 Cobros · ➖ Egresos*, con su cuenta al
lado, para ver **solo las entradas que vienen de ventas** cuando haga falta.

En **📜 Movimientos** el mismo desglose aparece para el rango de fechas filtrado: dice si el
período se hizo **vendiendo** o **cobrando lo viejo**.

> **Sigue sin haber botón para agregar un ingreso.** Estas pantallas solo **muestran**: el dinero
> lo meten las ventas y los cobros, como siempre.

---

### 💼 Presupuestos de Alquiler de Maquinaria (22/10/2026)

Módulo ubicado en **Ventas → Presupuestos de maquinaria**.

#### 🔍 Buscador de Empresa Emisora
En la sección **1. Empresa Emisora y Correlativo**, encima de las pastillas de empresas (CARBOZULIA, GOLDEN TOUCH, etc.), se dispone de una barra de búsqueda en tiempo real:
- Escribe cualquier palabra o sigla para filtrar la lista instantáneamente sin tener que recorrer decenas de empresas.
- El botón **✕** limpia el filtro de inmediato.

#### 🖼️ Opciones de Logotipos en el Documento (PDF / Impresión)
Permite personalizar qué logos aparecen en el membrete del presupuesto:
- **Botón «✓ Incluir Logos / ✕ Sin Logos»**: Si se desactiva, la cotización se emite con un encabezado corporativo tipográfico limpio sin imágenes.
- **Botón «+ Logo Oficial SOS»**: Activa o desactiva con un toque el isotipo oficial del sistema.
- **Botón «📁 Subir desde Archivo/Galería»**: Permite cargar imágenes directamente desde el almacenamiento del dispositivo o la galería.
- **Campo de URL**: Permite ingresar un enlace web (`https://...`) a cualquier logotipo corporativo o data URI y presionar **+ Agregar**.
- **Miniaturas y botón ✕**: Cada logo añadido muestra su previsualización y un botón rojo para removerlo de la lista.

---

### ⛽ Combustible — Reportes PDF Personalizables, Logos del Membrete y Máquinas de Apoyo (06/11/2026)

Incluye los **reportes de Consumos y de Entradas**, el soporte de **máquinas de apoyo y horómetro en el parte diario**, y la personalización completa de todos los PDF del módulo de Combustible:

1. **🏷️ Selección de Logos del Membrete en todos los reportes PDF de Combustible:**
   - En cualquier reporte PDF de Combustible puedes marcar o desmarcar libremente cualquiera de los 5 logos institucionales: **🏛️ BCV**, **🛟 SOS La Guaira**, **✨ Golden Touch**, **🇻🇪 Plan Venezuela Renace** y **🏗️ Jhenzaen 2.012 C.A** (con botones rápidos **«✓ Todos»**, **«↺ Por defecto»** y **«🚫 Sin logos»**).
   - La selección se recuerda automáticamente en tu dispositivo para cada tipo de reporte.

2. **⚙️ Qué sale y qué no sale en cada reporte PDF (sin dejar huecos):**
   - **📄 Parte Diario de Surtido (`Surtidor`):** permite elegir un día o rango de jornadas (7am–7am), filtrar equipos (mostrando siempre nombre y **Placa** con buscador), elegir los logos del membrete y encender/apagar: tarjetas de resumen, hora, placa, serial, tanque/origen, contador (ini/fin), horómetro y horas trabajadas, despachado por, observaciones, tabla de totales por equipo, firmas de pie de página y marca de texto.
   - **⛽ Reporte de Consumos (`Consumos → 🖨️ Reporte`):** permite ocultar o mostrar KPIs, gráficas, tabla de detalle, hora, placa, serial, tanque, contador, horómetro, operador, monto, nota, totales, firmas y marca de texto, además de elegir los logos.
   - **📥 Reporte de Entradas (`Entradas → 🖨️ Reporte`):** permite ocultar o mostrar KPIs, gráficas, tabla, proveedor, factura, tanque, costo unitario, costo total, nota, totales, firmas y marca de texto, además de elegir los logos.
   - **⚖️ Acta de Conciliación y 🧾 Desglose del Rango (`Conciliación`):** cuenta con el panel **«⚙️ Personalizar Acta PDF y Logos del membrete»** y pastillas en el Desglose del rango para mostrar/ocultar cualquier columna o sección (datos del encabezado, tipo de combustible, saldo inicial, entradas, despachos, traslados, saldo teórico, saldo físico, diferencia, observaciones, hora, tanque, autorizado, factura, costo, firmas y marca de texto) y elegir los logos del membrete.
   - **📋 Reporte de Solicitudes (`Solicitudes → 🖨️ Reporte PDF (personalizable)`):** permite elegir los logos del membrete y qué columnas o totales incluir en el PDF de solicitudes filtradas.

3. **🆘 Nuevo Reporte PDF de Máquinas de Apoyo (`Combustible → 🆘 Máquinas de apoyo → 🖨️ Reporte PDF`):**
   - Genera un PDF exclusivo de las máquinas de apoyo (externas al catálogo).
   - Permite elegir una jornada o rango de fechas (7am–7am), filtrar una o varias máquinas de apoyo específicas (con buscador por nombre, **Placa**, serial o empresa), elegir los logos del membrete y personalizar qué secciones salen (tarjetas de resumen, gráficas por día y por máquina de apoyo con su placa, tabla de totales por máquina de apoyo, tabla de detalle de surtidos y bloque de firmas).

---

### 📥 Acta de Recepción y Devolución de Herramientas e Implementos (06/11/2026)

Complemento directo del **🤝 Acta de Compromiso y Entrega de Herramientas**, para dejar constancia formal cuando el trabajador **regresa lo que se le entregó** y registrar **en qué estado regresó cada implemento**:

> 📦 **Buscador de inventario/almacén en el Acta de Entrega (03/12/2026):** dentro del Acta de Compromiso/Entrega ahora hay un buscador conectado al inventario activo. Al escribir el nombre o código/SKU y tocar un artículo, se autocompletan la descripción, el serial/código y el valor de reposición ($) usando el costo promedio del inventario. Si el artículo no aparece o faltan datos, los renglones se pueden seguir llenando o corrigiendo manualmente.

1. **Dónde entrar:**
   - En **Nómina → 🪪 Empleados**: al tocar un trabajador, dispones del botón **«📥 Acta de recepción»** justo al lado de **«🤝 Acta de compromiso»**.
   - En la **🪪 Ficha del trabajador**: dentro de la sección de Actas dispones del botón **«📥 Nueva Acta de Recepción / Devolución»** y del botón **«📥 Recibir»** sobre cada acta de entrega previa.
   - Dentro del propio modal de Actas: arriba tienes las dos pestañas **«📤 ACTA DE ENTREGA / COMPROMISO»** y **«📥 ACTA DE RECEPCIÓN / DEVOLUCIÓN»**, además del botón verde **«📥 RECIBIR / DEVOLVER»** en cada acta de entrega del historial.

2. **Qué registra y genera:**
   - **Carga automática desde lo entregado:** con un toque trae todas las herramientas e implementos que se le habían entregado en el acta de origen (`AC-HER-...`), o permite cargarlos manualmente.
   - **Estado físico en que regresó cada ítem:** por cada renglón se indica la **cantidad devuelta** frente a la entregada, el **estado en que regresó** (**🟢 Bueno / Operativo**, **🟡 Desgaste normal por uso**, **🟠 Incompleto / Faltan piezas**, **🔴 Dañado / Averiado**, **⚫ Extraviado / No devuelto**), la **observación del estado de retorno** y, si aplica, el **cargo de reposición en USD** (con sugerencia automática según el valor declarado).
   - **Botón rápido «✅ Todo regresó completo y en buen estado»:** marca todos los renglones como devueltos completos y operativos en un clic.
   - **Motivo de devolución y Estatus de Solvencia:** permite elegir el motivo (*Fin de relación laboral / Liquidación*, *Cambio de cargo*, *Cierre de jornada*, *Cambio por deterioro*, *Vacaciones / Reposo*, *Auditoría*) y emite la constancia de solvencia (**✅ Conforme / Paz y Salvo**, **⚠️ Con novedad** o **⏳ Devolución parcial**).
   - **Firmas digitales, foto con 📷 Cámara / 🖼️ Galería y PDF (`AR-HER-AAAA-NNN`):** guarda en el expediente del trabajador, marca el acta de entrega original como **«✅ YA DEVUELTA»** e imprime el PDF formal de recepción (o planilla en blanco).

---

### 🖼️ Ficha Técnica — Tamaño Libre, Movimiento de Imágenes y Control de Páginas (06/11/2026)

En **Catálogo → 📄 Ficha técnica**, el editor ahora permite acomodar las imágenes y páginas del documento con libertad total:

1. **Más fotos en Página 1 y 1 a 4 fotos por fila:**
   - En **🖼️ Fotos de Página 1** puedes añadir todas las fotos adicionales que necesites con **«📷 Cámara (+ Foto en Pág. 1)»** o **«🖼️ Galería (+ Foto en Pág. 1)»**, e intercambiar la Foto 1 y la Foto 2 con **«⇄ Intercambiar Foto 1 y 2»**.
   - Tanto en Página 1 como en cada sección del Anexo puedes elegir **1 (Ancho completo), 2, 3 o 4 fotos por fila**.
2. **Achicar o agrandar sin complicaciones:**
   - Debajo de cada foto tienes los botones directos **«➖ Achicar»** y **«➕ Agrandar»** (además de un ajuste general por sección), y dentro de **«🖐️ Mover libre / Tamaño»** puedes elegir tamaños rápidos (*Pequeña, Mediana, Grande, Extra grande*) y el **ancho individual en la hoja** (*25%, 33%, 50%, 75% o 100%*).
3. **Movimiento libre, Zoom y Encuadre por foto (`🖐️ Mover libre / Tamaño`):**
   - Al activarlo en una foto, puedes **arrastrar la imagen directamente con el dedo o con el mouse** sobre su vista previa para acomodarla, o usar los botones **⬅️ Izq · ⬆️ Arriba · ⬇️ Abajo · ➡️ Der** y **🔍 Zoom − / +**.
   - Puedes elegir foto por foto si se muestra **«🖼️ Entera (sin cortar)»** o **«✂️ Llenar cuadro»**, alinearla a la izquierda/centro/derecha o marcar **«📄 Pasar esta foto a página nueva»**.
4. **Mover fotos de una página a otra en un toque (`📦 Cambiar de página`):**
   - En cualquier foto toca **«📦 Cambiar de página»** y elige a dónde enviarla (*Página 1*, *Sección 1*, *Sección 2*, o *➕ Enviar a una página nueva*) sin tener que borrarla ni volverla a subir.
   - Con **«◀ Ant.»** y **«Sig. ▶»** cambias el orden de las fotos dentro de la misma página.
5. **Unir secciones en la misma página para evitar hojas en blanco:**
   - Cada sección del anexo tiene el botón **«📄 Empieza en página nueva» / «⬆️ Sigue en la misma página anterior»**: al ponerla en *Sigue en la misma página anterior*, se imprime justo debajo de la sección previa aprovechando el espacio libre de la hoja.

---

### 💬 Mensaje de Combustible — Copiar y Pegar, Nombre + Placa + Serial de Maquinaria y Envío de Imagen Subida (06/11/2026)

En **Combustible** (**📱 Surtidor Móvil**, **⛽ Consumos** y **🆘 Máquinas de apoyo**), el modal **«DETALLE DEL DESPACHO»** (y el botón **«💬 Mensaje / Copiar / WhatsApp»** en cada registro) incluye:

1. **Identificación completa de la Maquinaria / Equipo en el modal y en el mensaje:**
   - Muestra en una tarjeta destacada y dentro del texto del comprobante el **Nombre / Código de la maquinaria**, su **🚗 Placa** (`placa` o `S/P`) y su **🔢 Serial** (`serial` o `S/S`), además del tanque de origen, fecha y hora reales del despacho, litros surtidos, contador de bomba, horómetro y autorizado/operador.
2. **Copiar y pegar el mensaje (`📋 COPIAR MENSAJE`):**
   - Presenta un cuadro de vista previa con el texto completo seleccionable y el botón **«📋 COPIAR MENSAJE»**, que copia todo el comprobante al portapapeles en un toque para pegarlo (`Ctrl+V` / Pegar) en cualquier chat o documento, además del botón **«💬 REENVIAR POR WHATSAPP»**.
3. **Mandar la imagen subida en la aplicación además del mensaje (sin enlaces largos en el texto):**
   - **«📤 MANDAR IMAGEN + MENSAJE»:** en dispositivos compatibles comparte el archivo de imagen junto con el texto del comprobante en un solo paso; en PC copia el mensaje, descarga la foto lista para adjuntar y abre WhatsApp.
   - **«🖼️ COPIAR IMAGEN»** (en web/PC): copia la foto subida directamente al portapapeles como imagen para pegarla con `Ctrl+V` dentro del chat de WhatsApp Web / Desktop.
   - **«⬇️ DESCARGAR FOTO»:** guarda la imagen original subida en el despacho.






---

### 📦 Límite Máximo Ajustable de Ítems / Cosas dentro de Solicitudes y Requerimientos (12/11/2026)

En **📦 Pedir Material / Repuestos**, **🛒 Compras → 📥 Solicitudes** y **🛒 Compras → 📝 Requerimientos**, el administrador puede fijar y manipular en cualquier momento **la cantidad máxima de cosas o ítems (repuestos, materiales o renglones) que se pueden incluir dentro de una Solicitud o de un Requerimiento** (con sincronización en tiempo real en teléfono y computadora):

1. **Barra Superior y Contador en Vivo dentro del Formulario (`CupoLimiteBanner` y `ContadorLimiteItemsBar`):**
   - Muestra en tiempo real el máximo de ítems permitido por solicitud o requerimiento (por ejemplo `15 ítems / cosas` o `Sin límite ∞`) y, dentro del formulario de creación o edición, lleva la cuenta en vivo de los ítems agregados (`3 / 10 ítems`) con indicador de color (**🟢 Disponible**, **🟡 Cerca del tope**, **🔴 Límite alcanzado**).
   - **Botones rápidos de 1 toque para el Administrador:** tanto en la barra superior como **dentro del mismo formulario donde se agregan los productos**, el administrador puede pulsar las pastillas rápidas (**`3`**, **`5`**, **`10`**, **`15`**, **`20`**, **`30`**, **`50`**, **`∞ Sin límite`**) o los botones **`+1`** y **`+5`** para cambiar el máximo de ítems al instante sin salir de lo que está haciendo.
2. **Panel de Configuración Completa (`⚙️ Ajustar máx. ítems`):**
   - **📥 Máximo de ítems / cosas dentro de cada Solicitud:** ajustable con pastillas rápidas (`3`, `5`, `10`, `15`, `20`, `30`, `50`, `∞ Sin límite`), botones `-5`, `-1`, `+1`, `+5` o escribiendo cualquier número libre.
   - **📝 Máximo de ítems / cosas dentro de cada Requerimiento:** incluye un interruptor rápido **`🔗 Usar este mismo máximo de ítems también en Requerimientos`** para igualar ambos topes en un toque, o permite fijar un número independiente y un **tope opcional de monto en USD (`$`) por requerimiento**.
   - **🗂️ Máximo de tarjetas mostradas en bandeja:** permite elegir cuántas tarjetas se pintan a la vez (`20`, `30`, `50`, `100`, `200` o `Todas ∞`), aplicado **siempre después** de los filtros de búsqueda, empresa, estado, prioridad y fechas, con botón **«➕ Ver más»** / **«Ver todas»** al pie de la lista.
   - **👑 Alcance para Administradores y 👤 Excepciones por Usuario:** interruptor para decidir si el límite de ítems aplica también a administradores (por defecto exentos) y buscador de usuarios para asignar un máximo de ítems personalizado o ilimitado a personas específicas.
3. **Flujo Operativo Seguro y Protección de Registros Existentes:**
   - Si en el carrito de **Pedir Material** se vuelve a agregar el mismo repuesto de almacén (`stock`), el sistema suma su cantidad en el mismo renglón sin consumir un ítem adicional.
   - Si una solicitud o requerimiento ya existente tenía más ítems antes de que el administrador bajara el límite (por ejemplo tenía 12 ítems y el límite se bajó a 5), al editarlo se **respetan sus 12 ítems originales** para que pueda corregirse y guardarse sin obligar a borrar renglones.
   - **Nunca bloquea** convertir una solicitud en requerimiento, responder aclaratorias técnicas, cancelar solicitudes propias, aprobar, enviar a **Por Pagar** ni registrar la recepción en **Almacén**.
