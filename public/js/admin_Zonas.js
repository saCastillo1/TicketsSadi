// =========================================================
// Tickets Sadi - Zonas y precios (Mantenimiento de Tipos de entrada, Saray)
// Se trabaja UN evento a la vez: su mapa (el mismo que ve el cliente) y una tarjeta por zona.
// CRUD de zonas · Consulta 1: por evento · Consulta 2: por rango de precio · Reporte PDF
// En Firestore "cupos" son las entradas que QUEDAN (bajan con cada compra);
// aquí se edita el total de la zona = vendidas + cupos.
// Validaciones: la suma de las zonas no pasa la capacidad del lugar; el total no baja de
// lo ya vendido; no se quita una zona con ventas; una zona no se repite en el evento;
// el Organizador solo ve sus eventos; un evento que ya pasó no se modifica.
// =========================================================

var db = firebase.apps[0].firestore();

const NOMBRES_ZONAS = ['VIP', 'Gramilla', 'Platea', 'Preferencial', 'General'];

const cbo_Evento = document.querySelector('#cbo_Evento');
const txt_Precio_Desde = document.querySelector('#txt_Precio_Desde');
const txt_Precio_Hasta = document.querySelector('#txt_Precio_Hasta');
const form_Zona = document.querySelector('#form_Zona');
const txt_Id = document.querySelector('#txt_Id');
const cbo_Zona = document.querySelector('#cbo_Zona');
const txt_Precio = document.querySelector('#txt_Precio');
const txt_Total = document.querySelector('#txt_Total');
const txt_Puntos = document.querySelector('#txt_Puntos');
const lbl_Capacidad = document.querySelector('#lbl_Capacidad');
const btn_Guardar = document.querySelector('#btn_Guardar');
const modal_Zona = new bootstrap.Modal(document.querySelector('#modal_Zona'));

var perfil_Gestor = null;
var lista_Eventos = [];
var lista_Lugares = [];
var lista_Tipos = [];
var lista_Compras = [];
var evento_Inicial = new URLSearchParams(location.search).get('evento');
var puntos_Editados = false;   // si la persona cambió los puntos, ya no se sugieren solos

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;
	db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		llenar_Eventos();
		mostrar_Todo();
	});
	db.collection('lugares').onSnapshot(function (consulta) {
		lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Todo();
	});
	db.collection('tipos_entrada').onSnapshot(function (consulta) {
		lista_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		if (lista_Eventos.length) llenar_Eventos();
		mostrar_Todo();
	});
	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => doc.data());
		mostrar_Todo();
	});
});

cbo_Evento.addEventListener('change', function () {
	history.replaceState(null, '', cbo_Evento.value ? '?evento=' + cbo_Evento.value : location.pathname);
	mostrar_Todo();
});
txt_Precio_Desde.addEventListener('input', mostrar_Todo);
txt_Precio_Hasta.addEventListener('input', mostrar_Todo);

// el Organizador solo trabaja con sus eventos; no se muestran cancelados ni rechazados
function eventos_Propios() {
	return eventos_Del_Gestor(lista_Eventos, perfil_Gestor).filter(ev =>
		ev.estado !== 'Cancelado' && aprobacion_De(ev) !== 'Rechazado' && ev.fecha_Evento);
}

function llenar_Eventos() {
	const elegido = cbo_Evento.value || evento_Inicial || '';
	const ahora = new Date();
	const eventos = eventos_Propios();
	const proximos = eventos.filter(ev => ev.fecha_Evento.toDate() >= ahora);
	const pasados = eventos.filter(ev => ev.fecha_Evento.toDate() < ahora).reverse();
	const opcion = ev => '<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + ' · ' +
		ev.fecha_Evento.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }) +
		(zonas_De(ev.id).length ? '' : ' (sin zonas)') + '</option>';
	cbo_Evento.innerHTML = '<option value="">Todos los eventos (consulta)</option>' +
		(proximos.length ? '<optgroup label="Próximos">' + proximos.map(opcion).join('') + '</optgroup>' : '') +
		(pasados.length ? '<optgroup label="Ya pasaron">' + pasados.map(opcion).join('') + '</optgroup>' : '');
	// la primera vez se abre el evento pedido o el próximo
	cbo_Evento.value = eventos.some(ev => ev.id === elegido) ? elegido : (evento_Inicial === null && proximos[0] ? proximos[0].id : '');
	evento_Inicial = undefined;
}

function zonas_De(evento_Id) {
	return lista_Tipos.filter(t => t.evento_Id === evento_Id);
}

function vendidas_De(tipo_Id) {
	let n = 0, dinero = 0;
	lista_Compras.forEach(function (c) {
		if (c.tipo_Id !== tipo_Id) return;
		n += c.cantidad || 0;
		if (c.metodo_Pago !== 'Puntos') dinero += c.total || 0;
	});
	return { cantidad: n, dinero: dinero };
}

function total_De(t) {
	return (t.cupos || 0) + vendidas_De(t.id).cantidad;
}

function en_Rango(precio) {
	const desde = parseInt(txt_Precio_Desde.value, 10);
	const hasta = parseInt(txt_Precio_Hasta.value, 10);
	return (isNaN(desde) || precio >= desde) && (isNaN(hasta) || precio <= hasta);
}

function evento_Elegido() {
	return lista_Eventos.find(ev => ev.id === cbo_Evento.value) || null;
}

function capacidad_De(ev) {
	const lugar = lista_Lugares.find(l => l.id === ev.lugar_Id);
	return lugar ? lugar.capacidad : null;
}

function mostrar_Todo() {
	if (!perfil_Gestor) return;
	const ev = evento_Elegido();
	document.querySelector('#vista_Evento').classList.toggle('d-none', !ev);
	document.querySelector('#vista_Todos').classList.toggle('d-none', !!ev);
	if (ev) mostrar_Evento(ev); else mostrar_Tabla();
}

// ---------------- un evento ----------------
function mostrar_Evento(ev) {
	const zonas = zonas_De(ev.id);
	const capacidad = capacidad_De(ev);
	const asignadas = zonas.reduce((s, t) => s + total_De(t), 0);
	const vendidas = zonas.reduce((s, t) => s + vendidas_De(t.id).cantidad, 0);
	const ingresos = zonas.reduce((s, t) => s + vendidas_De(t.id).dinero, 0);
	const pasado = ev.fecha_Evento.toDate() < new Date();
	const porcentaje = capacidad ? Math.min(100, Math.round(asignadas * 100 / capacidad)) : 0;

	document.querySelector('#resumen_Evento').innerHTML =
		'<div class="admin_Evento">' +
			(ev.imagen_Url ? '<img src="' + escapar_Texto(ev.imagen_Url) + '" alt="">' : '<span class="sin_Imagen"></span>') +
			'<div><strong>' + escapar_Texto(ev.nombre) + '</strong><small>' + formato_Fecha(ev.fecha_Evento) + ' · ' + escapar_Texto(ev.lugar_Nombre) + '</small></div>' +
		'</div>' +
		'<div class="admin_Resumen_Datos">' +
			'<div><span>Capacidad del lugar</span><strong>' + (capacidad ? capacidad.toLocaleString('es-CR') : '—') + '</strong></div>' +
			'<div><span>Asignadas a zonas</span><strong>' + asignadas.toLocaleString('es-CR') + '</strong></div>' +
			'<div><span>Vendidas</span><strong>' + vendidas.toLocaleString('es-CR') + '</strong></div>' +
			'<div><span>Ingresos</span><strong>' + formato_Colones(ingresos) + '</strong></div>' +
		'</div>' +
		'<div class="admin_Ocupacion w-100"><div class="riel"><div class="relleno" style="width:' + porcentaje + '%"></div></div>' +
			'<small>' + (capacidad
				? asignadas.toLocaleString('es-CR') + ' de ' + capacidad.toLocaleString('es-CR') + ' personas asignadas · quedan ' + Math.max(0, capacidad - asignadas).toLocaleString('es-CR') + ' por repartir'
				: 'El lugar no tiene capacidad registrada') + '</small></div>' +
		(pasado ? '<p class="admin_Nota_Pasado"><i class="bi bi-lock"></i> Este evento ya pasó: sus zonas solo se pueden consultar.</p>' : '');

	// mapa
	// deportes: estadio con cancha; los demás: escenario
	const deporte = ev.categoria === 'Deporte';
	document.querySelector('.mapa_Concierto').classList.toggle('d-none', deporte);
	document.querySelector('.mapa_Estadio').classList.toggle('d-none', !deporte);
	document.querySelectorAll('.mapa_Admin .zona').forEach(function (g) {
		const t = zonas.find(z => z.nombre === g.dataset.zona);
		g.classList.toggle('configurada', !!t && t.cupos > 0);
		g.classList.toggle('agotada', !!t && t.cupos <= 0);
		g.classList.toggle('fuera_Filtro', !!t && !en_Rango(t.precio));
		g.onclick = pasado ? null : function () { t ? editar_Zona(t.id) : nueva_Zona(g.dataset.zona); };
	});

	// tarjetas en el orden del mapa
	document.querySelector('#lista_Zonas').innerHTML = NOMBRES_ZONAS.map(function (nombre) {
		const t = zonas.find(z => z.nombre === nombre);
		if (!t) {
			return '<div class="admin_Zona vacia"><div><strong>' + nombre + '</strong><small>Sin precio: no se vende</small></div>' +
				(pasado ? '' : '<button type="button" class="boton_Admin secundario" onclick="nueva_Zona(\'' + nombre + '\')"><i class="bi bi-plus-lg"></i>Agregar</button>') + '</div>';
		}
		const venta = vendidas_De(t.id);
		const total = total_De(t);
		const pct = total ? Math.round(venta.cantidad * 100 / total) : 0;
		return '<div class="admin_Zona' + (en_Rango(t.precio) ? '' : ' fuera_Filtro') + '">' +
			'<div class="admin_Zona_Cabeza"><div><strong>' + nombre + '</strong>' +
				'<small>' + puntos_Canje(t.precio).toLocaleString('es-CR') + ' puntos para canjear</small></div>' +
				'<span class="admin_Zona_Precio">' + formato_Colones(t.precio) + '</span></div>' +
			'<div class="admin_Ocupacion"><div class="riel"><div class="relleno' + (t.cupos <= 0 ? ' lleno' : '') + '" style="width:' + pct + '%"></div></div>' +
				'<small>' + venta.cantidad.toLocaleString('es-CR') + ' vendidas de ' + total.toLocaleString('es-CR') + ' · ' +
				(t.cupos > 0 ? 'quedan ' + t.cupos.toLocaleString('es-CR') : '<span class="text-danger">agotada</span>') +
				' · ' + formato_Colones(venta.dinero) + '</small></div>' +
			html_Beneficios(t.beneficios, 'lista_Beneficios admin') +
			(pasado ? '' : '<div class="admin_Zona_Botones">' +
				'<button type="button" class="boton_Admin secundario" onclick="editar_Zona(\'' + t.id + '\')"><i class="bi bi-pencil"></i>Editar</button>' +
				'<button type="button" class="boton_Admin secundario peligro" onclick="quitar_Zona(\'' + t.id + '\')"><i class="bi bi-trash3"></i>Quitar</button></div>') +
		'</div>';
	}).join('');
}

// ---------------- todos los eventos (consulta por precio) ----------------
function mostrar_Tabla() {
	const ids = {};
	eventos_Propios().forEach(ev => { ids[ev.id] = ev; });
	const filas = lista_Tipos.filter(t => ids[t.evento_Id] && en_Rango(t.precio))
		.sort((a, b) => ids[a.evento_Id].fecha_Evento.toMillis() - ids[b.evento_Id].fecha_Evento.toMillis() ||
			NOMBRES_ZONAS.indexOf(a.nombre) - NOMBRES_ZONAS.indexOf(b.nombre));
	const tabla = document.querySelector('#tabla_Zonas');
	if (!filas.length) {
		tabla.innerHTML = '<tr><td colspan="7" class="admin_Vacio">Ninguna zona coincide con el rango de precio.</td></tr>';
		return;
	}
	tabla.innerHTML = filas.map(t =>
		'<tr><td><strong>' + escapar_Texto(ids[t.evento_Id].nombre) + '</strong><br><small class="text-muted">' +
			ids[t.evento_Id].fecha_Evento.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }) + '</small></td>' +
		'<td>' + t.nombre + '</td>' +
		'<td class="text-nowrap">' + formato_Colones(t.precio) + '</td>' +
		'<td>' + vendidas_De(t.id).cantidad.toLocaleString('es-CR') + '</td>' +
		'<td>' + (t.cupos > 0 ? t.cupos.toLocaleString('es-CR') : '<span class="admin_Estado rojo">Agotada</span>') + '</td>' +
		'<td>' + puntos_Canje(t.precio).toLocaleString('es-CR') + '</td>' +
		'<td class="admin_Acciones"><button type="button" title="Ver el evento" onclick="ver_Evento(\'' + t.evento_Id + '\')"><i class="bi bi-arrow-right"></i></button></td></tr>').join('');
}

function ver_Evento(id) {
	cbo_Evento.value = id;
	cbo_Evento.dispatchEvent(new Event('change'));
}

// ---------------- formulario ----------------
function puntos_Sugeridos(precio) {
	return puntos_Canje(precio);   // regla de la app (utilidades.js), el organizador no la cambia
}

function mostrar_Capacidad_Formulario() {
	const ev = evento_Elegido();
	if (!ev) return;
	const capacidad = capacidad_De(ev);
	const otras = zonas_De(ev.id).filter(t => t.id !== txt_Id.value).reduce((s, t) => s + total_De(t), 0);
	const vendidas = txt_Id.value ? vendidas_De(txt_Id.value).cantidad : 0;
	lbl_Capacidad.textContent = (capacidad
		? 'Puedes asignar hasta ' + Math.max(0, capacidad - otras).toLocaleString('es-CR') + ' entradas (capacidad ' + capacidad.toLocaleString('es-CR') + ', otras zonas ' + otras.toLocaleString('es-CR') + ').'
		: '') + (vendidas ? ' Ya se vendieron ' + vendidas.toLocaleString('es-CR') + ': no puede ser menos.' : '');
}

txt_Precio.addEventListener('input', function () {
	txt_Puntos.value = puntos_Sugeridos(parseInt(txt_Precio.value, 10));
});

function abrir_Formulario(zona, tipo) {
	const ev = evento_Elegido();
	const usadas = zonas_De(ev.id).filter(t => !tipo || t.id !== tipo.id).map(t => t.nombre);
	cbo_Zona.innerHTML = NOMBRES_ZONAS.filter(n => usadas.indexOf(n) === -1).map(n => '<option>' + n + '</option>').join('');
	cbo_Zona.value = zona;
	cbo_Zona.disabled = !!tipo;   // al editar no se cambia de zona
	txt_Id.value = tipo ? tipo.id : '';
	txt_Precio.value = tipo ? tipo.precio : '';
	txt_Total.value = tipo ? total_De(tipo) : '';
	txt_Puntos.value = tipo ? puntos_Sugeridos(tipo.precio) : '';
	puntos_Editados = !!tipo;
	// casillas de beneficios (marcadas las que ya tiene la zona)
	const elegidos = tipo ? (tipo.beneficios || []) : [];
	document.querySelector('#lista_Beneficios').innerHTML = BENEFICIOS_ZONA.map(b =>
		'<label class="admin_Beneficio"><input type="checkbox" value="' + b.id + '"' + (elegidos.indexOf(b.id) !== -1 ? ' checked' : '') + '>' +
		'<i class="bi ' + b.icono + '"></i>' + b.texto + '</label>').join('');
	document.querySelector('#titulo_Formulario').textContent = (tipo ? 'Editar zona ' : 'Agregar zona ') + zona + ' · ' + ev.nombre;
	mostrar_Capacidad_Formulario();
	modal_Zona.show();
}

function nueva_Zona(zona) {
	abrir_Formulario(zona, null);
}

function editar_Zona(id) {
	const t = lista_Tipos.find(x => x.id === id);
	if (t) abrir_Formulario(t.nombre, t);
}

form_Zona.addEventListener('submit', function (e) {
	e.preventDefault();
	const ev = evento_Elegido();
	const precio = Number(txt_Precio.value);
	const total = Number(txt_Total.value);
	const puntos = puntos_Sugeridos(Number(txt_Precio.value));   // siempre según el precio
	const id = txt_Id.value;
	const nombre = cbo_Zona.value;

	if (!ev || !nombre) { alert('Elija una zona.'); return; }
	if (!Number.isInteger(precio) || precio < 0) { alert('El precio debe ser un número entero de 0 o más.'); return; }
	if (!Number.isInteger(total) || total < 1) { alert('La zona debe tener al menos 1 entrada.'); return; }
	if (!Number.isInteger(puntos) || puntos < 1) { alert('Los puntos deben ser un número entero mayor que 0.'); return; }
	if (zonas_De(ev.id).some(t => t.nombre === nombre && t.id !== id)) { alert('Este evento ya tiene la zona ' + nombre + '.'); return; }

	const vendidas = id ? vendidas_De(id).cantidad : 0;
	if (total < vendidas) { alert('Ya se vendieron ' + vendidas + ' entradas de ' + nombre + ': el total no puede ser menor.'); return; }
	const capacidad = capacidad_De(ev);
	const otras = zonas_De(ev.id).filter(t => t.id !== id).reduce((s, t) => s + total_De(t), 0);
	if (capacidad && otras + total > capacidad) {
		alert('Se pasa de la capacidad de ' + ev.lugar_Nombre + ' (' + capacidad.toLocaleString('es-CR') + '). Puedes asignar como máximo ' +
			Math.max(0, capacidad - otras).toLocaleString('es-CR') + ' en esta zona.');
		return;
	}

	const beneficios = [...document.querySelectorAll('#lista_Beneficios input:checked')].map(c => c.value);
	const datos = { evento_Id: ev.id, evento_Nombre: ev.nombre, nombre: nombre, precio: precio, cupos: total - vendidas, puntos: puntos, beneficios: beneficios };
	btn_Guardar.disabled = true;
	const guardado = id
		? db.collection('tipos_entrada').doc(id).update(datos)
		: db.collection('tipos_entrada').add(Object.assign(datos, { fecha_Creacion: firebase.firestore.FieldValue.serverTimestamp() }));
	guardado
		.then(function () {
			modal_Zona.hide();
			mostrar_Notificacion(id ? 'Zona modificada' : 'Zona agregada', nombre + ' · ' + ev.nombre, 'success');
		})
		.catch(error => alert('No se pudo guardar la zona: ' + error.message))
		.finally(function () { btn_Guardar.disabled = false; });
});

function quitar_Zona(id) {
	const t = lista_Tipos.find(x => x.id === id);
	if (!t) return;
	const vendidas = vendidas_De(id).cantidad;
	if (vendidas) {
		alert('No se puede quitar ' + t.nombre + ': ya tiene ' + vendidas + ' entradas vendidas. Puedes bajar el total hasta ' + vendidas + ' para cerrar la venta.');
		return;
	}
	confirmar('La zona ' + t.nombre + ' dejará de venderse en "' + t.evento_Nombre + '".', { titulo: 'Quitar zona', boton: 'Quitar', peligro: true }).then(function (ok) {
		if (!ok) return;
		db.collection('tipos_entrada').doc(id).delete()
			.then(() => mostrar_Notificacion('Zona quitada', t.nombre + ' · ' + t.evento_Nombre, 'success'))
			.catch(error => alert('No se pudo quitar: ' + error.message));
	});
}

// REPORTE PDF: el evento elegido o la consulta por precio
document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const ev = evento_Elegido();
	const rango = [txt_Precio_Desde.value && 'desde ₡' + txt_Precio_Desde.value, txt_Precio_Hasta.value && 'hasta ₡' + txt_Precio_Hasta.value].filter(Boolean).join(' ');
	const ids = {};
	eventos_Propios().forEach(x => { ids[x.id] = x; });
	const zonas = (ev ? zonas_De(ev.id) : lista_Tipos.filter(t => ids[t.evento_Id])).filter(t => en_Rango(t.precio));
	exportar_PDF(ev ? 'Zonas de ' + ev.nombre : 'Zonas y precios',
		['Evento', 'Zona', 'Precio', 'Vendidas', 'Quedan', 'Puntos', 'Ingresos'],
		zonas.map(t => [ids[t.evento_Id] ? ids[t.evento_Id].nombre : t.evento_Nombre, t.nombre, formato_Colones(t.precio, true),
			vendidas_De(t.id).cantidad, t.cupos, puntos_Canje(t.precio), formato_Colones(vendidas_De(t.id).dinero, true)]),
		'reporte_zonas.pdf',
		(ev ? ev.lugar_Nombre + ' · ' + formato_Fecha(ev.fecha_Evento) : 'Todos los eventos') + (rango ? ' · Precio ' + rango : '') + ' · Zonas: ' + zonas.length);
});
