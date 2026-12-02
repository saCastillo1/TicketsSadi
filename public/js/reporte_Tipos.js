// =========================================================
// Tickets Sadi - Reporte "Tipos de entrada y cupos por evento" (Saray)
// Por cada tipo de entrada: vendidas (suma de "cantidad" en compras),
// disponibles ("cupos" del tipo) y porcentaje vendido. Exporta a PDF.
// Usa db, escapar_Texto, formato_Colones y exportar_PDF (utilidades.js / reportes.js)
// =========================================================

const cbo_Reporte_Evento = document.querySelector('#cbo_Reporte_Evento');
const tabla_Tipos_Reporte = document.querySelector('#tabla_Tipos_Reporte');
const pie_Tipos_Reporte = document.querySelector('#pie_Tipos_Reporte');
const btn_PDF_Tipos = document.querySelector('#btn_PDF_Tipos');

var reporte_Tipos = [];          // tipos de entrada
var reporte_Eventos = [];        // eventos (para el nombre y el combo)
var reporte_Vendidas = {};       // tipo_Id -> entradas vendidas
var filas_Reporte_Tipos = [];    // lo que se ve en pantalla (para el PDF)
var totales_Reporte_Tipos = null;

esperar_Usuario().then(function (perfil) {
db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
	// el Organizador solo ve sus eventos
	reporte_Eventos = eventos_Del_Gestor(consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data())), perfil);
	const elegido = cbo_Reporte_Evento.value;
	cbo_Reporte_Evento.innerHTML = '<option value="">Todos</option>' +
		reporte_Eventos.map(ev => '<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + '</option>').join('');
	cbo_Reporte_Evento.value = elegido;
	mostrar_Reporte_Tipos();
});

db.collection('tipos_entrada').onSnapshot(function (consulta) {
	reporte_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	mostrar_Reporte_Tipos();
}, function (error) {
	tabla_Tipos_Reporte.innerHTML = '<tr><td colspan="7" class="text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
});

db.collection('compras').onSnapshot(function (consulta) {
	reporte_Vendidas = {};
	consulta.docs.forEach(function (doc) {
		const c = doc.data();
		reporte_Vendidas[c.tipo_Id] = (reporte_Vendidas[c.tipo_Id] || 0) + (c.cantidad || 0);
	});
	mostrar_Reporte_Tipos();
});
});

cbo_Reporte_Evento.addEventListener('change', mostrar_Reporte_Tipos);

function mostrar_Reporte_Tipos() {
	const evento_Id = cbo_Reporte_Evento.value;
	const nombre_De = function (id, respaldo) {
		const ev = reporte_Eventos.find(e => e.id === id);
		return ev ? ev.nombre : (respaldo || '(evento eliminado)');
	};

	filas_Reporte_Tipos = reporte_Tipos
		.filter(t => reporte_Eventos.some(e => e.id === t.evento_Id) && (!evento_Id || t.evento_Id === evento_Id))
		.map(function (t) {
			const vendidas = reporte_Vendidas[t.id] || 0;
			const total = vendidas + (t.cupos || 0);
			return {
				evento: nombre_De(t.evento_Id, t.evento_Nombre),
				tipo: t.nombre,
				precio: t.precio,
				puntos: t.puntos,
				vendidas: vendidas,
				disponibles: t.cupos || 0,
				porcentaje: total > 0 ? Math.round(vendidas * 100 / total) : 0
			};
		})
		.sort((a, b) => a.evento.localeCompare(b.evento) || a.precio - b.precio);

	if (filas_Reporte_Tipos.length === 0) {
		tabla_Tipos_Reporte.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No hay tipos de entrada para mostrar.</td></tr>';
		pie_Tipos_Reporte.innerHTML = '';
		totales_Reporte_Tipos = null;
		return;
	}

	tabla_Tipos_Reporte.innerHTML = filas_Reporte_Tipos.map(f =>
		'<tr>' +
			'<td>' + escapar_Texto(f.evento) + '</td>' +
			'<td>' + escapar_Texto(f.tipo) + '</td>' +
			'<td>' + formato_Colones(f.precio) + '</td>' +
			'<td>' + f.puntos + '</td>' +
			'<td>' + f.vendidas + '</td>' +
			'<td>' + f.disponibles + '</td>' +
			'<td>' + f.porcentaje + '%</td>' +
		'</tr>').join('');

	const vendidas = filas_Reporte_Tipos.reduce((s, f) => s + f.vendidas, 0);
	const disponibles = filas_Reporte_Tipos.reduce((s, f) => s + f.disponibles, 0);
	const porcentaje = vendidas + disponibles > 0 ? Math.round(vendidas * 100 / (vendidas + disponibles)) : 0;
	totales_Reporte_Tipos = [vendidas, disponibles, porcentaje];
	pie_Tipos_Reporte.innerHTML = '<tr><td colspan="4">Total</td><td>' + vendidas + '</td><td>' + disponibles + '</td><td>' + porcentaje + '%</td></tr>';
}

btn_PDF_Tipos.addEventListener('click', function () {
	const filas = filas_Reporte_Tipos.map(f =>
		[f.evento, f.tipo, formato_Colones(f.precio, true), f.puntos, f.vendidas, f.disponibles, f.porcentaje + '%']);
	if (totales_Reporte_Tipos) {
		filas.push(['TOTAL', '', '', '', totales_Reporte_Tipos[0], totales_Reporte_Tipos[1], totales_Reporte_Tipos[2] + '%']);
	}
	exportar_PDF('Tipos de entrada y cupos por evento',
		['Evento', 'Tipo', 'Precio', 'Puntos', 'Vendidas', 'Disponibles', '% vendido'],
		filas,
		'reporte_tipos_cupos.pdf',
		cbo_Reporte_Evento.value ? 'Evento: ' + cbo_Reporte_Evento.selectedOptions[0].text : 'Todos los eventos');
});
