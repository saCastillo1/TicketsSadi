// =========================================================
// Tickets Sadi - Carga de eventos de demostración (Saray)
// Solo el Administrador. Crea lugares, eventos y tipos de entrada de ejemplo.
// Si un lugar o evento con el mismo nombre ya existe, no lo repite.
// Proyecto académico: los artistas son reales solo como ejemplo; la venta es simulada.
// =========================================================

const demo_Lugares = [
	{ nombre: 'Estadio Nacional', provincia: 'San José', direccion: 'Parque Metropolitano La Sabana', capacidad: 35000 },
	{ nombre: 'Parque Viva', provincia: 'Alajuela', direccion: 'La Guácima', capacidad: 20000 },
	{ nombre: 'Estadio Ricardo Saprissa', provincia: 'San José', direccion: 'Tibás', capacidad: 23000 },
	{ nombre: 'Palacio de los Deportes', provincia: 'Heredia', direccion: 'Heredia centro', capacidad: 5000 },
	{ nombre: 'Teatro Nacional', provincia: 'San José', direccion: 'Avenida 2, San José', capacidad: 1100 },
	{ nombre: 'Teatro Popular Melico Salazar', provincia: 'San José', direccion: 'Avenida 2, San José', capacidad: 1000 }
];

// zonas: [nombre, precio en colones, cupos]; los puntos se calculan del precio
const zonas_Estadio = [['VIP', 120000, 2000], ['Gramilla', 75000, 8000], ['Preferencial', 55000, 9000], ['General', 35000, 14000]];
const zonas_Parque = [['VIP', 95000, 1500], ['Gramilla', 60000, 6000], ['Preferencial', 45000, 5000], ['General', 30000, 7000]];
const zonas_Futbol = [['Platea', 25000, 4000], ['Preferencial', 15000, 7000], ['General', 8000, 10000]];
const zonas_Cancha = [['Platea', 18000, 1000], ['Preferencial', 12000, 1500], ['General', 6000, 2500]];
const zonas_Teatro = [['Platea', 30000, 300], ['Preferencial', 20000, 350], ['General', 12000, 300]];
// Saray: beneficios de demostración según la zona y el tipo de evento (como en la vida real:
// el VIP de estadio es el paquete más completo; en fútbol la Platea incluye parqueo)
function beneficios_Demo(categoria, zona, precio) {
	if (categoria === 'Concierto' && zona === 'VIP') {
		return precio >= 100000
			? ['meet', 'anticipada', 'lounge', 'barra', 'merch', 'parqueo']
			: ['anticipada', 'barra', 'merch'];
	}
	if (categoria === 'Concierto' && zona === 'Preferencial') return ['anticipada'];
	if (categoria === 'Deporte' && zona === 'Platea') return ['parqueo', 'anticipada'];
	return [];
}

const zonas_Familiar = [['Platea', 15000, 300], ['General', 8000, 600]];

const demo_Eventos = [
	// ---------- Conciertos (destacados en el carrusel) ----------
	{ nombre: 'Bad Bunny', subtitulo: 'DeBÍ TiRAR MáS FOToS World Tour', categoria: 'Concierto', lugar: 'Estadio Nacional', fecha: '2027-02-20T20:00', destacado: true, imagen: 'bad_Bunny.webp', zonas: zonas_Estadio,
	  descripcion: 'El Conejo Malo llega a Costa Rica con su gira mundial de estadios.' },
	{ nombre: 'Billie Eilish', subtitulo: 'Hit Me Hard and Soft: The Tour', categoria: 'Concierto', lugar: 'Estadio Nacional', fecha: '2027-03-13T20:00', destacado: true, imagen: 'billie_Eilish.webp', zonas: zonas_Estadio,
	  descripcion: 'Una noche íntima y explosiva con los éxitos de Hit Me Hard and Soft.' },
	{ nombre: 'Sabrina Carpenter', subtitulo: "Short n' Sweet Tour", categoria: 'Concierto', lugar: 'Parque Viva', fecha: '2027-01-23T20:00', destacado: true, imagen: 'sabrina_Carpenter.webp', zonas: zonas_Parque,
	  descripcion: 'Pop, brillo y mucho estilo en la gira de Short n\' Sweet.' },
	{ nombre: 'Bruno Mars', subtitulo: 'The Romantic Tour', categoria: 'Concierto', lugar: 'Estadio Nacional', fecha: '2027-04-10T20:00', destacado: true, imagen: 'bruno_Mars.webp', zonas: zonas_Estadio,
	  descripcion: 'Funk, soul y romance: la primera gira de estadios de Bruno Mars en casi una década.' },
	{ nombre: 'Anuel AA', subtitulo: 'Real Hasta la Muerte 2 Tour', categoria: 'Concierto', lugar: 'Parque Viva', fecha: '2027-02-06T21:00', destacado: true, imagen: 'anuel_AA.webp', zonas: zonas_Parque,
	  descripcion: 'El trap y el reguetón de Anuel AA con su gira Real Hasta la Muerte 2.' },
	{ nombre: 'Rauw Alejandro', subtitulo: 'Cosa Nuestra World Tour', categoria: 'Concierto', lugar: 'Parque Viva', fecha: '2027-03-27T21:00', destacado: true, imagen: 'rauw_Alejandro.webp', zonas: zonas_Parque,
	  descripcion: 'Baile, luces y la energía de Cosa Nuestra en vivo.' },
	{ nombre: 'De La Rose', subtitulo: 'En concierto', categoria: 'Concierto', lugar: 'Parque Viva', fecha: '2027-05-08T20:00', destacado: true, imagen: 'de_La_Rose.webp', zonas: zonas_Parque,
	  descripcion: 'La nueva voz urbana llega con un show lleno de actitud.' },

	// ---------- Deportes ----------
	{ nombre: 'Clásico: Saprissa vs. Alajuelense', subtitulo: 'Campeonato Nacional', categoria: 'Deporte', lugar: 'Estadio Ricardo Saprissa', fecha: '2027-01-17T18:00', destacado: false, imagen: 'futbol_Aficion.jpg', zonas: zonas_Futbol,
	  descripcion: 'El partido más esperado del fútbol costarricense.' },
	{ nombre: 'Costa Rica vs. México', subtitulo: 'Partido amistoso internacional', categoria: 'Deporte', lugar: 'Estadio Nacional', fecha: '2027-03-24T20:00', destacado: false, imagen: 'futbol_Estadio.jpg', zonas: zonas_Futbol,
	  descripcion: 'La Selección recibe a México en La Sabana.' },
	{ nombre: 'Final de la Liga de Baloncesto', subtitulo: 'Juego por el título', categoria: 'Deporte', lugar: 'Palacio de los Deportes', fecha: '2027-02-13T19:00', destacado: false, imagen: 'baloncesto.jpg', zonas: zonas_Cancha,
	  descripcion: 'Los dos mejores equipos del país se juegan el campeonato.' },

	// ---------- Teatro y comedia ----------
	{ nombre: 'El Rey León', subtitulo: 'El musical', categoria: 'Teatro y comedia', lugar: 'Teatro Nacional', fecha: '2027-01-30T19:00', destacado: false, imagen: 'rey_Leon.webp', zonas: zonas_Teatro,
	  descripcion: 'El musical que ha conquistado al mundo, con vestuario y escenografía espectaculares.' },
	{ nombre: 'Noche de Stand-Up', subtitulo: 'Comedia en vivo', categoria: 'Teatro y comedia', lugar: 'Teatro Popular Melico Salazar', fecha: '2027-02-12T20:00', destacado: false, imagen: 'comedia.jpg', zonas: zonas_Teatro,
	  descripcion: 'Los mejores comediantes del país en una sola noche.' },
	{ nombre: 'Viaje al Cielo Azul', subtitulo: 'Obra de teatro', categoria: 'Teatro y comedia', lugar: 'Teatro Nacional', fecha: '2027-04-17T19:30', destacado: false, imagen: 'teatro_Obra.webp', zonas: zonas_Teatro,
	  descripcion: 'Una comedia poética sobre un grupo de viajeros que persiguen sus sueños.' },

	// ---------- Familiar ----------
	{ nombre: 'Pastorela de Navidad', subtitulo: 'Teatro infantil', categoria: 'Familiar', lugar: 'Teatro Popular Melico Salazar', fecha: '2026-12-19T18:00', destacado: false, imagen: 'pastorela.png', zonas: zonas_Familiar,
	  descripcion: 'La tradicional pastorela navideña para toda la familia.' },
	{ nombre: 'El Gran Circo de las Estrellas', subtitulo: 'Show familiar', categoria: 'Familiar', lugar: 'Parque Viva', fecha: '2027-01-09T16:00', destacado: false, imagen: 'circo.jpg', zonas: zonas_Familiar,
	  descripcion: 'Acróbatas, payasos y magia bajo la carpa.' },
	{ nombre: 'Mimos: El Silencio que Ríe', subtitulo: 'Teatro para niños', categoria: 'Familiar', lugar: 'Teatro Nacional', fecha: '2027-03-06T11:00', destacado: false, imagen: 'mimos.png', zonas: zonas_Familiar,
	  descripcion: 'Un divertido espectáculo de mimos sin palabras.' },
	{ nombre: 'Marionetas del Bosque Encantado', subtitulo: 'Teatro de títeres', categoria: 'Familiar', lugar: 'Teatro Nacional', fecha: '2027-02-27T11:00', destacado: false, imagen: 'marionetas.jpg', zonas: zonas_Familiar,
	  descripcion: 'Un cuento con marionetas para los más pequeños.' }
];

// Saray: cada evento queda aprobado y con su reserva de lugar para ese día
// (un lugar, un evento por día). Los eventos que ya existían sin reserva también la reciben,
// y cada perfil recibe en su colección los eventos que ya había comprado.
function cargar_Demostracion(uid) {
	const db = firebase.firestore();
	const marca = firebase.firestore.FieldValue.serverTimestamp;

	return Promise.all([db.collection('lugares').get(), db.collection('eventos').get(), db.collection('reservas').get(), db.collection('compras').get(), db.collection('tipos_entrada').get()]).then(function (consultas) {
		const lugares_Por_Nombre = {};
		consultas[0].forEach(doc => { lugares_Por_Nombre[doc.data().nombre] = { id: doc.id, nombre: doc.data().nombre }; });
		const eventos_Existentes = {};
		const reservadas = {};
		consultas[2].forEach(doc => { reservadas[doc.id] = true; });

		const lote = db.batch();
		// Saray: estos cambios van uno por uno (no en el lote): si alguno falla, los demás sí se guardan
		const cambios_Sueltos = [];
		let creados = { lugares: 0, eventos: 0, tipos: 0, reservas: 0 };

		function reservar(clave, evento_Id, lugar_Id) {
			lote.set(db.collection('reservas').doc(clave), { lugar_Id: lugar_Id, evento_Id: evento_Id, organizador_Uid: uid, fecha: marca() });
			reservadas[clave] = true;
			creados.reservas++;
		}

		// eventos que ya estaban: se les crea la reserva que les falta (si el día está libre)
		consultas[1].forEach(function (doc) {
			const ev = doc.data();
			eventos_Existentes[ev.nombre] = true;
			if (!ev.lugar_Id || !ev.fecha_Evento || ev.estado === 'Cancelado') return;
			const clave = clave_Reserva(ev.lugar_Id, ev.fecha_Evento.toDate());
			if (reservadas[clave]) return;
			reservadas[clave] = true;
			cambios_Sueltos.push(function () {
				return db.collection('reservas').doc(clave).set({ lugar_Id: ev.lugar_Id, evento_Id: doc.id, organizador_Uid: uid, fecha: marca() })
					.then(function () { creados.reservas++; });
			});
		});

		demo_Lugares.forEach(function (l) {
			if (lugares_Por_Nombre[l.nombre]) return;
			const ref = db.collection('lugares').doc();
			lote.set(ref, Object.assign({}, l, { fecha_Creacion: marca() }));
			lugares_Por_Nombre[l.nombre] = { id: ref.id, nombre: l.nombre };
			creados.lugares++;
		});

		demo_Eventos.forEach(function (ev) {
			if (eventos_Existentes[ev.nombre]) return;
			const lugar = lugares_Por_Nombre[ev.lugar];
			const fecha = new Date(ev.fecha);
			const clave = clave_Reserva(lugar.id, fecha);
			if (reservadas[clave]) return;   // ese lugar ya está ocupado ese día
			const ref_Evento = db.collection('eventos').doc();
			reservar(clave, ref_Evento.id, lugar.id);
			lote.set(ref_Evento, {
				nombre: ev.nombre,
				subtitulo: ev.subtitulo,
				categoria: ev.categoria,
				lugar_Id: lugar.id,
				lugar_Nombre: lugar.nombre,
				fecha_Evento: firebase.firestore.Timestamp.fromDate(fecha),
				descripcion: ev.descripcion,
				estado: 'Próximo',
				aprobacion: 'Aprobado',
				destacado: ev.destacado,
				imagen_Url: 'img/eventos/' + ev.imagen,
				creador_Uid: uid,
				fecha_Creacion: marca()
			});
			creados.eventos++;

			ev.zonas.forEach(function (z) {
				lote.set(db.collection('tipos_entrada').doc(), {
					evento_Id: ref_Evento.id,
					evento_Nombre: ev.nombre,
					nombre: z[0],
					precio: z[1],
					cupos: z[2],
					puntos: puntos_Canje(z[1]),   // regla de la app: ₡35 000 = 200 puntos
					beneficios: beneficios_Demo(ev.categoria, z[0], z[1]),
					fecha_Creacion: marca()
				});
				creados.tipos++;
			});
		});

		// zonas que ya existían sin beneficios: reciben los de demostración
		const categoria_De = {};
		consultas[1].forEach(doc => { categoria_De[doc.id] = doc.data().categoria; });
		creados.beneficios = 0;
		consultas[4].forEach(function (doc) {
			const t = doc.data();
			const cambios = {};
			// puntos de canje con la regla nueva (precio ÷ 175)
			if (t.puntos !== puntos_Canje(t.precio)) cambios.puntos = puntos_Canje(t.precio);
			if (!(t.beneficios && t.beneficios.length)) {
				const lista = beneficios_Demo(categoria_De[t.evento_Id], t.nombre, t.precio);
				if (lista.length) { cambios.beneficios = lista; creados.beneficios++; }
			}
			if (Object.keys(cambios).length) cambios_Sueltos.push(function () { return doc.ref.update(cambios); });
		});

		// colección pública de cada perfil: los eventos que cada cliente ya había comprado
		const por_Cliente = {};
		consultas[3].forEach(function (doc) {
			const c = doc.data();
			if (!c.cliente_Uid || !c.evento_Id) return;
			(por_Cliente[c.cliente_Uid] = por_Cliente[c.cliente_Uid] || new Set()).add(c.evento_Id);
		});
		Object.keys(por_Cliente).forEach(function (uid) {
			const eventos_Cliente = [...por_Cliente[uid]];
			cambios_Sueltos.push(function () {
				return db.collection('usuarios').doc(uid).update({ coleccion_Eventos: firebase.firestore.FieldValue.arrayUnion.apply(null, eventos_Cliente) });
			});
		});

		return lote.commit().then(function () {
			// cuentas borradas o con datos viejos se saltan sin detener la carga
			return Promise.allSettled(cambios_Sueltos.map(fn => fn()));
		}).then(function (resultados) {
			creados.saltados = resultados.filter(x => x.status === 'rejected').length;
			resultados.filter(x => x.status === 'rejected').forEach(x => console.warn('Demostración: se saltó un cambio', x.reason));
			return creados;
		});
	});
}
