// =========================================================
// Tickets Sadi - Moderación de murales (Saray)
// Cada evento tiene su mural: abre a la hora del evento y se cierra solo
// HORAS_MURAL después (ver estado_Mural en utilidades.js).
// El Administrador (todos) o el Organizador (sus eventos) puede:
//   cerrar un mural antes de tiempo, reabrirlo y ocultar o mostrar fotos.
// =========================================================

var db = firebase.apps[0].firestore();

const lista_Murales = document.querySelector('#lista_Murales');
const lista_Fotos = document.querySelector('#lista_Fotos');
const bloque_Fotos = document.querySelector('#bloque_Fotos');
const txt_Buscar = document.querySelector('#txt_Buscar');
const cbo_Estado = document.querySelector('#cbo_Estado');
const cbo_Orden_Fotos = document.querySelector('#cbo_Orden_Fotos');

var perfil_Gestor = null;
var lista_Eventos = [];
var lista_Publicaciones = [];
var mural_Abierto_Id = null;   // mural cuyas fotos se están viendo

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;

	db.collection('eventos').orderBy('fecha_Evento', 'desc').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	}, mostrar_Error);

	db.collection('publicaciones').onSnapshot(function (consulta) {
		lista_Publicaciones = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	}, mostrar_Error);

	// autores de las fotos (correo y si la cuenta está deshabilitada)
	db.collection('usuarios').onSnapshot(function (consulta) {
		autores = {};
		consulta.docs.forEach(doc => { autores[doc.id] = doc.data(); });
		mostrar_Fotos();
		mostrar_Reporte();   // correo y saldo de puntos del reporte (Diana)
	});
});

var autores = {};

// el contador se actualiza solo cada 30 segundos
setInterval(mostrar_Todo, 30000);

txt_Buscar.addEventListener('input', mostrar_Murales);
cbo_Estado.addEventListener('change', mostrar_Murales);
cbo_Orden_Fotos.addEventListener('change', mostrar_Fotos);
document.querySelector('#btn_Cerrar_Fotos').addEventListener('click', function () {
	mural_Abierto_Id = null;
	bloque_Fotos.classList.add('d-none');
});

function mostrar_Error(error) {
	lista_Murales.innerHTML = '<p class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</p>';
}

function eventos_Propios() {
	return eventos_Del_Gestor(lista_Eventos, perfil_Gestor);   // utilidades.js
}

function fotos_De(evento_Id) {
	return lista_Publicaciones.filter(p => p.evento_Id === evento_Id);
}

function mostrar_Todo() {
	if (!perfil_Gestor) return;
	mostrar_Murales();
	mostrar_Fotos();
	mostrar_Reporte();
	if (lista_Reportes.length) mostrar_Reportes();
}

function mostrar_Murales() {
	const texto = txt_Buscar.value.trim().toLowerCase();
	const filtro = cbo_Estado.value;
	const orden = { 'Abierto': 0, 'Por abrir': 1, 'Cerrado': 2 };

	const murales = eventos_Propios()
		.filter(ev => ev.fecha_Evento && ev.estado !== 'Cancelado')
		.map(ev => ({ ev: ev, mural: estado_Mural(ev), fotos: fotos_De(ev.id) }))
		.filter(m => (!texto || m.ev.nombre.toLowerCase().indexOf(texto) !== -1) && (!filtro || m.mural.estado === filtro))
		.sort((a, b) => orden[a.mural.estado] - orden[b.mural.estado] ||
			(a.mural.estado === 'Cerrado' ? b.mural.cierre - a.mural.cierre : a.mural.cierre - b.mural.cierre));

	if (!murales.length) {
		lista_Murales.innerHTML = '<p class="admin_Vacio">No hay murales para mostrar.</p>';
		return;
	}

	lista_Murales.innerHTML = murales.map(function (m) {
		const ev = m.ev;
		const mural = m.mural;
		const likes = m.fotos.reduce((suma, p) => suma + (p.likes || 0), 0);
		const ocultas = m.fotos.filter(p => p.oculta).length;

		let estado, tiempo, boton;
		if (mural.estado === 'Abierto') {
			estado = '<span class="admin_Estado verde">Abierto</span>';
			tiempo = '<i class="bi bi-hourglass-split"></i> Se cierra en <strong>' + tiempo_Restante(mural.cierre) + '</strong>';
			boton = '<button type="button" class="boton_Admin secundario peligro" onclick="cerrar_Mural(\'' + ev.id + '\')"><i class="bi bi-lock"></i>Cerrar ahora</button>';
		} else if (mural.estado === 'Por abrir') {
			estado = '<span class="admin_Estado gris">Por abrir</span>';
			tiempo = '<i class="bi bi-calendar-event"></i> Abre en ' + tiempo_Restante(mural.apertura);
			boton = '<button type="button" class="boton_Admin secundario" onclick="cerrar_Mural(\'' + ev.id + '\')"><i class="bi bi-lock"></i>No abrir</button>';
		} else {
			estado = '<span class="admin_Estado rojo">Cerrado</span>';
			tiempo = '<i class="bi bi-lock"></i> ' + (ev.mural_Cerrado ? 'Cerrado por moderación' : 'Se cerró el ' +
				mural.cierre.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }));
			boton = '<button type="button" class="boton_Admin secundario" onclick="reabrir_Mural(\'' + ev.id + '\')"><i class="bi bi-unlock"></i>Reabrir ' + HORAS_MURAL + ' h</button>';
		}

		return '<article class="admin_Mural' + (ev.id === mural_Abierto_Id ? ' elegido' : '') + '">' +
			'<div class="admin_Mural_Imagen"' + (ev.imagen_Url ? ' style="background-image:url(\'' + encodeURI(ev.imagen_Url) + '\')"' : '') + '>' + estado + '</div>' +
			'<div class="admin_Mural_Cuerpo">' +
				'<h3>' + escapar_Texto(ev.nombre) + '</h3>' +
				'<small>' + ev.fecha_Evento.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + escapar_Texto(ev.lugar_Nombre) + '</small>' +
				'<p class="admin_Mural_Tiempo">' + tiempo + '</p>' +
				'<div class="admin_Mural_Numeros">' +
					'<span><i class="bi bi-image"></i> ' + m.fotos.length + ' fotos</span>' +
					'<span><i class="bi bi-heart"></i> ' + likes + '</span>' +
					(ocultas ? '<span><i class="bi bi-eye-slash"></i> ' + ocultas + ' ocultas</span>' : '') +
				'</div>' +
				'<div class="admin_Mural_Botones">' +
					'<button type="button" class="boton_Admin" onclick="ver_Fotos(\'' + ev.id + '\')"' + (m.fotos.length ? '' : ' disabled') + '><i class="bi bi-grid-3x3-gap"></i>Ver fotos</button>' +
					boton +
				'</div>' +
			'</div>' +
		'</article>';
	}).join('');
}

function ver_Fotos(evento_Id) {
	mural_Abierto_Id = evento_Id;
	bloque_Fotos.classList.remove('d-none');
	mostrar_Murales();
	mostrar_Fotos();
	bloque_Fotos.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function mostrar_Fotos() {
	if (!mural_Abierto_Id) return;
	const ev = lista_Eventos.find(x => x.id === mural_Abierto_Id);
	if (!ev) return;
	document.querySelector('#titulo_Fotos').textContent = 'Fotos de ' + ev.nombre;

	const fecha_Ms = p => (p.fecha && p.fecha.toMillis ? p.fecha.toMillis() : 0);
	const fotos = fotos_De(ev.id).sort(cbo_Orden_Fotos.value === 'likes'
		? (a, b) => (b.likes || 0) - (a.likes || 0) || fecha_Ms(b) - fecha_Ms(a)
		: (a, b) => fecha_Ms(b) - fecha_Ms(a));

	if (!fotos.length) {
		lista_Fotos.innerHTML = '<p class="admin_Vacio">Este mural todavía no tiene fotos.</p>';
		return;
	}

	lista_Fotos.innerHTML = fotos.map(function (p) {
		return '<figure class="admin_Foto' + (p.oculta ? ' oculta' : '') + '">' +
			'<div class="admin_Foto_Imagen"><img src="' + escapar_Texto(p.foto_Url) + '" alt="" loading="lazy">' +
				(p.oculta ? '<span class="admin_Estado gris">Oculta</span>' : '') + '</div>' +
			'<figcaption>' +
				'<div><a class="admin_Autor" href="perfil.html?uid=' + encodeURIComponent(p.usuario_Id) + '" target="_blank" title="Ver su perfil"><strong>' + escapar_Texto(p.usuario_Nombre) + '</strong></a>' +
				(autores[p.usuario_Id] && autores[p.usuario_Id].correo ? '<small>' + escapar_Texto(autores[p.usuario_Id].correo) + '</small>' : '') +
				(autores[p.usuario_Id] && autores[p.usuario_Id].deshabilitado ? '<span class="admin_Estado rojo">Cuenta deshabilitada</span>' : '') +
				'<small>' + (p.fecha ? formato_Fecha(p.fecha) : '') + '</small></div>' +
				'<span class="admin_Foto_Likes"><i class="bi bi-heart-fill"></i> ' + (p.likes || 0) + '</span>' +
			'</figcaption>' +
			// el Organizador solo reporta; el Administrador oculta, elimina o sanciona
			(perfil_Gestor.rol === 'Administrador'
				? '<button type="button" class="boton_Admin secundario w-100" onclick="cambiar_Visibilidad(\'' + p.id + '\', ' + !p.oculta + ')">' +
					(p.oculta ? '<i class="bi bi-eye"></i>Mostrar de nuevo' : '<i class="bi bi-eye-slash"></i>Ocultar foto') + '</button>' +
				  '<div class="d-flex gap-2 mt-2">' +
					'<button type="button" class="boton_Admin secundario peligro flex-fill" onclick="eliminar_Foto(\'' + p.id + '\', null)"><i class="bi bi-trash3"></i>Eliminar</button>' +
					(p.usuario_Id !== perfil_Gestor.uid
						? '<button type="button" class="boton_Admin secundario peligro flex-fill" onclick="abrir_Sancion(\'' + p.usuario_Id + '\', null)"><i class="bi bi-slash-circle"></i>Sancionar</button>'
						: '') +
				  '</div>'
				: '<button type="button" class="boton_Admin secundario w-100" onclick="abrir_Reporte(\'' + p.id + '\')"><i class="bi bi-flag"></i>Reportar foto</button>') +
		'</figure>';
	}).join('');
}

// ---------------- acciones de moderador ----------------
function cerrar_Mural(evento_Id) {
	const ev = lista_Eventos.find(x => x.id === evento_Id);
	if (!ev) return;
	confirmar('Nadie podrá publicar fotos nuevas en el mural de "' + ev.nombre + '". Puedes reabrirlo después.', { titulo: 'Cerrar mural', boton: 'Cerrar mural', peligro: true }).then(function (ok) {
		if (!ok) return;
		db.collection('eventos').doc(evento_Id).update({ mural_Cerrado: true })
			.then(function () { mostrar_Notificacion('Mural cerrado', ev.nombre, 'success'); })
			.catch(function (error) { alert('No se pudo cerrar el mural: ' + error.message); });
	});
}

function reabrir_Mural(evento_Id) {
	const ev = lista_Eventos.find(x => x.id === evento_Id);
	if (!ev) return;
	confirmar('El mural de "' + ev.nombre + '" recibirá fotos durante ' + HORAS_MURAL + ' horas más.', { titulo: 'Reabrir mural', boton: 'Reabrir' }).then(function (ok) {
	if (!ok) return;
	const cierre = new Date(Date.now() + HORAS_MURAL * 3600000);
	db.collection('eventos').doc(evento_Id).update({
		mural_Cerrado: false,
		mural_Cierre: firebase.firestore.Timestamp.fromDate(cierre)
	})
		.then(function () { mostrar_Notificacion('Mural abierto', ev.nombre + ' recibe fotos por ' + HORAS_MURAL + ' horas.', 'success'); })
		.catch(function (error) { alert('No se pudo reabrir el mural: ' + error.message); });
	});
}

// ocultar no borra la foto: deja de verse en el mural y se puede volver a mostrar
function cambiar_Visibilidad(publicacion_Id, ocultar) {
	db.collection('publicaciones').doc(publicacion_Id).update({ oculta: ocultar })
		.then(function () { mostrar_Notificacion(ocultar ? 'Foto oculta' : 'Foto visible', ocultar ? 'Ya no se ve en el mural.' : 'Se ve otra vez en el mural.', 'success'); })
		.catch(function (error) { alert('No se pudo cambiar la foto: ' + error.message); });
}

// =========================================================
// REPORTE DEL MURAL (sin fotos): por cada mural y usuario, cuántas fotos subió,
// cuántos likes recibió, qué premios ganó y cuántas victorias lleva en total.
// (Diana) También el correo y el saldo actual de puntos, para revisar y revertir
// puntos si el sistema se equivoca.
// Sale de "publicaciones" y "premios". El Administrador puede revertir un premio
// mal entregado (se borra y se le restan los puntos al usuario).
// =========================================================
var lista_Premios = [];
const cbo_Reporte_Mural = document.querySelector('#cbo_Reporte_Mural');
var filas_Reporte = [];

esperar_Usuario().then(function () {
	db.collection('premios').onSnapshot(function (consulta) {
		lista_Premios = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		mostrar_Reporte();
	}, function () { /* sin permiso */ });
});
cbo_Reporte_Mural.addEventListener('change', mostrar_Reporte);

function mostrar_Reporte() {
	if (!perfil_Gestor) return;
	const propios = {};
	eventos_Propios().forEach(ev => { propios[ev.id] = ev; });
	const fotos = lista_Publicaciones.filter(p => propios[p.evento_Id]);
	const premios = lista_Premios.filter(p => propios[p.evento_Id]);

	// opciones del filtro: murales que tienen fotos
	const con_Fotos = [...new Set(fotos.map(p => p.evento_Id))].map(id => propios[id])
		.sort((a, b) => b.fecha_Evento.toMillis() - a.fecha_Evento.toMillis());
	const elegido = cbo_Reporte_Mural.value;
	cbo_Reporte_Mural.innerHTML = '<option value="">Todos los murales</option>' +
		con_Fotos.map(ev => '<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + ' · ' + estado_Mural(ev).estado + '</option>').join('');
	cbo_Reporte_Mural.value = con_Fotos.some(ev => ev.id === elegido) ? elegido : '';

	const filtro = cbo_Reporte_Mural.value;
	const victorias_De = uid => new Set(lista_Premios.filter(p => p.usuario_Id === uid).map(p => p.evento_Id)).size;

	// una fila por mural y usuario
	const grupos = {};
	fotos.filter(p => !filtro || p.evento_Id === filtro).forEach(function (p) {
		const clave = p.evento_Id + '|' + p.usuario_Id;
		const g = grupos[clave] || (grupos[clave] = { evento_Id: p.evento_Id, usuario_Id: p.usuario_Id, usuario: p.usuario_Nombre, fotos: 0, likes: 0 });
		g.fotos++;
		g.likes += p.likes || 0;
	});
	filas_Reporte = Object.values(grupos).map(function (g) {
		const suyos = premios.filter(p => p.evento_Id === g.evento_Id && p.usuario_Id === g.usuario_Id).sort((a, b) => a.puesto - b.puesto);
		return Object.assign(g, {
			mural: propios[g.evento_Id].nombre,
			correo: (autores[g.usuario_Id] && autores[g.usuario_Id].correo) || '',
			saldo: autores[g.usuario_Id] ? (autores[g.usuario_Id].puntos || 0) : null,
			premios: suyos,
			puntos: suyos.reduce((s, p) => s + p.puntos, 0),
			victorias: victorias_De(g.usuario_Id)
		});
	}).sort((a, b) => a.mural.localeCompare(b.mural) || b.puntos - a.puntos || b.likes - a.likes);

	const total_Fotos = filas_Reporte.reduce((s, f) => s + f.fotos, 0);
	const total_Likes = filas_Reporte.reduce((s, f) => s + f.likes, 0);
	const total_Puntos = filas_Reporte.reduce((s, f) => s + f.puntos, 0);
	document.querySelector('#lbl_Resumen_Mural').textContent = filas_Reporte.length + ' participación(es) · ' + total_Fotos +
		' fotos · ' + total_Likes.toLocaleString('es-CR') + ' likes · ' + total_Puntos.toLocaleString('es-CR') + ' puntos entregados en premios.';

	const tabla = document.querySelector('#tabla_Reporte_Mural');
	if (!filas_Reporte.length) {
		tabla.innerHTML = '<tr><td colspan="10" class="admin_Vacio">Todavía no hay participación en los murales.</td></tr>';
		return;
	}
	const es_Admin = perfil_Gestor.rol === 'Administrador';
	tabla.innerHTML = filas_Reporte.map(f =>
		'<tr><td>' + escapar_Texto(f.mural) + '</td>' +
		'<td><a class="admin_Autor" href="perfil.html?uid=' + encodeURIComponent(f.usuario_Id) + '" target="_blank"><strong>' + escapar_Texto(f.usuario) + '</strong></a></td>' +
		'<td><small>' + (f.correo ? escapar_Texto(f.correo) : '—') + '</small></td>' +
		'<td>' + f.fotos + '</td>' +
		'<td>' + f.likes.toLocaleString('es-CR') + '</td>' +
		'<td>' + (f.premios.length ? f.premios.map(p => '<span class="admin_Estado ' + (p.puesto === 1 ? 'ambar' : 'gris') + '">' + p.puesto + '.º</span>').join(' ') : '<small class="text-muted">—</small>') + '</td>' +
		'<td>' + (f.puntos ? '+' + f.puntos.toLocaleString('es-CR') : '0') + '</td>' +
		'<td>' + (f.saldo == null ? '—' : f.saldo.toLocaleString('es-CR')) + '</td>' +
		'<td>' + f.victorias + (f.victorias >= VICTORIAS_PARA_REGALO ? ' <span class="admin_Estado verde" title="Le corresponde kit de merch o upgrade VIP">Regalo</span>' : '') + '</td>' +
		'<td class="admin_Acciones">' + (es_Admin ? f.premios.map(p =>
			'<button type="button" class="borrar" title="Revertir premio del ' + p.puesto + '.º lugar" onclick="revertir_Premio(\'' + p.id + '\')"><i class="bi bi-arrow-counterclockwise"></i></button>').join('') : '') + '</td></tr>').join('');
}

// REVERTIR un premio (por si el sistema se equivocó): se borra y se restan los puntos
function revertir_Premio(premio_Id) {
	const p = lista_Premios.find(x => x.id === premio_Id);
	if (!p) return;
	confirmar('Se quitará el ' + p.puesto + '.º lugar de ' + p.usuario_Nombre + ' en "' + p.evento_Nombre + '" y se le restarán ' + p.puntos + ' puntos.',
		{ titulo: 'Revertir premio', boton: 'Revertir', peligro: true }).then(function (ok) {
		if (!ok) return;
		const lote = db.batch();
		lote.delete(db.collection('premios').doc(premio_Id));
		lote.update(db.collection('usuarios').doc(p.usuario_Id), { puntos: firebase.firestore.FieldValue.increment(-p.puntos) });
		lote.set(db.collection('usuarios').doc(p.usuario_Id).collection('notificaciones').doc(),
			datos_Notificacion('Se corrigió un premio del mural', 'El premio del ' + p.puesto + '.º lugar en ' + p.evento_Nombre + ' fue revisado y se retiró (−' + p.puntos + ' puntos).', 'bi-info-circle'));
		lote.commit()
			.then(() => mostrar_Notificacion('Premio revertido', p.usuario_Nombre + ' · ' + p.evento_Nombre, 'success'))
			.catch(error => alert('No se pudo revertir: ' + error.message));
	});
}

document.querySelector('#btn_PDF_Mural').addEventListener('click', function () {
	exportar_PDF('Reporte del mural',
		['Mural', 'Usuario', 'Correo', 'Fotos', 'Likes', 'Premios', 'Puntos ganados', 'Saldo actual', 'Victorias'],
		filas_Reporte.map(f => [f.mural, f.usuario, f.correo || '-', f.fotos, f.likes, f.premios.map(p => p.puesto + '.º').join(' ') || '-', f.puntos, f.saldo == null ? '-' : f.saldo, f.victorias]),
		'reporte_mural.pdf',
		(cbo_Reporte_Mural.value ? 'Mural: ' + cbo_Reporte_Mural.selectedOptions[0].text : 'Todos los murales') + ' · ' + document.querySelector('#lbl_Resumen_Mural').textContent);
});

// =========================================================
// REPORTES Y SANCIONES (Saray)
// Organizador: "Reportar foto" con motivo → llega a los Administradores (notificación y lista).
// Administrador: en cada reporte decide Ignorar, Eliminar la foto o Sancionar al autor;
// también puede eliminar o sancionar directamente desde cualquier foto.
// Sanciones: no publicar por 7 o 30 días (usuarios.sancion_Hasta) o deshabilitar la cuenta.
// =========================================================
var lista_Reportes = [];
var reporte_Foto = null;          // foto que se está reportando
var sancion_Uid = null, sancion_Reporte = null;
const modal_Reporte = new bootstrap.Modal(document.querySelector('#modal_Reporte'));
const modal_Sancion = new bootstrap.Modal(document.querySelector('#modal_Sancion'));

esperar_Usuario().then(function (perfil) {
	if (perfil.rol !== 'Administrador') return;
	document.querySelector('#bloque_Reportes').classList.remove('d-none');
	db.collection('reportes').where('estado', '==', 'Pendiente').onSnapshot(function (consulta) {
		lista_Reportes = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		mostrar_Reportes();
	}, function () { /* sin permiso */ });
});

function mostrar_Reportes() {
	const caja = document.querySelector('#lista_Reportes');
	document.querySelector('#num_Reportes').textContent = lista_Reportes.length;
	if (!lista_Reportes.length) {
		caja.innerHTML = '<p class="admin_Vacio"><i class="bi bi-check2-circle"></i> No hay reportes por revisar.</p>';
		return;
	}
	caja.innerHTML = lista_Reportes.map(function (r) {
		const foto = lista_Publicaciones.find(p => p.id === r.publicacion_Id);
		return '<article class="admin_Solicitud">' +
			(foto ? '<img class="admin_Reporte_Foto" src="' + escapar_Texto(foto.foto_Url) + '" alt="">' : '<div class="admin_Solicitud_Fecha icono"><i class="bi bi-image"></i></div>') +
			'<div class="admin_Solicitud_Datos">' +
				'<h3>' + escapar_Texto(r.motivo) + '</h3>' +
				'<p><i class="bi bi-person"></i> Foto de <strong>' + escapar_Texto(r.autor_Nombre || '') + '</strong> en ' + escapar_Texto(r.evento_Nombre || '') +
					' · reportó ' + escapar_Texto(r.reportado_Nombre || '') + '</p>' +
				(r.detalle ? '<p class="admin_Solicitud_Nota">"' + escapar_Texto(r.detalle) + '"</p>' : '') +
				(foto ? '' : '<p class="text-muted">La foto ya no existe.</p>') +
			'</div>' +
			'<div class="admin_Solicitud_Botones">' +
				'<button type="button" class="boton_Admin secundario" onclick="ignorar_Reporte(\'' + r.id + '\', \'' + r.publicacion_Id + '\')" title="La foto vuelve a verse en el mural"><i class="bi bi-x-lg"></i>Ignorar</button>' +
				(foto ? '<button type="button" class="boton_Admin secundario peligro" onclick="eliminar_Foto(\'' + foto.id + '\', \'' + r.id + '\')"><i class="bi bi-trash3"></i>Eliminar foto</button>' : '') +
				'<button type="button" class="boton_Admin peligro_Lleno" onclick="abrir_Sancion(\'' + r.autor_Uid + '\', \'' + r.id + '\')"><i class="bi bi-slash-circle"></i>Sancionar</button>' +
			'</div>' +
		'</article>';
	}).join('');
}

function resolver_Reporte(reporte_Id, estado, resolucion) {
	if (!reporte_Id) return Promise.resolve();
	return db.collection('reportes').doc(reporte_Id).update({
		estado: estado, resolucion: resolucion, fecha_Resolucion: firebase.firestore.FieldValue.serverTimestamp()
	}).catch(error => alert('No se pudo actualizar el reporte: ' + error.message));
}

// IGNORAR: el reporte no procede, la foto vuelve a verse en el mural
function ignorar_Reporte(reporte_Id, publicacion_Id) {
	const foto = lista_Publicaciones.find(p => p.id === publicacion_Id);
	const mostrar = foto ? db.collection('publicaciones').doc(publicacion_Id).update({ oculta: false }) : Promise.resolve();
	mostrar
		.then(() => resolver_Reporte(reporte_Id, 'Ignorado', 'Reporte ignorado'))
		.then(() => mostrar_Notificacion('Reporte ignorado', 'La foto se ve otra vez en el mural.', 'success'))
		.catch(error => alert('No se pudo ignorar el reporte: ' + error.message));
}

// ---------------- Organizador: reportar ----------------
function abrir_Reporte(publicacion_Id) {
	reporte_Foto = lista_Publicaciones.find(p => p.id === publicacion_Id);
	if (!reporte_Foto) return;
	document.querySelector('#form_Reporte').reset();
	modal_Reporte.show();
}

document.querySelector('#form_Reporte').addEventListener('submit', function (e) {
	e.preventDefault();
	const motivo = document.querySelector('#cbo_Motivo_Reporte').value;
	if (!motivo || !reporte_Foto) return;
	const boton = document.querySelector('#btn_Enviar_Reporte');
	boton.disabled = true;
	const p = reporte_Foto;
	db.collection('reportes').add({
		publicacion_Id: p.id, evento_Id: p.evento_Id, evento_Nombre: p.evento_Nombre,
		autor_Uid: p.usuario_Id, autor_Nombre: p.usuario_Nombre,
		motivo: motivo, detalle: document.querySelector('#txt_Detalle_Reporte').value.trim(),
		reportado_Por: perfil_Gestor.uid, reportado_Nombre: perfil_Gestor.nombre,
		estado: 'Pendiente', fecha: firebase.firestore.FieldValue.serverTimestamp()
	}).then(function () {
		// la foto reportada se oculta del mural mientras el Administrador decide
		return db.collection('publicaciones').doc(p.id).update({ oculta: true });
	}).then(function () {
		// aviso a todos los Administradores
		return db.collection('usuarios').where('rol', '==', 'Administrador').get().then(function (admins) {
			const lote = db.batch();
			admins.docs.forEach(d => lote.set(d.ref.collection('notificaciones').doc(),
				datos_Notificacion('Nueva foto reportada', perfil_Gestor.nombre + ' reportó una foto de ' + p.usuario_Nombre + ' en ' + p.evento_Nombre + ': ' + motivo + '.', 'bi-flag', 'admin_Mural.html')));
			return lote.commit();
		});
	}).then(function () {
		modal_Reporte.hide();
		mostrar_Notificacion('Reporte enviado', 'La foto se ocultó del mural mientras el Administrador lo revisa.', 'success');
	}).catch(error => alert('No se pudo reportar: ' + error.message))
		.finally(function () { boton.disabled = false; });
});

// ---------------- Administrador: eliminar foto ----------------
function eliminar_Foto(publicacion_Id, reporte_Id) {
	const p = lista_Publicaciones.find(x => x.id === publicacion_Id);
	if (!p) return;
	confirmar('Se eliminará la foto de ' + p.usuario_Nombre + ' en "' + p.evento_Nombre + '" y se le avisará.', { titulo: 'Eliminar foto', boton: 'Eliminar', peligro: true })
		.then(function (ok) {
			if (!ok) return;
			const lote = db.batch();
			lote.delete(db.collection('publicaciones').doc(publicacion_Id));
			lote.set(db.collection('usuarios').doc(p.usuario_Id).collection('notificaciones').doc(),
				datos_Notificacion('Tu foto fue retirada', 'Retiramos tu foto del mural de ' + p.evento_Nombre + ' porque no cumple las normas de la comunidad.', 'bi-exclamation-triangle'));
			lote.commit()
				.then(() => resolver_Reporte(reporte_Id, 'Resuelto', 'Foto eliminada'))
				.then(() => mostrar_Notificacion('Foto eliminada', p.usuario_Nombre + ' · ' + p.evento_Nombre, 'success'))
				.catch(error => alert('No se pudo eliminar: ' + error.message));
		});
}

// ---------------- Administrador: sancionar ----------------
function abrir_Sancion(uid, reporte_Id) {
	const u = autores[uid];
	if (!u) return;
	sancion_Uid = uid;
	sancion_Reporte = reporte_Id;
	document.querySelector('#form_Sancion').reset();
	document.querySelector('#lbl_Sancion').innerHTML = '<strong>' + escapar_Texto(u.nombre) + '</strong> · ' + escapar_Texto(u.correo || '') +
		(u.sancion_Hasta && u.sancion_Hasta.toDate() > new Date() ? '<br><small>Ya tiene una sanción hasta el ' + formato_Fecha(u.sancion_Hasta) + '.</small>' : '');
	modal_Sancion.show();
}

document.querySelector('#form_Sancion').addEventListener('submit', function (e) {
	e.preventDefault();
	const u = autores[sancion_Uid];
	const tipo = document.querySelector('input[name="tipo_Sancion"]:checked').value;
	const motivo = document.querySelector('#txt_Motivo_Sancion').value.trim();
	if (!u || !motivo) return;
	const boton = document.querySelector('#btn_Aplicar_Sancion');
	boton.disabled = true;

	let cambios, texto;
	if (tipo === 'cuenta') {
		cambios = { deshabilitado: true };
		texto = 'Tu cuenta fue deshabilitada. Motivo: ' + motivo;
	} else {
		const hasta = new Date(Date.now() + Number(tipo) * 86400000);
		cambios = { sancion_Hasta: firebase.firestore.Timestamp.fromDate(hasta), sancion_Motivo: motivo };
		texto = 'No podrás publicar fotos en los murales hasta el ' + hasta.toLocaleDateString('es-CR', { day: 'numeric', month: 'long' }) + '. Motivo: ' + motivo;
	}
	const lote = db.batch();
	lote.update(db.collection('usuarios').doc(sancion_Uid), cambios);
	lote.set(db.collection('usuarios').doc(sancion_Uid).collection('notificaciones').doc(),
		datos_Notificacion('Recibiste una sanción', texto.slice(0, 400), 'bi-slash-circle'));
	lote.commit()
		.then(() => resolver_Reporte(sancion_Reporte, 'Resuelto', tipo === 'cuenta' ? 'Cuenta deshabilitada' : 'Sin publicar ' + tipo + ' días'))
		.then(function () {
			modal_Sancion.hide();
			mostrar_Notificacion('Sanción aplicada', u.nombre, 'success');
		})
		.catch(error => alert('No se pudo sancionar: ' + error.message))
		.finally(function () { boton.disabled = false; });
});
