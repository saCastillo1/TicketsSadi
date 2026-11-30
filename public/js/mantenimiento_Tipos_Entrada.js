// =========================================================
// Tickets Sadi - Mantenimiento de Tipos de entrada (Saray)
// CRUD completo + consulta por evento + consulta por rango de precio + reporte PDF
//
// Colección "tipos_entrada" con el formato que usa la compra de Diana:
//   evento_Id, evento_Nombre, nombre, precio, cupos, puntos, fecha_Creacion
// "cupos" son las entradas que quedan: la compra los descuenta.
// La suma de cupos de un evento no puede superar la capacidad de su lugar.
// =========================================================
var db = firebase.apps[0].firestore();

const lista_Nombres = ['General', 'Preferencial', 'VIP', 'Platea', 'Gramilla'];

const form_Tipo = document.querySelector('#form_Tipo');
const titulo_Formulario = document.querySelector('#titulo_Formulario');
const txt_Id = document.querySelector('#txt_Id');
const cbo_Evento = document.querySelector('#cbo_Evento');
const lbl_Sin_Eventos = document.querySelector('#lbl_Sin_Eventos');
const cbo_Nombre = document.querySelector('#cbo_Nombre');
const txt_Precio = document.querySelector('#txt_Precio');
const txt_Cupos = document.querySelector('#txt_Cupos');
const lbl_Capacidad = document.querySelector('#lbl_Capacidad');
const txt_Puntos = document.querySelector('#txt_Puntos');
const btn_Guardar = document.querySelector('#btn_Guardar');
const btn_Cancelar = document.querySelector('#btn_Cancelar');
const cbo_Filtro_Evento = document.querySelector('#cbo_Filtro_Evento');
const txt_Filtro_Minimo = document.querySelector('#txt_Filtro_Minimo');
const txt_Filtro_Maximo = document.querySelector('#txt_Filtro_Maximo');
const tabla_Tipos = document.querySelector('#tabla_Tipos');
const btn_Reporte_PDF = document.querySelector('#btn_Reporte_PDF');

var lista_Tipos = [];     // todos los tipos de entrada (tiempo real)
var lista_Eventos = [];   // eventos para los combos
var lista_Lugares = [];   // para conocer la capacidad de cada lugar
var tipos_Filtrados = []; // lo que se ve en la tabla (para el PDF)

cbo_Nombre.innerHTML = '<option value="">-- Seleccione --</option>' +
	lista_Nombres.map(n => '<option>' + n + '</option>').join('');

// eventos (vienen del mantenimiento de Eventos de Diana)
db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
	lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	const opciones = lista_Eventos.map(ev =>
		'<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + ' · ' + formato_Fecha(ev.fecha_Evento) + '</option>').join('');

	const elegido = cbo_Evento.value;
	cbo_Evento.innerHTML = '<option value="">-- Seleccione --</option>' + opciones;
	cbo_Evento.value = elegido;

	const filtro = cbo_Filtro_Evento.value;
	cbo_Filtro_Evento.innerHTML = '<option value="">Todos</option>' + opciones;
	cbo_Filtro_Evento.value = filtro;

	lbl_Sin_Eventos.textContent = lista_Eventos.length ? '' : 'Primero registre un evento en el mantenimiento de Eventos.';
	mostrar_Tipos();
	mostrar_Capacidad();
});

db.collection('lugares').onSnapshot(function (consulta) {
	lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	mostrar_Capacidad();
});

// LEER: tipos de entrada en tiempo real
db.collection('tipos_entrada').onSnapshot(function (consulta) {
	lista_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	mostrar_Tipos();
	mostrar_Capacidad();
}, function (error) {
	tabla_Tipos.innerHTML = '<tr><td colspan="6" class="text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
});

// nombre del evento (los tipos de prueba antiguos no traen evento_Nombre)
function nombre_Evento(tipo) {
	const ev = lista_Eventos.find(e => e.id === tipo.evento_Id);
	return ev ? ev.nombre : (tipo.evento_Nombre || '(evento eliminado)');
}

// CONSULTAS: se vuelve a dibujar la tabla al cambiar un filtro
cbo_Filtro_Evento.addEventListener('change', mostrar_Tipos);
txt_Filtro_Minimo.addEventListener('input', mostrar_Tipos);
txt_Filtro_Maximo.addEventListener('input', mostrar_Tipos);
cbo_Evento.addEventListener('change', mostrar_Capacidad);
txt_Cupos.addEventListener('input', mostrar_Capacidad);

function mostrar_Tipos() {
	const evento_Id = cbo_Filtro_Evento.value;
	const minimo = txt_Filtro_Minimo.value === '' ? 0 : Number(txt_Filtro_Minimo.value);
	const maximo = txt_Filtro_Maximo.value === '' ? Infinity : Number(txt_Filtro_Maximo.value);

	tipos_Filtrados = lista_Tipos
		.filter(t => (!evento_Id || t.evento_Id === evento_Id) && t.precio >= minimo && t.precio <= maximo)
		.sort((a, b) => nombre_Evento(a).localeCompare(nombre_Evento(b)) || a.precio - b.precio);

	if (tipos_Filtrados.length === 0) {
		tabla_Tipos.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay tipos de entrada para mostrar.</td></tr>';
		return;
	}

	tabla_Tipos.innerHTML = tipos_Filtrados.map(t =>
		'<tr>' +
			'<td>' + escapar_Texto(nombre_Evento(t)) + '</td>' +
			'<td>' + escapar_Texto(t.nombre) + '</td>' +
			'<td>' + formato_Colones(t.precio) + '</td>' +
			'<td>' + (t.cupos > 0 ? t.cupos.toLocaleString('es-CR') : '<span class="badge bg-danger">Agotado</span>') + '</td>' +
			'<td>' + (t.puntos || 0).toLocaleString('es-CR') + '</td>' +
			'<td class="text-end text-nowrap">' +
				'<button class="btn btn-sm btn-outline-primary me-1" onclick="editar_Tipo(\'' + t.id + '\')">Editar</button>' +
				'<button class="btn btn-sm btn-outline-danger" onclick="eliminar_Tipo(\'' + t.id + '\')">Eliminar</button>' +
			'</td>' +
		'</tr>').join('');
}

// capacidad del lugar del evento y cupos que ya tienen las otras zonas de ese evento
function calcular_Capacidad(evento_Id, tipo_Excluido) {
	const evento = lista_Eventos.find(ev => ev.id === evento_Id);
	if (!evento) return null;
	const lugar = lista_Lugares.find(l => l.id === evento.lugar_Id);
	const asignados = lista_Tipos
		.filter(t => t.evento_Id === evento_Id && t.id !== tipo_Excluido)
		.reduce((suma, t) => suma + (t.cupos || 0), 0);
	return { evento: evento, capacidad: lugar ? lugar.capacidad : null, asignados: asignados };
}

function mostrar_Capacidad() {
	const datos = calcular_Capacidad(cbo_Evento.value, txt_Id.value);
	if (!datos || datos.capacidad == null) {
		lbl_Capacidad.textContent = '';
		return;
	}
	lbl_Capacidad.textContent = 'Capacidad del lugar: ' + datos.capacidad.toLocaleString('es-CR') +
		' · ya asignados en otras zonas: ' + datos.asignados.toLocaleString('es-CR') +
		' · disponibles para asignar: ' + Math.max(0, datos.capacidad - datos.asignados).toLocaleString('es-CR');
}

// CREAR y MODIFICAR
form_Tipo.addEventListener('submit', function (e) {
	e.preventDefault();

	const precio = Number(txt_Precio.value);
	const cupos = Number(txt_Cupos.value);
	const puntos = Number(txt_Puntos.value);
	if (!Number.isInteger(precio) || precio < 0 || !Number.isInteger(cupos) || cupos < 0 || !Number.isInteger(puntos) || puntos < 1) {
		alert('Precio y cupos deben ser enteros mayores o iguales a 0, y los puntos un entero mayor que 0.');
		return;
	}

	const datos_Capacidad = calcular_Capacidad(cbo_Evento.value, txt_Id.value);
	if (!datos_Capacidad) {
		alert('Seleccione un evento.');
		return;
	}
	if (datos_Capacidad.capacidad != null && datos_Capacidad.asignados + cupos > datos_Capacidad.capacidad) {
		alert('Los cupos superan la capacidad del lugar. Puede asignar como máximo ' +
			Math.max(0, datos_Capacidad.capacidad - datos_Capacidad.asignados) + '.');
		return;
	}

	// la misma zona no se repite en un evento
	const repetida = lista_Tipos.some(t =>
		t.evento_Id === cbo_Evento.value && t.nombre === cbo_Nombre.value && t.id !== txt_Id.value);
	if (repetida) {
		alert('Ese evento ya tiene el tipo ' + cbo_Nombre.value + '.');
		return;
	}

	const datos = {
		evento_Id: datos_Capacidad.evento.id,
		evento_Nombre: datos_Capacidad.evento.nombre,
		nombre: cbo_Nombre.value,
		precio: precio,
		cupos: cupos,
		puntos: puntos
	};

	const es_Modificacion = !!txt_Id.value;
	let operacion;
	if (es_Modificacion) {
		operacion = db.collection('tipos_entrada').doc(txt_Id.value).update(datos);
	} else {
		datos.fecha_Creacion = firebase.firestore.FieldValue.serverTimestamp();
		operacion = db.collection('tipos_entrada').add(datos);
	}

	btn_Guardar.disabled = true;
	operacion
		.then(function () {
			alert(es_Modificacion ? 'Tipo de entrada modificado' : 'Tipo de entrada registrado');
			limpiar_Formulario();
		})
		.catch(function (error) {
			alert('No se pudo guardar el tipo de entrada: ' + error.message);
		})
		.finally(function () {
			btn_Guardar.disabled = false;
		});
});

function editar_Tipo(id) {
	const t = lista_Tipos.find(x => x.id === id);
	if (!t) return;
	txt_Id.value = t.id;
	cbo_Evento.value = t.evento_Id;
	cbo_Nombre.value = t.nombre;
	txt_Precio.value = t.precio;
	txt_Cupos.value = t.cupos;
	txt_Puntos.value = t.puntos;
	titulo_Formulario.textContent = 'Modificar tipo de entrada';
	mostrar_Capacidad();
	txt_Precio.focus();
}

// ELIMINAR: no se permite si ya se vendieron entradas de ese tipo
function eliminar_Tipo(id) {
	const t = lista_Tipos.find(x => x.id === id);
	if (!t) return;
	db.collection('compras').where('tipo_Id', '==', id).limit(1).get()
		.then(function (consulta) {
			if (!consulta.empty) {
				alert('No se puede eliminar: ya hay entradas vendidas del tipo ' + t.nombre + '. Puede dejar sus cupos en 0.');
				return;
			}
			if (!confirm('¿Eliminar el tipo ' + t.nombre + ' de "' + nombre_Evento(t) + '"?')) return;
			return db.collection('tipos_entrada').doc(id).delete()
				.then(function () {
					if (txt_Id.value === id) limpiar_Formulario();
				});
		})
		.catch(function (error) {
			alert('No se pudo eliminar el tipo de entrada: ' + error.message);
		});
}

btn_Cancelar.addEventListener('click', limpiar_Formulario);

function limpiar_Formulario() {
	form_Tipo.reset();
	txt_Id.value = '';
	titulo_Formulario.textContent = 'Nuevo tipo de entrada';
	mostrar_Capacidad();
}

// REPORTE PDF: exporta lo que se ve en la tabla (respeta las consultas)
btn_Reporte_PDF.addEventListener('click', function () {
	const filtros = [];
	if (cbo_Filtro_Evento.value) filtros.push('Evento: ' + cbo_Filtro_Evento.selectedOptions[0].text);
	if (txt_Filtro_Minimo.value) filtros.push('Precio desde: ' + formato_Colones(txt_Filtro_Minimo.value, true));
	if (txt_Filtro_Maximo.value) filtros.push('Precio hasta: ' + formato_Colones(txt_Filtro_Maximo.value, true));
	exportar_PDF('Tipos de entrada',
		['Evento', 'Tipo', 'Precio', 'Cupos', 'Puntos'],
		tipos_Filtrados.map(t => [nombre_Evento(t), t.nombre, formato_Colones(t.precio, true), t.cupos, t.puntos]),
		'reporte_tipos_entrada.pdf',
		filtros.join('   ·   '));
});
