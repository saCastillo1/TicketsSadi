# Tickets Sadi

**Plataforma de boletería social para eventos de gran escala**

Universidad Técnica Nacional, Sede del Pacífico  
Proyecto final: ITI-621 Tecnologías y Sistemas Web III 
Profesor: Jorge Ruiz
Autoras: Diana y Saray Castillo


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
├── firebase.json / .firebaserc        configuración de Firebase
├── firestore.rules                    reglas de seguridad (permisos por rol)
├── README.md
└── public/                            lo que se publica con Firebase Hosting
    ├── css/style.css                  estilos
    ├── js/layout.js                   menú y pie de página comunes
    ├── js/utilidades.js               funciones compartidas (fechas, usuario, notificaciones, PDF)
    ├── js/supabase_config.js          conexión a Supabase (imágenes de eventos)
    ├── js/mantenimiento_Lugares.js
    ├── js/mantenimiento_Eventos.js
    ├── js/cartelera.js                cartelera: carrusel de destacados y secciones (Saray)
    ├── js/evento_Compra.js            compra por zonas, wallet, canje y ticket QR (transacción de Diana)
    ├── js/mis_Entradas.js             tickets del cliente con QR y descarga en PDF
    ├── js/checkin.js                  check-in con cámara o código (lógica de Diana)
    ├── js/reportes.js
    ├── js/sesion.js                   sesión, roles y protección de páginas (Saray)
    ├── js/modulo_Usuarios.js          registro, inicio de sesión, perfil y roles (Saray)
    ├── js/mantenimiento_Tipos_Entrada.js
    ├── js/modulo_Mural.js             publicaciones y likes (Saray)
    ├── js/reporte_Tipos.js            reporte de tipos de entrada y cupos (Saray)
    ├── mantenimiento_Tipos_Entrada.html
    ├── modulo_Mural.html
    ├── index.html                     inicio
    ├── modulo_Usuarios.html
    ├── modulo_Mantenimientos.html
    ├── mantenimiento_Lugares.html
    ├── mantenimiento_Eventos.html
    ├── cartelera.html
    ├── evento.html
    ├── mis_Entradas.html
    ├── checkin.html
    ├── modulo_Reportes.html
    └── modulo_Acerca_De.html
```

## Tecnologías

- HTML, CSS y JavaScript sin compilar, con Bootstrap 5.
- Firebase Hosting y Cloud Firestore (SDK *compat*).
- Supabase Storage para las imágenes de los eventos (bucket público `imagenes`).
- Librerías por CDN: `qrcodejs` (generar el QR), `html5-qrcode` (leer el QR con la cámara), `jsPDF` + `jspdf-autotable` (reportes PDF).

## Roles y permisos

Los roles se guardan en `usuarios/{uid}.rol` (módulo de Usuarios, Saray).

| Acción | Administrador | Organizador | Cliente |
|---|---|---|---|
| Crear lugares y eventos | Sí | Sí (queda como `creador_Uid`) | No |
| Modificar o eliminar un evento | Todos | Solo los que creó | No |
| Comprar o canjear entradas | Sí | Sí | Sí |
| Ver sus compras | Todas | Todas | Solo las suyas |
| Hacer check-in | Todos los eventos | Solo sus eventos | No |
| Cambiar roles de usuarios | Sí | No | No |
| Tipos de entrada (crear, modificar, eliminar) | Sí | Sí | No |
| Publicar en el mural | Si hizo check-in | Si hizo check-in | Si hizo check-in |
| Eliminar publicaciones de otros (moderar) | Sí | Sí | No |

Toda cuenta nueva es **Cliente**. El primer Administrador se asigna a mano en la consola de Firestore (`usuarios/{uid}.rol`); después, el Administrador cambia los roles desde el módulo de Usuarios.

Las páginas privadas tienen el atributo `data-roles` en el `<body>` y `js/sesion.js` las protege: sin sesión mandan al inicio de sesión (y luego regresan a la página que se quería ver); con un rol sin permiso, al inicio. La regla temporal `abierto_Temporal()` quedó **desactivada**: ahora solo valen las reglas por rol.

## Modelo de datos (Firestore)

**lugares**: `nombre`, `provincia`, `direccion`, `capacidad` (entero), `fecha_Creacion`.

**eventos**: `nombre`, `categoria`, `lugar_Id`, `lugar_Nombre`, `fecha_Evento` (timestamp), `descripcion`, `estado` (Próximo, Agotado, Finalizado, Cancelado), `imagen_Url` (URL pública de Supabase o vacío), `creador_Uid`, `fecha_Creacion`.

**tipos_entrada** (mantenimiento de Saray). Formato que usa el proceso de compra:

| Campo | Tipo | Ejemplo | Uso |
|---|---|---|---|
| `evento_Id` | texto | id del evento | a qué evento pertenece |
| `nombre` | texto | `General`, `VIP` | |
| `precio` | número | `15000` | precio en colones de una entrada |
| `cupos` | entero | `100` | entradas disponibles; baja con cada compra |
| `puntos` | entero | `30` | puntos que cuesta canjear una entrada |

**compras** (cada compra es un ticket con su QR; el QR contiene el id del documento):
`cliente_Uid`, `cliente_Nombre`, `evento_Id`, `evento_Nombre`, `evento_Fecha`, `lugar_Nombre`, `tipo_Id`, `tipo_Nombre`, `cantidad` (1 a 6), `precio_Unitario`, `total`, `metodo_Pago` (Tarjeta o Puntos), `puntos_Usados`, `puntos_Ganados`, `estado` (Activa o Usada), `fecha_Compra`, y al hacer check-in `fecha_Uso` y `usado_Por`.

Además, el mantenimiento guarda `evento_Nombre` y `fecha_Creacion`. Valida que la misma zona no se repita en un evento y que la suma de cupos no supere la capacidad del lugar. No permite eliminar un tipo con entradas vendidas.

**usuarios** (id = uid de Authentication): `nombre`, `correo`, `rol` (Administrador, Organizador o Cliente), `puntos`, `foto_Url`, `banner_Url`, `biografia`, `fecha_Creacion` y `ultimo_Like` (lo usa la regla del like).

**publicaciones** (mural): `evento_Id`, `evento_Nombre`, `compra_Id` (la compra con check-in que permite publicar), `usuario_Id`, `usuario_Nombre`, `foto_Url` (Supabase), `texto`, `likes`, `fecha`. Subcolección `likes/{uid}`: un like por persona.

### Puntos

- Pagar con tarjeta: 1 punto por cada ₡1 000.
- Check-in (asistir al evento): 10 puntos.
- Canjear: se descuentan los `puntos` del tipo de entrada por cada entrada.
- Like en el mural: 1 punto para el autor de la foto (no se puede dar like a la propia foto ni dos veces a la misma).

## Proceso principal (compra de entradas)

1. El cliente elige un evento (solo los *Próximos* con fecha futura) y un tipo de entrada.
2. Paga con tarjeta (simulado: cualquier número de 16 dígitos, no se guarda) o canjea puntos.
3. En **una transacción** de Firestore se registra la compra, se descuentan los cupos y se suman o restan los puntos. Si dos personas compran a la vez, Firestore repite la transacción y nunca se venden cupos de más.
4. Se muestra el ticket con el código QR y una notificación.
5. En la entrada del evento, el organizador escanea el QR (o escribe el código) y el ticket pasa de *Activa* a *Usada*, también con transacción, para que no se use dos veces.
6. En **Mis entradas** el cliente ve su historial y vuelve a abrir el QR. Al entrar, se le avisa de sus eventos de los próximos 7 días.

## Reportes

- **Mantenimiento de Lugares y de Eventos**: botón *Reporte PDF* con lo que se ve en la tabla (respeta las consultas).
- **Eventos por lugar y fecha** (`modulo_Reportes.html`): filtro por lugar y rango de fechas, agrupado por lugar. Exporta a PDF.
- **Ventas y canjes por evento** (`modulo_Reportes.html`): entradas vendidas, ingresos, entradas canjeadas, puntos canjeados y check-ins por evento, con totales. Exporta a PDF.
- **Tipos de entrada y cupos por evento** (`modulo_Reportes.html`, Saray): por tipo, entradas vendidas, disponibles y porcentaje vendido, con totales y filtro por evento. Exporta a PDF.
- **Mantenimiento de Tipos de entrada** y **Mural**: botón *Reporte PDF* con lo que se ve (respeta las consultas).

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

    O->>P: ♥ like
    P->>F: runTransaction
    F->>F: crea likes/{uid}, likes + 1, autor.puntos + 1
    F->>F: reglas: like nuevo y no es su propia foto
    F-->>P: ok (tiempo real para todos)

    C->>P: editar descripción / eliminar
    P->>F: update(texto) / delete
```

## Cómo probar

1. `firebase deploy` (sube la página, las reglas de `firestore.rules` y los índices).
1. **Usuarios**: en Authentication deben estar activos *Correo electrónico/contraseña* y *Google*. Crear una cuenta en `modulo_Usuarios.html` y, en Firestore, cambiar su `rol` a `Administrador`. Con esa cuenta, desde el módulo de Usuarios, convertir otra cuenta en `Organizador`.
1. **Tipos de entrada**: crear General y VIP para un evento. Probar que no deja superar la capacidad del lugar ni repetir la zona.
2. **Eventos**: crear un evento *Próximo* con fecha futura y una foto. Ver la foto en Supabase > Storage > `imagenes` y el campo `imagen_Url` en Firestore.
3. **Proceso principal**: elegir el evento (debe tener zonas creadas en *Zonas y precios*). Comprar con la tarjeta `4111 1111 1111 1111`: se descuentan cupos, se ganan puntos y aparece el QR.
4. Con puntos suficientes, comprar con *Canjear puntos*.
5. **Check-in**: copiar el código del ticket (o escanear el QR con la cámara de otro dispositivo) y validarlo. El ticket pasa a *Usada*; si se valida otra vez, sale error.
6. **Reportes**: revisar las tres tablas y exportar los PDF. En Lugares, Eventos y Tipos de entrada probar el botón *Reporte PDF*.
7. **Mural**: con una compra ya validada en el check-in, publicar una foto. Con otra cuenta, darle like (y quitarlo): sube y baja el contador. Los likes no dan puntos; al cerrar el mural, las 3 fotos con más likes ganan 500, 300 y 150 puntos.

## Conclusiones

### Logro de los objetivos

| Objetivo | Resultado |
| --- | --- |
| 1. Venta y canje con ticket QR | Logrado. La compra con tarjeta simulada y el canje con puntos descuentan cupos y puntos en una transacción, generan el QR y el check-in lo marca como Usada. |
| 2. Mantenimientos con CRUD, consultas y reportes | Logrado. Lugares, Eventos, Tipos de entrada y Publicaciones del mural tienen CRUD, consultas y reportes PDF. |
| 3. Mural y puntos | Logrado. Puntos por compra, asistencia y canje, y mural de fotos con likes para quienes hicieron check-in. |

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