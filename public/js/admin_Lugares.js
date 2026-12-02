// =========================================================
// Tickets Sadi - Lugares del área administrativa
// Mantenimiento de Lugares (Diana) con el diseño nuevo y las validaciones de negocio (Saray).
// CRUD (solo Administrador) · Consulta 1: por provincia · Consulta 2: por capacidad mínima · Reporte PDF
// Validaciones: no se repite un lugar (mismo nombre en la misma provincia); la capacidad no puede
// quedar por debajo de las entradas que ya tienen sus eventos; no se borra un lugar con eventos.
// El Organizador no crea lugares: envía una solicitud que el Administrador aprueba o rechaza.
// =========================================================

var db = firebase.apps[0].firestore();

const lista_Provincias = ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón'];

const form_Lugar = document.querySelector('#form_Lugar');
const titulo_Formulario = document.querySelector('#titulo_Formulario');
const txt_Id = document.querySelector('#txt_Id');
const txt_Nombre = document.querySelector('#txt_Nombre');
const cbo_Provincia = document.querySelector('#cbo_Provincia');
const txt_Direccion = document.querySelector('#txt_Direccion');
const txt_Capacidad = document.querySelector('#txt_Capacidad');
const txt_Nota = document.querySelector('#txt_Nota');
const lbl_Repetido = document.querySelector('#lbl_Repetido');
const lbl_Capacidad = document.querySelector('#lbl_Capacidad');
const btn_Guardar = document.querySelector('#btn_Guardar');
const txt_Buscar = document.querySelector('#txt_Buscar');
const cbo_Filtro_Provincia = document.querySelector('#cbo_Filtro_Provincia');
const txt_Filtro_Capacidad = document.querySelector('#txt_Filtro_Capacidad');
const tabla_Lugares = document.querySelector('#tabla_Lugares');
const modal_Lugar = new bootstrap.Modal(document.querySelector('#modal_Lugar'));

var perfil_Gestor = null;
var es_Admin = false;
var modo_Solicitud = false;      // true cuando el Organizador llena el formulario
var lista_Lugares = [];
var lista_Eventos = [];
var lista_Tipos = [];
var lista_Compras = [];
var lista_Solicitudes = [];
var lugares_Mostrados = [];

cbo_Provincia.innerHTML = '<option value="">Seleccione</option>' + lista_Provincias.map(p => '<option>' + p + '</option>').join('');
cbo_Filtro_Provincia.innerHTML = '<option value="">Todas las provincias</option>' + lista_Provincias.map(p => '<option>' + p + '</option>').join('');

esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;
	es_Admin = perfil.rol === 'Administrador';
	document.querySelector(es_Admin ? '#btn_Nuevo' : '#btn_Solicitar').classList.remove('d-none');

	db.collection('lugares').orderBy('nombre').onSnapshot(function (consulta) {
		lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Lugares();
	}, mostrar_Error);
	db.collection('eventos').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Lugares();
	});
	db.collection('tipos_entrada').onSnapshot(function (consulta) {
		lista_Tipos = consulta.docs.map(doc => doc.data());
	});
	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => doc.data());
	});

	// el Administrador ve todas las pendientes; el Organizador, las suyas
	const solicitudes = es_Admin
		? db.collection('solicitudes_Lugar').where('estado', '==', 'Pendiente')
		: db.collection('solicitudes_Lugar').where('organizador_Uid', '==', perfil.uid);
	solicitudes.onSnapshot(function (consulta) {
		lista_Solicitudes = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		const pendientes = lista_Solicitudes.filter(s => s.estado === 'Pendiente').length;
		document.querySelector('#ind_Solicitudes').textContent = pendientes;
		document.querySelector('#ind_Solicitudes_Texto').innerHTML = es_Admin
			? (pendientes ? '<a href="admin_Solicitudes.html">revisar ahora</a>' : 'nada por revisar')
			: 'tuyas por aprobar';
	});
});

function mostrar_Error(error) {
	tabla_Lugares.innerHTML = '<tr><td colspan="5" class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
}

// eventos próximos (no cancelados ni rechazados) que tienen reservado el lugar
function reservas_De(lugar_Id) {
	const ahora = new Date();
	return lista_Eventos
		.filter(ev => ev.lugar_Id === lugar_Id && ev.fecha_Evento && ev.fecha_Evento.toDate() >= ahora &&
			ev.estado !== 'Cancelado' && aprobacion_De(ev) !== 'Rechazado')
		.sort((a, b) => a.fecha_Evento.toMillis() - b.fecha_Evento.toMillis());
}

// entradas que ya tiene el evento más grande del lugar (vendidas + cupos en sus zonas)
function mayor_Ocupacion(lugar_Id) {
	let mayor = 0;
	reservas_De(lugar_Id).forEach(function (ev) {
		let total = 0;
		lista_Tipos.forEach(t => { if (t.evento_Id === ev.id) total += t.cupos || 0; });
		lista_Compras.forEach(c => { if (c.evento_Id === ev.id) total += c.cantidad || 0; });
		mayor = Math.max(mayor, total);
	});
	return mayor;
}

// mismo nombre (sin importar tildes ni mayúsculas) en la misma provincia
function lugar_Repetido(nombre, provincia, id_Excluido) {
	const clave = normalizar_Texto(nombre);
	return lista_Lugares.find(l => l.id !== id_Excluido && l.provincia === provincia && normalizar_Texto(l.nombre) === clave) || null;
}

txt_Buscar.addEventListener('input', mostrar_Lugares);
cbo_Filtro_Provincia.addEventListener('change', mostrar_Lugares);
txt_Filtro_Capacidad.addEventListener('input', mostrar_Lugares);

function mostrar_Lugares() {
	if (!perfil_Gestor) return;
	mostrar_Indicadores();
	const texto = normalizar_Texto(txt_Buscar.value);
	const provincia = cbo_Filtro_Provincia.value;
	const minima = parseInt(txt_Filtro_Capacidad.value, 10) || 0;

	lugares_Mostrados = lista_Lugares.filter(l =>
		(!texto || normalizar_Texto(l.nombre + ' ' + l.direccion).indexOf(texto) !== -1) &&
		(!provincia || l.provincia === provincia) && l.capacidad >= minima);

	if (!lugares_Mostrados.length) {
		tabla_Lugares.innerHTML = '<tr><td colspan="5" class="admin_Vacio">' +
			(lista_Lugares.length ? 'Ningún lugar coincide con la búsqueda.' : 'Todavía no hay lugares registrados.') + '</td></tr>';
		return;
	}

	tabla_Lugares.innerHTML = lugares_Mostrados.map(function (l) {
		const reservas = reservas_De(l.id);
		const proximas = reservas.slice(0, 2).map(ev =>
			'<div class="admin_Reserva"><span>' + ev.fecha_Evento.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) + '</span>' +
			escapar_Texto(ev.nombre) + (aprobacion_De(ev) === 'Pendiente' ? ' <em>(por aprobar)</em>' : '') + '</div>').join('') +
			(reservas.length > 2 ? '<small>y ' + (reservas.length - 2) + ' más</small>' : '');
		return '<tr>' +
			'<td><div class="admin_Evento"><span class="admin_Icono_Lugar"><i class="bi bi-geo-alt"></i></span><div><strong>' + escapar_Texto(l.nombre) + '</strong>' +
				'<small>' + escapar_Texto(l.direccion) + '</small></div></div></td>' +
			'<td>' + escapar_Texto(l.provincia) + '</td>' +
			'<td>' + l.capacidad.toLocaleString('es-CR') + '</td>' +
			'<td>' + (proximas || '<small class="text-muted">Libre</small>') + '</td>' +
			'<td class="admin_Acciones">' + (es_Admin
				? '<button type="button" title="Editar" onclick="editar_Lugar(\'' + l.id + '\')"><i class="bi bi-pencil"></i></button>' +
				  '<button type="button" class="borrar" title="Eliminar" onclick="eliminar_Lugar(\'' + l.id + '\')"><i class="bi bi-trash3"></i></button>'
				: '') + '</td>' +
		'</tr>';
	}).join('');
}

function mostrar_Indicadores() {
	const provincias = new Set(lista_Lugares.map(l => l.provincia));
	const limite = new Date(Date.now() + 90 * 86400000);
	let reservas = 0;
	lista_Lugares.forEach(l => { reservas += reservas_De(l.id).filter(ev => ev.fecha_Evento.toDate() <= limite).length; });
	document.querySelector('#ind_Lugares').textContent = lista_Lugares.length;
	document.querySelector('#ind_Provincias').textContent = 'en ' + provincias.size + ' provincia(s)';
	document.querySelector('#ind_Capacidad').textContent = lista_Lugares.reduce((s, l) => s + (l.capacidad || 0), 0).toLocaleString('es-CR');
	document.querySelector('#ind_Reservas').textContent = reservas;
}

// ---------------- formulario ----------------
function abrir_Formulario(solicitud) {
	modo_Solicitud = solicitud;
	form_Lugar.reset();
	txt_Id.value = '';
	lbl_Repetido.textContent = '';
	lbl_Capacidad.textContent = '';
	titulo_Formulario.textContent = solicitud ? 'Solicitar lugar nuevo' : 'Nuevo lugar';
	btn_Guardar.textContent = solicitud ? 'Enviar solicitud' : 'Guardar';
	document.querySelector('#bloque_Nota').classList.toggle('d-none', !solicitud);
	document.querySelector('#lbl_Explicacion_Solicitud').classList.toggle('d-none', !solicitud);
	modal_Lugar.show();
}

document.querySelector('#btn_Nuevo').addEventListener('click', function () { abrir_Formulario(false); });
document.querySelector('#btn_Solicitar').addEventListener('click', function () { abrir_Formulario(true); });

// aviso inmediato de repetidos
function revisar_Repetido() {
	const repetido = txt_Nombre.value.trim() && cbo_Provincia.value && lugar_Repetido(txt_Nombre.value, cbo_Provincia.value, txt_Id.value);
	lbl_Repetido.className = 'form-text ' + (repetido ? 'text-danger fw-semibold' : '');
	lbl_Repetido.textContent = repetido ? 'Ya existe "' + repetido.nombre + '" en ' + repetido.provincia + '.' : '';
}
txt_Nombre.addEventListener('input', revisar_Repetido);
cbo_Provincia.addEventListener('change', revisar_Repetido);

form_Lugar.addEventListener('submit', function (e) {
	e.preventDefault();
	const nombre = txt_Nombre.value.trim().replace(/\s+/g, ' ');
	const capacidad = parseInt(txt_Capacidad.value, 10);
	const id_Editando = txt_Id.value;

	if (!nombre || !cbo_Provincia.value || !txt_Direccion.value.trim()) { alert('Complete todos los datos.'); return; }
	if (!(capacidad > 0)) { alert('La capacidad debe ser un número entero mayor que 0.'); return; }
	const repetido = lugar_Repetido(nombre, cbo_Provincia.value, id_Editando);
	if (repetido) { alert('Ya existe "' + repetido.nombre + '" en ' + repetido.provincia + '. No se puede repetir.'); return; }

	// capacidad como límite real: no puede quedar por debajo de lo que ya tienen sus eventos
	if (id_Editando) {
		const necesaria = mayor_Ocupacion(id_Editando);
		if (capacidad < necesaria) {
			alert('No se puede bajar la capacidad a ' + capacidad.toLocaleString('es-CR') + ': un evento de este lugar ya tiene ' +
				necesaria.toLocaleString('es-CR') + ' entradas entre vendidas y a la venta.');
			return;
		}
	}

	btn_Guardar.disabled = true;
	let guardado;
	if (modo_Solicitud) {
		if (lista_Solicitudes.some(s => s.estado === 'Pendiente' && normalizar_Texto(s.nombre) === normalizar_Texto(nombre) && s.provincia === cbo_Provincia.value)) {
			alert('Ya tiene una solicitud pendiente para ese lugar.');
			btn_Guardar.disabled = false;
			return;
		}
		guardado = db.collection('solicitudes_Lugar').add({
			nombre: nombre,
			provincia: cbo_Provincia.value,
			direccion: txt_Direccion.value.trim(),
			capacidad: capacidad,
			nota: txt_Nota.value.trim(),
			organizador_Uid: perfil_Gestor.uid,
			organizador_Nombre: perfil_Gestor.nombre,
			estado: 'Pendiente',
			fecha: firebase.firestore.FieldValue.serverTimestamp()
		}).then(() => mostrar_Notificacion('Solicitud enviada', 'El Administrador revisará "' + nombre + '".', 'success'));
	} else {
		const datos = { nombre: nombre, provincia: cbo_Provincia.value, direccion: txt_Direccion.value.trim(), capacidad: capacidad };
		guardado = id_Editando
			? db.collection('lugares').doc(id_Editando).update(datos)
			: db.collection('lugares').add(Object.assign(datos, { fecha_Creacion: firebase.firestore.FieldValue.serverTimestamp() }));
		guardado = guardado.then(() => mostrar_Notificacion(id_Editando ? 'Lugar modificado' : 'Lugar creado', nombre, 'success'));
	}

	guardado
		.then(function () { modal_Lugar.hide(); })
		.catch(function (error) { alert('No se pudo guardar: ' + error.message); })
		.finally(function () { btn_Guardar.disabled = false; });
});

function editar_Lugar(id) {
	const l = lista_Lugares.find(x => x.id === id);
	if (!l) return;
	abrir_Formulario(false);
	txt_Id.value = l.id;
	txt_Nombre.value = l.nombre;
	cbo_Provincia.value = l.provincia;
	txt_Direccion.value = l.direccion;
	txt_Capacidad.value = l.capacidad;
	titulo_Formulario.textContent = 'Editar lugar';
	const necesaria = mayor_Ocupacion(id);
	lbl_Capacidad.textContent = necesaria ? 'Mínimo ' + necesaria.toLocaleString('es-CR') + ' por las entradas de sus eventos.' : '';
}

// no se borra un lugar que tiene eventos (pasados o futuros)
function eliminar_Lugar(id) {
	const l = lista_Lugares.find(x => x.id === id);
	if (!l) return;
	const usados = lista_Eventos.filter(ev => ev.lugar_Id === id).length;
	if (usados) {
		alert('No se puede eliminar "' + l.nombre + '" porque tiene ' + usados + ' evento(s) registrados.');
		return;
	}
	if (!confirm('¿Eliminar el lugar "' + l.nombre + '"?')) return;
	db.collection('lugares').doc(id).delete()
		.then(() => mostrar_Notificacion('Lugar eliminado', l.nombre, 'success'))
		.catch(error => alert('No se pudo eliminar: ' + error.message));
}

// REPORTE PDF (respeta la búsqueda y las consultas)
document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const filtros = [];
	if (txt_Buscar.value.trim()) filtros.push('Búsqueda: ' + txt_Buscar.value.trim());
	if (cbo_Filtro_Provincia.value) filtros.push('Provincia: ' + cbo_Filtro_Provincia.value);
	if (txt_Filtro_Capacidad.value) filtros.push('Capacidad mínima: ' + txt_Filtro_Capacidad.value);
	exportar_PDF('Reporte de lugares',
		['Lugar', 'Provincia', 'Dirección', 'Capacidad', 'Próximas reservas'],
		lugares_Mostrados.map(l => [l.nombre, l.provincia, l.direccion, l.capacidad.toLocaleString('es-CR'), reservas_De(l.id).length]),
		'reporte_lugares.pdf',
		(filtros.join(' · ') || 'Todos los lugares') + ' · Total: ' + lugares_Mostrados.length);
});
