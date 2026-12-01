// =========================================================
// Tickets Sadi - Mis entradas (Saray, a partir del historial de Diana)
// Lista las compras del usuario como tickets con QR (el QR contiene el código
// de la compra, que el organizador escanea en el check-in).
// Próximas: activas y con fecha futura. Pasadas: usadas o de eventos ya realizados.
// =========================================================
var db = firebase.apps[0].firestore();

const DIAS_AVISO = 7;   // avisar de eventos que faltan 7 días o menos

const lista_Entradas = document.querySelector('#lista_Entradas');
var mis_Compras = [];
var filtro = 'proximas';
var usuario = null;

esperar_Usuario().then(function (u) {
	usuario = u;

	db.collection('usuarios').doc(u.uid).onSnapshot(function (doc) {
		const puntos = doc.exists ? (doc.data().puntos || 0) : 0;
		document.querySelector('#lbl_Puntos').textContent = '· Tienes ' + puntos.toLocaleString('es-CR') + ' puntos.';
	});

	let primera_Carga = true;
	db.collection('compras').where('cliente_Uid', '==', u.uid).onSnapshot(function (consulta) {
		mis_Compras = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		mostrar_Entradas();
		if (primera_Carga) avisar_Eventos_Cercanos();
		primera_Carga = false;
	}, function (error) {
		lista_Entradas.innerHTML = '<p class="text-danger">No se pudieron cargar tus entradas: ' + escapar_Texto(error.message) + '</p>';
	});
});

document.querySelectorAll('[data-filtro]').forEach(function (boton) {
	boton.addEventListener('click', function () {
		filtro = boton.dataset.filtro;
		document.querySelectorAll('[data-filtro]').forEach(b => b.classList.toggle('activo', b === boton));
		mostrar_Entradas();
	});
});

function es_Proxima(c) {
	return c.estado === 'Activa' && c.evento_Fecha && c.evento_Fecha.toDate() >= new Date();
}

function ms(marca) {
	return marca && marca.toMillis ? marca.toMillis() : Date.now();
}

function mostrar_Entradas() {
	const lista = mis_Compras
		.filter(c => filtro === 'proximas' ? es_Proxima(c) : !es_Proxima(c))
		.sort((a, b) => filtro === 'proximas' ? ms(a.evento_Fecha) - ms(b.evento_Fecha) : ms(b.evento_Fecha) - ms(a.evento_Fecha));

	if (lista.length === 0) {
		lista_Entradas.innerHTML = '<div class="caja_Oscura text-center py-5">' +
			'<p class="text-white mb-2">' + (filtro === 'proximas' ? 'No tienes entradas para próximos eventos.' : 'Todavía no tienes entradas pasadas.') + '</p>' +
			'<a class="btn btn-primary" href="cartelera.html">Ver la cartelera</a></div>';
		return;
	}

	lista_Entradas.innerHTML = lista.map(c =>
		'<article class="ticket_Final ticket_Lista' + (c.estado === 'Usada' ? ' ticket_Usado' : '') + '">' +
			'<div class="ticket_Izquierda">' +
				'<span class="slide_Etiqueta d-inline-block mb-2">' + (c.estado === 'Usada' ? 'Usada' : es_Proxima(c) ? 'Activa' : 'Evento realizado') + '</span>' +
				'<h2 class="ticket_Titulo">' + escapar_Texto(c.evento_Nombre) + '</h2>' +
				'<p class="mb-1">📅 ' + formato_Fecha(c.evento_Fecha) + '</p>' +
				'<p class="mb-1">📍 ' + escapar_Texto(c.lugar_Nombre) + '</p>' +
				'<p class="mb-1">🎟 ' + c.cantidad + ' × ' + escapar_Texto(c.tipo_Nombre) + '</p>' +
				'<p class="small mb-3 texto_Suave">' + (c.metodo_Pago === 'Puntos' ? 'Canje: ' + c.puntos_Usados + ' puntos' : 'Pagado: ' + formato_Colones(c.total)) +
					(c.estado === 'Usada' && c.fecha_Uso ? ' · Ingresó: ' + formato_Fecha(c.fecha_Uso) : '') + '</p>' +
				'<button class="btn btn-sm btn-outline-light" onclick="descargar_Ticket(\'' + c.id + '\')">⬇ Descargar ticket (PDF)</button>' +
			'</div>' +
			'<div class="ticket_Derecha">' +
				'<div class="qr_Caja" id="qr_' + c.id + '"></div>' +
				'<p class="small mt-2 mb-0">' + escapar_Texto(c.id) + '</p>' +
			'</div>' +
		'</article>').join('');

	// el QR se dibuja después de crear el HTML
	lista.forEach(function (c) {
		if (typeof QRCode === 'function') new QRCode(document.querySelector('#qr_' + c.id), { text: c.id, width: 150, height: 150 });
	});
}

// =========================================================
// TICKET EN PDF (jsPDF): diseño con la paleta de Tickets Sadi
// =========================================================
function descargar_Ticket(id) {
	const c = mis_Compras.find(x => x.id === id);
	if (!c) return;
	if (!window.jspdf) { alert('No se pudo cargar la librería de PDF. Revise su conexión.'); return; }

	// el QR se toma del que ya está dibujado en la página
	const qr = document.querySelector('#qr_' + id + ' canvas') || document.querySelector('#qr_' + id + ' img');
	const imagen_QR = qr ? (qr.toDataURL ? qr.toDataURL('image/png') : qr.src) : null;
	const limpiar = (texto) => String(texto == null ? '' : texto).replace(/[  ]/g, ' ');

	const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: [210, 90] });
	// fondo del ticket
	pdf.setFillColor(1, 0, 48); pdf.rect(0, 0, 210, 90, 'F');
	pdf.setFillColor(114, 38, 255); pdf.rect(0, 0, 210, 6, 'F');
	pdf.setFillColor(240, 66, 255); pdf.rect(0, 84, 210, 6, 'F');
	// línea punteada que separa el talón del QR
	pdf.setDrawColor(255, 229, 241); pdf.setLineDashPattern([2, 2], 0); pdf.line(150, 10, 150, 80); pdf.setLineDashPattern([], 0);

	pdf.setTextColor(240, 66, 255); pdf.setFontSize(10); pdf.text('TICKETS SADI', 10, 16);
	pdf.setTextColor(255, 255, 255); pdf.setFontSize(18);
	pdf.text(pdf.splitTextToSize(limpiar(c.evento_Nombre), 132), 10, 27);
	pdf.setFontSize(10); pdf.setTextColor(201, 224, 235);
	pdf.text('Fecha: ' + limpiar(formato_Fecha(c.evento_Fecha)), 10, 46);
	pdf.text('Lugar: ' + limpiar(c.lugar_Nombre), 10, 53);
	pdf.text('Entradas: ' + c.cantidad + ' x ' + limpiar(c.tipo_Nombre), 10, 60);
	pdf.text('A nombre de: ' + limpiar(c.cliente_Nombre), 10, 67);
	pdf.text('Estado: ' + limpiar(c.estado), 10, 74);

	if (imagen_QR) {
		pdf.setFillColor(255, 255, 255); pdf.roundedRect(157, 14, 46, 46, 3, 3, 'F');
		pdf.addImage(imagen_QR, 'PNG', 159, 16, 42, 42);
	}
	pdf.setFontSize(7); pdf.setTextColor(201, 224, 235);
	pdf.text(limpiar(c.id), 180, 66, { align: 'center' });
	pdf.text('Presente este QR en la entrada', 180, 72, { align: 'center' });

	pdf.save('ticket_' + limpiar(c.evento_Nombre).replace(/[^A-Za-z0-9]+/g, '_') + '.pdf');
	mostrar_Notificacion('Ticket descargado', 'Se descargó el PDF de su entrada para ' + c.evento_Nombre + '.', 'success');
}

// =========================================================
// AVISO de eventos cercanos (una vez por sesión del navegador)
// =========================================================
function avisar_Eventos_Cercanos() {
	if (sessionStorage.getItem('aviso_Mis_Eventos')) return;
	sessionStorage.setItem('aviso_Mis_Eventos', '1');
	const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
	mis_Compras.filter(es_Proxima).forEach(function (c) {
		const dia = c.evento_Fecha.toDate(); dia.setHours(0, 0, 0, 0);
		const dias = Math.round((dia - hoy) / 86400000);
		if (dias > DIAS_AVISO) return;
		mostrar_Notificacion('Tu evento se acerca',
			c.evento_Nombre + (dias === 0 ? ' es hoy' : dias === 1 ? ' es mañana' : ' es en ' + dias + ' días') + '. Ten listo tu QR.', 'warning');
	});
}
