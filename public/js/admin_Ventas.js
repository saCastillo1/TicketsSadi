// =========================================================
// Tickets Sadi - Ventas e ingresos (Saray)
// Reporte del proceso principal: cuánto se vendió, cuánto le queda a Tickets Sadi
// (comisión por servicio, ver COMISION_PLATAFORMA en utilidades.js) y cuánto le
// corresponde a cada Organizador. Los canjes con puntos no mueven dinero.
// El Administrador ve todo; el Organizador solo las ventas de sus eventos.
// Vistas: por evento · por organizador (solo Administrador) · movimientos (cada compra)
// =========================================================

var db = firebase.apps[0].firestore();

const txt_Buscar = document.querySelector('#txt_Buscar');
const txt_Desde = document.querySelector('#txt_Desde');
const txt_Hasta = document.querySelector('#txt_Hasta');
const tabla_Ventas = document.querySelector('#tabla_Ventas');

var perfil_Gestor = null;
var es_Admin = false;
var vista = 'eventos';
var lista_Eventos = [];
var lista_Compras = [];
var nombres_Usuarios = {};
var filas_Pdf = { encabezados: [], filas: [] };

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;
	es_Admin = perfil.rol === 'Administrador';

	if (!es_Admin) {
		// el Organizador ve lo suyo, con otras palabras
		document.querySelector('#pestana_Organizadores').remove();
		document.querySelector('#lbl_Bruto').textContent = 'Ventas de tus eventos';
		document.querySelector('#lbl_Comision').textContent = 'Comisión de Tickets Sadi';
		document.querySelector('#lbl_Organizadores').textContent = 'Lo que te corresponde';
	}
	document.querySelector('#lbl_Explicacion').textContent =
		'Tickets Sadi cobra una comisión del ' + Math.round(COMISION_PLATAFORMA * 100) + ' % sobre cada venta pagada con tarjeta; el resto le corresponde al organizador del evento. ' +
		'Las entradas canjeadas con puntos no generan dinero.';

	db.collection('eventos').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	});
	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	}, function (error) {
		tabla_Ventas.innerHTML = '<tr><td class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
	});
	if (es_Admin) {
		db.collection('usuarios').onSnapshot(function (consulta) {
			consulta.docs.forEach(doc => { nombres_Usuarios[doc.id] = doc.data().nombre; });
			mostrar_Todo();
		});
	}
});

document.querySelectorAll('[data-vista]').forEach(function (boton) {
	boton.addEventListener('click', function () {
		vista = boton.dataset.vista;
		document.querySelectorAll('[data-vista]').forEach(b => b.classList.toggle('activa', b === boton));
		document.querySelector('#titulo_Vista').textContent =
			{ eventos: 'Ventas por evento', organizadores: 'Ventas por organizador', movimientos: 'Movimientos' }[vista];
		mostrar_Todo();
	});
});
txt_Buscar.addEventListener('input', mostrar_Todo);
txt_Desde.addEventListener('change', mostrar_Todo);
txt_Hasta.addEventListener('change', mostrar_Todo);

function evento_De(compra) {
	return lista_Eventos.find(ev => ev.id === compra.evento_Id) || null;
}

function organizador_De(compra) {
	const ev = evento_De(compra);
	return ev ? ev.creador_Uid : '';
}

function nombre_Organizador(uid) {
	if (!es_Admin) return perfil_Gestor.nombre;
	return nombres_Usuarios[uid] || 'Sin organizador';
}

// compras del periodo elegido (y del Organizador, si no es Administrador)
function compras_Filtradas() {
	const desde = txt_Desde.value ? new Date(txt_Desde.value + 'T00:00:00') : null;
	let hasta = null;
	if (txt_Hasta.value) {
		hasta = new Date(txt_Hasta.value + 'T00:00:00');
		hasta.setDate(hasta.getDate() + 1);
	}
	return lista_Compras.filter(function (c) {
		if (!es_Admin && organizador_De(c) !== perfil_Gestor.uid) return false;
		const fecha = c.fecha_Compra ? c.fecha_Compra.toDate() : new Date();
		return (!desde || fecha >= desde) && (!hasta || fecha < hasta);
	});
}

function sumar(compras) {
	const r = { compras: compras.length, entradas: 0, canjeadas: 0, bruto: 0, comision: 0, organizador: 0 };
	compras.forEach(function (c) {
		if (c.metodo_Pago === 'Puntos') {
			r.canjeadas += c.cantidad || 0;
			return;
		}
		const reparto = reparto_Venta(c.total);
		r.entradas += c.cantidad || 0;
		r.bruto += reparto.total;
		r.comision += reparto.comision;
		r.organizador += reparto.organizador;
	});
	return r;
}

function mostrar_Todo() {
	if (!perfil_Gestor) return;
	const compras = compras_Filtradas();
	const total = sumar(compras);

	document.querySelector('#ind_Bruto').textContent = formato_Colones(total.bruto);
	document.querySelector('#ind_Compras').textContent = total.compras + ' compra(s)';
	document.querySelector('#ind_Comision').textContent = formato_Colones(total.comision);
	document.querySelector('#ind_Porcentaje').textContent = Math.round(COMISION_PLATAFORMA * 100) + ' % de comisión por servicio';
	document.querySelector('#ind_Organizadores').textContent = formato_Colones(total.organizador);
	document.querySelector('#ind_Organizadores_Texto').textContent = es_Admin ? 'a pagar a los organizadores' : 'después de la comisión';
	document.querySelector('#ind_Entradas').textContent = total.entradas.toLocaleString('es-CR');
	document.querySelector('#ind_Canjes').textContent = 'vendidas · ' + total.canjeadas + ' canjeadas con puntos';

	if (vista === 'organizadores') mostrar_Por_Organizador(compras);
	else if (vista === 'movimientos') mostrar_Movimientos(compras);
	else mostrar_Por_Evento(compras);
}

function barra(parte, mayor) {
	const ancho = mayor ? Math.round(parte * 100 / mayor) : 0;
	return '<div class="admin_Ocupacion"><div class="riel"><div class="relleno" style="width:' + ancho + '%"></div></div></div>';
}

function pintar_Vacio(columnas) {
	tabla_Ventas.innerHTML = '<tr><td colspan="' + columnas + '" class="admin_Vacio">No hay ventas en este periodo.</td></tr>';
	document.querySelector('#pie_Tabla').innerHTML = '';
}

function mostrar_Por_Evento(compras) {
	document.querySelector('#encabezado_Tabla').innerHTML =
		'<th>Evento</th>' + (es_Admin ? '<th>Organizador</th>' : '') + '<th>Entradas</th><th>Ventas</th><th>Comisión</th><th>Organizador recibe</th>';
	const texto = normalizar_Texto(txt_Buscar.value);
	const grupos = {};
	compras.forEach(function (c) {
		(grupos[c.evento_Id] = grupos[c.evento_Id] || []).push(c);
	});
	const filas = Object.keys(grupos).map(function (id) {
		const ev = lista_Eventos.find(x => x.id === id);
		return { id: id, nombre: ev ? ev.nombre : grupos[id][0].evento_Nombre, fecha: ev ? ev.fecha_Evento : null,
			uid: ev ? ev.creador_Uid : '', datos: sumar(grupos[id]) };
	}).filter(f => !texto || normalizar_Texto(f.nombre + ' ' + nombre_Organizador(f.uid)).indexOf(texto) !== -1)
		.sort((a, b) => b.datos.bruto - a.datos.bruto);

	const columnas = es_Admin ? 6 : 5;
	if (!filas.length) { pintar_Vacio(columnas); filas_Pdf = { encabezados: [], filas: [] }; return; }
	const mayor = filas[0].datos.bruto;
	tabla_Ventas.innerHTML = filas.map(f =>
		'<tr><td><strong>' + escapar_Texto(f.nombre) + '</strong><br><small class="text-muted">' + (f.fecha ? formato_Fecha(f.fecha) : '') + '</small></td>' +
		(es_Admin ? '<td>' + escapar_Texto(nombre_Organizador(f.uid)) + '</td>' : '') +
		'<td>' + f.datos.entradas + (f.datos.canjeadas ? '<br><small class="text-muted">+' + f.datos.canjeadas + ' con puntos</small>' : '') + '</td>' +
		'<td class="text-nowrap"><strong>' + formato_Colones(f.datos.bruto) + '</strong>' + barra(f.datos.bruto, mayor) + '</td>' +
		'<td class="text-nowrap">' + formato_Colones(f.datos.comision) + '</td>' +
		'<td class="text-nowrap">' + formato_Colones(f.datos.organizador) + '</td></tr>').join('');
	pintar_Total(sumar(compras.filter(c => filas.some(f => f.id === c.evento_Id))), es_Admin ? 2 : 1);

	filas_Pdf = {
		encabezados: ['Evento'].concat(es_Admin ? ['Organizador'] : []).concat(['Entradas', 'Ventas', 'Comisión', 'Organizador recibe']),
		filas: filas.map(f => [f.nombre].concat(es_Admin ? [nombre_Organizador(f.uid)] : [])
			.concat([f.datos.entradas, formato_Colones(f.datos.bruto, true), formato_Colones(f.datos.comision, true), formato_Colones(f.datos.organizador, true)]))
	};
}

function mostrar_Por_Organizador(compras) {
	document.querySelector('#encabezado_Tabla').innerHTML = '<th>Organizador</th><th>Eventos con ventas</th><th>Entradas</th><th>Ventas</th><th>Comisión Tickets Sadi</th><th>A pagar al organizador</th>';
	const texto = normalizar_Texto(txt_Buscar.value);
	const grupos = {};
	compras.forEach(function (c) {
		const uid = organizador_De(c);
		(grupos[uid] = grupos[uid] || []).push(c);
	});
	const filas = Object.keys(grupos).map(uid => ({
		uid: uid, nombre: nombre_Organizador(uid), datos: sumar(grupos[uid]),
		eventos: new Set(grupos[uid].map(c => c.evento_Id)).size
	})).filter(f => !texto || normalizar_Texto(f.nombre).indexOf(texto) !== -1)
		.sort((a, b) => b.datos.bruto - a.datos.bruto);

	if (!filas.length) { pintar_Vacio(6); filas_Pdf = { encabezados: [], filas: [] }; return; }
	const mayor = filas[0].datos.bruto;
	tabla_Ventas.innerHTML = filas.map(f =>
		'<tr><td><strong>' + escapar_Texto(f.nombre) + '</strong></td>' +
		'<td>' + f.eventos + '</td>' +
		'<td>' + f.datos.entradas + '</td>' +
		'<td class="text-nowrap"><strong>' + formato_Colones(f.datos.bruto) + '</strong>' + barra(f.datos.bruto, mayor) + '</td>' +
		'<td class="text-nowrap">' + formato_Colones(f.datos.comision) + '</td>' +
		'<td class="text-nowrap"><strong>' + formato_Colones(f.datos.organizador) + '</strong></td></tr>').join('');
	pintar_Total(sumar(compras.filter(c => filas.some(f => f.uid === organizador_De(c)))), 2);

	filas_Pdf = {
		encabezados: ['Organizador', 'Eventos', 'Entradas', 'Ventas', 'Comisión', 'A pagar'],
		filas: filas.map(f => [f.nombre, f.eventos, f.datos.entradas, formato_Colones(f.datos.bruto, true),
			formato_Colones(f.datos.comision, true), formato_Colones(f.datos.organizador, true)])
	};
}

function mostrar_Movimientos(compras) {
	document.querySelector('#encabezado_Tabla').innerHTML = '<th>Fecha</th><th>Cliente</th><th>Evento</th><th>Zona</th><th>Pago</th><th>Total</th><th>Comisión</th>';
	const texto = normalizar_Texto(txt_Buscar.value);
	const filas = compras
		.filter(c => !texto || normalizar_Texto(c.cliente_Nombre + ' ' + c.evento_Nombre + ' ' + c.tipo_Nombre).indexOf(texto) !== -1)
		.sort((a, b) => (b.fecha_Compra ? b.fecha_Compra.toMillis() : 0) - (a.fecha_Compra ? a.fecha_Compra.toMillis() : 0));

	if (!filas.length) { pintar_Vacio(7); filas_Pdf = { encabezados: [], filas: [] }; return; }
	tabla_Ventas.innerHTML = filas.map(function (c) {
		const puntos = c.metodo_Pago === 'Puntos';
		const reparto = reparto_Venta(puntos ? 0 : c.total);
		return '<tr><td class="small text-nowrap">' + formato_Fecha(c.fecha_Compra) + '</td>' +
			'<td>' + escapar_Texto(c.cliente_Nombre || '') + '</td>' +
			'<td>' + escapar_Texto(c.evento_Nombre || '') + '</td>' +
			'<td>' + (c.cantidad || 0) + ' × ' + escapar_Texto(c.tipo_Nombre || '') + '</td>' +
			'<td>' + (puntos
				? '<span class="admin_Estado ambar">' + (c.puntos_Usados || 0).toLocaleString('es-CR') + ' puntos</span>'
				: '<span class="admin_Estado verde">Tarjeta</span>') + '</td>' +
			'<td class="text-nowrap"><strong>' + formato_Colones(reparto.total) + '</strong></td>' +
			'<td class="text-nowrap">' + formato_Colones(reparto.comision) + '</td></tr>';
	}).join('');
	pintar_Total(sumar(filas), 5, true);

	filas_Pdf = {
		encabezados: ['Fecha', 'Cliente', 'Evento', 'Zona', 'Pago', 'Total', 'Comisión'],
		filas: filas.map(function (c) {
			const puntos = c.metodo_Pago === 'Puntos';
			const reparto = reparto_Venta(puntos ? 0 : c.total);
			return [formato_Fecha(c.fecha_Compra), c.cliente_Nombre, c.evento_Nombre, c.cantidad + ' x ' + c.tipo_Nombre,
				puntos ? (c.puntos_Usados || 0) + ' puntos' : 'Tarjeta', formato_Colones(reparto.total, true), formato_Colones(reparto.comision, true)];
		})
	};
}

// fila de totales al pie de la tabla
function pintar_Total(r, columnas_Antes, solo_Dos) {
	document.querySelector('#pie_Tabla').innerHTML = '<tr class="admin_Total">' +
		'<td colspan="' + (solo_Dos ? columnas_Antes : columnas_Antes) + '">Total</td>' +
		(solo_Dos ? '' : '<td>' + r.entradas + '</td>') +
		'<td class="text-nowrap">' + formato_Colones(r.bruto) + '</td>' +
		'<td class="text-nowrap">' + formato_Colones(r.comision) + '</td>' +
		(solo_Dos ? '' : '<td class="text-nowrap">' + formato_Colones(r.organizador) + '</td>') + '</tr>';
}

document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const filtros = [];
	if (txt_Desde.value) filtros.push('Desde: ' + txt_Desde.value);
	if (txt_Hasta.value) filtros.push('Hasta: ' + txt_Hasta.value);
	if (txt_Buscar.value.trim()) filtros.push('Búsqueda: ' + txt_Buscar.value.trim());
	const total = sumar(compras_Filtradas());
	filtros.push('Ventas: ' + formato_Colones(total.bruto, true) + ' · Comisión: ' + formato_Colones(total.comision, true));
	exportar_PDF(document.querySelector('#titulo_Vista').textContent, filas_Pdf.encabezados, filas_Pdf.filas,
		'reporte_ventas_' + vista + '.pdf', filtros.join(' · '));
});
