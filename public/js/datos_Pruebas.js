// =========================================================
// Tickets Sadi - Preparar pruebas (Saray, solo Administrador)
// En un clic deja todo listo para probar en vivo:
//   1. Un evento que empieza en 10 minutos, aprobado, con su lugar reservado y el MURAL YA ABIERTO
//      (se cierra en 26 horas), con zonas VIP (con beneficios) y General.
//   2. Clientes reales de la app con una entrada usada (check-in hecho) para ese evento,
//      y fotos en el mural a su nombre, con likes distintos para que haya podio.
//   3. Puntos para el cliente elegido (para probar canjes y descuentos).
// Todo lo que crea queda marcado con demo: true (las reglas solo lo permiten al Administrador).
// =========================================================

const FOTOS_PRUEBA = [
	'img/eventos/bad_Bunny.webp', 'img/eventos/billie_Eilish.webp', 'img/eventos/sabrina_Carpenter.webp',
	'img/eventos/anuel_AA.webp', 'img/eventos/rauw_Alejandro.webp', 'img/eventos/bruno_Mars.webp',
	'img/eventos/de_La_Rose.webp', 'img/fondo_Concierto.jpg', 'img/fondo_Publico.jpg'
];
// likes de cada foto: bien distintos para que el podio (1.º, 2.º y 3.º) sea claro
const LIKES_PRUEBA = [27, 21, 16, 12, 9, 7, 5, 3, 2];

const modal_Pruebas = new bootstrap.Modal(document.querySelector('#modal_Pruebas'));
var clientes_Prueba = [];

document.querySelector('#btn_Preparar_Pruebas').addEventListener('click', function () {
	const db = firebase.firestore();
	db.collection('usuarios').where('rol', '==', 'Cliente').get().then(function (consulta) {
		clientes_Prueba = consulta.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(u => !u.deshabilitado)
			.sort((a, b) => String(a.nombre).localeCompare(b.nombre));
		if (!clientes_Prueba.length) { alert('No hay clientes registrados para usar en las pruebas.'); return; }
		document.querySelector('#cbo_Cliente_Puntos').innerHTML = clientes_Prueba.map(u =>
			'<option value="' + u.id + '">' + escapar_Texto(u.nombre) + ' · ' + escapar_Texto(u.correo || '') + ' · ' + (u.puntos || 0).toLocaleString('es-CR') + ' puntos</option>').join('');
		document.querySelector('#lbl_Participantes').textContent = 'Fotos en el mural de: ' +
			clientes_Prueba.slice(0, 6).map(u => u.nombre).join(', ') + '.';
		modal_Pruebas.show();
	}).catch(error => alert('No se pudieron leer los usuarios: ' + error.message));
});

document.querySelector('#form_Pruebas').addEventListener('submit', function (e) {
	e.preventDefault();
	const puntos = parseInt(document.querySelector('#txt_Puntos_Prueba').value, 10);
	if (!(puntos >= 0)) { alert('Escribe una cantidad de puntos válida.'); return; }
	const boton = document.querySelector('#btn_Confirmar_Pruebas');
	boton.disabled = true;
	boton.textContent = 'Preparando…';
	preparar_Pruebas(document.querySelector('#cbo_Cliente_Puntos').value, puntos)
		.then(function (r) {
			modal_Pruebas.hide();
			mostrar_Notificacion('Pruebas listas', '"' + r.evento + '" en ' + r.lugar + ' con el mural abierto, ' + r.fotos + ' fotos de ' + r.personas + ' personas y ' + puntos.toLocaleString('es-CR') + ' puntos para ' + r.cliente + '.', 'success');
		})
		.catch(error => alert('No se pudo preparar: ' + error.message))
		.finally(function () { boton.disabled = false; boton.textContent = 'Preparar'; });
});

function preparar_Pruebas(uid_Puntos, puntos) {
	const db = firebase.firestore();
	const marca = firebase.firestore.FieldValue.serverTimestamp;
	const inicio = new Date(Date.now() + 10 * 60000);            // empieza en 10 minutos
	const cierre_Mural = new Date(Date.now() + 26 * 3600000);   // el mural queda abierto hasta mañana

	return Promise.all([db.collection('lugares').get(), db.collection('eventos').get()]).then(function (consultas) {
		const lugares = consultas[0].docs.map(d => Object.assign({ id: d.id }, d.data()));
		const eventos = consultas[1].docs.map(d => Object.assign({ id: d.id }, d.data()));
		// un lugar libre hoy (un lugar, un evento por día)
		const lugar = lugares.find(l => !evento_Que_Ocupa(eventos, l.id, inicio, null));
		if (!lugar) throw new Error('Todos los lugares están ocupados hoy.');
		const clave = clave_Reserva(lugar.id, inicio);
		return db.collection('reservas').doc(clave).get().then(function (reserva) {
			if (reserva.exists) throw new Error(lugar.nombre + ' ya tiene una reserva hoy. Intenta de nuevo.');
			return armar_Lote(db, marca, lugar, clave, inicio, cierre_Mural, uid_Puntos, puntos);
		});
	});
}

function armar_Lote(db, marca, lugar, clave, inicio, cierre_Mural, uid_Puntos, puntos) {
	const lote = db.batch();
	const ref_Evento = db.collection('eventos').doc();
	const nombre = 'Noche de prueba: mural en vivo';
	const fecha = firebase.firestore.Timestamp.fromDate(inicio);

	lote.set(db.collection('reservas').doc(clave), { lugar_Id: lugar.id, evento_Id: ref_Evento.id, organizador_Uid: uid_Sesion(), fecha: marca() });
	lote.set(ref_Evento, {
		nombre: nombre,
		subtitulo: 'Evento para probar el mural, los premios y los puntos',
		categoria: 'Concierto',
		lugar_Id: lugar.id,
		lugar_Nombre: lugar.nombre,
		fecha_Evento: fecha,
		descripcion: 'Evento de prueba creado desde el panel de administración.',
		estado: 'Próximo',
		aprobacion: 'Aprobado',
		destacado: false,
		imagen_Url: 'img/fondo_Concierto.jpg',
		creador_Uid: uid_Sesion(),
		mural_Cerrado: false,
		mural_Cierre: firebase.firestore.Timestamp.fromDate(cierre_Mural),   // mural abierto desde ya
		fecha_Creacion: marca()
	});

	const ref_VIP = db.collection('tipos_entrada').doc();
	const ref_General = db.collection('tipos_entrada').doc();
	lote.set(ref_VIP, { evento_Id: ref_Evento.id, evento_Nombre: nombre, nombre: 'VIP', precio: 50000, cupos: 100, puntos: puntos_Canje(50000),
		beneficios: ['meet', 'backstage', 'anticipada', 'barra', 'merch'], fecha_Creacion: marca() });
	lote.set(ref_General, { evento_Id: ref_Evento.id, evento_Nombre: nombre, nombre: 'General', precio: 15000, cupos: 500, puntos: puntos_Canje(15000),
		beneficios: [], fecha_Creacion: marca() });

	// hasta 6 clientes reales: cada uno con su entrada usada (check-in) y fotos en el mural
	const participantes = clientes_Prueba.slice(0, 6);
	let foto = 0;
	participantes.forEach(function (u, i) {
		const ref_Compra = db.collection('compras').doc();
		lote.set(ref_Compra, {
			cliente_Uid: u.id, cliente_Nombre: u.nombre,
			evento_Id: ref_Evento.id, evento_Nombre: nombre, evento_Fecha: fecha, lugar_Nombre: lugar.nombre,
			tipo_Id: ref_General.id, tipo_Nombre: 'General', beneficios: [],
			cantidad: 1, precio_Unitario: 15000, total: 15000, metodo_Pago: 'Tarjeta',
			puntos_Usados: 0, puntos_Ganados: 15,
			estado: 'Usada', fecha_Compra: marca(), fecha_Uso: marca(), demo: true
		});
		lote.update(db.collection('usuarios').doc(u.id), { coleccion_Eventos: firebase.firestore.FieldValue.arrayUnion(ref_Evento.id) });
		// los primeros suben 2 fotos (así una persona puede tener varias en el podio), los demás 1
		const cuantas = i < 2 ? 2 : 1;
		for (let k = 0; k < cuantas && foto < FOTOS_PRUEBA.length; k++, foto++) {
			lote.set(db.collection('publicaciones').doc(), {
				evento_Id: ref_Evento.id, evento_Nombre: nombre, compra_Id: ref_Compra.id,
				usuario_Id: u.id, usuario_Nombre: u.nombre,
				foto_Url: FOTOS_PRUEBA[foto], texto: '',
				likes: LIKES_PRUEBA[foto] || 1,
				fecha: firebase.firestore.Timestamp.fromDate(new Date(Date.now() - (FOTOS_PRUEBA.length - foto) * 60000)),
				demo: true
			});
		}
	});

	// puntos para el cliente elegido
	lote.update(db.collection('usuarios').doc(uid_Puntos), { puntos: puntos });

	const elegido = clientes_Prueba.find(u => u.id === uid_Puntos);
	return lote.commit().then(() => ({
		evento: nombre, lugar: lugar.nombre, fotos: foto, personas: participantes.length,
		cliente: elegido ? elegido.nombre : 'el cliente'
	}));
}
