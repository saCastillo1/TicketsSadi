// =========================================================
// Tickets Sadi - Mantenimiento de Tipos de entrada (Saray)
// CRUD completo + consulta por evento + consulta por rango de precio
//
// cupo_Total: entradas que tiene la zona.
// cupo_Disponible: las que quedan por vender (lo descuenta la compra de Diana).
// La suma de cupos de un evento no puede superar la capacidad de su lugar.
// =========================================================

const lista_Zonas = ['General', 'Preferencial', 'VIP', 'Platea', 'Gramilla'];

const form_Tipo = document.querySelector('#form_Tipo');
const titulo_Formulario = document.querySelector('#titulo_Formulario');
const txt_Id = document.querySelector('#txt_Id');
const cbo_Evento = document.querySelector('#cbo_Evento');
const lbl_Sin_Eventos = document.querySelector('#lbl_Sin_Eventos');
const cbo_Zona = document.querySelector('#cbo_Zona');
const txt_Precio = document.querySelector('#txt_Precio');
const txt_Precio_Puntos = document.querySelector('#txt_Precio_Puntos');
const txt_Cupo_Total = document.querySelector('#txt_Cupo_Total');
const lbl_Capacidad = document.querySelector('#lbl_Capacidad');
const btn_Guardar = document.querySelector('#btn_Guardar');
const btn_Cancelar = document.querySelector('#btn_Cancelar');
const cbo_Filtro_Evento = document.querySelector('#cbo_Filtro_Evento');
const txt_Filtro_Min = document.querySelector('#txt_Filtro_Min');
const txt_Filtro_Max = document.querySelector('#txt_Filtro_Max');
const tabla_Tipos = document.querySelector('#tabla_Tipos');

var lista_Tipos = [];     // tipos de entrada (tiempo real)
var lista_Eventos = [];   // eventos para el combo
var lista_Lugares = [];   // lugares, para saber la capacidad

cbo_Zona.innerHTML = '<option value="">-- Seleccione --</option>' +
	lista_Zonas.map(z => '<option>' + z + '</option>').join('');

// eventos disponibles (vienen del mantenimiento de Eventos de Diana)
db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
	lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	const opciones = lista_Eventos.map(ev =>
		'<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + ' (' + formato_Fecha(ev.fecha_Evento) + ')</option>').join('');

	const elegido = cbo_Evento.value;
	cbo_Evento.innerHTML = '<option value="">-- Seleccione --</option>' + opciones;
	cbo_Evento.value = elegido;

	const filtro = cbo_Filtro_Evento.value;
	cbo_Filtro_Evento.innerHTML = '<option value="">Todos</option>' + opciones;
	cbo_Filtro_Evento.value = filtro;

	lbl_Sin_Eventos.textContent = lista_Eventos.length ? '' : 'Primero registre un evento en el mantenimiento de Eventos.';
	mostrar_Capacidad();
});

db.collection('lugares').onSnapshot(function (consulta) {
	lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	mostrar_Capacidad();
});

// LEER: tipos de entrada en tiempo real
db.collection('tipos_Entrada').onSnapshot(function (consulta) {
	lista_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
	lista_Tipos.sort((a, b) => a.evento_Nombre.localeCompare(b.evento_Nombre) || a.precio - b.precio);
	mostrar_Tipos();
	mostrar_Capacidad();
}, function (error) {
	tabla_Tipos.innerHTML = '<tr><td colspan="6" class="text-danger">Error al cargar: ' + error.message + '</td></tr>';
});

// CONSULTAS
cbo_Filtro_Evento.addEventListener('change', mostrar_Tipos);
txt_Filtro_Min.addEventListener('input', mostrar_Tipos);
txt_Filtro_Max.addEventListener('input', mostrar_Tipos);
cbo_Evento.addEventListener('change', mostrar_Capacidad);

function mostrar_Tipos() {
	const evento_Id = cbo_Filtro_Evento.value;
	const minimo = txt_Filtro_Min.value === '' ? 0 : parseInt(txt_Filtro_Min.value);
	const maximo = txt_Filtro_Max.value === '' ? Infinity : parseInt(txt_Filtro_Max.value);

	const filtrados = lista_Tipos.filter(t =>
		(!evento_Id || t.evento_Id === evento_Id) && t.precio >= minimo && t.precio <= maximo);

	if (filtrados.length === 0) {
		tabla_Tipos.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay tipos de entrada para mostrar.</td></tr>';
		return;
	}

	tabla_Tipos.innerHTML = filtrados.map(t =>
		'<tr>' +
			'<td>' + escapar_Texto(t.evento_Nombre) + '</td>' +
			'<td>' + escapar_Texto(t.zona) + '</td>' +
			'<td>₡' + t.precio.toLocaleString('es-CR') + '</td>' +
			'<td>' + (t.precio_Puntos > 0 ? t.precio_Puntos.toLocaleString('es-CR') : 'No canjeable') + '</td>' +
			'<td>' + t.cupo_Disponible + ' / ' + t.cupo_Total + '</td>' +
			'<td class="text-end text-nowrap">' +
				'<button class="btn btn-sm btn-outline-primary me-1" onclick="editar_Tipo(\'' + t.id + '\')">Editar</button>' +
				'<button class="btn btn-sm btn-outline-danger" onclick="eliminar_Tipo(\'' + t.id + '\')">Eliminar</button>' +
			'</td>' +
		'</tr>').join('');
}

// capacidad del lugar del evento y cupos que ya están asignados a otras zonas
function calcular_Capacidad(evento_Id, tipo_Excluido) {
	const evento = lista_Eventos.find(ev => ev.id === evento_Id);
	if (!evento) return null;
	const lugar = lista_Lugares.find(l => l.id === evento.lugar_Id);
	const asignados = lista_Tipos
		.filter(t => t.evento_Id === evento_Id && t.id !== tipo_Excluido)
		.reduce((suma, t) => suma + t.cupo_Total, 0);
	return { evento: evento, capacidad: lugar ? lugar.capacidad : null, asignados: asignados };
}

function mostrar_Capacidad() {
	const datos = calcular_Capacidad(cbo_Evento.value, txt_Id.value);
	if (!datos || datos.capacidad == null) {
		lbl_Capacidad.textContent = '';
		return;
	}
	lbl_Capacidad.textContent = 'Capacidad del lugar: ' + datos.capacidad.toLocaleString('es-CR') +
		' · ya asignados en otras zonas: ' + datos.asignados.toLocaleString('es-CR');
}

// CREAR y MODIFICAR
form_Tipo.addEventListener('submit', function (e) {
	e.preventDefault();

	const precio = parseInt(txt_Precio.value);
	const precio_Puntos = parseInt(txt_Precio_Puntos.value);
	const cupo_Total = parseInt(txt_Cupo_Total.value);
	if (!(precio >= 0) || !(precio_Puntos >= 0) || !(cupo_Total > 0)) {
		alert('Revise el precio, los puntos y los cupos: deben ser números enteros válidos.');
		return;
	}

	const datos_Capacidad = calcular_Capacidad(cbo_Evento.value, txt_Id.value);
	if (!datos_Capacidad) {
		alert('Seleccione un evento.');
		return;
	}
	if (datos_Capacidad.capacidad != null && datos_Capacidad.asignados + cupo_Total > datos_Capacidad.capacidad) {
		alert('Los cupos superan la capacidad del lugar. Disponibles para asignar: ' +
			(datos_Capacidad.capacidad - datos_Capacidad.asignados));
		return;
	}

	// no se repite la misma zona en un evento
	const repetida = lista_Tipos.some(t =>
		t.evento_Id === cbo_Evento.value && t.zona === cbo_Zona.value && t.id !== txt_Id.value);
	if (repetida) {
		alert('Ese evento ya tiene la zona ' + cbo_Zona.value + '.');
		return;
	}

	const datos = {
		evento_Id: datos_Capacidad.evento.id,
		evento_Nombre: datos_Capacidad.evento.nombre,
		zona: cbo_Zona.value,
		precio: precio,
		precio_Puntos: precio_Puntos,
		cupo_Total: cupo_Total
	};

	let operacion;
	if (txt_Id.value) {
		// al cambiar el total, los disponibles cambian en la misma cantidad
		const anterior = lista_Tipos.find(t => t.id === txt_Id.value);
		const vendidos = anterior.cupo_Total - anterior.cupo_Disponible;
		if (cupo_Total < vendidos) {
			alert('Ya se vendieron ' + vendidos + ' entradas de esta zona: el total no puede ser menor.');
			return;
		}
		datos.cupo_Disponible = cupo_Total - vendidos;
		operacion = db.collection('tipos_Entrada').doc(txt_Id.value).update(datos);
	} else {
		datos.cupo_Disponible = cupo_Total;
		datos.fecha_Creacion = firebase.firestore.FieldValue.serverTimestamp();
		operacion = db.collection('tipos_Entrada').add(datos);
	}

	btn_Guardar.disabled = true;
	operacion
		.then(function () {
			alert(txt_Id.value ? 'Tipo de entrada modificado' : 'Tipo de entrada registrado');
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
	cbo_Zona.value = t.zona;
	txt_Precio.value = t.precio;
	txt_Precio_Puntos.value = t.precio_Puntos;
	txt_Cupo_Total.value = t.cupo_Total;
	titulo_Formulario.textContent = 'Modificar tipo de entrada';
	mostrar_Capacidad();
	txt_Precio.focus();
}

// ELIMINAR: no se permite si ya se vendieron entradas de esa zona
function eliminar_Tipo(id) {
	const t = lista_Tipos.find(x => x.id === id);
	if (!t) return;
	if (t.cupo_Disponible < t.cupo_Total) {
		alert('No se puede eliminar: ya hay entradas vendidas de la zona ' + t.zona + '.');
		return;
	}
	if (!confirm('¿Eliminar la zona ' + t.zona + ' de "' + t.evento_Nombre + '"?')) return;
	db.collection('tipos_Entrada').doc(id).delete()
		.then(function () {
			if (txt_Id.value === id) limpiar_Formulario();
		})
		.catch(function (error) {
			alert('No se pudo eliminar el tipo de entrada: ' + error.message);
		});
}

btn_Cancelar.addEventListener('click', limpiar_Formulario);

function limpiar_Formulario() {
	form_Tipo.reset();
	txt_Id.value = '';
	txt_Precio_Puntos.value = 0;
	titulo_Formulario.textContent = 'Nuevo tipo de entrada';
	mostrar_Capacidad();
}
