// =========================================================
// Tickets Sadi - Mural de recuerdos / Mantenimiento de Publicaciones (Saray)
// CRUD: publicar (foto + texto), ver, modificar el texto y eliminar.
// Consultas: por evento y ordenar por más gustadas / recientes.
//
// Colección "publicaciones": evento_Id, evento_Nombre, compra_Id, usuario_Id,
//   usuario_Nombre, foto_Url, texto, likes, fecha
// Subcolección "publicaciones/{id}/likes/{uid}": un like por persona.
// Solo publica quien tiene una compra de ese evento en estado "Usada" (hizo check-in).
// Cada like suma 1 punto al autor (las reglas lo verifican).
// =========================================================
var db = firebase.apps[0].firestore();

const MAXIMO_POR_EVENTO = 5;
const TAMANO_MAXIMO = 3 * 1024 * 1024;

const form_Publicacion = document.querySelector('#form_Publicacion');
const titulo_Formulario = document.querySelector('#titulo_Formulario');
const txt_Id = document.querySelector('#txt_Id');
const cbo_Mis_Eventos = document.querySelector('#cbo_Mis_Eventos');
const lbl_Sin_Asistencias = document.querySelector('#lbl_Sin_Asistencias');
const bloque_Foto = document.querySelector('#bloque_Foto');
const txt_Foto = document.querySelector('#txt_Foto');
const txt_Texto = document.querySelector('#txt_Texto');
const btn_Guardar = document.querySelector('#btn_Guardar');
const btn_Cancelar = document.querySelector('#btn_Cancelar');
const cbo_Filtro_Evento = document.querySelector('#cbo_Filtro_Evento');
const cbo_Orden = document.querySelector('#cbo_Orden');
const chk_Mias = document.querySelector('#chk_Mias');
const lista_Publicaciones = document.querySelector('#lista_Publicaciones');
const btn_Reporte_PDF = document.querySelector('#btn_Reporte_PDF');

var usuario = null;             // perfil de quien inició sesión
var lista_Todas = [];           // todas las publicaciones (tiempo real)
var lista_Eventos = [];
var mis_Asistencias = [];       // compras "Usada" del usuario: { compra_Id, evento_Id, evento_Nombre }
var mis_Likes = {};             // publicacion_Id -> true
var publicaciones_Filtradas = [];

esperar_Usuario().then(function (u) {
	usuario = u;
	escuchar_Eventos();
	escuchar_Asistencias();
	escuchar_Publicaciones();
});

// =========================================================
// DATOS
// =========================================================
function escuchar_Eventos() {
	db.collection('eventos').orderBy('fecha_Evento', 'desc').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		const elegido = cbo_Filtro_Evento.value;
		cbo_Filtro_Evento.innerHTML = '<option value="">Todos los eventos</option>' +
			lista_Eventos.map(ev => '<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + '</option>').join('');
		cbo_Filtro_Evento.value = elegido;
	});
}

// eventos a los que el usuario asistió (compra con check-in)
function escuchar_Asistencias() {
	db.collection('compras').where('cliente_Uid', '==', usuario.uid).onSnapshot(function (consulta) {
		const vistos = {};
		mis_Asistencias = [];
		consulta.docs.forEach(function (doc) {
			const c = doc.data();
			if (c.estado === 'Usada' && !vistos[c.evento_Id]) {
				vistos[c.evento_Id] = true;
				mis_Asistencias.push({ compra_Id: doc.id, evento_Id: c.evento_Id, evento_Nombre: c.evento_Nombre });
			}
		});
		const elegido = cbo_Mis_Eventos.value;
		cbo_Mis_Eventos.innerHTML = '<option value="">-- Seleccione --</option>' +
			mis_Asistencias.map(a => '<option value="' + a.evento_Id + '">' + escapar_Texto(a.evento_Nombre) + '</option>').join('');
		cbo_Mis_Eventos.value = elegido;
		lbl_Sin_Asistencias.textContent = mis_Asistencias.length ? ''
			: 'Todavía no tiene eventos con check-in. Al asistir y validar su QR, podrá publicar.';
	});
}

function escuchar_Publicaciones() {
	db.collection('publicaciones').onSnapshot(function (consulta) {
		lista_Todas = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Publicaciones();
	}, function (error) {
		lista_Publicaciones.innerHTML = '<div class="col-12 text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</div>';
	});

	// likes que ya dio este usuario (para pintar el corazón)
	db.collectionGroup('likes').where('usuario_Id', '==', usuario.uid).onSnapshot(function (consulta) {
		mis_Likes = {};
		consulta.docs.forEach(doc => { mis_Likes[doc.ref.parent.parent.id] = true; });
		mostrar_Publicaciones();
	}, function () {
		// si falta el índice de collectionGroup, simplemente no se marcan los corazones
	});
}

// =========================================================
// CONSULTAS
// =========================================================
cbo_Filtro_Evento.addEventListener('change', mostrar_Publicaciones);
cbo_Orden.addEventListener('change', mostrar_Publicaciones);
chk_Mias.addEventListener('change', mostrar_Publicaciones);

function fecha_Ms(marca) {
	return marca && marca.toMillis ? marca.toMillis() : Date.now();
}

function mostrar_Publicaciones() {
	if (!usuario) return;
	const evento_Id = cbo_Filtro_Evento.value;
	publicaciones_Filtradas = lista_Todas
		.filter(p => !p.oculta)   // las fotos ocultas por moderación no se muestran
		.filter(p => (!evento_Id || p.evento_Id === evento_Id) && (!chk_Mias.checked || p.usuario_Id === usuario.uid))
		.sort(cbo_Orden.value === 'likes'
			? (a, b) => (b.likes || 0) - (a.likes || 0) || fecha_Ms(b.fecha) - fecha_Ms(a.fecha)
			: (a, b) => fecha_Ms(b.fecha) - fecha_Ms(a.fecha));

	if (publicaciones_Filtradas.length === 0) {
		lista_Publicaciones.innerHTML = '<div class="col-12 text-center text-muted py-4">No hay publicaciones para mostrar.</div>';
		return;
	}

	const puede_Moderar = es_Gestor_Actual();
	lista_Publicaciones.innerHTML = publicaciones_Filtradas.map(function (p) {
		const es_Mia = p.usuario_Id === usuario.uid;
		const ya_Le_Gusta = !!mis_Likes[p.id];
		return '<div class="col-sm-6 col-xl-4"><div class="card h-100">' +
			'<img src="' + escapar_Texto(p.foto_Url) + '" class="card-img-top" alt="" style="height: 200px; object-fit: cover;">' +
			'<div class="card-body p-2">' +
				'<div class="small text-muted">' + escapar_Texto(p.evento_Nombre) + '</div>' +
				'<div class="fw-semibold small">' + escapar_Texto(p.usuario_Nombre) + '</div>' +
				'<p class="small mb-2">' + escapar_Texto(p.texto) + '</p>' +
				'<div class="d-flex flex-wrap gap-1 align-items-center">' +
					'<button class="btn btn-sm ' + (ya_Le_Gusta ? 'btn-danger' : 'btn-outline-danger') + '"' +
						(es_Mia || ya_Le_Gusta ? ' disabled' : '') + ' onclick="dar_Like(\'' + p.id + '\')" title="' +
						(es_Mia ? 'No puede darle like a su propia foto' : ya_Le_Gusta ? 'Ya le dio like' : 'Me gusta') + '">♥ ' + (p.likes || 0) + '</button>' +
					(es_Mia ? '<button class="btn btn-sm btn-outline-primary" onclick="editar_Publicacion(\'' + p.id + '\')">Editar</button>' : '') +
					(es_Mia || puede_Moderar ? '<button class="btn btn-sm btn-outline-secondary" onclick="eliminar_Publicacion(\'' + p.id + '\')">Eliminar</button>' : '') +
				'</div>' +
			'</div></div></div>';
	}).join('');
}

// =========================================================
// CREAR y MODIFICAR (modificar solo cambia el texto)
// =========================================================
form_Publicacion.addEventListener('submit', function (e) {
	e.preventDefault();
	const texto = txt_Texto.value.trim();

	if (txt_Id.value) {
		btn_Guardar.disabled = true;
		db.collection('publicaciones').doc(txt_Id.value).update({ texto: texto })
			.then(function () {
				mostrar_Notificacion('Publicación modificada', 'Se actualizó la descripción.', 'success');
				limpiar_Formulario();
			})
			.catch(function (error) { alert('No se pudo modificar: ' + error.message); })
			.finally(function () { btn_Guardar.disabled = false; });
		return;
	}

	const asistencia = mis_Asistencias.find(a => a.evento_Id === cbo_Mis_Eventos.value);
	const archivo = txt_Foto.files[0];
	if (!asistencia) {
		alert('Seleccione un evento al que haya asistido.');
		return;
	}
	if (!archivo) {
		alert('Seleccione una foto.');
		return;
	}
	if (!archivo.type.startsWith('image/') || archivo.size > TAMANO_MAXIMO) {
		alert('La foto debe ser una imagen de menos de 3 MB.');
		return;
	}
	// el mural de cada evento se cierra solo (o lo cierra un moderador)
	const evento_Mural = lista_Eventos.find(ev => ev.id === asistencia.evento_Id);
	if (evento_Mural && estado_Mural(evento_Mural).estado === 'Cerrado') {
		alert('El mural de ' + asistencia.evento_Nombre + ' ya está cerrado.');
		return;
	}
	const mias_En_Evento = lista_Todas.filter(p => p.usuario_Id === usuario.uid && p.evento_Id === asistencia.evento_Id).length;
	if (mias_En_Evento >= MAXIMO_POR_EVENTO) {
		alert('Ya publicó ' + MAXIMO_POR_EVENTO + ' fotos de este evento (es el máximo).');
		return;
	}

	btn_Guardar.disabled = true;
	subir_Foto_Mural(archivo)
		.then(function (url) {
			return db.collection('publicaciones').add({
				evento_Id: asistencia.evento_Id,
				evento_Nombre: asistencia.evento_Nombre,
				compra_Id: asistencia.compra_Id,
				usuario_Id: usuario.uid,
				usuario_Nombre: usuario.nombre,
				foto_Url: url,
				texto: texto,
				likes: 0,
				fecha: firebase.firestore.FieldValue.serverTimestamp()
			});
		})
		.then(function () {
			mostrar_Notificacion('¡Publicado!', 'Su foto ya está en el mural de ' + asistencia.evento_Nombre + '.', 'success');
			limpiar_Formulario();
		})
		.catch(function (error) { alert('No se pudo publicar: ' + error.message); })
		.finally(function () { btn_Guardar.disabled = false; });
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

function editar_Publicacion(id) {
	const p = lista_Todas.find(x => x.id === id);
	if (!p) return;
	txt_Id.value = p.id;
	txt_Texto.value = p.texto;
	cbo_Mis_Eventos.disabled = true;
	bloque_Foto.classList.add('d-none');
	titulo_Formulario.textContent = 'Modificar descripción';
	btn_Guardar.textContent = 'Guardar';
	txt_Texto.focus();
}

// ELIMINAR: el autor, o un Organizador/Administrador para moderar
function eliminar_Publicacion(id) {
	const p = lista_Todas.find(x => x.id === id);
	if (!p || !confirm('¿Eliminar esta publicación del mural?')) return;
	db.collection('publicaciones').doc(id).delete()
		.then(function () {
			if (txt_Id.value === id) limpiar_Formulario();
		})
		.catch(function (error) { alert('No se pudo eliminar: ' + error.message); });
}

btn_Cancelar.addEventListener('click', limpiar_Formulario);

function limpiar_Formulario() {
	form_Publicacion.reset();
	txt_Id.value = '';
	cbo_Mis_Eventos.disabled = false;
	bloque_Foto.classList.remove('d-none');
	titulo_Formulario.textContent = 'Nueva publicación';
	btn_Guardar.textContent = 'Publicar';
}

// =========================================================
// LIKE: en una transacción se crea el like, se suma 1 a la publicación
// y 1 punto al autor. Las reglas verifican que sea un like nuevo.
// =========================================================
function dar_Like(id) {
	const ref_Publicacion = db.collection('publicaciones').doc(id);
	const ref_Like = ref_Publicacion.collection('likes').doc(usuario.uid);

	db.runTransaction(function (transaccion) {
		return Promise.all([transaccion.get(ref_Publicacion), transaccion.get(ref_Like)]).then(function (docs) {
			if (!docs[0].exists) throw new Error('La publicación ya no existe.');
			if (docs[1].exists) throw new Error('Ya le dio like a esta foto.');
			const p = docs[0].data();
			if (p.usuario_Id === usuario.uid) throw new Error('No puede darle like a su propia foto.');

			transaccion.set(ref_Like, { usuario_Id: usuario.uid, fecha: firebase.firestore.FieldValue.serverTimestamp() });
			transaccion.update(ref_Publicacion, { likes: (p.likes || 0) + 1 });
			transaccion.update(db.collection('usuarios').doc(p.usuario_Id), {
				puntos: firebase.firestore.FieldValue.increment(1),
				ultimo_Like: id
			});
		});
	}).catch(function (error) {
		alert('No se pudo dar like: ' + error.message);
	});
}

// =========================================================
// REPORTE PDF (respeta las consultas)
// =========================================================
btn_Reporte_PDF.addEventListener('click', function () {
	const filtros = [];
	if (cbo_Filtro_Evento.value) filtros.push('Evento: ' + cbo_Filtro_Evento.selectedOptions[0].text);
	filtros.push('Orden: ' + cbo_Orden.selectedOptions[0].text);
	if (chk_Mias.checked) filtros.push('Solo mis publicaciones');
	exportar_PDF('Publicaciones del mural',
		['Evento', 'Autor', 'Descripción', 'Likes', 'Fecha'],
		publicaciones_Filtradas.map(p => [p.evento_Nombre, p.usuario_Nombre, p.texto, p.likes || 0, formato_Fecha(p.fecha)]),
		'reporte_publicaciones.pdf',
		filtros.join('   ·   '));
});
