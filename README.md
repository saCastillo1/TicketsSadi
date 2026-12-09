# Tickets Sadi

**Plataforma de boletería social para eventos de gran escala**

Universidad Técnica Nacional, Sede del Pacífico  
Proyecto final: ITI-621 Tecnologías y Sistemas Web III 
Profesor: Jorge Ruiz
Autoras: Diana Gómez y Saray Castillo


## Enlaces del proyecto

- **Repositorio del código (GitHub):** https://github.com/saCastillo1/TicketsSadi
- **Página web publicada (Firebase Hosting):** https://tickets-sadi.web.app

## Descripción

Plataforma web para vender entradas de conciertos, festivales y partidos. Cada evento tiene un **mural de recuerdos** donde solo los asistentes que hicieron check-in con su código QR pueden publicar fotos. Los usuarios ganan **puntos** por comprar, asistir y por las fotos con más likes, y los canjean por nuevas entradas.

## Objetivos

Los objetivos del proyecto son:

1. Implementar la venta y el canje de entradas con un ticket QR único que se valida en el ingreso al evento.
2. Administrar los datos base de la plataforma (lugares, eventos y tipos de entrada) mediante mantenimientos con CRUD, consultas y reportes PDF.
3. Fomentar la participación de los asistentes con un mural de fotos y un sistema de puntos canjeables.

## Módulos base

| # | Módulo | Página | Responsable |
|---|---|---|---|
| 1 | Usuarios | `modulo_Usuarios.html` | Diana y Saray |
| 2 | Mantenimientos: Eventos y Lugares | `modulo_Mantenimientos.html` | Diana |
| 2 | Mantenimientos: Tipos de entrada y Publicaciones del mural | `modulo_Mantenimientos.html` | Saray |
| 3 | Proceso principal: compra (cartelera → evento), Mis entradas y check-in | `cartelera.html`, `evento.html`, `mis_Entradas.html`, `checkin.html` | Diana y Saray |
| 3 | Reportes (eventos por lugar y fecha, ventas y canjes) | `modulo_Reportes.html` | Diana |
| 4 | Acerca de | `modulo_Acerca_De.html` | Diana y Saray |

## Estructura de carpetas

```
TicketsSadi/
├── firebase.json / .firebaserc        configuración de Firebase (Hosting sin caché para html, js y css)
├── firestore.rules                    reglas de seguridad (permisos por rol y validaciones)
├── firestore.indexes.json             índices (likes y seguidores en collectionGroup)
├── README.md
└── public/                            lo que se publica con Firebase Hosting
    ├── css/style.css                  estilos del sitio de clientes
    ├── css/admin.css                  estilos del panel de administración
    ├── js/utilidades.js               funciones compartidas (fechas, mural, reservas, puntos, logros, notificaciones, ticket)
    ├── js/sesion.js                   sesión, roles, cuentas deshabilitadas y protección de páginas (Saray)
    ├── js/layout.js                   barra, menú lateral, pantalla de carga y aviso sin conexión
    ├── js/supabase_config.js          conexión a Supabase Storage (imágenes)
    │
    │   ÁREA DE CLIENTES
    ├── index.html                     inicio
    ├── modulo_Usuarios.html           registro, inicio de sesión y Mi cuenta (js/modulo_Usuarios.js)
    ├── cartelera.html                 carrusel de destacados, secciones y "Puntos y premios" (js/cartelera.js)
    ├── evento.html                    mapa de zonas, compra, canje, descuento y ticket QR (js/evento_Compra.js)
    ├── mis_Entradas.html              tickets con QR y descarga en PDF (js/mis_Entradas.js)
    ├── modulo_Mural.html              murales en vivo, fotos y likes (js/modulo_Mural.js)
    ├── perfil.html                    perfil público, colección de eventos y Siguiendo (js/perfil.js)
    ├── buscar.html                    buscar personas y seguirlas (js/buscar.js)
    ├── notificaciones.html            avisos, premios y logros para canjear (js/notificaciones.js)
    ├── modulo_Acerca_De.html          autoras, tecnologías y producto
    ├── error.html / 404.html          páginas de error (403, sin conexión, datos que no cargaron, 404)
    │
    │   PANEL DE ADMINISTRACIÓN (Administrador y Organizador, js/admin_Layout.js)
    ├── admin_Catalogo.html            eventos: CRUD, publicar, cambiar fecha, cancelar (js/admin_Eventos.js)
    ├── admin_Zonas.html               zonas, precios, cupos y beneficios por evento (js/admin_Zonas.js)
    ├── admin_Lugares.html             lugares y solicitudes de lugar nuevo (js/admin_Lugares.js)
    ├── admin_Solicitudes.html         aprobar o rechazar eventos (js/admin_Solicitudes.js)
    ├── admin_Ventas.html              ventas, comisión y reporte PDF (js/admin_Ventas.js)
    ├── admin_Mural.html               murales, moderación, reportes, sanciones y reporte del mural (js/admin_Mural.js)
    ├── checkin.html                   check-in con cámara, imagen o código (js/checkin.js)
    ├── admin_Usuarios.html            roles y cuentas deshabilitadas (solo Administrador, js/admin_Usuarios.js)
    ├── modulo_Reportes.html           reportes en PDF (js/reportes.js y js/reporte_Tipos.js)
    │
    │   MANTENIMIENTOS BASE (módulo 2 del enunciado)
    ├── modulo_Mantenimientos.html
    ├── mantenimiento_Lugares.html     (js/mantenimiento_Lugares.js, Diana)
    ├── mantenimiento_Eventos.html     (js/mantenimiento_Eventos.js, Diana)
    └── mantenimiento_Tipos_Entrada.html (js/mantenimiento_Tipos_Entrada.js, Saray)
```

## Tecnologías

- HTML, CSS y JavaScript sin compilar, con Bootstrap 5 y Bootstrap Icons.
- **Firebase Authentication**: correo y contraseña (con verificación del correo) y Google.
- **Cloud Firestore** (SDK *compat* 13.2.0) con reglas por rol, transacciones y datos en tiempo real (`onSnapshot`).
- **Firebase Hosting**: https://tickets-sadi.web.app
- **Supabase Storage** para las imágenes de eventos, perfiles y murales (bucket público `imagenes`), porque Firebase Storage pide el plan de pago.
- **Notificaciones dentro de la app** (`usuarios/{uid}/notificaciones`) con contador en tiempo real en el menú.
- Librerías por CDN: `qrcodejs` (generar el QR), `html5-qrcode` (leer el QR con la cámara o una imagen), `jsPDF` + `jspdf-autotable` (reportes PDF).

## Roles y permisos

Los roles se guardan en `usuarios/{uid}.rol`. El Administrador y el Organizador usan las **mismas pantallas del panel**, pero cada uno ve y puede hacer cosas distintas. El panel del Organizador es azul y turquesa, con la insignia "Panel de organizador"; el del Administrador es grafito y morado, con la insignia "Administración".

| Acción | Administrador | Organizador | Cliente |
|---|---|---|---|
| Crear eventos | Sí | Sí (quedan *Por aprobar*) | No |
| Aprobar o rechazar eventos | Sí | No | No |
| Publicar un evento aprobado | Sí | Sus eventos | No |
| Cambiar fecha u hora, cancelar con motivo | Todos | Sus eventos | No |
| Zonas, precios y beneficios | Todos | Sus eventos | No |
| Crear lugares | Sí | Solo pedirlos (solicitud) | No |
| Ver ventas | Todas | Las de sus eventos | Solo sus compras |
| Comprar, canjear y usar descuento | No | No | Sí |
| Hacer check-in | Todos los eventos | Sus eventos | No |
| Mural: subir fotos y dar like | No | No | Si hizo check-in |
| Mural: ocultar, eliminar y sancionar | Sí | Solo reportar (la foto se oculta) | No |
| Cambiar roles y deshabilitar cuentas | Sí | No | No |

Toda cuenta nueva es **Cliente**. El primer Administrador se asigna a mano en la consola de Firestore (`usuarios/{uid}.rol`); después, el Administrador cambia los roles desde *Usuarios* en el panel.

Las páginas privadas tienen el atributo `data-roles` en el `<body>` y `js/sesion.js` las protege:

- Sin sesión, mandan al inicio de sesión y luego regresan a la página que se quería ver.
- Con un rol sin permiso, muestran la página **403** (`error.html?tipo=403`). Los gestores van a su panel.
- Si la cuenta está **deshabilitada**, se cierra la sesión.

Las reglas de Firestore repiten estas validaciones del lado del servidor.

## Modelo de datos (Firestore)

**lugares** (solo el Administrador los crea): `nombre`, `provincia`, `direccion`, `capacidad` (entero), `fecha_Creacion`.

**solicitudes_Lugar**: el Organizador pide un lugar nuevo y el Administrador lo aprueba (se crea el lugar) o lo rechaza. En ambos casos se le notifica.

**reservas** (id fijo `lugarId_año_mes_día`, en hora de Costa Rica): un lugar no puede tener dos eventos el mismo día. Como el id es fijo, si dos personas reservan a la vez, la segunda falla.

**eventos**: `nombre`, `subtitulo`, `categoria`, `lugar_Id`, `lugar_Nombre`, `fecha_Evento`, `descripcion`, `imagen_Url`, `destacado`, `creador_Uid`, `fecha_Creacion`.

- `aprobacion`: Pendiente, Aprobado o Rechazado (con `motivo_Rechazo`).
- `publicado`: `false` hasta que el organizador lo publica.
- `estado`: Próximo, Agotado, Finalizado o Cancelado.
- Si se cancela: `motivo_Cancelacion`, `detalle_Cancelacion`, `solucion_Cancelacion` (Reembolso o Reprogramación) y `fecha_Cancelacion`.
- Mural: `mural_Cerrado` y `mural_Cierre` (cerrar antes de tiempo o reabrir).

En pantalla también se ven "En vivo" (las primeras 6 horas), "Listo para publicar", "Sin zonas" y "Se atrasó / Se adelantó".

**tipos_entrada** (zonas):

| Campo | Tipo | Ejemplo | Uso |
|---|---|---|---|
| `evento_Id` | texto | id del evento | a qué evento pertenece |
| `nombre` | texto | `General`, `Preferencial`, `VIP`, `Platea`, `Gramilla` | zona del mapa |
| `precio` | entero | `35000` | precio en colones de una entrada |
| `cupos` | entero | `500` | entradas disponibles; baja con cada compra |
| `puntos` | entero | `200` | puntos para canjear una entrada: **precio ÷ 175** (lo calcula la app y lo validan las reglas) |
| `beneficios` | lista | `["backstage", "merch"]` | lo que incluye la zona (máximo 10) |

La suma de cupos no puede pasar la capacidad del lugar y una zona no se repite en el mismo evento. Tampoco se puede eliminar una zona con entradas vendidas.

**compras** (cada compra es un ticket con su QR; el QR contiene el id del documento):

- Cliente y evento: `cliente_Uid`, `cliente_Nombre`, `evento_Id`, `evento_Nombre`, `evento_Fecha`, `lugar_Nombre`.
- Zona: `tipo_Id`, `tipo_Nombre`, `beneficios`.
- Montos: `cantidad` (1 a 6), `precio_Unitario`, `subtotal`, `descuento_Porcentaje`, `descuento_Monto`, `total`.
- Pago y puntos: `metodo_Pago` (Tarjeta o Puntos), `puntos_Usados`, `puntos_Ganados`.
- Estado: `estado` (Activa o Usada), `fecha_Compra`, y al hacer check-in `fecha_Uso` y `usado_Por`.

**usuarios** (id = uid de Authentication):

- Datos: `nombre`, `correo`, `rol`, `puntos`, `foto_Url`, `banner_Url`, `biografia`, `fecha_Creacion`.
- Colección pública del perfil: `coleccion_Eventos` (eventos comprados) y `eventos_Ocultos`.
- `likes_Vistos`: para avisar de likes nuevos.
- Moderación: `deshabilitado`, `sancion_Hasta` y `sancion_Motivo`.

Subcolecciones de cada usuario:

- `notificaciones`: título, mensaje, ícono, enlace y `leida`. Los logros con puntos traen además `logro_Clave`, `puntos` y `canjeada`.
- `logros`: uno por clave (`primera_Compra`, `cinco_Eventos`, `foto_Popular`, `cinco_Victorias`), con `reclamado`.
- `seguidores`: quién sigue a quién.
- `metodos_Pago` (wallet): solo alias, marca, últimos 4 dígitos y vencimiento. Nunca el número completo ni el CVV.

**publicaciones** (mural): `evento_Id`, `evento_Nombre`, `compra_Id` (la compra con check-in que permite publicar), `usuario_Id`, `usuario_Nombre`, `foto_Url`, `texto`, `likes`, `oculta`, `fecha`. Subcolección `likes/{uid}`: un like por persona, que se puede quitar.

**reportes**: fotos que reporta el Organizador, con motivo. El Administrador las ignora, elimina la foto o sanciona al autor.

**premios** (id fijo `eventoId_puesto`): el podio de cada mural cerrado. El id fijo impide entregar un premio dos veces.

### Puntos

**Ganar puntos:**
- Pagar con tarjeta: 1 punto por cada ₡1 000.
- Check-in (asistir al evento): 10 puntos.
- **Podio del mural:** cuando el mural se cierra, las 3 fotos con más likes ganan 500, 300 y 150 puntos. Si hay empate, gana la foto más antigua. El ganador lo recibe al entrar a la app.

**Logros:** llegan como notificación con el botón **Canjear**, y los puntos se suman al tocarlo.
- Primera compra: +50. Se gana al terminar la compra, no antes.
- Asistir a 5 eventos: +200.
- Foto con 20 likes: solo un aviso.
- 5 victorias en el mural: kit de merch o upgrade a VIP.

**Usar puntos:**
- **Canjear** una entrada completa: precio ÷ 175 puntos. Por ejemplo, General ₡35 000 = 200 puntos y VIP ₡120 000 = 686 puntos. Así, una clienta que siempre compra General canjea una entrada cada 5 conciertos.
- **Descuento:** cada 40 puntos = 5 % menos, hasta 25 % (200 puntos).

Los likes **no** dan puntos y los puntos **no vencen**.

## Proceso principal (compra de entradas)

1. El cliente elige en la cartelera un evento **aprobado y publicado**, y luego una zona en el mapa. Hay mapa de escenario para conciertos y de estadio con cancha para deportes. La pantalla muestra sus puntos en una esquina.
2. Paga con tarjeta (simulada; puede guardarla en su wallet sin el número completo), con descuento de puntos, o canjea la entrada completa con puntos.
3. En **una transacción** de Firestore se registra la compra, se descuentan los cupos y se suman o restan los puntos. Si dos personas compran a la vez, Firestore repite la transacción y nunca se venden cupos de más.
4. Se muestra el ticket con el código QR, los beneficios de la zona y el descuento. Si es su primera compra, recibe el logro para canjear.
5. En la entrada del evento, el organizador escanea el QR (con la cámara, una imagen o escribiendo el código) y el ticket pasa de *Activa* a *Usada*, también con transacción, para que no se use dos veces.
6. En **Mis entradas** el cliente ve su historial y vuelve a abrir el QR o lo descarga en PDF.
7. Con el check-in hecho, el cliente puede subir fotos al **mural** del evento, que se abre al empezar el evento y dura 24 horas.

**Antes de vender:** el Organizador crea el evento y reserva el lugar ese día. El Administrador lo aprueba, el Organizador define las zonas y lo publica. Si después hay que **cancelarlo**, se indica el motivo y si habrá reembolso o reprogramación, y cada comprador recibe una notificación.

## Reportes

Todos se ven en pantalla y se exportan a PDF:

- **Mantenimiento de Lugares, de Eventos y de Tipos de entrada**: botón *Reporte PDF* con lo que se ve en la tabla (respeta las consultas).
- **Catálogo de eventos** (panel): con búsqueda, categoría y rango de fechas.
- **Eventos por lugar y fecha** (`modulo_Reportes.html`): filtro por lugar y rango de fechas, agrupado por lugar.
- **Ventas y canjes por evento** (`modulo_Reportes.html`): entradas vendidas, ingresos, entradas canjeadas, puntos canjeados y check-ins por evento, con totales.
- **Tipos de entrada y cupos por evento** (`modulo_Reportes.html`, Saray): por zona, vendidas, disponibles y porcentaje vendido.
- **Ventas** (panel): ingresos, comisión de la plataforma (10 %) y lo que le toca al organizador.
- **Reporte del mural** (panel): por mural y usuario, fotos, likes recibidos, premios, puntos y victorias.

## Diagramas de secuencia (UML)

### Mantenimiento de Lugares

```mermaid
sequenceDiagram
    actor U as Administrador / Organizador
    participant P as mantenimiento_Lugares.html
    participant F as Firestore

    P->>F: onSnapshot(lugares ordenados por nombre)
    F-->>P: lista de lugares (tiempo real)
    P-->>U: tabla con consultas por provincia y capacidad

    U->>P: llena el formulario y toca Guardar
    P->>P: valida capacidad (entero > 0)
    alt lugar nuevo
        P->>F: add(lugar + fecha_Creacion)
    else modificar
        P->>F: update(lugar)
    end
    F->>F: reglas: rol y datos válidos
    F-->>P: confirmación
    P-->>U: "Lugar registrado / modificado"

    U->>P: Eliminar
    P->>F: ¿hay eventos con este lugar_Id?
    alt tiene eventos
        P-->>U: no se puede eliminar
    else sin eventos
        U->>P: confirma
        P->>F: delete(lugar)
    end

    U->>P: Reporte PDF
    P-->>U: descarga reporte_lugares.pdf (jsPDF)
```

### Mantenimiento de Eventos (con imagen en Supabase)

```mermaid
sequenceDiagram
    actor U as Organizador / Administrador
    participant P as mantenimiento_Eventos.html
    participant S as Supabase Storage
    participant F as Firestore

    P->>F: onSnapshot(lugares) y onSnapshot(eventos por fecha)
    F-->>P: datos en tiempo real
    P-->>U: tabla con miniatura y consultas por categoría y fecha

    U->>P: llena el formulario (imagen opcional) y toca Guardar
    opt eligió una imagen
        P->>S: upload(imagenes/eventos/nombre_unico)
        S-->>P: ok
        P->>S: getPublicUrl()
        S-->>P: imagen_Url
    end
    alt evento nuevo
        P->>F: add(evento + creador_Uid + fecha_Creacion)
    else modificar
        P->>F: update(evento) (sin imagen nueva conserva la anterior)
    end
    F->>F: reglas: solo su creador (Organizador) o un Administrador
    F-->>P: confirmación
    P-->>U: "Evento registrado / modificado"

    U->>P: Eliminar
    P->>F: ¿tiene tipos de entrada o compras?
    alt sí
        P-->>U: no se puede eliminar (puede cancelarlo)
    else no
        P->>F: delete(evento)
    end
```

### Proceso de compra, ticket y check-in

```mermaid
sequenceDiagram
    actor C as Cliente
    participant P as cartelera / evento / mis_Entradas / checkin
    participant F as Firestore
    actor O as Organizador

    P->>F: eventos próximos y tipos_entrada del evento
    F-->>P: precios, puntos y cupos (tiempo real)
    C->>P: elige evento, tipo, cantidad y forma de pago
    P->>P: valida cantidad y tarjeta simulada

    P->>F: runTransaction
    F->>F: lee tipo de entrada y puntos del cliente
    alt sin cupos o sin puntos suficientes
        F-->>P: error
        P-->>C: mensaje de error
    else todo bien
        F->>F: tipos_entrada.cupos -= cantidad
        F->>F: usuarios.puntos += ganados - usados
        F->>F: crea compras/{id} con estado Activa
        F-->>P: ok
        P-->>C: notificación + ticket con QR (id de la compra)
    end

    C->>P: Mis entradas
    P->>F: compras donde cliente_Uid = usuario
    F-->>P: historial
    P-->>C: tabla y "Ver ticket"

    O->>P: Check-in: escanea el QR
    P->>F: runTransaction(compras/{id})
    alt no existe o ya está Usada
        F-->>P: error
        P-->>O: ✖ ticket no válido
    else Activa
        F->>F: estado = Usada, fecha_Uso, usado_Por
        F->>F: usuarios.puntos += 10
        F-->>P: ok
        P-->>O: ✔ entrada válida
    end
```

### Módulo de Usuarios (Saray)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant P as modulo_Usuarios.html
    participant A as Firebase Authentication
    participant F as Firestore
    participant S as Supabase Storage

    alt crear cuenta con correo
        U->>P: nombre, correo y contraseña
        P->>A: createUserWithEmailAndPassword
        A-->>P: usuario (uid)
        P->>F: set(usuarios/{uid}) rol Cliente, 0 puntos
    else ingresar con correo
        U->>P: correo y contraseña
        P->>A: signInWithEmailAndPassword
    else ingresar con Google
        U->>P: Continuar con Google
        P->>A: signInWithPopup(GoogleAuthProvider)
        A-->>P: usuario
        P->>F: si no existe, crea usuarios/{uid} como Cliente
    end
    A-->>P: onAuthStateChanged (sesion.js)
    P->>F: get(usuarios/{uid})
    F-->>P: perfil y rol
    P-->>U: menú según el rol y su perfil

    U->>P: edita nombre, biografía, foto y banner
    opt eligió imágenes
        P->>S: upload(imagenes/usuarios/...)
        S-->>P: URL pública
    end
    P->>F: update(usuarios/{uid})
    F->>F: reglas: solo su perfil y nunca su propio rol

    U->>P: (Administrador) cambia el rol de otro usuario
    P->>F: update(usuarios/{uid}.rol)
```

### Mantenimiento de Tipos de entrada (Saray)

```mermaid
sequenceDiagram
    actor U as Organizador / Administrador
    participant P as mantenimiento_Tipos_Entrada.html
    participant F as Firestore

    P->>F: onSnapshot(eventos, lugares y tipos_entrada)
    F-->>P: datos en tiempo real
    P-->>U: tabla con consultas por evento y rango de precio

    U->>P: evento, tipo, precio, cupos y puntos → Guardar
    P->>P: valida enteros, zona no repetida y cupos ≤ capacidad del lugar
    alt nuevo
        P->>F: add(tipo + evento_Nombre + fecha_Creacion)
    else modificar
        P->>F: update(tipo)
    end
    F->>F: reglas: rol Organizador/Administrador y datos válidos
    F-->>P: confirmación

    U->>P: Eliminar
    P->>F: ¿hay compras con este tipo_Id?
    alt tiene ventas
        P-->>U: no se puede eliminar (puede dejar cupos en 0)
    else sin ventas
        P->>F: delete(tipo)
    end

    U->>P: Reporte PDF
    P-->>U: reporte_tipos_entrada.pdf
```

### Mural de recuerdos / Publicaciones (Saray)

```mermaid
sequenceDiagram
    actor C as Cliente
    participant P as modulo_Mural.html
    participant S as Supabase Storage
    participant F as Firestore
    actor O as Otro usuario

    P->>F: compras del cliente con estado Usada (check-in)
    F-->>P: eventos en los que puede publicar
    C->>P: elige evento, foto y descripción
    P->>P: valida imagen (≤ 3 MB) y máximo 5 fotos por evento
    P->>S: upload(imagenes/mural/...)
    S-->>P: URL pública
    P->>F: add(publicaciones) con compra_Id
    F->>F: reglas: la compra es suya, del evento y está Usada

    O->>P: ♥ like (o quitar like)
    P->>F: runTransaction
    F->>F: crea o borra likes/{uid}, likes ± 1 (los likes no dan puntos)
    F->>F: reglas: un like por persona y no a su propia foto
    F-->>P: ok (tiempo real para todos)

    Note over P,F: al cerrarse el mural (24 h), las 3 fotos con más likes<br/>ganan 500, 300 y 150 puntos (premios/{eventoId_puesto})

    C->>P: editar descripción / eliminar
    P->>F: update(texto) / delete
```

## Cómo probar

1. `firebase deploy` sube la página, las reglas de `firestore.rules` y los índices. Hay que publicar siempre desde `main` actualizado (`git pull` antes).
2. **Usuarios**: en Authentication deben estar activos *Correo electrónico/contraseña* y *Google*. Crear una cuenta en `modulo_Usuarios.html` (los errores salen en rojo bajo cada campo) y, en Firestore, cambiar su `rol` a `Administrador`. Con esa cuenta, en *Usuarios* del panel, convertir otra cuenta en `Organizador`.
3. **Evento**: como Organizador, crear un evento con fecha futura (queda *Por aprobar* y reserva el lugar ese día). Como Administrador, aprobarlo en *Solicitudes*. Como Organizador, agregar zonas en *Zonas y precios* (los puntos se calculan solos) y publicarlo con el cohete.
4. **Compra**: como Cliente, elegir el evento y una zona, y pagar con la tarjeta `4111 1111 1111 1111`. Se descuentan cupos, se ganan puntos y aparece el QR. En *Notificaciones*, canjear el logro de primera compra (+50).
5. Con puntos suficientes, comprar con *Canjear puntos* o usar el descuento (40 puntos = 5 %).
6. **Check-in**: como Organizador, escanear el QR o escribir el código. El ticket pasa a *Usada*; si se valida otra vez, sale error.
7. **Mural**: con el check-in hecho, publicar una foto. Con otra cuenta, darle like y quitarlo. Como Organizador, reportar una foto (se oculta); como Administrador, ignorar el reporte, eliminar la foto o sancionar.
8. **Cancelar**: cancelar un evento con motivo; los compradores reciben la notificación.
9. **Reportes**: exportar los PDF de `modulo_Reportes.html`, de los mantenimientos, de *Ventas* y del *Reporte del mural*.

## Conclusiones

### Logro de los objetivos

| Objetivo | Resultado |
| --- | --- |
| 1. Venta y canje con ticket QR | Logrado. La compra con tarjeta simulada y el canje con puntos descuentan cupos y puntos en una transacción, generan el QR y el check-in lo marca como Usada. |
| 2. Mantenimientos con CRUD, consultas y reportes | Logrado. Lugares, Eventos, Tipos de entrada y Publicaciones del mural tienen CRUD, consultas y reportes PDF. |
| 3. Mural y puntos | Logrado. Puntos por compra, asistencia, podio del mural y logros canjeables; canje de entradas (precio ÷ 175) y descuento con puntos; mural de fotos con likes para quienes hicieron check-in, con moderación, reportes y sanciones. |

### Qué quedó pendiente

- Las notificaciones son avisos dentro de la página, no notificaciones push con Firebase Cloud Messaging.
- Las imágenes se guardan en Supabase Storage porque Firebase Storage pide el plan de pago.
- El pago es simulado; no hay pasarela de pago real.
- Si un lugar cambia de nombre, los eventos ya creados conservan el nombre anterior.
- **Correos de confirmación:** queríamos enviar un correo al comprar (con el QR, el desglose de la compra, los beneficios de la zona y los puntos ganados) y otro a todos los compradores cuando un evento se cancela (con el motivo y si habrá reembolso o nueva fecha). La lógica de la cancelación con motivo sí está, y los compradores reciben el aviso dentro de la app, pero el envío del correo no se hizo. La idea era usar EmailJS (envía correos desde la página sin servidor propio) y mostrar debajo del ticket un mensaje en verde si el correo está verificado o en rojo si no, sin quitar la opción de registrar correos de prueba.
- **Premios totalmente automáticos:** el podio del mural se entrega cuando el ganador vuelve a entrar a la app. Para entregarlo justo al cerrarse el mural se necesitan Cloud Functions (plan de pago de Firebase).
- **Usuarios inactivos:** no se eliminan cuentas por inactividad. En la vida real algunas plataformas lo hacen después de 2 o 3 años, avisando antes.

### Cómo darle continuidad

1. Integrar una pasarela de pago real (por ejemplo, SINPE Móvil o tarjeta).
2. Activar Firebase Cloud Messaging para avisos push antes del evento.
3. Pasar las imágenes a Firebase Storage si se contrata el plan Blaze.
4. Agregar asientos numerados en el mapa de zonas del estadio y la arena.
5. Crear una app móvil para el check-in con la cámara.
6. Enviar los correos de compra y de cancelación con EmailJS (o con la extensión "Trigger Email" de Firebase), solo a correos verificados.
7. Mover el cálculo de los premios del mural y de las sanciones a Cloud Functions, para que ocurran exactamente a la hora y no dependan de que alguien abra la app.
8. Mostrar a cada usuario su última actividad y avisar antes de cerrar cuentas inactivas.

### Firebase comparado con una base de datos relacional

|  | Google Firebase | MySQL con servidor propio |
| --- | --- | --- |
| Ventajas | Login, base de datos y hosting listos sin montar servidor. Datos en tiempo real con onSnapshot. Publicar es un solo comando (firebase deploy). Plan gratuito suficiente para el proyecto. | Consultas con JOIN, sumas y agrupaciones directas en SQL. Integridad referencial con llaves foráneas. No depende de un proveedor. |
| Desventajas | Sin JOIN: hay que copiar datos (lugar\_Nombre en eventos) y validar a mano que no se borre un lugar con eventos. Consultas limitadas. Storage y algunas funciones piden plan de pago. | Hay que instalar y mantener el servidor y el backend. El tiempo real y el login se programan aparte. Publicar el sitio cuesta más pasos. |

En resumen, Firebase permitió tener login, datos y sitio publicado en pocas semanas. A cambio, la falta de relaciones obligó a validar reglas que una base relacional resuelve sola.

## Créditos de imágenes

- Fotos de los artistas y de teatro: aportadas por el equipo, usadas solo como ejemplo en un proyecto académico (los eventos y las ventas son simulados).
- Fotos libres de [Unsplash](https://unsplash.com/license): fútbol (campo y afición), baloncesto, micrófono de comedia, carpa de circo y marionetas (`public/img/eventos/`).
- Foto de la pantalla de inicio (`public/img/fondo_Concierto.jpg`): concierto con luces y confeti, de [Aditya Chinchure en Unsplash](https://unsplash.com/es/fotos/group-of-people-in-front-of-stage-ZhQCZjr9fHo).