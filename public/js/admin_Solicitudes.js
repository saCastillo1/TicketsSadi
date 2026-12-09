// =========================================================
// Tickets Sadi - Solicitudes del área administrativa (Saray)
// 1) Eventos por aprobar: un Organizador crea un evento, reserva el lugar ese día y queda
//    "Pendiente". El Administrador lo aprueba (sale en la cartelera) o lo rechaza (se libera el lugar).
// 2) Lugares nuevos: el Organizador pide un lugar que no existe; al aprobarlo se crea.
// El Organizador ve aquí el estado de sus propias solicitudes.
// =========================================================

var db = firebase.apps[0].firestore();

const DIAS_URGENTE = 14;
const modal_Rechazo = new bootstrap.Modal(document.querySelector('#modal_Rechazo'));

var perfil_Gestor = null;
var es_Admin = false;
var lista_Eventos = [];
var lista_Solicitudes = [];
var lista_Lugares = [];
var lista_Tipos = [];
var nombres_Usuarios = {};     // uid -> { nombre, correo }
var rechazo_Actual = null;     // { tipo: 'evento' | 'lugar', id }

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;
	es_Admin = perfil.rol === 'Administrador';
	if (!es_Admin) {
		document.querySelector('#titulo_Eventos').textContent = 'Mis eventos por aprobar';
		document.querySelector('#titulo_Lugares').textContent = 'Mis solicitudes de lugar';
	}

	const eventos = es_Admin ? db.collection('eventos') : db.collection('eventos').where('creador_Uid', '==', perfil.uid);
	eventos.onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	}, mostrar_Error);

	const solicitudes = es_Admin ? db.collection('solicitudes_Lugar') : db.collection('solicitudes_Lugar').where('organizador_Uid', '==', perfil.uid);
	solicitudes.onSnapshot(function (consulta) {
		lista_Solicitudes = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	}, mostrar_Error);

	db.collection('lugares').onSnapshot(function (consulta) {
		lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	});
	db.collection('tipos_entrada').onSnapshot(function (consulta) {
		lista_Tipos = consulta.docs.map(doc => doc.data());
		mostrar_Todo();
	});
	if (es_Admin) {
		db.collection('usuarios').onSnapshot(function (consulta) {
			consulta.docs.forEach(doc => { nombres_Usuarios[doc.id] = doc.data(); });
			mostrar_Todo();
		});
	}
});

function mostrar_Error(error) {
	document.querySelector('#lista_Eventos').innerHTML = '<p class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</p>';
}

function nombre_Organizador(uid) {
	if (!es_Admin) return perfil_Gestor.nombre;
	return nombres_Usuarios[uid] ? nombres_Usuarios[uid].nombre : 'Organizador';
}

function dias_Para(fecha) {
	return Math.ceil((fecha - new Date()) / 86400000);
}

function mostrar_Todo() {
	if (!perfil_Gestor) return;
	const eventos_Pendientes = lista_Eventos
		.filter(ev => aprobacion_De(ev) === 'Pendiente' && ev.fecha_Evento)
		.sort((a, b) => a.fecha_Evento.toMillis() - b.fecha_Evento.toMillis());
	const lugares_Pendientes = lista_Solicitudes
		.filter(s => s.estado === 'Pendiente')
		.sort((a, b) => (a.fecha ? a.fecha.toMillis() : 0) - (b.fecha ? b.fecha.toMillis() : 0));

	document.querySelector('#num_Eventos').textContent = eventos_Pendientes.length;
	document.querySelector('#num_Lugares').textContent = lugares_Pendientes.length;

	mostrar_Eventos(eventos_Pendientes);
	mostrar_Lugares(lugares_Pendientes);
	mostrar_Historial();
}

function mostrar_Eventos(pendientes) {
	const contenedor = document.querySelector('#lista_Eventos');
	if (!pendientes.length) {
		contenedor.innerHTML = '<p class="admin_Vacio"><i class="bi bi-check2-circle"></i> No hay eventos esperando aprobación.</p>';
		return;
	}
	contenedor.innerHTML = pendientes.map(function (ev) {
		const fecha = ev.fecha_Evento.toDate();
		const dias = dias_Para(fecha);
		const urgente = dias <= DIAS_URGENTE;
		const zonas = lista_Tipos.filter(t => t.evento_Id === ev.id).length;
		const lugar = lista_Lugares.find(l => l.id === ev.lugar_Id);
		return '<article class="admin_Solicitud' + (urgente ? ' urgente' : '') + '">' +
			'<div class="admin_Solicitud_Fecha"><strong>' + fecha.getDate() + '</strong>' +
				fecha.toLocaleDateString('es-CR', { month: 'short' }) + '<small>' + fecha.getFullYear() + '</small></div>' +
			'<div class="admin_Solicitud_Datos">' +
				'<div class="d-flex flex-wrap align-items-center gap-2"><h3>' + escapar_Texto(ev.nombre) + '</h3>' +
					(urgente ? '<span class="admin_Estado rojo">Urgente · faltan ' + Math.max(dias, 0) + ' días</span>'
						: '<span class="admin_Estado gris">Faltan ' + dias + ' días</span>') + '</div>' +
				'<p><i class="bi bi-person"></i> ' + escapar_Texto(nombre_Organizador(ev.creador_Uid)) +
					' · <i class="bi bi-geo-alt"></i> ' + escapar_Texto(ev.lugar_Nombre) + (lugar ? ' (' + lugar.capacidad.toLocaleString('es-CR') + ' personas)' : '') +
					' · <i class="bi bi-clock"></i> ' + fecha.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }) + '</p>' +
				'<p class="admin_Solicitud_Extra"><span><i class="bi bi-tag"></i> ' + escapar_Texto(ev.categoria) + '</span>' +
					'<span><i class="bi bi-lock"></i> Lugar reservado ese día</span>' +
					'<span class="' + (zonas ? '' : 'text-warning') + '"><i class="bi bi-ticket-perforated"></i> ' + (zonas ? zonas + ' zona(s) con precio' : 'Todavía sin zonas') + '</span></p>' +
			'</div>' +
			'<div class="admin_Solicitud_Botones">' + (es_Admin
				? '<button type="button" class="boton_Admin" onclick="aprobar_Evento(\'' + ev.id + '\')"><i class="bi bi-check-lg"></i>Aprobar</button>' +
				  '<button type="button" class="boton_Admin secundario peligro" onclick="pedir_Rechazo(\'evento\', \'' + ev.id + '\')"><i class="bi bi-x-lg"></i>Rechazar</button>'
				: '<span class="admin_Estado ambar">Esperando al Administrador</span>') +
			'</div>' +
		'</article>';
	}).join('');
}

function mostrar_Lugares(pendientes) {
	const contenedor = document.querySelector('#lista_Lugares');
	if (!pendientes.length) {
		contenedor.innerHTML = '<p class="admin_Vacio"><i class="bi bi-check2-circle"></i> No hay lugares nuevos por revisar.</p>';
		return;
	}
	contenedor.innerHTML = pendientes.map(function (s) {
		const repetido = lista_Lugares.find(l => l.provincia === s.provincia && normalizar_Texto(l.nombre) === normalizar_Texto(s.nombre));
		return '<article class="admin_Solicitud">' +
			'<div class="admin_Solicitud_Fecha icono"><i class="bi bi-building-add"></i></div>' +
			'<div class="admin_Solicitud_Datos">' +
				'<div class="d-flex flex-wrap align-items-center gap-2"><h3>' + escapar_Texto(s.nombre) + '</h3>' +
					(repetido ? '<span class="admin_Estado rojo">Ya existe en ' + escapar_Texto(s.provincia) + '</span>' : '') + '</div>' +
				'<p><i class="bi bi-geo-alt"></i> ' + escapar_Texto(s.direccion) + ', ' + escapar_Texto(s.provincia) +
					' · <i class="bi bi-people"></i> ' + s.capacidad.toLocaleString('es-CR') + ' personas</p>' +
				'<p class="admin_Solicitud_Extra"><span><i class="bi bi-person"></i> ' + escapar_Texto(s.organizador_Nombre) + '</span>' +
					'<span><i class="bi bi-calendar"></i> Pedido el ' + (s.fecha ? s.fecha.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) : 'hoy') + '</span></p>' +
				(s.nota ? '<p class="admin_Solicitud_Nota">"' + escapar_Texto(s.nota) + '"</p>' : '') +
			'</div>' +
			'<div class="admin_Solicitud_Botones">' + (es_Admin
				? '<button type="button" class="boton_Admin" onclick="aprobar_Lugar(\'' + s.id + '\')"' + (repetido ? ' disabled' : '') + '><i class="bi bi-check-lg"></i>Aprobar</button>' +
				  '<button type="button" class="boton_Admin secundario peligro" onclick="pedir_Rechazo(\'lugar\', \'' + s.id + '\')"><i class="bi bi-x-lg"></i>Rechazar</button>'
				: '<span class="admin_Estado ambar">Esperando al Administrador</span>' +
				  '<button type="button" class="boton_Admin secundario" onclick="retirar_Solicitud(\'' + s.id + '\')">Retirar</button>') +
			'</div>' +
		'</article>';
	}).join('');
}

function mostrar_Historial() {
	const filas = [];
	lista_Eventos.filter(ev => aprobacion_De(ev) !== 'Pendiente' && ev.fecha_Respuesta).forEach(ev => filas.push({
		fecha: ev.fecha_Respuesta.toMillis(), texto: 'Evento: ' + ev.nombre, uid: ev.creador_Uid,
		estado: aprobacion_De(ev) === 'Aprobado' ? 'Aprobada' : 'Rechazada', motivo: ev.motivo_Rechazo || ''
	}));
	lista_Solicitudes.filter(s => s.estado !== 'Pendiente').forEach(s => filas.push({
		fecha: s.fecha_Respuesta ? s.fecha_Respuesta.toMillis() : 0, texto: 'Lugar: ' + s.nombre, nombre: s.organizador_Nombre,
		estado: s.estado, motivo: s.motivo_Rechazo || ''
	}));
	filas.sort((a, b) => b.fecha - a.fecha);

	const tabla = document.querySelector('#tabla_Historial');
	if (!filas.length) {
		tabla.innerHTML = '<tr><td colspan="4" class="admin_Vacio">Todavía no hay solicitudes respondidas.</td></tr>';
		return;
	}
	tabla.innerHTML = filas.slice(0, 15).map(f =>
		'<tr><td>' + escapar_Texto(f.texto) + '<br><small class="text-muted">' + (f.fecha ? new Date(f.fecha).toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' }) : '') + '</small></td>' +
		'<td>' + escapar_Texto(f.nombre || nombre_Organizador(f.uid)) + '</td>' +
		'<td><span class="admin_Estado ' + (f.estado === 'Aprobada' ? 'verde' : 'rojo') + '">' + f.estado + '</span></td>' +
		'<td class="small">' + escapar_Texto(f.motivo) + '</td></tr>').join('');
}

// ---------------- acciones del Administrador ----------------
function aprobar_Evento(id) {
	const ev = lista_Eventos.find(x => x.id === id);
	if (!ev) return;
	// por seguridad: que ningún otro evento aprobado ocupe ese lugar ese día
	const choque = evento_Que_Ocupa(lista_Eventos.filter(x => aprobacion_De(x) === 'Aprobado'), ev.lugar_Id, ev.fecha_Evento.toDate(), ev.id);
	if (choque) { alert('No se puede aprobar: "' + choque.nombre + '" ya ocupa ' + ev.lugar_Nombre + ' ese día.'); return; }
	confirmar('"' + ev.nombre + '" saldrá en la cartelera y se podrán comprar entradas.', { titulo: 'Aprobar evento', boton: 'Aprobar' }).then(function (ok) {
	if (!ok) return;
	db.collection('eventos').doc(id).update({
		aprobacion: 'Aprobado',
		publicado: false,   // el organizador lo publica cuando termine los últimos detalles
		motivo_Rechazo: '',
		fecha_Respuesta: firebase.firestore.FieldValue.serverTimestamp()
	})
		.then(function () {
			mostrar_Notificacion('Evento aprobado', ev.nombre + ': el organizador lo publicará cuando esté listo.', 'success');
			// aviso al organizador
			if (ev.creador_Uid) crear_Notificacion(ev.creador_Uid, '¡Tu evento fue aprobado!', '"' + ev.nombre + '" ya tiene su lugar confirmado. Revisa los últimos detalles y publícalo desde el Catálogo cuando esté listo.', 'bi-check-circle', 'admin_Catalogo.html').catch(function () {});
		})
		.catch(error => alert('No se pudo aprobar: ' + error.message));
	});
}

function aprobar_Lugar(id) {
	const s = lista_Solicitudes.find(x => x.id === id);
	if (!s) return;
	const repetido = lista_Lugares.find(l => l.provincia === s.provincia && normalizar_Texto(l.nombre) === normalizar_Texto(s.nombre));
	if (repetido) { alert('Ya existe "' + repetido.nombre + '" en ' + repetido.provincia + '.'); return; }
	confirmar('Se creará "' + s.nombre + '" (' + s.provincia + ', ' + s.capacidad.toLocaleString('es-CR') + ' personas) y quedará disponible para todos los organizadores.', { titulo: 'Aprobar lugar', boton: 'Aprobar' }).then(function (ok) {
	if (!ok) return;
	const lote = db.batch();
	const ref_Lugar = db.collection('lugares').doc();
	const marca = firebase.firestore.FieldValue.serverTimestamp();
	lote.set(ref_Lugar, { nombre: s.nombre, provincia: s.provincia, direccion: s.direccion, capacidad: s.capacidad, fecha_Creacion: marca });
	lote.update(db.collection('solicitudes_Lugar').doc(id), { estado: 'Aprobada', lugar_Id: ref_Lugar.id, fecha_Respuesta: marca });
	lote.commit()
		.then(function () {
			mostrar_Notificacion('Lugar aprobado', s.nombre + ' ya está disponible para los eventos.', 'success');
			if (s.organizador_Uid) crear_Notificacion(s.organizador_Uid, 'Tu lugar fue aprobado', '"' + s.nombre + '" ya está disponible para tus eventos.', 'bi-geo-alt', 'admin_Lugares.html').catch(function () {});
		})
		.catch(error => alert('No se pudo aprobar: ' + error.message));
	});
}

function pedir_Rechazo(tipo, id) {
	rechazo_Actual = { tipo: tipo, id: id };
	const nombre = tipo === 'evento'
		? (lista_Eventos.find(x => x.id === id) || {}).nombre
		: (lista_Solicitudes.find(x => x.id === id) || {}).nombre;
	document.querySelector('#lbl_Rechazo').textContent = tipo === 'evento'
		? 'Se rechazará "' + nombre + '" y su lugar quedará libre ese día para otros eventos.'
		: 'Se rechazará la solicitud del lugar "' + nombre + '".';
	document.querySelector('#txt_Motivo').value = '';
	modal_Rechazo.show();
}

document.querySelector('#form_Rechazo').addEventListener('submit', function (e) {
	e.preventDefault();
	const motivo = document.querySelector('#txt_Motivo').value.trim();
	if (!motivo || !rechazo_Actual) return;
	const boton = document.querySelector('#btn_Confirmar_Rechazo');
	boton.disabled = true;
	const marca = firebase.firestore.FieldValue.serverTimestamp();
	const lote = db.batch();

	if (rechazo_Actual.tipo === 'evento') {
		const ev = lista_Eventos.find(x => x.id === rechazo_Actual.id);
		lote.update(db.collection('eventos').doc(ev.id), { aprobacion: 'Rechazado', motivo_Rechazo: motivo, fecha_Respuesta: marca });
		// se libera el lugar ese día
		lote.delete(db.collection('reservas').doc(clave_Reserva(ev.lugar_Id, ev.fecha_Evento.toDate())));
		// aviso al organizador
		if (ev.creador_Uid) lote.set(db.collection('usuarios').doc(ev.creador_Uid).collection('notificaciones').doc(),
			datos_Notificacion('Tu evento no fue aprobado', '"' + ev.nombre + '": ' + motivo, 'bi-x-circle', 'admin_Solicitudes.html'));
	} else {
		const s = lista_Solicitudes.find(x => x.id === rechazo_Actual.id);
		lote.update(db.collection('solicitudes_Lugar').doc(rechazo_Actual.id), { estado: 'Rechazada', motivo_Rechazo: motivo, fecha_Respuesta: marca });
		if (s && s.organizador_Uid) lote.set(db.collection('usuarios').doc(s.organizador_Uid).collection('notificaciones').doc(),
			datos_Notificacion('Tu solicitud de lugar no fue aprobada', '"' + s.nombre + '": ' + motivo, 'bi-x-circle', 'admin_Solicitudes.html'));
	}

	lote.commit()
		.then(function () {
			modal_Rechazo.hide();
			mostrar_Notificacion('Solicitud rechazada', 'El organizador verá el motivo.', 'success');
		})
		.catch(error => alert('No se pudo rechazar: ' + error.message))
		.finally(function () { boton.disabled = false; });
});

// el Organizador retira su solicitud de lugar mientras está pendiente
function retirar_Solicitud(id) {
	confirmar('El Administrador ya no verá esta solicitud.', { titulo: 'Retirar solicitud', boton: 'Retirar', peligro: true }).then(function (ok) {
		if (!ok) return;
		db.collection('solicitudes_Lugar').doc(id).delete()
			.catch(error => alert('No se pudo retirar: ' + error.message));
	});
}
