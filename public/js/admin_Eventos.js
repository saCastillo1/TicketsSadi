// =========================================================
// Tickets Sadi - Catálogo de eventos del área administrativa
// Mantenimiento de Eventos (Diana) con el diseño nuevo del panel (Saray).
// CRUD completo · Consulta 1: por categoría · Consulta 2: por rango de fechas · Reporte PDF
// La columna "Vendido" se calcula en tiempo real con las compras y los cupos de cada zona.
// =========================================================

var db = firebase.apps[0].firestore();

const lista_Categorias = ['Concierto', 'Deporte', 'Teatro y comedia', 'Familiar'];
const HORAS_EN_VIVO = 6;   // igual que en el perfil

const form_Evento = document.querySelector('#form_Evento');
const titulo_Formulario = document.querySelector('#titulo_Formulario');
const txt_Id = document.querySelector('#txt_Id');
const txt_Nombre = document.querySelector('#txt_Nombre');
const cbo_Categoria = document.querySelector('#cbo_Categoria');
const cbo_Lugar = document.querySelector('#cbo_Lugar');
const lbl_Sin_Lugares = document.querySelector('#lbl_Sin_Lugares');
const txt_Fecha = document.querySelector('#txt_Fecha');
const txt_Descripcion = document.querySelector('#txt_Descripcion');
const cbo_Estado = document.querySelector('#cbo_Estado');
const txt_Imagen = document.querySelector('#txt_Imagen');
const chk_Destacado = document.querySelector('#chk_Destacado');
const lbl_Imagen = document.querySelector('#lbl_Imagen');
const btn_Guardar = document.querySelector('#btn_Guardar');
const txt_Buscar = document.querySelector('#txt_Buscar');
const cbo_Filtro_Categoria = document.querySelector('#cbo_Filtro_Categoria');
const txt_Filtro_Desde = document.querySelector('#txt_Filtro_Desde');
const txt_Filtro_Hasta = document.querySelector('#txt_Filtro_Hasta');
const tabla_Eventos = document.querySelector('#tabla_Eventos');
const modal_Evento = new bootstrap.Modal(document.querySelector('#modal_Evento'));

var perfil_Gestor = null;    // quien está usando el panel
var lista_Eventos = [];
var lista_Lugares = [];
var lista_Tipos = [];        // zonas: cupos que quedan
var lista_Compras = [];      // entradas vendidas
var eventos_Mostrados = [];

cbo_Categoria.innerHTML = '<option value="">Seleccione</option>' +
	lista_Categorias.map(c => '<option>' + c + '</option>').join('');
cbo_Filtro_Categoria.innerHTML = '<option value="">Todas las categorías</option>' +
	lista_Categorias.map(c => '<option>' + c + '</option>').join('');
// Estado: un evento nuevo siempre empieza a la venta (Próximo). Al editar solo se puede
// dejar a la venta o cancelar; Agotado y Finalizado se calculan solos (cupos y fecha).
function llenar_Estados(actual) {
	const opciones = [['Próximo', 'A la venta'], ['Cancelado', 'Cancelado']];
	if (actual && actual !== 'Próximo' && actual !== 'Cancelado') opciones.unshift([actual, actual + ' (guardado antes)']);
	cbo_Estado.innerHTML = opciones.map(o => '<option value="' + o[0] + '">' + o[1] + '</option>').join('');
	cbo_Estado.value = actual || 'Próximo';
}
llenar_Estados('Próximo');

// los datos se piden cuando ya se sabe quién entró (el Organizador solo ve sus eventos)
esperar_Usuario().then(function (perfil) {
	if (!perfil) return;
	perfil_Gestor = perfil;
	if (perfil.rol === 'Administrador') document.querySelector('#bloque_Demostracion').classList.remove('d-none');

	db.collection('lugares').orderBy('nombre').onSnapshot(function (consulta) {
		lista_Lugares = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		const seleccionado = cbo_Lugar.value;
		cbo_Lugar.innerHTML = '<option value="">Seleccione</option>' +
			lista_Lugares.map(l => '<option value="' + l.id + '">' + escapar_Texto(l.nombre) + ' (' + escapar_Texto(l.provincia) + ')</option>').join('');
		cbo_Lugar.value = seleccionado;
		lbl_Sin_Lugares.textContent = lista_Lugares.length ? '' : 'Primero registre un lugar en la pestaña Lugares.';
	});

	db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
		lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Eventos();
	}, mostrar_Error);

	db.collection('tipos_entrada').onSnapshot(function (consulta) {
		lista_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Eventos();
	}, mostrar_Error);

	db.collection('compras').onSnapshot(function (consulta) {
		lista_Compras = consulta.docs.map(doc => doc.data());
		mostrar_Eventos();
	}, mostrar_Error);
});

function mostrar_Error(error) {
	tabla_Eventos.innerHTML = '<tr><td colspan="6" class="admin_Vacio text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
}

// el Administrador ve todos; el Organizador solo los que creó
function eventos_Propios() {
	return eventos_Del_Gestor(lista_Eventos, perfil_Gestor);   // utilidades.js
}

// vendidas = entradas compradas; capacidad = vendidas + cupos que quedan en sus zonas
function ocupacion_De(evento_Id) {
	const zonas = lista_Tipos.filter(t => t.evento_Id === evento_Id);
	let vendidas = 0;
	lista_Compras.forEach(function (c) { if (c.evento_Id === evento_Id) vendidas += c.cantidad || 0; });
	const quedan = zonas.reduce((suma, t) => suma + (t.cupos || 0), 0);
	const capacidad = vendidas + quedan;
	return {
		zonas: zonas.length,
		vendidas: vendidas,
		capacidad: capacidad,
		porcentaje: capacidad ? Math.round(vendidas * 100 / capacidad) : 0
	};
}

function es_Futuro(ev) {
	return ev.fecha_Evento && ev.fecha_Evento.toDate() >= new Date();
}

// estado que se muestra: el guardado, pero avisa si ya pasó o se agotó
function estado_Visible(ev, oc) {
	if (aprobacion_De(ev) === 'Pendiente') return { texto: 'Por aprobar', color: 'ambar' };
	if (aprobacion_De(ev) === 'Rechazado') return { texto: 'Rechazado', color: 'rojo' };
	if (ev.publicado === false && ev.estado !== 'Cancelado') return { texto: 'Listo para publicar', color: 'ambar' };
	if (ev.estado === 'Cancelado') return { texto: 'Cancelado', color: 'gris' };
	// ya empezó: "En vivo" durante las primeras horas, después "Finalizado"
	if (!es_Futuro(ev) && Date.now() - ev.fecha_Evento.toMillis() < HORAS_EN_VIVO * 3600000) return { texto: 'En vivo', color: 'verde' };
	if (ev.estado === 'Finalizado' || !es_Futuro(ev)) return { texto: 'Finalizado', color: 'gris' };
	if (ev.estado === 'Agotado' || (oc.zonas && oc.porcentaje >= 100)) return { texto: 'Agotado', color: 'rojo' };
	if (!oc.zonas) return { texto: 'Sin zonas', color: 'ambar' };
	return { texto: 'A la venta', color: 'verde' };
}

txt_Buscar.addEventListener('input', mostrar_Eventos);
cbo_Filtro_Categoria.addEventListener('change', mostrar_Eventos);
txt_Filtro_Desde.addEventListener('change', mostrar_Eventos);
txt_Filtro_Hasta.addEventListener('change', mostrar_Eventos);

function mostrar_Eventos() {
	const propios = eventos_Propios();
	mostrar_Indicadores(propios);

	const texto = txt_Buscar.value.trim().toLowerCase();
	const categoria = cbo_Filtro_Categoria.value;
	const desde = txt_Filtro_Desde.value ? new Date(txt_Filtro_Desde.value + 'T00:00:00') : null;
	let hasta = null;
	if (txt_Filtro_Hasta.value) {
		hasta = new Date(txt_Filtro_Hasta.value + 'T00:00:00');
		hasta.setDate(hasta.getDate() + 1);   // incluye todo ese día
	}

	eventos_Mostrados = propios.filter(function (ev) {
		if (!ev.fecha_Evento) return false;
		const fecha = ev.fecha_Evento.toDate();
		const coincide = !texto || (ev.nombre + ' ' + ev.lugar_Nombre).toLowerCase().indexOf(texto) !== -1;
		return coincide && (!categoria || ev.categoria === categoria) &&
			(!desde || fecha >= desde) && (!hasta || fecha < hasta);
	});

	if (!eventos_Mostrados.length) {
		tabla_Eventos.innerHTML = '<tr><td colspan="6" class="admin_Vacio">' +
			(propios.length ? 'Ningún evento coincide con la búsqueda.' : 'Todavía no hay eventos. Crea el primero con "Nuevo evento".') + '</td></tr>';
		return;
	}

	tabla_Eventos.innerHTML = eventos_Mostrados.map(function (ev) {
		const oc = ocupacion_De(ev.id);
		const estado = estado_Visible(ev, oc);
		const fecha = ev.fecha_Evento.toDate();
		const imagen = ev.imagen_Url
			? '<img src="' + escapar_Texto(ev.imagen_Url) + '" alt="">'
			: '<span class="sin_Imagen"></span>';
		const vendido = oc.zonas
			? '<div class="riel"><div class="relleno' + (oc.porcentaje >= 100 ? ' lleno' : '') + '" style="width:' + Math.min(oc.porcentaje, 100) + '%"></div></div>' +
			  '<small>' + oc.porcentaje + '% · ' + oc.vendidas.toLocaleString('es-CR') + ' de ' + oc.capacidad.toLocaleString('es-CR') + '</small>'
			: '<a class="admin_Enlace" href="admin_Zonas.html?evento=' + ev.id + '">Agregar zonas para vender</a>';
		return '<tr>' +
			'<td><div class="admin_Evento">' + imagen + '<div><strong>' + escapar_Texto(ev.nombre) +
				(ev.destacado ? '<i class="bi bi-star-fill icono_Destacado" title="Destacado"></i>' : '') + '</strong>' +
				'<small>' + escapar_Texto(ev.categoria) + '</small></div></div></td>' +
			'<td class="text-nowrap">' + fecha.toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }) +
				'<br><small class="text-muted">' + fecha.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }) + '</small></td>' +
			'<td>' + escapar_Texto(ev.lugar_Nombre) + '</td>' +
			'<td class="admin_Ocupacion">' + vendido + '</td>' +
			'<td><span class="admin_Estado ' + estado.color + '">' + estado.texto + '</span>' +
				(aprobacion_De(ev) === 'Rechazado' && ev.motivo_Rechazo ? '<small class="admin_Motivo">' + escapar_Texto(ev.motivo_Rechazo) + '</small>' : '') + '</td>' +
			'<td class="admin_Acciones">' +
				'<a href="evento.html?id=' + ev.id + '" target="_blank" title="Ver en la cartelera"><i class="bi bi-eye"></i></a>' +
				'<a href="admin_Zonas.html?evento=' + ev.id + '" title="Zonas y precios"><i class="bi bi-ticket-perforated"></i></a>' +
				// aprobado pero sin publicar: el organizador lo publica cuando termina los últimos detalles
				(ev.publicado === false && aprobacion_De(ev) === 'Aprobado' && ev.estado !== 'Cancelado'
					? '<button type="button" class="publicar" title="Publicar en la cartelera" onclick="publicar_Evento(\'' + ev.id + '\')"><i class="bi bi-rocket-takeoff"></i></button>'
					: '') +
				// la fecha solo se cambia antes de que empiece; cancelar también se puede mientras está en vivo
				(es_Futuro(ev) && ev.estado !== 'Cancelado'
					? '<button type="button" title="Cambiar fecha u hora" onclick="editar_Evento(\'' + ev.id + '\')"><i class="bi bi-pencil"></i></button>'
					: '') +
				(ev.estado !== 'Cancelado' && (es_Futuro(ev) || estado.texto === 'En vivo')
					? '<button type="button" class="cancelar" title="Cancelar evento" onclick="cancelar_Evento(\'' + ev.id + '\')"><i class="bi bi-x-octagon"></i></button>'
					: '') +
				'<button type="button" class="borrar" title="Eliminar" onclick="eliminar_Evento(\'' + ev.id + '\')"><i class="bi bi-trash3"></i></button>' +
			'</td>' +
		'</tr>';
	}).join('');
}

function mostrar_Indicadores(propios) {
	let proximos = 0, sin_Zonas = 0, agotados = 0, destacados = 0, vendidas = 0, capacidad = 0;
	propios.forEach(function (ev) {
		const oc = ocupacion_De(ev.id);
		vendidas += oc.vendidas;
		if (ev.destacado) destacados++;
		if (!es_Futuro(ev) || ev.estado === 'Cancelado' || ev.estado === 'Finalizado') return;
		proximos++;
		capacidad += oc.capacidad;
		if (!oc.zonas) sin_Zonas++;
		else if (oc.porcentaje >= 100 || ev.estado === 'Agotado') agotados++;
	});
	let vendidas_Proximos = 0;
	propios.forEach(function (ev) { if (es_Futuro(ev)) vendidas_Proximos += ocupacion_De(ev.id).vendidas; });

	document.querySelector('#ind_Proximos').textContent = proximos;
	document.querySelector('#ind_Total').textContent = 'de ' + propios.length + ' en total';
	document.querySelector('#ind_Vendidas').textContent = vendidas.toLocaleString('es-CR');
	document.querySelector('#ind_Ocupacion').textContent = capacidad
		? Math.round(vendidas_Proximos * 100 / capacidad) + '% de ocupación en próximos'
		: 'sin capacidad a la venta';
	document.querySelector('#ind_Sin_Zonas').textContent = sin_Zonas;
	document.querySelector('#ind_Agotados').textContent = agotados;
	document.querySelector('#ind_Destacados').textContent = destacados + ' destacado(s) en la cartelera';
}

// CREAR
document.querySelector('#btn_Nuevo').addEventListener('click', function () {
	limpiar_Formulario();
	modal_Evento.show();
});

// CREAR y MODIFICAR
form_Evento.addEventListener('submit', function (e) {
	e.preventDefault();
	const lugar = lista_Lugares.find(l => l.id === cbo_Lugar.value);
	if (!lugar) { alert('Seleccione un lugar.'); return; }

	const fecha = new Date(txt_Fecha.value);
	if (isNaN(fecha.getTime())) { alert('Indique una fecha y hora válidas.'); return; }

	const archivo = txt_Imagen.files[0];
	if (archivo && !archivo.type.startsWith('image/')) { alert('El archivo seleccionado no es una imagen.'); return; }

	const datos = {
		nombre: txt_Nombre.value.trim(),
		categoria: cbo_Categoria.value,
		lugar_Id: lugar.id,
		lugar_Nombre: lugar.nombre,
		fecha_Evento: firebase.firestore.Timestamp.fromDate(fecha),
		descripcion: txt_Descripcion.value.trim(),
		estado: cbo_Estado.value,
		destacado: chk_Destacado.checked
	};

	const id_Editando = txt_Id.value;
	const es_Modificacion = id_Editando !== '';
	const anterior = es_Modificacion ? lista_Eventos.find(x => x.id === id_Editando) : null;

	// VALIDACIONES DE NEGOCIO
	if (fecha <= new Date()) { alert('La fecha y hora del evento deben ser futuras.'); return; }
	// si se adelanta o atrasa, se guarda la fecha original para avisar a los clientes en la cartelera
	if (anterior && anterior.fecha_Evento.toMillis() !== fecha.getTime()) {
		const original = anterior.fecha_Original || anterior.fecha_Evento;
		if (original.toMillis() === fecha.getTime()) {
			datos.fecha_Original = firebase.firestore.FieldValue.delete();   // volvió a su fecha de siempre
			datos.fecha_Cambio = firebase.firestore.FieldValue.delete();
		} else {
			datos.fecha_Original = original;
			datos.fecha_Cambio = firebase.firestore.FieldValue.serverTimestamp();
		}
	}
	// un lugar, un evento por día
	const ocupado = evento_Que_Ocupa(lista_Eventos, lugar.id, fecha, id_Editando);
	if (ocupado) {
		alert(lugar.nombre + ' ya está reservado ese día para "' + ocupado.nombre + '". Elija otro lugar u otra fecha.');
		return;
	}
	// la capacidad del lugar nuevo debe alcanzar para las zonas que ya tiene el evento
	if (es_Modificacion) {
		const oc = ocupacion_De(id_Editando);
		if (oc.capacidad > lugar.capacidad) {
			alert('Este evento ya tiene ' + oc.capacidad.toLocaleString('es-CR') + ' entradas en sus zonas y ' + lugar.nombre +
				' solo tiene capacidad para ' + lugar.capacidad.toLocaleString('es-CR') + '.');
			return;
		}
	}

	const cambia_Reserva = !anterior || anterior.lugar_Id !== lugar.id || anterior.fecha_Evento.toMillis() !== fecha.getTime();
	// mismo lugar y mismo día (solo cambia la hora): la reserva que ya tiene el evento sigue sirviendo
	const clave_Nueva = clave_Reserva(lugar.id, fecha);
	const misma_Reserva = !!anterior && clave_Reserva(anterior.lugar_Id, anterior.fecha_Evento.toDate()) === clave_Nueva;
	btn_Guardar.disabled = true;

	(archivo ? subir_Imagen(archivo) : Promise.resolve(null))
		.then(function (url_Imagen) {
			if (url_Imagen) datos.imagen_Url = url_Imagen;
			// si es la misma reserva, se revisa si ya existe a nombre de este evento (los eventos viejos no la tienen)
			return misma_Reserva && cambia_Reserva
				? db.collection('reservas').doc(clave_Nueva).get().then(d => d.exists && d.data().evento_Id === id_Editando)
				: false;
		})
		.then(function (ya_Reservado) {
			const lote = db.batch();
			const ref_Evento = es_Modificacion ? db.collection('eventos').doc(id_Editando) : db.collection('eventos').doc();
			// la reserva del lugar para ese día va en el mismo lote: si otro organizador la tomó
			// un segundo antes, Firestore rechaza todo y no quedan eventos cruzados
			if (cambia_Reserva && !ya_Reservado) {
				lote.set(db.collection('reservas').doc(clave_Reserva(lugar.id, fecha)), {
					lugar_Id: lugar.id, evento_Id: ref_Evento.id, organizador_Uid: uid_Sesion(),
					fecha: firebase.firestore.FieldValue.serverTimestamp()
				});
			}
			if (es_Modificacion) {
				lote.update(ref_Evento, datos);
			} else {
				datos.imagen_Url = datos.imagen_Url || '';
				datos.creador_Uid = uid_Sesion();
				// el evento de un Organizador espera la aprobación del Administrador
				datos.aprobacion = perfil_Gestor.rol === 'Administrador' ? 'Aprobado' : 'Pendiente';
				datos.fecha_Creacion = firebase.firestore.FieldValue.serverTimestamp();
				lote.set(ref_Evento, datos);
			}
			return lote.commit().then(function () {
				// se libera la reserva vieja (si la tenía)
				if (anterior && cambia_Reserva && !misma_Reserva) liberar_Reserva(anterior);
			});
		})
		.then(function () {
			modal_Evento.hide();
			if (!es_Modificacion && datos.aprobacion === 'Pendiente') {
				mostrar_Notificacion('Solicitud enviada', datos.nombre + ': el lugar quedó reservado y el evento espera la aprobación del Administrador.', 'success');
			} else {
				mostrar_Notificacion(es_Modificacion ? 'Evento modificado' : 'Evento creado', datos.nombre, 'success');
			}
		})
		.catch(function (error) {
			if (error.code === 'permission-denied' && cambia_Reserva) {
				alert('No se pudo guardar: ' + lugar.nombre + ' ya está reservado ese día.');
			} else {
				alert('No se pudo guardar el evento: ' + error.message);
			}
		})
		.finally(function () { btn_Guardar.disabled = false; });
});

// borra la reserva de lugar de un evento, solo si de verdad es suya
function liberar_Reserva(ev) {
	if (!ev.lugar_Id || !ev.fecha_Evento) return Promise.resolve();
	const ref = db.collection('reservas').doc(clave_Reserva(ev.lugar_Id, ev.fecha_Evento.toDate()));
	return ref.get().then(function (doc) {
		if (doc.exists && doc.data().evento_Id === ev.id) return ref.delete();
	}).catch(function () { /* si no se puede, queda para el Administrador */ });
}

// muestra si el lugar está libre mientras se llena el formulario
function revisar_Disponibilidad() {
	const lbl = document.querySelector('#lbl_Disponibilidad');
	const lugar = lista_Lugares.find(l => l.id === cbo_Lugar.value);
	const fecha = new Date(txt_Fecha.value);
	if (!lugar || isNaN(fecha.getTime())) { lbl.textContent = ''; lbl.className = 'form-text'; return; }
	const ocupado = evento_Que_Ocupa(lista_Eventos, lugar.id, fecha, txt_Id.value);
	lbl.className = 'form-text fw-semibold ' + (ocupado ? 'text-danger' : 'text-success');
	lbl.textContent = ocupado
		? 'Ocupado ese día por "' + ocupado.nombre + '"'
		: 'Disponible · capacidad ' + lugar.capacidad.toLocaleString('es-CR') + ' personas';
}
cbo_Lugar.addEventListener('change', revisar_Disponibilidad);
txt_Fecha.addEventListener('change', revisar_Disponibilidad);

// sube la imagen al bucket público "imagenes" de Supabase y devuelve su URL
function subir_Imagen(archivo) {
	const extension = archivo.name.includes('.') ? archivo.name.split('.').pop().toLowerCase() : 'jpg';
	const nombre_Archivo = 'eventos/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + extension;
	const bucket = clienteSupabase.storage.from('imagenes');
	return bucket.upload(nombre_Archivo, archivo).then(function (respuesta) {
		if (respuesta.error) throw new Error('Supabase: ' + respuesta.error.message);
		return bucket.getPublicUrl(nombre_Archivo).data.publicUrl;
	});
}

// EDITAR: un evento ya creado (con entradas a la venta) solo se puede mover de fecha u hora
// y marcar como destacado. Nombre, lugar, categoría, descripción e imagen quedan fijos.
function editar_Evento(id) {
	const ev = lista_Eventos.find(x => x.id === id);
	if (!ev) return;
	if (ev.estado === 'Cancelado') { alert('Este evento está cancelado y ya no se puede modificar.'); return; }
	if (!es_Futuro(ev)) { alert('Este evento ya empezó o finalizó: su fecha ya no se puede cambiar.'); return; }
	txt_Id.value = ev.id;
	txt_Nombre.value = ev.nombre;
	cbo_Categoria.value = ev.categoria;
	cbo_Lugar.value = ev.lugar_Id;
	txt_Fecha.value = fecha_A_Input(ev.fecha_Evento);
	txt_Descripcion.value = ev.descripcion;
	llenar_Estados(ev.estado);
	modo_Edicion(ev);
	chk_Destacado.checked = !!ev.destacado;
	txt_Imagen.value = '';
	lbl_Imagen.textContent = ev.imagen_Url ? 'Ya tiene imagen. Elija otra solo si desea reemplazarla.' : 'Opcional. Se guarda en Supabase Storage.';
	titulo_Formulario.textContent = 'Editar evento';
	revisar_Disponibilidad();
	modal_Evento.show();
}

// al editar se ocultan los datos fijos y se explica qué se puede cambiar
function modo_Edicion(ev) {
	// sin publicar todavía: también se pueden cambiar la descripción y la imagen (últimos detalles)
	document.querySelectorAll('#form_Evento .solo_Crear').forEach(c => c.classList.toggle('d-none',
		!!ev && !(ev.publicado === false && c.classList.contains('antes_Publicar'))));
	const aviso = document.querySelector('#lbl_Edicion');
	aviso.classList.toggle('d-none', !ev);
	if (!ev) return;
	aviso.innerHTML = '<strong>' + escapar_Texto(ev.nombre) + '</strong> · ' + escapar_Texto(ev.lugar_Nombre) +
		'<br><small>Solo se puede adelantar o atrasar la fecha y la hora (en el mismo lugar). Los clientes verán el cambio en la cartelera.' +
		(ev.fecha_Original ? ' Fecha original: ' + formato_Fecha(ev.fecha_Original) + '.' : '') + '</small>';
}

// CANCELAR (Organizador de su evento o Administrador): con motivo obligatorio.
// El evento sale de la cartelera, ya no vende, su lugar queda libre ese día y
// cada comprador recibe una notificación con el motivo y si habrá reembolso o nueva fecha.
var cancelando_Id = null;
function cancelar_Evento(id) {
	const ev = lista_Eventos.find(x => x.id === id);
	if (!ev) return;
	cancelando_Id = id;
	const vendidas = ocupacion_De(id).vendidas;
	document.querySelector('#form_Cancelar').reset();
	document.querySelector('#lbl_Cancelar_Evento').innerHTML = '<strong>' + escapar_Texto(ev.nombre) + '</strong> · ' + formato_Fecha(ev.fecha_Evento) +
		'<br><small>' + (vendidas ? vendidas.toLocaleString('es-CR') + ' entradas vendidas: sus compradores recibirán el aviso.' : 'Todavía no tiene entradas vendidas.') + '</small>';
	modal_Cancelar.show();
}

const modal_Cancelar = new bootstrap.Modal(document.querySelector('#modal_Cancelar'));
document.querySelector('#form_Cancelar').addEventListener('submit', function (e) {
	e.preventDefault();
	const ev = lista_Eventos.find(x => x.id === cancelando_Id);
	const motivo = document.querySelector('#cbo_Motivo_Cancelacion').value;
	const detalle = document.querySelector('#txt_Detalle_Cancelacion').value.trim();
	const solucion = document.querySelector('input[name="solucion_Cancelacion"]:checked').value;
	if (!ev || !motivo || !detalle) { alert('Elige el motivo y escribe el mensaje para los compradores.'); return; }
	const boton = document.querySelector('#btn_Confirmar_Cancelar');
	boton.disabled = true;

	const marca = firebase.firestore.FieldValue.serverTimestamp();
	db.collection('eventos').doc(ev.id).update({
		estado: 'Cancelado', destacado: false,
		motivo_Cancelacion: motivo, detalle_Cancelacion: detalle, solucion_Cancelacion: solucion, fecha_Cancelacion: marca
	})
		.then(function () { return liberar_Reserva(ev); })
		.then(function () {
			// una notificación por comprador (sin repetir), en lotes de 400
			const compradores = [...new Set(lista_Compras.filter(c => c.evento_Id === ev.id).map(c => c.cliente_Uid))];
			const texto = ev.nombre + ' (' + formato_Fecha(ev.fecha_Evento) + ') se canceló. Motivo: ' + motivo + '. ' + detalle + ' ' +
				(solucion === 'Reembolso' ? 'Se te reembolsará el dinero de tus entradas.' : 'El evento se reprogramará: te avisaremos la nueva fecha.');
			const lotes = [];
			for (let i = 0; i < compradores.length; i += 400) {
				const lote = db.batch();
				compradores.slice(i, i + 400).forEach(uid => lote.set(db.collection('usuarios').doc(uid).collection('notificaciones').doc(),
					datos_Notificacion('Evento cancelado', texto.slice(0, 400), 'bi-x-octagon', 'mis_Entradas.html')));
				lotes.push(lote.commit());
			}
			return Promise.all(lotes).then(() => compradores.length);
		})
		.then(function (avisados) {
			modal_Cancelar.hide();
			mostrar_Notificacion('Evento cancelado', ev.nombre + (avisados ? ' · se avisó a ' + avisados + ' comprador(es).' : ''), 'success');
		})
		.catch(function (error) { alert('No se pudo cancelar: ' + error.message); })
		.finally(function () { boton.disabled = false; });
});

// PUBLICAR: el evento aprobado sale en la cartelera y empieza la venta
function publicar_Evento(id) {
	const ev = lista_Eventos.find(x => x.id === id);
	if (!ev) return;
	const zonas = lista_Tipos.filter(t => t.evento_Id === id).length;
	confirmar('"' + ev.nombre + '" saldrá en la cartelera y empezará la venta de entradas.' +
		(zonas ? '' : '\nOjo: todavía no tiene zonas con precio, así que nadie podrá comprar hasta que las agregues.'),
		{ titulo: 'Publicar evento', boton: 'Publicar' }).then(function (ok) {
		if (!ok) return;
		db.collection('eventos').doc(id).update({ publicado: true, fecha_Publicacion: firebase.firestore.FieldValue.serverTimestamp() })
			.then(() => mostrar_Notificacion('Evento publicado', ev.nombre + ' ya está en la cartelera.', 'success'))
			.catch(error => alert('No se pudo publicar: ' + error.message));
	});
}

// ELIMINAR: no se permite si ya tiene zonas o entradas vendidas
function eliminar_Evento(id) {
	const ev = lista_Eventos.find(x => x.id === id);
	if (!ev) return;
	const oc = ocupacion_De(id);
	if (oc.zonas || oc.vendidas) {
		alert('No se puede eliminar "' + ev.nombre + '" porque ya tiene zonas o entradas vendidas. Puede cambiar su estado a Cancelado.');
		return;
	}
	confirmar('Se eliminará "' + ev.nombre + '" y se liberará su lugar ese día.', { titulo: 'Eliminar evento', boton: 'Eliminar', peligro: true }).then(function (ok) {
		if (!ok) return;
		db.collection('eventos').doc(id).delete()
			.then(function () { return liberar_Reserva(ev); })
			.then(function () { mostrar_Notificacion('Evento eliminado', ev.nombre, 'success'); })
			.catch(function (error) { alert('No se pudo eliminar el evento: ' + error.message); });
	});
}

// REPORTE PDF: lo que se ve en la tabla (respeta la búsqueda y las consultas)
document.querySelector('#btn_Reporte_PDF').addEventListener('click', function () {
	const filtros = [];
	if (txt_Buscar.value.trim()) filtros.push('Búsqueda: ' + txt_Buscar.value.trim());
	if (cbo_Filtro_Categoria.value) filtros.push('Categoría: ' + cbo_Filtro_Categoria.value);
	if (txt_Filtro_Desde.value) filtros.push('Desde: ' + txt_Filtro_Desde.value);
	if (txt_Filtro_Hasta.value) filtros.push('Hasta: ' + txt_Filtro_Hasta.value);

	exportar_PDF('Reporte de eventos',
		['Evento', 'Categoría', 'Lugar', 'Fecha', 'Vendidas', 'Ocupación', 'Estado'],
		eventos_Mostrados.map(function (ev) {
			const oc = ocupacion_De(ev.id);
			return [ev.nombre, ev.categoria, ev.lugar_Nombre, formato_Fecha(ev.fecha_Evento),
				oc.vendidas + ' de ' + oc.capacidad, oc.zonas ? oc.porcentaje + '%' : 'Sin zonas', estado_Visible(ev, oc).texto];
		}),
		'reporte_eventos.pdf',
		(filtros.join(' · ') || 'Todos los eventos') + ' · Total: ' + eventos_Mostrados.length);
});

function limpiar_Formulario() {
	form_Evento.reset();
	txt_Id.value = '';
	llenar_Estados('Próximo');
	modo_Edicion(null);
	titulo_Formulario.textContent = 'Nuevo evento';
	revisar_Disponibilidad();
	lbl_Imagen.textContent = 'Opcional. Se guarda en Supabase Storage.';
}

// datos de demostración (solo Administrador)
document.querySelector('#btn_Cargar_Demostracion').addEventListener('click', function () {
	const boton = this;
	confirmar('Se crean los lugares, eventos y zonas de ejemplo que falten, y las reservas de lugar de los eventos que ya existen. No repite nada.', { titulo: 'Cargar datos de demostración', boton: 'Cargar' }).then(function (ok) {
	if (!ok) return;
	boton.disabled = true;
	cargar_Demostracion(uid_Sesion())
		.then(function (c) {
			mostrar_Notificacion('Datos cargados', c.lugares + ' lugares, ' + c.eventos + ' eventos y ' + c.tipos + ' zonas nuevas · ' + c.reservas + ' reservas de lugar · ' + c.beneficios + ' zonas con beneficios · puntos de canje al día.' + (c.saltados ? ' (Se saltaron ' + c.saltados + ' cambios de cuentas o eventos viejos.)' : ''), 'success');
		})
		.catch(function (error) { alert('No se pudieron cargar los datos: ' + error.message); })
		.finally(function () { boton.disabled = false; });
	});
});
