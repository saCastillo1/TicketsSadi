// Tickets Sadi - Reportes: eventos por lugar y fecha, ventas y canjes por evento


var db = firebase.apps[0].firestore();

const cbo_Lugar = document.querySelector('#cbo_Lugar');
const txt_Desde = document.querySelector('#txt_Desde');
const txt_Hasta = document.querySelector('#txt_Hasta');
const tabla_Eventos_Lugar = document.querySelector('#tabla_Eventos_Lugar');
const tabla_Ventas = document.querySelector('#tabla_Ventas');
const pie_Ventas = document.querySelector('#pie_Ventas');
const btn_PDF_Eventos = document.querySelector('#btn_PDF_Eventos');
const btn_PDF_Ventas = document.querySelector('#btn_PDF_Ventas');

var lista_Lugares = [];
var lista_Eventos = [];
var lista_Compras = [];
var eventos_Reporte = [];   // filas del reporte 1 (lo que se ve en pantalla)
var ventas_Reporte = [];    // filas del reporte 2
var totales_Ventas = null;

// datos en tiempo real (cuando ya se sabe quién entró: el Organizador solo ve sus eventos)
var perfil_Reportes = null;
esperar_Usuario().then(function (perfil) {
perfil_Reportes = perfil;
db.collection('lugares').orderBy('nombre').onSnapshot(function (consulta) {
	lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	const seleccionado = cbo_Lugar.value;
	cbo_Lugar.innerHTML = '<option value="">Todos</option>' +
		lista_Lugares.map(l => '<option value="' + l.id + '">' + escapar_Texto(l.nombre) + '</option>').join('');
	cbo_Lugar.value = seleccionado;
});

db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
	lista_Eventos = eventos_Del_Gestor(consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data())), perfil_Reportes);
	mostrar_Eventos_Lugar();
	mostrar_Ventas();
}, function (error) {
	tabla_Eventos_Lugar.innerHTML = '<tr><td colspan="5" class="text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
});

db.collection('compras').onSnapshot(function (consulta) {
	lista_Compras = consulta.docs.map(doc => doc.data());
	mostrar_Ventas();
}, function (error) {
	tabla_Ventas.innerHTML = '<tr><td colspan="7" class="text-danger">Error al cargar las compras: ' + escapar_Texto(error.message) + '</td></tr>';
});
});

// =========================================================
// REPORTE 1: eventos por lugar y fecha
// =========================================================
cbo_Lugar.addEventListener('change', mostrar_Eventos_Lugar);
txt_Desde.addEventListener('change', mostrar_Eventos_Lugar);
txt_Hasta.addEventListener('change', mostrar_Eventos_Lugar);

function mostrar_Eventos_Lugar() {
	const lugar_Id = cbo_Lugar.value;
	const desde = txt_Desde.value ? new Date(txt_Desde.value + 'T00:00:00') : null;
	let hasta = null;
	if (txt_Hasta.value) {
		hasta = new Date(txt_Hasta.value + 'T00:00:00');
		hasta.setDate(hasta.getDate() + 1);   // incluye todo el día "hasta"
	}

	// agrupado por lugar y, dentro de cada lugar, por fecha
	eventos_Reporte = lista_Eventos
		.filter(function (ev) {
			if (!ev.fecha_Evento) return false;
			const fecha = ev.fecha_Evento.toDate();
			return (!lugar_Id || ev.lugar_Id === lugar_Id) && (!desde || fecha >= desde) && (!hasta || fecha < hasta);
		})
		.sort((a, b) => (a.lugar_Nombre || '').localeCompare(b.lugar_Nombre || '', 'es') ||
			a.fecha_Evento.toMillis() - b.fecha_Evento.toMillis());

	if (eventos_Reporte.length === 0) {
		tabla_Eventos_Lugar.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No hay eventos para mostrar.</td></tr>';
		return;
	}

	let lugar_Anterior = null;
	tabla_Eventos_Lugar.innerHTML = eventos_Reporte.map(function (ev) {
		const nuevo_Lugar = ev.lugar_Nombre !== lugar_Anterior;
		lugar_Anterior = ev.lugar_Nombre;
		const cantidad = eventos_Reporte.filter(x => x.lugar_Nombre === ev.lugar_Nombre).length;
		return '<tr>' +
			'<td>' + (nuevo_Lugar ? '<strong>' + escapar_Texto(ev.lugar_Nombre) + '</strong> <span class="badge bg-light text-dark border">' + cantidad + '</span>' : '') + '</td>' +
			'<td>' + escapar_Texto(ev.nombre) + '</td>' +
			'<td>' + escapar_Texto(ev.categoria) + '</td>' +
			'<td class="small">' + formato_Fecha(ev.fecha_Evento) + '</td>' +
			'<td><span class="badge bg-secondary">' + escapar_Texto(ev.estado) + '</span></td>' +
		'</tr>';
	}).join('');
}

btn_PDF_Eventos.addEventListener('click', function () {
	const filtros = [];
	if (cbo_Lugar.value) filtros.push('Lugar: ' + cbo_Lugar.options[cbo_Lugar.selectedIndex].text);
	if (txt_Desde.value) filtros.push('Desde: ' + txt_Desde.value);
	if (txt_Hasta.value) filtros.push('Hasta: ' + txt_Hasta.value);

	exportar_PDF('Eventos por lugar y fecha',
		['Lugar', 'Evento', 'Categoría', 'Fecha', 'Estado'],
		eventos_Reporte.map(ev => [ev.lugar_Nombre, ev.nombre, ev.categoria, formato_Fecha(ev.fecha_Evento), ev.estado]),
		'reporte_eventos_por_lugar.pdf',
		(filtros.join(' · ') || 'Todos los lugares y fechas') + ' · Total: ' + eventos_Reporte.length);
});

// =========================================================
// REPORTE 2: ventas y canjes por evento
// =========================================================
function mostrar_Ventas() {
	totales_Ventas = { vendidas: 0, ingresos: 0, canjeadas: 0, puntos: 0, usadas: 0 };

	ventas_Reporte = lista_Eventos.map(function (ev) {
		const fila = { nombre: ev.nombre, fecha: ev.fecha_Evento, vendidas: 0, ingresos: 0, canjeadas: 0, puntos: 0, usadas: 0 };
		lista_Compras.filter(c => c.evento_Id === ev.id).forEach(function (c) {
			if (c.metodo_Pago === 'Puntos') {
				fila.canjeadas += c.cantidad;
				fila.puntos += c.puntos_Usados || 0;
			} else {
				fila.vendidas += c.cantidad;
				fila.ingresos += c.total || 0;
			}
			if (c.estado === 'Usada') fila.usadas += c.cantidad;
		});
		Object.keys(totales_Ventas).forEach(k => totales_Ventas[k] += fila[k]);
		return fila;
	}).filter(f => f.vendidas + f.canjeadas > 0);

	if (ventas_Reporte.length === 0) {
		tabla_Ventas.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Todavía no hay ventas ni canjes.</td></tr>';
		pie_Ventas.innerHTML = '';
		return;
	}

	tabla_Ventas.innerHTML = ventas_Reporte.map(f =>
		'<tr>' +
			'<td>' + escapar_Texto(f.nombre) + '</td>' +
			'<td class="small">' + formato_Fecha(f.fecha) + '</td>' +
			'<td>' + f.vendidas + '</td>' +
			'<td>' + formato_Colones(f.ingresos) + '</td>' +
			'<td>' + f.canjeadas + '</td>' +
			'<td>' + f.puntos.toLocaleString('es-CR') + '</td>' +
			'<td>' + f.usadas + ' / ' + (f.vendidas + f.canjeadas) + '</td>' +
		'</tr>').join('');

	const t = totales_Ventas;
	pie_Ventas.innerHTML = '<tr><td colspan="2">Total</td><td>' + t.vendidas + '</td><td>' + formato_Colones(t.ingresos) +
		'</td><td>' + t.canjeadas + '</td><td>' + t.puntos.toLocaleString('es-CR') + '</td><td>' + t.usadas + ' / ' + (t.vendidas + t.canjeadas) + '</td></tr>';
}

btn_PDF_Ventas.addEventListener('click', function () {
	const filas = ventas_Reporte.map(f => [f.nombre, formato_Fecha(f.fecha), f.vendidas, formato_Colones(f.ingresos, true),
		f.canjeadas, f.puntos.toLocaleString('es-CR'), f.usadas + ' / ' + (f.vendidas + f.canjeadas)]);
	if (filas.length) {
		const t = totales_Ventas;
		filas.push(['TOTAL', '', t.vendidas, formato_Colones(t.ingresos, true), t.canjeadas, t.puntos.toLocaleString('es-CR'),
			t.usadas + ' / ' + (t.vendidas + t.canjeadas)]);
	}
	exportar_PDF('Ventas y canjes por evento',
		['Evento', 'Fecha', 'Vendidas', 'Ingresos', 'Canjeadas', 'Puntos canjeados', 'Check-in'],
		filas, 'reporte_ventas_y_canjes.pdf', 'Eventos con al menos una venta o canje');
});
