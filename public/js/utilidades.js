// =========================================================
// Tickets Sadi - funciones de apoyo compartidas
// =========================================================

// evita que el texto escrito por los usuarios se interprete como HTML
function escapar_Texto(texto) {
	const div = document.createElement('div');
	div.textContent = texto == null ? '' : String(texto);
	return div.innerHTML;
}

// convierte un Timestamp de Firestore en texto legible
function formato_Fecha(marca_Tiempo) {
	if (!marca_Tiempo) return '-';
	const fecha = marca_Tiempo.toDate ? marca_Tiempo.toDate() : new Date(marca_Tiempo);
	return fecha.toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' });
}

// convierte un Timestamp al formato que usa el campo datetime-local
function fecha_A_Input(marca_Tiempo) {
	if (!marca_Tiempo) return '';
	const fecha = marca_Tiempo.toDate ? marca_Tiempo.toDate() : new Date(marca_Tiempo);
	const dos = (n) => String(n).padStart(2, '0');
	return fecha.getFullYear() + '-' + dos(fecha.getMonth() + 1) + '-' + dos(fecha.getDate()) +
		   'T' + dos(fecha.getHours()) + ':' + dos(fecha.getMinutes());
}

// convierte un número en colones. para_PDF usa "CRC" porque las fuentes de jsPDF no traen el símbolo ₡
function formato_Colones(monto, para_PDF) {
	const texto = Number(monto || 0).toLocaleString('es-CR', { maximumFractionDigits: 0 });
	return (para_PDF ? 'CRC ' : '₡') + texto;
}

// =========================================================
// Usuario actual (módulo de Usuarios, Saray)
// Espera a que sesion.js valide la sesión y devuelve el perfil de Firestore.
// Si no hay sesión, sesion.js manda al inicio de sesión y la promesa no se resuelve.
// Devuelve { uid, nombre, rol } de la persona con sesión (lo usa la compra de Diana).
// =========================================================
function esperar_Usuario() {
	return new Promise(function (resolve) {
		function entregar(perfil) {
			resolve({ uid: perfil.uid, nombre: perfil.nombre, rol: perfil.rol });
		}
		if (typeof perfil_Actual !== 'undefined' && perfil_Actual) {
			entregar(perfil_Actual);
			return;
		}
		document.addEventListener('sesion_Lista', function al_Validar(e) {
			if (!e.detail) return;
			document.removeEventListener('sesion_Lista', al_Validar);
			entregar(e.detail);
		});
	});
}

// uid de quien tiene la sesión iniciada, o '' si no hay sesión (para creador_Uid)
function uid_Sesion() {
	if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function' && firebase.auth().currentUser) {
		return firebase.auth().currentUser.uid;
	}
	return '';
}

// =========================================================
// Notificaciones dentro de la página (toasts de Bootstrap)
// tipo: 'success', 'info', 'warning' o 'danger'
// =========================================================
function mostrar_Notificacion(titulo, mensaje, tipo) {
	let contenedor = document.querySelector('#contenedor_Notificaciones');
	if (!contenedor) {
		contenedor = document.createElement('div');
		contenedor.id = 'contenedor_Notificaciones';
		contenedor.className = 'toast-container position-fixed bottom-0 end-0 p-3';
		document.body.appendChild(contenedor);
	}

	const aviso = document.createElement('div');
	aviso.className = 'toast border-0 border-start border-4 border-' + (tipo || 'info');
	aviso.setAttribute('role', 'status');
	aviso.innerHTML =
		'<div class="toast-header">' +
			'<strong class="me-auto">' + escapar_Texto(titulo) + '</strong>' +
			'<button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Cerrar"></button>' +
		'</div>' +
		'<div class="toast-body">' + escapar_Texto(mensaje) + '</div>';
	contenedor.appendChild(aviso);

	aviso.addEventListener('hidden.bs.toast', function () { aviso.remove(); });
	new bootstrap.Toast(aviso, { delay: 7000 }).show();
}

// =========================================================
// Reportes PDF con jsPDF + autotable (la página debe cargar ambas librerías)
// =========================================================
function exportar_PDF(titulo, encabezados, filas, nombre_Archivo, detalle) {
	if (!window.jspdf) {
		alert('No se pudo cargar la librería de PDF. Revise su conexión a internet.');
		return;
	}
	// jsPDF no reconoce algunos espacios especiales que usa toLocaleString
	const limpiar = (valor) => String(valor == null ? '' : valor).replace(/[  ]/g, ' ');

	const documento = new window.jspdf.jsPDF({ orientation: encabezados.length > 5 ? 'landscape' : 'portrait' });
	documento.setFontSize(16);
	documento.setTextColor(91, 42, 134);
	documento.text('Tickets Sadi - ' + titulo, 14, 16);
	documento.setFontSize(9);
	documento.setTextColor(100);
	documento.text(limpiar((detalle ? detalle + '   ·   ' : '') + 'Generado: ' + new Date().toLocaleString('es-CR')), 14, 23);

	documento.autoTable({
		head: [encabezados.map(limpiar)],
		body: filas.map(fila => fila.map(limpiar)),
		startY: 28,
		styles: { fontSize: 9 },
		headStyles: { fillColor: [91, 42, 134] }
	});

	if (filas.length === 0) {
		documento.text('No hay datos para mostrar.', 14, documento.lastAutoTable.finalY + 8);
	}
	// se abre en una pestaña nueva para que se vea; si el navegador bloquea la pestaña, se descarga
	const ventana = window.open(documento.output('bloburl'), '_blank');
	if (!ventana) documento.save(nombre_Archivo);
	mostrar_Notificacion('Reporte PDF generado',
		ventana ? 'Se abrió en una pestaña nueva. Desde ahí lo puede descargar o imprimir.' : 'Se descargó como ' + nombre_Archivo + '.',
		'success');
}

// =========================================================
// Ticket de papel (Saray): lo usan Mis entradas y el paso 3 de la compra.
// estado_Texto: 'Activa', 'Usada' o 'Evento realizado'
// con_Descarga: muestra el botón "Descargar ticket (PDF)"
// =========================================================
function html_Ticket_Papel(c, estado_Texto, con_Descarga) {
	const clase_Estado = estado_Texto === 'Usada' ? 'usada' : estado_Texto === 'Activa' ? 'activa' : 'realizado';
	const pago = c.metodo_Pago === 'Puntos'
		? 'Canje de ' + (c.puntos_Usados || 0).toLocaleString('es-CR') + ' puntos'
		: 'Pagado ' + formato_Colones(c.total) + (c.descuento_Porcentaje ? ' (−' + c.descuento_Porcentaje + ' % con ' + (c.puntos_Usados || 0) + ' puntos)' : '');
	const dato = (etiqueta, valor) => '<div class="papel_Dato"><small>' + etiqueta + '</small><span>' + valor + '</span></div>';
	return '<article class="ticket_Papel' + (clase_Estado === 'usada' ? ' usada' : '') + '">' +
		'<div class="papel_Cuerpo">' +
			'<div class="papel_Marca">Tickets Sadi · Entrada</div>' +
			'<h2 class="papel_Titulo">' + escapar_Texto(c.evento_Nombre) + '</h2>' +
			'<div class="papel_Datos">' +
				dato('<i class="bi bi-calendar3"></i> Fecha', formato_Fecha(c.evento_Fecha)) +
				dato('<i class="bi bi-geo-alt"></i> Lugar', escapar_Texto(c.lugar_Nombre)) +
				dato('<i class="bi bi-ticket-perforated"></i> Zona', c.cantidad + ' × ' + escapar_Texto(c.tipo_Nombre)) +
				dato('<i class="bi bi-person"></i> A nombre de', escapar_Texto(c.cliente_Nombre)) +
			'</div>' +
			(beneficios_De(c.beneficios).length ? html_Beneficios(c.beneficios, 'lista_Beneficios papel') : '') +
			'<div class="papel_Pie">' +
				'<span><span class="papel_Estado ' + clase_Estado + '">' + estado_Texto + '</span> ' +
					'<span class="small ms-2">' + pago + (c.estado === 'Usada' && c.fecha_Uso ? ' · Ingresó ' + formato_Fecha(c.fecha_Uso) : '') + '</span></span>' +
				(con_Descarga ? '<button class="papel_Boton" onclick="descargar_Ticket(\'' + c.id + '\')"><i class="bi bi-download"></i> Descargar ticket (PDF)</button>' : '') +
			'</div>' +
		'</div>' +
		'<div class="papel_Talon">' +
			'<div class="qr_Caja" id="qr_' + c.id + '"></div>' +
			'<div class="papel_Codigo">' + escapar_Texto(c.id) + '</div>' +
		'</div>' +
	'</article>';
}

// dibuja el QR dentro del talón (el QR contiene el código de la compra)
function dibujar_QR_Ticket(id, tamano) {
	const caja = document.querySelector('#qr_' + id);
	if (!caja || typeof QRCode !== 'function') return;
	caja.innerHTML = '';
	// negro sobre blanco y corrección media: menos cuadritos y más contraste, más fácil de leer con cámara
	new QRCode(caja, { text: id, width: tamano || 150, height: tamano || 150, colorDark: '#000000', colorLight: '#FFFFFF',
		correctLevel: QRCode.CorrectLevel ? QRCode.CorrectLevel.M : undefined });
	caja.classList.add('qr_Blanco');
}
// =========================================================
// Mural de cada evento (Saray): abre a la hora del evento y se cierra solo
// HORAS_MURAL después. El Organizador/Administrador puede cerrarlo antes
// (mural_Cerrado) o reabrirlo por otras HORAS_MURAL (mural_Cierre).
// =========================================================
const HORAS_MURAL = 24;

function estado_Mural(evento) {
	const apertura = evento.fecha_Evento ? evento.fecha_Evento.toDate() : new Date();
	const cierre = evento.mural_Cierre
		? evento.mural_Cierre.toDate()
		: new Date(apertura.getTime() + HORAS_MURAL * 3600000);
	const ahora = new Date();
	let estado = 'Abierto';
	if (evento.mural_Cerrado) estado = 'Cerrado';
	else if (!evento.mural_Cierre && ahora < apertura) estado = 'Por abrir';
	else if (ahora >= cierre) estado = 'Cerrado';
	return { estado: estado, apertura: apertura, cierre: cierre, abierto: estado === 'Abierto' };
}

// "7 h 12 min", "3 días", "45 min"
function tiempo_Restante(hasta) {
	const minutos = Math.max(0, Math.round((hasta - new Date()) / 60000));
	if (minutos >= 2880) return Math.floor(minutos / 1440) + ' días';
	if (minutos >= 60) return Math.floor(minutos / 60) + ' h ' + (minutos % 60) + ' min';
	return minutos + ' min';
}

// =========================================================
// Reservas de lugar (Saray): un lugar, un evento por día.
// La clave usa el día en hora de Costa Rica (UTC-6), igual que firestore.rules.
// =========================================================
function clave_Reserva(lugar_Id, fecha) {
	const t = new Date(fecha.getTime() - 6 * 3600000);
	return lugar_Id + '_' + t.getUTCFullYear() + '_' + (t.getUTCMonth() + 1) + '_' + t.getUTCDate();
}

// los eventos viejos no tienen el campo: cuentan como aprobados
function aprobacion_De(evento) {
	return evento.aprobacion || 'Aprobado';
}

// busca si el lugar ya está ocupado ese día por otro evento (devuelve el evento o null)
function evento_Que_Ocupa(eventos, lugar_Id, fecha, evento_Excluido) {
	const clave = clave_Reserva(lugar_Id, fecha);
	return eventos.find(ev => ev.id !== evento_Excluido && ev.lugar_Id === lugar_Id && ev.fecha_Evento &&
		ev.estado !== 'Cancelado' && aprobacion_De(ev) !== 'Rechazado' &&
		clave_Reserva(ev.lugar_Id, ev.fecha_Evento.toDate()) === clave) || null;
}

// para comparar nombres sin importar mayúsculas, tildes ni espacios de más
function normalizar_Texto(texto) {
	return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// =========================================================
// Dinero de cada venta (Saray): Tickets Sadi cobra una comisión por servicio
// y el resto le corresponde al Organizador del evento.
// Los canjes con puntos no mueven dinero (total = 0).
// =========================================================
const COMISION_PLATAFORMA = 0.10;   // 10 %

function reparto_Venta(total) {
	const comision = Math.round((total || 0) * COMISION_PLATAFORMA);
	return { total: total || 0, comision: comision, organizador: (total || 0) - comision };
}


// Saray: el Organizador solo ve sus propios eventos en el panel (el Administrador ve todos)
function eventos_Del_Gestor(eventos, perfil) {
	if (!perfil || perfil.rol === 'Administrador') return eventos;
	return eventos.filter(ev => ev.creador_Uid === perfil.uid);
}

// =========================================================
// Seguir a otras personas (Saray)
// usuarios/{uid}/seguidores/{uid de quien sigue} = { fecha, seguidor_Uid }
// "seguidor_Uid" permite buscar a quién sigo con una consulta collectionGroup.
// =========================================================
function seguir_Usuario(uid) {
	return firebase.firestore().collection('usuarios').doc(uid).collection('seguidores').doc(uid_Sesion()).set({
		fecha: firebase.firestore.FieldValue.serverTimestamp(),
		seguidor_Uid: uid_Sesion()
	});
}

function dejar_De_Seguir(uid) {
	return firebase.firestore().collection('usuarios').doc(uid).collection('seguidores').doc(uid_Sesion()).delete();
}

// avisa (en tiempo real) el conjunto de uids que sigue una persona
function escuchar_Siguiendo(uid, avisar) {
	return firebase.firestore().collectionGroup('seguidores').where('seguidor_Uid', '==', uid).onSnapshot(function (consulta) {
		avisar(new Set(consulta.docs.map(doc => doc.ref.parent.parent.id)));
	}, function () { avisar(new Set()); });
}

// avatar redondo con la foto o la inicial
function html_Avatar(persona, clase) {
	return persona && persona.foto_Url
		? '<img class="' + clase + '" src="' + escapar_Texto(persona.foto_Url) + '" alt="">'
		: '<span class="' + clase + ' avatar_Inicial">' + escapar_Texto(((persona && persona.nombre) || '?').charAt(0).toUpperCase()) + '</span>';
}

// =========================================================
// Aviso de likes nuevos (Saray, componente Notification)
// usuarios/{uid}.likes_Vistos guarda cuántos likes tenían mis fotos la última vez que
// abrí los murales. Si ahora hay más, se avisa con una notificación y un punto en el menú.
// =========================================================
var likes_Escuchando = false;
var likes_Totales = null;
var likes_Marcar_Al_Cargar = false;

function revisar_Likes_Nuevos(perfil) {
	pintar_Aviso_Likes();
	if (likes_Escuchando) return;
	likes_Escuchando = true;
	firebase.firestore().collection('publicaciones').where('usuario_Id', '==', perfil.uid).onSnapshot(function (consulta) {
		likes_Totales = consulta.docs.reduce((suma, d) => suma + (d.data().likes || 0), 0);
		const vistos = perfil_Actual ? perfil_Actual.likes_Vistos : undefined;
		// la primera vez solo se guarda el número actual (no hay nada "nuevo" todavía)
		if (vistos === undefined || likes_Marcar_Al_Cargar) {
			marcar_Likes_Vistos();
			return;
		}
		const nuevos = likes_Totales - vistos;
		pintar_Aviso_Likes();
		if (nuevos > 0) {
			// una sola notificación por cada número nuevo de likes
			let avisado = null;
			try { avisado = sessionStorage.getItem('likes_Avisados'); } catch (e) { /* sin almacenamiento */ }
			if (String(likes_Totales) !== avisado) {
				mostrar_Notificacion('¡Les gustan tus fotos!', 'Recibiste ' + nuevos + ' like' + (nuevos === 1 ? '' : 's') + ' nuevo' + (nuevos === 1 ? '' : 's') + ' en el mural.', 'info');
				try { sessionStorage.setItem('likes_Avisados', String(likes_Totales)); } catch (e) { /* sin almacenamiento */ }
			}
		}
	}, function () { /* sin permiso: sin aviso */ });
}

function pintar_Aviso_Likes() {
	const hay = likes_Totales !== null && perfil_Actual && perfil_Actual.likes_Vistos !== undefined &&
		likes_Totales > perfil_Actual.likes_Vistos;
	document.querySelectorAll('[data-aviso-likes]').forEach(punto => punto.classList.toggle('d-none', !hay));
}

// al abrir los murales, los likes quedan vistos
function marcar_Likes_Vistos() {
	if (likes_Totales === null || !perfil_Actual) { likes_Marcar_Al_Cargar = true; return; }
	likes_Marcar_Al_Cargar = false;
	if (perfil_Actual.likes_Vistos === likes_Totales) { pintar_Aviso_Likes(); return; }
	perfil_Actual.likes_Vistos = likes_Totales;
	pintar_Aviso_Likes();
	firebase.firestore().collection('usuarios').doc(perfil_Actual.uid).update({ likes_Vistos: likes_Totales }).catch(function () {});
}

// Saray: si el evento se adelantó o atrasó, devuelve el aviso para los clientes (o null)
function cambio_De_Fecha(evento) {
	if (!evento.fecha_Original || !evento.fecha_Evento) return null;
	const antes = evento.fecha_Original.toMillis();
	const ahora = evento.fecha_Evento.toMillis();
	if (antes === ahora) return null;
	return {
		texto: ahora > antes ? 'Se atrasó' : 'Se adelantó',
		antes: evento.fecha_Original.toDate().toLocaleString('es-CR', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
	};
}

// =========================================================
// Beneficios de una zona (Saray). Los elige el Organizador en "Zonas y precios"
// (los paga él). Se guardan en tipos_entrada.beneficios como lista de claves.
// =========================================================
const BENEFICIOS_ZONA = [
	{ id: 'backstage', texto: 'Acceso a backstage', icono: 'bi-door-open' },
	{ id: 'meet', texto: 'Meet & greet con el artista', icono: 'bi-camera' },
	{ id: 'barra', texto: 'Barra libre', icono: 'bi-cup-straw' },
	{ id: 'merch', texto: 'Kit de merch exclusivo', icono: 'bi-bag-heart' },
	{ id: 'lounge', texto: 'Lounge VIP con comida', icono: 'bi-cup-hot' },
	{ id: 'anticipada', texto: 'Entrada anticipada', icono: 'bi-clock' },
	{ id: 'parqueo', texto: 'Parqueo exclusivo', icono: 'bi-p-square' }
];

function beneficios_De(lista) {
	return (lista || []).map(id => BENEFICIOS_ZONA.find(b => b.id === id)).filter(Boolean);
}

// lista con íconos (para la página del evento, el ticket y el panel)
function html_Beneficios(lista, clase) {
	const items = beneficios_De(lista);
	if (!items.length) return '';
	return '<ul class="' + (clase || 'lista_Beneficios') + '">' +
		items.map(b => '<li><i class="bi ' + b.icono + '"></i>' + b.texto + '</li>').join('') + '</ul>';
}

// =========================================================
// NOTIFICACIONES, PREMIOS DEL MURAL Y LOGROS (Saray)
// - usuarios/{uid}/notificaciones: avisos dentro de la app (punto rojo en el menú).
// - premios/{eventoId_puesto}: podio de cada mural cerrado (500 / 300 / 150 puntos).
// - usuarios/{uid}/logros/{clave}: logros que se ganan una sola vez.
// Sin servidor propio, el premio lo entrega la app del ganador la próxima vez que entra:
// el id fijo del premio (y del logro) hace que nunca se entregue dos veces.
// =========================================================
const PUNTOS_PODIO = [500, 300, 150];
const VICTORIAS_PARA_REGALO = 5;

function datos_Notificacion(titulo, mensaje, icono, enlace) {
	return {
		titulo: titulo, mensaje: mensaje, icono: icono || 'bi-bell', enlace: enlace || '',
		tipo: 'aviso', leida: false, fecha: firebase.firestore.FieldValue.serverTimestamp()
	};
}

// crea una notificación para otra persona (la usan Organizador y Administrador)
function crear_Notificacion(uid, titulo, mensaje, icono, enlace) {
	return firebase.firestore().collection('usuarios').doc(uid).collection('notificaciones')
		.add(datos_Notificacion(titulo, mensaje, icono, enlace));
}

// punto rojo en el menú cuando hay notificaciones sin leer
var notificaciones_Escuchando = false;
var notificaciones_Sin_Leer = 0;
function escuchar_Notificaciones(uid) {
	pintar_Aviso_Notificaciones();
	if (notificaciones_Escuchando) return;
	notificaciones_Escuchando = true;
	firebase.firestore().collection('usuarios').doc(uid).collection('notificaciones').where('leida', '==', false)
		.onSnapshot(function (consulta) {
			notificaciones_Sin_Leer = consulta.size;
			pintar_Aviso_Notificaciones();
		}, function () { /* sin permiso: sin aviso */ });
}

function pintar_Aviso_Notificaciones() {
	document.querySelectorAll('[data-aviso-notificaciones]').forEach(function (punto) {
		punto.classList.toggle('d-none', !notificaciones_Sin_Leer);
		if (punto.classList.contains('contador')) punto.textContent = notificaciones_Sin_Leer;
	});
}

// ---------------- premios y logros del cliente (se revisan al entrar) ----------------
var premios_Revisados = false;
function revisar_Premios_Y_Logros(perfil) {
	if (premios_Revisados || !perfil || perfil.rol !== 'Cliente') return;
	premios_Revisados = true;
	const db = firebase.firestore();
	const uid = perfil.uid;

	Promise.all([
		db.collection('compras').where('cliente_Uid', '==', uid).get(),
		db.collection('publicaciones').where('usuario_Id', '==', uid).get(),
		db.collection('usuarios').doc(uid).collection('logros').get(),
		db.collection('premios').where('usuario_Id', '==', uid).get()
	]).then(function (r) {
		const compras = r[0].docs.map(d => d.data());
		const mis_Fotos = r[1].docs.map(d => Object.assign({ id: d.id }, d.data()));
		const logros = new Set(r[2].docs.map(d => d.id));
		const premios = r[3].docs.map(d => d.data());

		// LOGROS (el de primera compra se gana al terminar la compra, en evento_Compra.js)
		const asistidos = new Set(compras.filter(c => c.estado === 'Usada').map(c => c.evento_Id));
		if (asistidos.size >= 5 && !logros.has('cinco_Eventos')) {
			ganar_Logro(uid, 'cinco_Eventos', 200, '¡5 eventos!', 'Ganaste 200 puntos por asistir a 5 eventos. ¡Eres fan de verdad!', 'bi-award');
		}
		const popular = mis_Fotos.find(p => (p.likes || 0) >= 20 && !p.oculta);
		if (popular && !logros.has('foto_Popular')) {
			ganar_Logro(uid, 'foto_Popular', 0, 'Tu foto llegó a 20 likes', 'Tu foto en el mural de ' + popular.evento_Nombre + ' ya tiene ' + popular.likes + ' likes.', 'bi-heart-fill');
		}

		// PREMIOS: murales cerrados donde publiqué
		const eventos_Ids = [...new Set(mis_Fotos.map(p => p.evento_Id))];
		return Promise.all(eventos_Ids.map(id => db.collection('eventos').doc(id).get())).then(function (eventos) {
			const cerrados = eventos.filter(d => d.exists && estado_Mural(d.data()).estado === 'Cerrado');
			return Promise.all(cerrados.map(d => revisar_Podio(db, uid, Object.assign({ id: d.id }, d.data()), premios)));
		}).then(function (ganados) {
			const victorias = new Set(premios.map(p => p.evento_Id));
			ganados.forEach(lista => lista.forEach(p => victorias.add(p.evento_Id)));
			if (victorias.size >= VICTORIAS_PARA_REGALO && !logros.has('cinco_Victorias')) {
				ganar_Logro(uid, 'cinco_Victorias', 0, '¡5 victorias en el mural!',
					'Ganaste el podio en 5 murales. Te corresponde un kit de merch o un upgrade a VIP en tu próximo evento: el equipo de Tickets Sadi te contactará por correo.', 'bi-gift');
			}
		});
	}).catch(function () { /* se intenta otra vez la próxima visita */ });
}

// calcula el podio de un mural cerrado y reclama los puestos que son míos
function revisar_Podio(db, uid, ev, premios) {
	return db.collection('publicaciones').where('evento_Id', '==', ev.id).get().then(function (consulta) {
		const fecha_Ms = p => (p.fecha && p.fecha.toMillis ? p.fecha.toMillis() : 0);
		const podio = consulta.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(p => !p.oculta)
			.sort((a, b) => (b.likes || 0) - (a.likes || 0) || fecha_Ms(a) - fecha_Ms(b))   // empate: la más antigua
			.slice(0, 3);
		const ganados = [];
		const tareas = podio.map(function (foto, i) {
			const puesto = i + 1;
			if (foto.usuario_Id !== uid || premios.some(p => p.evento_Id === ev.id && p.puesto === puesto)) return null;
			const lote = db.batch();
			lote.set(db.collection('premios').doc(ev.id + '_' + puesto), {
				evento_Id: ev.id, evento_Nombre: ev.nombre, usuario_Id: uid, usuario_Nombre: foto.usuario_Nombre,
				publicacion_Id: foto.id, likes: foto.likes || 0, puesto: puesto, puntos: PUNTOS_PODIO[i],
				fecha: firebase.firestore.FieldValue.serverTimestamp()
			});
			lote.update(db.collection('usuarios').doc(uid), { puntos: firebase.firestore.FieldValue.increment(PUNTOS_PODIO[i]) });
			lote.set(db.collection('usuarios').doc(uid).collection('notificaciones').doc(),
				datos_Notificacion('¡Ganaste el ' + puesto + '.º lugar del mural!',
					'Tu foto en ' + ev.nombre + ' fue de las más gustadas (' + (foto.likes || 0) + ' likes). Ganaste ' + PUNTOS_PODIO[i] + ' puntos.',
					'bi-trophy', 'modulo_Mural.html?evento=' + ev.id));
			return lote.commit().then(() => ganados.push({ evento_Id: ev.id, puesto: puesto })).catch(() => null);   // ya entregado
		});
		return Promise.all(tareas).then(() => ganados);
	});
}

// Saray: el logro queda guardado y los puntos NO se suman solos: llegan como una notificación
// con el botón "Canjear". Al canjearla se suman (canjear_Logro). Los logros sin puntos solo avisan.
function ganar_Logro(uid, clave, puntos, titulo, mensaje, icono) {
	const db = firebase.firestore();
	const lote = db.batch();
	lote.set(db.collection('usuarios').doc(uid).collection('logros').doc(clave),
		{ puntos: puntos, reclamado: !puntos, fecha: firebase.firestore.FieldValue.serverTimestamp() });
	const aviso = datos_Notificacion(titulo, mensaje, icono, puntos ? '' : 'perfil.html');
	if (puntos) Object.assign(aviso, { tipo: 'logro', logro_Clave: clave, puntos: puntos, canjeada: false });
	lote.set(db.collection('usuarios').doc(uid).collection('notificaciones').doc(), aviso);
	return lote.commit().catch(function () { /* ya lo tenía */ });
}

// canjea los puntos de un logro desde su notificación (una sola vez: las reglas lo validan)
function canjear_Logro(uid, notificacion) {
	const db = firebase.firestore();
	const ref_Logro = db.collection('usuarios').doc(uid).collection('logros').doc(notificacion.logro_Clave);
	const ref_Usuario = db.collection('usuarios').doc(uid);
	return db.runTransaction(function (t) {
		return Promise.all([t.get(ref_Logro), t.get(ref_Usuario)]).then(function (docs) {
			const logro = docs[0];
			if (!logro.exists || logro.data().reclamado) throw new Error('Este logro ya se canjeó.');
			const puntos = logro.data().puntos || 0;
			t.update(ref_Logro, { reclamado: true, fecha_Reclamo: firebase.firestore.FieldValue.serverTimestamp() });
			t.update(ref_Usuario, { puntos: (docs[1].data().puntos || 0) + puntos });
			t.update(notificacion.ref, { canjeada: true, leida: true });
			return puntos;
		});
	});
}

// =========================================================
// Puntos para canjear una entrada (Saray): regla de Tickets Sadi, no del organizador.
// 1 punto por cada ₡175 del precio (General ₡35 000 = 200 pts, VIP ₡120 000 = 686 pts).
// Una clienta que siempre compra General (45 pts por concierto) canjea una cada 5 conciertos.
// firestore.rules valida la misma fórmula. Los puntos no vencen.
// =========================================================
const COLONES_POR_PUNTO_CANJE = 175;
function puntos_Canje(precio) {
	return Math.max(1, Math.round((precio || 0) / COLONES_POR_PUNTO_CANJE));
}
