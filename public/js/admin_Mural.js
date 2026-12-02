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
			'<button type="button" class="boton_Admin secundario w-100" onclick="cambiar_Visibilidad(\'' + p.id + '\', ' + !p.oculta + ')">' +
				(p.oculta ? '<i class="bi bi-eye"></i>Mostrar de nuevo' : '<i class="bi bi-eye-slash"></i>Ocultar foto') + '</button>' +
			// solo el Administrador puede deshabilitar al autor (desde aquí, sin ir a Usuarios)
			(perfil_Gestor.rol === 'Administrador' && p.usuario_Id !== perfil_Gestor.uid && autores[p.usuario_Id]
				? '<button type="button" class="boton_Admin secundario peligro w-100 mt-2" onclick="alternar_Autor(\'' + p.usuario_Id + '\')">' +
					(autores[p.usuario_Id].deshabilitado ? '<i class="bi bi-person-check"></i>Habilitar cuenta' : '<i class="bi bi-person-slash"></i>Deshabilitar cuenta') + '</button>'
				: '') +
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

// DESHABILITAR al autor de una foto (solo Administrador): no puede entrar, comprar ni publicar
function alternar_Autor(uid) {
	const u = autores[uid];
	if (!u) return;
	const apagar = !u.deshabilitado;
	confirmar(apagar
		? u.nombre + ' no podrá entrar a Tickets Sadi, comprar entradas ni publicar en los murales. Puedes ocultar también sus fotos.'
		: u.nombre + ' podrá volver a entrar y usar su cuenta normalmente.',
		{ titulo: apagar ? 'Deshabilitar cuenta' : 'Habilitar cuenta', boton: apagar ? 'Deshabilitar' : 'Habilitar', peligro: apagar })
		.then(function (ok) {
			if (!ok) return;
			db.collection('usuarios').doc(uid).update({ deshabilitado: apagar })
				.then(() => mostrar_Notificacion(apagar ? 'Cuenta deshabilitada' : 'Cuenta habilitada', u.nombre, 'success'))
				.catch(error => alert('No se pudo cambiar la cuenta: ' + error.message));
		});
}
