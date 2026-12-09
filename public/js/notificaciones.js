// =========================================================
// Tickets Sadi - Notificaciones (Saray)
// Lista los avisos de usuarios/{uid}/notificaciones (más nuevos primero).
// Al abrir la página, las que no se habían leído se marcan como leídas
// (se siguen viendo resaltadas en esta visita) y el punto rojo del menú se apaga.
// =========================================================
var db = firebase.apps[0].firestore();
const lista = document.querySelector('#lista_Notificaciones');
const btn_Borrar_Leidas = document.querySelector('#btn_Borrar_Leidas');

var mi_Uid = null;
var nuevas_Esta_Visita = new Set();
var notificaciones = [];

esperar_Usuario().then(function (u) {
	mi_Uid = u.uid;
	db.collection('usuarios').doc(u.uid).collection('notificaciones').onSnapshot(function (consulta) {
		notificaciones = consulta.docs.map(d => Object.assign({ id: d.id, ref: d.ref }, d.data()))
			.sort((a, b) => (b.fecha ? b.fecha.toMillis() : Date.now()) - (a.fecha ? a.fecha.toMillis() : Date.now()));
		// las no leídas se marcan como leídas, pero en esta visita se ven resaltadas
		const lote = db.batch();
		let hay = false;
		notificaciones.forEach(function (n) {
			if (!n.leida) { nuevas_Esta_Visita.add(n.id); lote.update(n.ref, { leida: true }); hay = true; }
		});
		if (hay) lote.commit().catch(function () {});
		mostrar();
	}, function (error) {
		lista.innerHTML = '<p class="text-danger">No se pudieron cargar: ' + escapar_Texto(error.message) + '</p>';
	});
});

function hace_Cuanto(fecha) {
	if (!fecha) return 'ahora';
	const minutos = Math.round((Date.now() - fecha.toMillis()) / 60000);
	if (minutos < 1) return 'ahora';
	if (minutos < 60) return 'hace ' + minutos + ' min';
	if (minutos < 1440) return 'hace ' + Math.floor(minutos / 60) + ' h';
	return fecha.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });
}

function mostrar() {
	btn_Borrar_Leidas.classList.toggle('d-none', !notificaciones.some(n => n.leida && !nuevas_Esta_Visita.has(n.id)));
	if (!notificaciones.length) {
		lista.innerHTML = '<div class="caja_Blanca text-center py-5"><i class="bi bi-bell fs-1 text-muted"></i><p class="mt-2 mb-0">No tienes notificaciones por ahora.</p>' +
			'<small class="text-muted">Aquí te avisamos de tus premios del mural, logros y cambios en tus eventos.</small></div>';
		return;
	}
	lista.innerHTML = notificaciones.map(function (n) {
		const nueva = nuevas_Esta_Visita.has(n.id);
		const contenido = '<span class="notificacion_Icono"><i class="bi ' + escapar_Texto(n.icono || 'bi-bell') + '"></i></span>' +
			'<div class="notificacion_Texto"><strong>' + escapar_Texto(n.titulo) + '</strong><p>' + escapar_Texto(n.mensaje) + '</p>' +
			'<small>' + hace_Cuanto(n.fecha) + '</small></div>' +
			(nueva ? '<span class="notificacion_Nueva">Nueva</span>' : '');
		// logro con puntos: se canjea con un botón
		if (n.logro_Clave) {
			const accion = n.canjeada
				? '<span class="notificacion_Canjeada"><i class="bi bi-check2-circle"></i> Canjeado: +' + (n.puntos || 0) + ' puntos</span>'
				: '<button type="button" class="notificacion_Canjear" onclick="canjear(\'' + n.id + '\', this)"><i class="bi bi-gift"></i> Canjear ' + (n.puntos || 0) + ' puntos</button>';
			return '<div class="notificacion logro' + (nueva ? ' nueva' : '') + '">' + contenido + accion + '</div>';
		}
		return n.enlace
			? '<a class="notificacion' + (nueva ? ' nueva' : '') + '" href="' + escapar_Texto(n.enlace) + '">' + contenido + '</a>'
			: '<div class="notificacion' + (nueva ? ' nueva' : '') + '">' + contenido + '</div>';
	}).join('');
}

function canjear(id, boton) {
	const n = notificaciones.find(x => x.id === id);
	if (!n) return;
	boton.disabled = true;
	canjear_Logro(mi_Uid, n)
		.then(puntos => mostrar_Notificacion('¡Logro canjeado!', 'Se sumaron ' + puntos + ' puntos a tu cuenta.', 'success'))
		.catch(function (error) { boton.disabled = false; alert('No se pudo canjear: ' + error.message); });
}

btn_Borrar_Leidas.addEventListener('click', function () {
	const lote = db.batch();
	// los logros sin canjear no se borran
	notificaciones.filter(n => n.leida && !nuevas_Esta_Visita.has(n.id) && !(n.logro_Clave && !n.canjeada)).forEach(n => lote.delete(n.ref));
	lote.commit().catch(error => alert('No se pudieron borrar: ' + error.message));
});
