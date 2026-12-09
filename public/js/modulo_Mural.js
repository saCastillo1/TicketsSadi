// =========================================================
// Tickets Sadi - Murales de recuerdos / Mantenimiento de Publicaciones (Saray)
// Cada evento tiene su mural: abre a la hora del evento y se cierra solo (ver estado_Mural).
//   Lista: murales abiertos (primero los de eventos a los que fui) y murales anteriores.
//   Galería: cuadrícula de fotos; al tocar una se abre grande y se pasa con flechas.
// CRUD: subir foto (crear) · ver (leer) · ocultar/mostrar en el panel de moderación (modificar)
//       · eliminar mi foto (eliminar).
// Consultas: por evento (cada mural) y ordenar por recientes / más gustadas / mis fotos.
// Solo sube fotos quien hizo check-in en ese evento (las reglas lo verifican); máximo 5 por evento.
// Los likes no dan puntos: las 3 fotos con más likes ganan premios cuando el mural se cierra.
// =========================================================
var db = firebase.apps[0].firestore();

const MAXIMO_POR_EVENTO = 5;
const TAMANO_MAXIMO = 3 * 1024 * 1024;

const vista_Murales = document.querySelector('#vista_Murales');
const vista_Galeria = document.querySelector('#vista_Galeria');
const galeria_Fotos = document.querySelector('#galeria_Fotos');
const cbo_Orden = document.querySelector('#cbo_Orden');
const modal_Visor = new bootstrap.Modal(document.querySelector('#modal_Visor'));
const modal_Subir = new bootstrap.Modal(document.querySelector('#modal_Subir'));

var usuario = null;
var lista_Eventos = [];
var lista_Fotos = [];          // todas las publicaciones visibles
var asistencias = {};          // evento_Id -> compra_Id con check-in (compra "Usada")
var con_Entrada = {};          // evento_Id -> true si tengo una entrada (aunque no haya entrado)
var mis_Likes = {};            // publicacion_Id -> true
var evento_Abierto = null;     // id del mural que se está viendo
var fotos_Galeria = [];        // fotos del mural en el orden que se ven
var indice_Visor = 0;
var foto_Pedida = null;        // ?foto=... al llegar desde un perfil
var archivo_Elegido = null;

esperar_Usuario().then(function (u) {
	usuario = u;
	const parametros = new URLSearchParams(location.search);
	evento_Abierto = parametros.get('evento');
	foto_Pedida = parametros.get('foto');

	db.collection('eventos').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		mostrar_Todo();
	});
	db.collection('publicaciones').onSnapshot(function (consulta) {
		lista_Fotos = consulta.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(p => !p.oculta);
		mostrar_Todo();
	}, function (error) {
		document.querySelector('#lista_Murales').innerHTML = '<p class="text-danger">No se pudo cargar: ' + escapar_Texto(error.message) + '</p>';
	});
	db.collection('compras').where('cliente_Uid', '==', u.uid).onSnapshot(function (consulta) {
		asistencias = {};
		con_Entrada = {};
		consulta.docs.forEach(function (d) {
			const c = d.data();
			con_Entrada[c.evento_Id] = true;
			if (c.estado === 'Usada' && !asistencias[c.evento_Id]) asistencias[c.evento_Id] = d.id;
		});
		mostrar_Todo();
	});
	db.collectionGroup('likes').where('usuario_Id', '==', u.uid).onSnapshot(function (consulta) {
		mis_Likes = {};
		consulta.docs.forEach(d => { mis_Likes[d.ref.parent.parent.id] = true; });
		mostrar_Todo();
	}, function () { /* sin el índice solo no se marcan los corazones */ });

	// al abrir los murales, los likes nuevos de mis fotos quedan vistos
	marcar_Likes_Vistos();
});

// el contador "se cierra en…" se actualiza solo
setInterval(function () { if (!evento_Abierto) mostrar_Murales(); }, 60000);

function fotos_De(evento_Id) {
	return lista_Fotos.filter(p => p.evento_Id === evento_Id);
}

function mostrar_Todo() {
	if (!usuario) return;
	if (evento_Abierto) mostrar_Galeria(); else mostrar_Murales();
}

// =========================================================
// LISTA DE MURALES
// =========================================================
function mostrar_Murales() {
	vista_Murales.classList.remove('d-none');
	vista_Galeria.classList.add('d-none');

	const visibles = lista_Eventos.filter(ev => ev.fecha_Evento && ev.estado !== 'Cancelado' && aprobacion_De(ev) === 'Aprobado');
	const abiertos = visibles.filter(ev => estado_Mural(ev).abierto)
		.sort((a, b) => (es_Mio(b) - es_Mio(a)) || (estado_Mural(a).cierre - estado_Mural(b).cierre));
	const cerrados = visibles.filter(ev => estado_Mural(ev).estado === 'Cerrado' && fotos_De(ev.id).length)
		.sort((a, b) => b.fecha_Evento.toMillis() - a.fecha_Evento.toMillis()).slice(0, 12);

	document.querySelector('#lista_Murales').innerHTML = abiertos.length
		? abiertos.map(tarjeta_Mural).join('')
		: '<div class="caja_Blanca text-center py-4 text-muted">Ahora mismo no hay murales abiertos. Se abren a la hora de cada evento.</div>';
	document.querySelector('#lista_Cerrados').innerHTML = cerrados.length
		? cerrados.map(tarjeta_Mural).join('')
		: '<p class="text-muted small">Todavía no hay murales anteriores con fotos.</p>';
}

// 1 = fui (check-in) · 0.5 = tengo entrada · 0 = no
function es_Mio(ev) {
	return asistencias[ev.id] ? 1 : (con_Entrada[ev.id] ? 0.5 : 0);
}

// sanción del Administrador: no puede publicar hasta esa fecha
function sancionado_Hasta() {
	const s = perfil_Actual && perfil_Actual.sancion_Hasta;
	return s && s.toDate() > new Date() ? s.toDate() : null;
}

function puede_Subir(ev) {
	return !!asistencias[ev.id] && estado_Mural(ev).abierto && !sancionado_Hasta();
}

function tarjeta_Mural(ev) {
	const mural = estado_Mural(ev);
	const fotos = fotos_De(ev.id);
	const fui = !!asistencias[ev.id];
	const tengo = !fui && con_Entrada[ev.id];
	const imagen = ev.imagen_Url || 'img/fondo_Publico.jpg';
	return '<article class="tarjeta_Mural' + (fui ? ' mio' : '') + (mural.abierto ? '' : ' cerrado') + '">' +
		'<div class="tarjeta_Mural_Foto" style="background-image:url(\'' + escapar_Texto(imagen) + '\')">' +
			(mural.abierto ? '<span class="etiqueta_Vivo"><span class="punto_Estado"></span> En vivo</span>' : '<span class="etiqueta_Cerrado"><i class="bi bi-lock"></i> Cerrado</span>') +
			(fui ? '<span class="etiqueta_Mio"><i class="bi bi-star-fill"></i> Fuiste</span>' : tengo ? '<span class="etiqueta_Mio suave"><i class="bi bi-ticket-perforated"></i> Tienes entrada</span>' : '') +
		'</div>' +
		'<div class="tarjeta_Mural_Cuerpo">' +
			'<h3>' + escapar_Texto(ev.nombre) + '</h3>' +
			'<small>' + escapar_Texto(ev.lugar_Nombre) + ' · ' + ev.fecha_Evento.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) + '</small>' +
			'<div class="tarjeta_Mural_Datos"><span><i class="bi bi-images"></i> ' + fotos.length + ' fotos</span>' +
				(mural.abierto ? '<span><i class="bi bi-hourglass-split"></i> Se cierra en ' + tiempo_Restante(mural.cierre) + '</span>' : '') + '</div>' +
			'<div class="tarjeta_Mural_Botones">' +
				'<button type="button" class="btn btn-sm btn-outline-secondary" onclick="abrir_Mural(\'' + ev.id + '\')"><i class="bi bi-grid-3x3-gap"></i> Ver mural</button>' +
				(puede_Subir(ev) ? '<button type="button" class="btn btn-sm btn-primary" onclick="abrir_Mural(\'' + ev.id + '\', true)"><i class="bi bi-camera"></i> Subir foto</button>' : '') +
			'</div>' +
		'</div>' +
	'</article>';
}

function abrir_Mural(evento_Id, subir) {
	evento_Abierto = evento_Id;
	history.pushState({ evento: evento_Id }, '', '?evento=' + encodeURIComponent(evento_Id));
	mostrar_Galeria();
	window.scrollTo(0, 0);
	if (subir) abrir_Subir();
}

function volver_A_Murales() {
	evento_Abierto = null;
	history.pushState({}, '', location.pathname);
	mostrar_Murales();
}

document.querySelector('#btn_Volver_Murales').addEventListener('click', volver_A_Murales);
window.addEventListener('popstate', function () {
	evento_Abierto = new URLSearchParams(location.search).get('evento');
	mostrar_Todo();
});

// =========================================================
// UN MURAL: galería de fotos
// =========================================================
cbo_Orden.addEventListener('change', mostrar_Galeria);

function mostrar_Galeria() {
	const ev = lista_Eventos.find(x => x.id === evento_Abierto);
	if (!ev) { if (lista_Eventos.length) volver_A_Murales(); return; }
	vista_Murales.classList.add('d-none');
	vista_Galeria.classList.remove('d-none');

	const mural = estado_Mural(ev);
	document.querySelector('#galeria_Titulo').textContent = ev.nombre;
	document.querySelector('#galeria_Detalle').innerHTML = escapar_Texto(ev.lugar_Nombre) + ' · ' + formato_Fecha(ev.fecha_Evento) + ' · ' +
		(mural.abierto ? '<span class="text-success">En vivo, se cierra en ' + tiempo_Restante(mural.cierre) + '</span>'
			: mural.estado === 'Por abrir' ? 'Abre en ' + tiempo_Restante(mural.apertura) : 'Mural cerrado');

	const mias = fotos_De(ev.id).filter(p => p.usuario_Id === usuario.uid).length;
	const boton = document.querySelector('#btn_Subir');
	boton.classList.toggle('d-none', !puede_Subir(ev) || mias >= MAXIMO_POR_EVENTO);

	// por qué no puede subir (si no puede)
	const aviso = document.querySelector('#aviso_Mural');
	let texto = '';
	if (sancionado_Hasta()) texto = 'Tienes una sanción: no puedes subir fotos hasta el ' + sancionado_Hasta().toLocaleDateString('es-CR', { day: 'numeric', month: 'long' }) + '. Sí puedes ver las fotos y dar like.';
	else if (!mural.abierto && mural.estado === 'Cerrado') texto = 'Este mural ya se cerró: solo se pueden ver las fotos.';
	else if (!asistencias[ev.id] && con_Entrada[ev.id]) texto = 'Cuando hagas check-in en la entrada del evento podrás subir tus fotos.';
	else if (!asistencias[ev.id]) texto = 'Solo quienes fueron a este evento pueden subir fotos. Tú puedes verlas y darles like.';
	else if (mias >= MAXIMO_POR_EVENTO) texto = 'Ya subiste ' + MAXIMO_POR_EVENTO + ' fotos a este mural (es el máximo).';
	aviso.textContent = texto;
	aviso.classList.toggle('d-none', !texto);

	const fecha_Ms = p => (p.fecha && p.fecha.toMillis ? p.fecha.toMillis() : Date.now());
	const orden = cbo_Orden.value;
	fotos_Galeria = fotos_De(ev.id).sort(function (a, b) {
		if (orden === 'likes') return (b.likes || 0) - (a.likes || 0) || fecha_Ms(b) - fecha_Ms(a);
		if (orden === 'mias') return ((b.usuario_Id === usuario.uid) - (a.usuario_Id === usuario.uid)) || fecha_Ms(b) - fecha_Ms(a);
		return fecha_Ms(b) - fecha_Ms(a);
	});

	galeria_Fotos.innerHTML = fotos_Galeria.length
		? fotos_Galeria.map((p, i) =>
			'<button type="button" class="foto_Mural' + (i % 7 === 0 ? ' grande' : '') + '" onclick="abrir_Visor(' + i + ')">' +
				'<img src="' + escapar_Texto(p.foto_Url) + '" alt="Foto de ' + escapar_Texto(p.usuario_Nombre) + '" loading="lazy">' +
				'<span class="foto_Mural_Pie"><span>' + escapar_Texto(p.usuario_Nombre) + '</span>' +
				'<span><i class="bi ' + (mis_Likes[p.id] ? 'bi-heart-fill' : 'bi-heart') + '"></i> ' + (p.likes || 0) + '</span></span>' +
			'</button>').join('')
		: '<div class="caja_Blanca text-center py-5 text-muted">Este mural todavía no tiene fotos.</div>';

	// si se llegó desde un perfil con ?foto=..., se abre esa foto
	if (foto_Pedida) {
		const i = fotos_Galeria.findIndex(p => p.id === foto_Pedida);
		foto_Pedida = null;
		if (i !== -1) abrir_Visor(i);
	} else if (document.querySelector('#modal_Visor').classList.contains('show')) {
		pintar_Visor();
	}
}

// =========================================================
// FOTO ABIERTA (carrusel con flechas)
// =========================================================
function abrir_Visor(indice) {
	indice_Visor = indice;
	pintar_Visor();
	modal_Visor.show();
}

function pintar_Visor() {
	const p = fotos_Galeria[indice_Visor];
	if (!p) { modal_Visor.hide(); return; }
	document.querySelector('#visor_Img').src = p.foto_Url;
	const autor = document.querySelector('#visor_Autor');
	autor.href = 'perfil.html?uid=' + encodeURIComponent(p.usuario_Id);
	autor.innerHTML = '<span class="avatar_Menu avatar_Inicial">' + escapar_Texto((p.usuario_Nombre || '?').charAt(0).toUpperCase()) + '</span>' +
		'<span><strong>' + escapar_Texto(p.usuario_Nombre) + '</strong><small>' + (p.fecha ? formato_Fecha(p.fecha) : 'Ahora') + '</small></span>';

	const mia = p.usuario_Id === usuario.uid;
	const ya = !!mis_Likes[p.id];
	const like = document.querySelector('#visor_Like');
	like.className = 'boton_Like' + (ya ? ' activo' : '');
	like.disabled = mia;
	like.title = mia ? 'Es tu foto' : ya ? 'Toca otra vez para quitar tu like' : 'Me gusta';
	like.innerHTML = '<i class="bi ' + (ya ? 'bi-heart-fill' : 'bi-heart') + '"></i> ' + (p.likes || 0) + ' ' + ((p.likes || 0) === 1 ? 'like' : 'likes');

	const borrar = document.querySelector('#visor_Eliminar');
	borrar.classList.toggle('d-none', !mia);
	borrar.dataset.confirmar = '';
	borrar.innerHTML = '<i class="bi bi-trash3"></i>';

	document.querySelector('#visor_Anterior').classList.toggle('invisible', indice_Visor === 0);
	document.querySelector('#visor_Siguiente').classList.toggle('invisible', indice_Visor >= fotos_Galeria.length - 1);
}

document.querySelector('#visor_Anterior').addEventListener('click', function () { if (indice_Visor > 0) { indice_Visor--; pintar_Visor(); } });
document.querySelector('#visor_Siguiente').addEventListener('click', function () { if (indice_Visor < fotos_Galeria.length - 1) { indice_Visor++; pintar_Visor(); } });
document.addEventListener('keydown', function (e) {
	if (!document.querySelector('#modal_Visor').classList.contains('show')) return;
	if (e.key === 'ArrowLeft') document.querySelector('#visor_Anterior').click();
	if (e.key === 'ArrowRight') document.querySelector('#visor_Siguiente').click();
});

document.querySelector('#visor_Like').addEventListener('click', function () {
	const p = fotos_Galeria[indice_Visor];
	if (!p) return;
	if (mis_Likes[p.id]) quitar_Like(p.id, this); else dar_Like(p.id, this);
});

// ELIMINAR mi foto: se pide confirmar con un segundo toque (sin ventanas)
document.querySelector('#visor_Eliminar').addEventListener('click', function () {
	const boton = this;
	const p = fotos_Galeria[indice_Visor];
	if (!p) return;
	if (!boton.dataset.confirmar) {
		boton.dataset.confirmar = '1';
		boton.innerHTML = '<i class="bi bi-trash3"></i> ¿Eliminar? Toca otra vez';
		return;
	}
	boton.disabled = true;
	db.collection('publicaciones').doc(p.id).delete()
		.then(function () { modal_Visor.hide(); mostrar_Notificacion('Foto eliminada', 'Se quitó del mural.', 'success'); })
		.catch(function (error) { alert('No se pudo eliminar: ' + error.message); })
		.finally(function () { boton.disabled = false; });
});

// =========================================================
// LIKE: en una transacción se crea el like y se suma 1 a la foto.
// Los likes no dan puntos: solo cuentan para el podio del mural (premios al cerrarse).
// =========================================================
function dar_Like(id, boton) {
	const ref_Publicacion = db.collection('publicaciones').doc(id);
	const ref_Like = ref_Publicacion.collection('likes').doc(usuario.uid);
	boton.disabled = true;
	db.runTransaction(function (transaccion) {
		return Promise.all([transaccion.get(ref_Publicacion), transaccion.get(ref_Like)]).then(function (docs) {
			if (!docs[0].exists) throw new Error('La foto ya no existe.');
			if (docs[1].exists) throw new Error('Ya te gusta esta foto.');
			const p = docs[0].data();
			if (p.usuario_Id === usuario.uid) throw new Error('No puedes darle like a tu propia foto.');
			transaccion.set(ref_Like, { usuario_Id: usuario.uid, fecha: firebase.firestore.FieldValue.serverTimestamp() });
			transaccion.update(ref_Publicacion, { likes: (p.likes || 0) + 1 });
		});
	}).then(function () {
		mis_Likes[id] = true;   // se pinta de una vez, sin esperar al índice
		pintar_Visor();
	}).catch(function (error) {
		boton.disabled = false;
		alert('No se pudo dar like: ' + error.message);
	});
}

// =========================================================
// SUBIR FOTO
// =========================================================
document.querySelector('#btn_Subir').addEventListener('click', abrir_Subir);

function abrir_Subir() {
	const ev = lista_Eventos.find(x => x.id === evento_Abierto);
	if (!ev || !puede_Subir(ev)) return;
	archivo_Elegido = null;
	document.querySelector('#txt_Foto').value = '';
	document.querySelector('#zona_Foto').style.backgroundImage = '';
	document.querySelector('#zona_Texto').classList.remove('d-none');
	document.querySelector('#err_Foto').textContent = '';
	document.querySelector('#btn_Publicar').disabled = true;
	const mias = fotos_De(ev.id).filter(p => p.usuario_Id === usuario.uid).length;
	document.querySelector('#lbl_Cupo').textContent = 'Puedes subir ' + (MAXIMO_POR_EVENTO - mias) + ' foto(s) más a "' + ev.nombre + '".';
	modal_Subir.show();
}

document.querySelector('#txt_Foto').addEventListener('change', function () {
	const archivo = this.files[0];
	const error = document.querySelector('#err_Foto');
	archivo_Elegido = null;
	document.querySelector('#btn_Publicar').disabled = true;
	if (!archivo) return;
	if (!archivo.type.startsWith('image/') || archivo.size > TAMANO_MAXIMO) {
		error.textContent = 'La foto debe ser una imagen de menos de 3 MB.';
		return;
	}
	error.textContent = '';
	archivo_Elegido = archivo;
	document.querySelector('#zona_Foto').style.backgroundImage = 'url("' + URL.createObjectURL(archivo) + '")';
	document.querySelector('#zona_Texto').classList.add('d-none');
	document.querySelector('#btn_Publicar').disabled = false;
});

document.querySelector('#form_Subir').addEventListener('submit', function (e) {
	e.preventDefault();
	const ev = lista_Eventos.find(x => x.id === evento_Abierto);
	if (!ev || !archivo_Elegido) return;
	if (estado_Mural(ev).estado === 'Cerrado') { document.querySelector('#err_Foto').textContent = 'Este mural ya se cerró.'; return; }
	const boton = document.querySelector('#btn_Publicar');
	boton.disabled = true;
	boton.textContent = 'Subiendo…';
	subir_Foto_Mural(archivo_Elegido)
		.then(function (url) {
			return db.collection('publicaciones').add({
				evento_Id: ev.id,
				evento_Nombre: ev.nombre,
				compra_Id: asistencias[ev.id],
				usuario_Id: usuario.uid,
				usuario_Nombre: usuario.nombre,
				foto_Url: url,
				texto: '',
				likes: 0,
				fecha: firebase.firestore.FieldValue.serverTimestamp()
			});
		})
		.then(function () {
			modal_Subir.hide();
			mostrar_Notificacion('¡Foto publicada!', 'Ya está en el mural de ' + ev.nombre + '.', 'success');
		})
		.catch(function (error) { document.querySelector('#err_Foto').textContent = 'No se pudo publicar: ' + error.message; boton.disabled = false; })
		.finally(function () { boton.textContent = 'Publicar'; });
});

function subir_Foto_Mural(archivo) {
	const extension = archivo.name.includes('.') ? archivo.name.split('.').pop().toLowerCase() : 'jpg';
	const ruta = 'mural/' + usuario.uid + '_' + Date.now() + '.' + extension;
	const bucket = clienteSupabase.storage.from('imagenes');
	return bucket.upload(ruta, archivo).then(function (respuesta) {
		if (respuesta.error) throw new Error('Supabase: ' + respuesta.error.message);
		return bucket.getPublicUrl(ruta).data.publicUrl;
	});
}

// QUITAR el like (por si fue sin querer): se borra mi like y la foto baja 1, en una transacción
function quitar_Like(id, boton) {
	const ref_Publicacion = db.collection('publicaciones').doc(id);
	const ref_Like = ref_Publicacion.collection('likes').doc(usuario.uid);
	boton.disabled = true;
	db.runTransaction(function (transaccion) {
		return Promise.all([transaccion.get(ref_Publicacion), transaccion.get(ref_Like)]).then(function (docs) {
			if (!docs[0].exists) throw new Error('La foto ya no existe.');
			if (!docs[1].exists) return;   // ya no estaba
			transaccion.delete(ref_Like);
			transaccion.update(ref_Publicacion, { likes: Math.max(0, (docs[0].data().likes || 0) - 1) });
		});
	}).then(function () {
		delete mis_Likes[id];
		boton.disabled = false;
		pintar_Visor();
	}).catch(function (error) {
		boton.disabled = false;
		alert('No se pudo quitar el like: ' + error.message);
	});
}
