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
});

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
	if (!perfil_Gestor || perfil_Gestor.rol === 'Administrador') return lista_Eventos;
	return lista_Eventos.filter(ev => ev.creador_Uid === perfil_Gestor.uid);
}

function fotos_De(evento_Id) {
	return lista_Publicaciones.filter(p => p.evento_Id === evento_Id);
}

function mostrar_Todo() {
	if (!perfil_Gestor) return;
	mostrar_Indicadores();
	mostrar_Murales();
	mostrar_Fotos();
}

function mostrar_Indicadores() {
	const propios = eventos_Propios();
	const ids = {};
	propios.forEach(ev => { ids[ev.id] = true; });
	const fotos = lista_Publicaciones.filter(p => ids[p.evento_Id]);

	const abiertos = propios.map(ev => estado_Mural(ev)).filter(m => m.abierto).sort((a, b) => a.cierre - b.cierre);
	const hoy = new Date();
	hoy.setHours(0, 0, 0, 0);

	document.querySelector('#ind_Abiertos').textContent = abiertos.length;
	document.querySelector('#ind_Proximo_Cierre').textContent = abiertos.length
		? 'el próximo cierra en ' + tiempo_Restante(abiertos[0].cierre) : 'ninguno recibe fotos ahora';
	document.querySelector('#ind_Fotos').textContent = fotos.length;
	document.querySelector('#ind_Hoy').textContent =
		fotos.filter(p => p.fecha && p.fecha.toDate() >= hoy).length + ' publicadas hoy';
	document.querySelector('#ind_Ocultas').textContent = fotos.filter(p => p.oculta).length;
	document.querySelector('#ind_Likes').textContent =
		fotos.reduce((suma, p) => suma + (p.likes || 0), 0).toLocaleString('es-CR');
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
				'<div><strong>' + escapar_Texto(p.usuario_Nombre) + '</strong>' +
				'<small>' + (p.fecha ? formato_Fecha(p.fecha) : '') + '</small></div>' +
				'<span class="admin_Foto_Likes"><i class="bi bi-heart-fill"></i> ' + (p.likes || 0) + '</span>' +
			'</figcaption>' +
			'<button type="button" class="boton_Admin secundario w-100" onclick="cambiar_Visibilidad(\'' + p.id + '\', ' + !p.oculta + ')">' +
				(p.oculta ? '<i class="bi bi-eye"></i>Mostrar de nuevo' : '<i class="bi bi-eye-slash"></i>Ocultar foto') + '</button>' +
		'</figure>';
	}).join('');
}

// ---------------- acciones de moderador ----------------
function cerrar_Mural(evento_Id) {
	const ev = lista_Eventos.find(x => x.id === evento_Id);
	if (!ev || !confirm('¿Cerrar el mural de "' + ev.nombre + '"? Nadie podrá publicar fotos nuevas.')) return;
	db.collection('eventos').doc(evento_Id).update({ mural_Cerrado: true })
		.then(function () { mostrar_Notificacion('Mural cerrado', ev.nombre, 'success'); })
		.catch(function (error) { alert('No se pudo cerrar el mural: ' + error.message); });
}

function reabrir_Mural(evento_Id) {
	const ev = lista_Eventos.find(x => x.id === evento_Id);
	if (!ev || !confirm('¿Reabrir el mural de "' + ev.nombre + '" por ' + HORAS_MURAL + ' horas?')) return;
	const cierre = new Date(Date.now() + HORAS_MURAL * 3600000);
	db.collection('eventos').doc(evento_Id).update({
		mural_Cerrado: false,
		mural_Cierre: firebase.firestore.Timestamp.fromDate(cierre)
	})
		.then(function () { mostrar_Notificacion('Mural abierto', ev.nombre + ' recibe fotos por ' + HORAS_MURAL + ' horas.', 'success'); })
		.catch(function (error) { alert('No se pudo reabrir el mural: ' + error.message); });
}

// ocultar no borra la foto: deja de verse en el mural y se puede volver a mostrar
function cambiar_Visibilidad(publicacion_Id, ocultar) {
	db.collection('publicaciones').doc(publicacion_Id).update({ oculta: ocultar })
		.then(function () { mostrar_Notificacion(ocultar ? 'Foto oculta' : 'Foto visible', ocultar ? 'Ya no se ve en el mural.' : 'Se ve otra vez en el mural.', 'success'); })
		.catch(function (error) { alert('No se pudo cambiar la foto: ' + error.message); });
}
