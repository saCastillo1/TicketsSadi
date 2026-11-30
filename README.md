# Tickets Sadi

**Plataforma de boletería social para eventos de gran escala**

Proyecto final: ITI-621 Tecnologías y Sistemas Web III 
Profesor: Jorge Ruiz
Autoras: Diana y Saray Castillo


## Descripción

Plataforma web para vender entradas de conciertos, festivales y partidos. Cada evento tiene un **mural de recuerdos** donde solo los asistentes que hicieron check-in con su código QR pueden publicar fotos. Los usuarios ganan **puntos** por comprar, asistir y por las fotos con más likes, y los canjean por nuevas entradas.

## Módulos base

| # | Módulo | Página | Responsable |
|---|---|---|---|
| 1 | Usuarios | `modulo_Usuarios.html` | Diana y Saray |
| 2 | Mantenimientos: Eventos y Lugares | `modulo_Mantenimientos.html` | Diana |
| 2 | Mantenimientos: Tipos de entrada y Publicaciones del mural | `modulo_Mantenimientos.html` | Saray |
| 3 | Proceso principal: compra de entradas | `modulo_Proceso_Principal.html` | Diana y Saray |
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
    ├── js/proceso_Compra.js           compra, canje, ticket QR, check-in y Mis entradas
    ├── js/reportes.js
    ├── index.html                     inicio
    ├── modulo_Usuarios.html
    ├── modulo_Mantenimientos.html
    ├── mantenimiento_Lugares.html
    ├── mantenimiento_Eventos.html
    ├── modulo_Proceso_Principal.html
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

Mientras se termina el módulo de Usuarios, `firestore.rules` tiene una regla **temporal** (`abierto_Temporal()`) que permite escribir sin iniciar sesión hasta el 10 de diciembre de 2026. Sin sesión, la página de compra usa un **cliente de prueba** guardado en el navegador.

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

**usuarios** (de Saray): este módulo solo usa `rol` y `puntos`.

### Puntos

- Pagar con tarjeta: 1 punto por cada ₡1 000.
- Check-in (asistir al evento): 10 puntos.
- Canjear: se descuentan los `puntos` del tipo de entrada por cada entrada.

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
    participant P as modulo_Proceso_Principal.html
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

## Cómo probar

1. `firebase deploy` (sube la página y las reglas de `firestore.rules`).
2. **Eventos**: crear un evento *Próximo* con fecha futura y una foto. Ver la foto en Supabase > Storage > `imagenes` y el campo `imagen_Url` en Firestore.
3. **Proceso principal**: elegir el evento. Si no tiene tipos de entrada, usar *Crear tipos de entrada de prueba*. Comprar con la tarjeta `4111 1111 1111 1111`: se descuentan cupos, se ganan puntos y aparece el QR.
4. Con puntos suficientes, comprar con *Canjear puntos*.
5. **Check-in**: copiar el código del ticket (o escanear el QR con la cámara de otro dispositivo) y validarlo. El ticket pasa a *Usada*; si se valida otra vez, sale error.
6. **Reportes**: revisar ambas tablas y exportar los PDF. En Lugares y Eventos probar el botón *Reporte PDF*.
