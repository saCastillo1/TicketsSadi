// Tickets Sadi - Proceso principal: compra, canje de puntos, ticket QR, check-in e historial


var db = firebase.apps[0].firestore();

const PUNTOS_POR_MIL = 1;       // se gana 1 punto por cada ₡1 000 pagados con tarjeta
const PUNTOS_CHECK_IN = 10;     // puntos extra por asistir al evento
const DIAS_AVISO = 7;           // avisar de eventos que faltan 7 días o menos

const lbl_Usuario = document.querySelector('#lbl_Usuario');
const lbl_Puntos = document.querySelector('#lbl_Puntos');
const form_Compra = document.querySelector('#form_Compra');
const cbo_Evento = document.querySelector('#cbo_Evento');
const cbo_Tipo = document.querySelector('#cbo_Tipo');
const lbl_Sin_Tipos = document.querySelector('#lbl_Sin_Tipos');
const btn_Tipos_Prueba = document.querySelector('#btn_Tipos_Prueba');
const txt_Cantidad = document.querySelector('#txt_Cantidad');
const rad_Tarjeta = document.querySelector('#rad_Tarjeta');
const rad_Puntos = document.querySelector('#rad_Puntos');
const bloque_Tarjeta = document.querySelector('#bloque_Tarjeta');
const txt_Tarjeta = document.querySelector('#txt_Tarjeta');
const lbl_Resumen = document.querySelector('#lbl_Resumen');
const btn_Comprar = document.querySelector('#btn_Comprar');
const detalle_Evento = document.querySelector('#detalle_Evento');
const tabla_Mis_Entradas = document.querySelector('#tabla_Mis_Entradas');
const form_Check_In = document.querySelector('#form_Check_In');
const txt_Codigo = document.querySelector('#txt_Codigo');
const btn_Camara = document.querySelector('#btn_Camara');
const resultado_Check_In = document.querySelector('#resultado_Check_In');
const contenido_Ticket = document.querySelector('#contenido_Ticket');
const modal_Ticket = new bootstrap.Modal(document.querySelector('#modal_Ticket'));

var usuario = null;          // { uid, nombre, es_Prueba }
var puntos_Usuario = 0;
var lista_Eventos = [];      // eventos que se pueden comprar
var lista_Tipos = [];        // tipos de entrada del evento seleccionado
var mis_Compras = [];
var cancelar_Tipos = null;   // para dejar de escuchar los tipos del evento anterior
var lector_QR = null;

// =========================================================
// INICIO: primero se identifica al usuario
// =========================================================
esperar_Usuario().then(function (u) {
	usuario = u;

	// Saray: la pestaña de check-in solo la ven Organizador y Administrador
	document.querySelector('#item_Check_In').classList.toggle('d-none', !es_Gestor_Actual());
	lbl_Usuario.textContent = u.es_Prueba ? 'Cliente de prueba (sin sesión)' : u.nombre;

	// saldo de puntos en tiempo real
	db.collection('usuarios').doc(u.uid).onSnapshot(function (doc) {
		puntos_Usuario = doc.exists ? (doc.data().puntos || 0) : 0;
		lbl_Puntos.textContent = puntos_Usuario.toLocaleString('es-CR') + ' puntos';
		actualizar_Resumen();
	}, function () {
		lbl_Puntos.textContent = 'Puntos no disponibles';
	});

	escuchar_Eventos();
	escuchar_Mis_Compras();
});

// =========================================================
// 1. COMPRAR
// =========================================================
function escuchar_Eventos() {
	db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
		const ahora = new Date();
		lista_Eventos = consulta.docs
			.map(doc => Object.assign({ id: doc.id }, doc.data()))
			.filter(ev => ev.estado === 'Próximo' && ev.fecha_Evento && ev.fecha_Evento.toDate() > ahora);

		const seleccionado = cbo_Evento.value;
		cbo_Evento.innerHTML = '<option value="">-- Seleccione --</option>' +
			lista_Eventos.map(ev => '<option value="' + ev.id + '">' + escapar_Texto(ev.nombre) + ' · ' + formato_Fecha(ev.fecha_Evento) + '</option>').join('');
		cbo_Evento.value = lista_Eventos.some(ev => ev.id === seleccionado) ? seleccionado : '';
		if (cbo_Evento.value !== seleccionado) cambiar_Evento();

		avisar_Eventos_Proximos();
	}, function (error) {
		cbo_Evento.innerHTML = '<option value="">Error: ' + escapar_Texto(error.message) + '</option>';
	});
}

cbo_Evento.addEventListener('change', cambiar_Evento);
cbo_Tipo.addEventListener('change', actualizar_Resumen);
txt_Cantidad.addEventListener('input', actualizar_Resumen);
rad_Tarjeta.addEventListener('change', cambiar_Metodo);
rad_Puntos.addEventListener('change', cambiar_Metodo);

function cambiar_Metodo() {
	bloque_Tarjeta.classList.toggle('d-none', rad_Puntos.checked);
	actualizar_Resumen();
}

function cambiar_Evento() {
	const ev = lista_Eventos.find(x => x.id === cbo_Evento.value);
	if (cancelar_Tipos) cancelar_Tipos();
	cancelar_Tipos = null;
	lista_Tipos = [];
	cbo_Tipo.innerHTML = '<option value="">-- Seleccione --</option>';
	lbl_Sin_Tipos.textContent = '';
	btn_Tipos_Prueba.classList.add('d-none');

	if (!ev) {
		detalle_Evento.innerHTML = '<p class="text-muted mb-0">Seleccione un evento para ver el detalle.</p>';
		actualizar_Resumen();
		return;
	}

	detalle_Evento.innerHTML =
		(ev.imagen_Url ? '<img src="' + escapar_Texto(ev.imagen_Url) + '" alt="" class="img-fluid rounded mb-3" style="max-height: 260px; width: 100%; object-fit: cover;">' : '') +
		'<h5 class="mb-1">' + escapar_Texto(ev.nombre) + '</h5>' +
		'<p class="mb-2"><span class="badge bg-secondary">' + escapar_Texto(ev.categoria) + '</span></p>' +
		'<p class="mb-1"><strong>Lugar:</strong> ' + escapar_Texto(ev.lugar_Nombre) + '</p>' +
		'<p class="mb-2"><strong>Fecha:</strong> ' + formato_Fecha(ev.fecha_Evento) + '</p>' +
		'<p class="text-muted mb-0">' + escapar_Texto(ev.descripcion) + '</p>';

	// tipos de entrada del evento en tiempo real (los cupos cambian con cada compra)
	cancelar_Tipos = db.collection('tipos_entrada').where('evento_Id', '==', ev.id).onSnapshot(function (consulta) {
		lista_Tipos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()))
			.sort((a, b) => a.precio - b.precio);
		const seleccionado = cbo_Tipo.value;
		cbo_Tipo.innerHTML = '<option value="">-- Seleccione --</option>' +
			lista_Tipos.map(t => '<option value="' + t.id + '"' + (t.cupos > 0 ? '' : ' disabled') + '>' +
				escapar_Texto(t.nombre) + ' · ' + formato_Colones(t.precio) + ' o ' + t.puntos + ' pts · ' +
				(t.cupos > 0 ? t.cupos + ' cupos' : 'agotado') + '</option>').join('');
		cbo_Tipo.value = lista_Tipos.some(t => t.id === seleccionado) ? seleccionado : '';

		const sin_Tipos = lista_Tipos.length === 0;
		lbl_Sin_Tipos.textContent = sin_Tipos ? 'Este evento todavía no tiene tipos de entrada.' : '';
		// Saray: los tipos de prueba solo los puede crear un Organizador o Administrador
		btn_Tipos_Prueba.classList.toggle('d-none', !sin_Tipos || !es_Gestor_Actual());
		actualizar_Resumen();
	}, function (error) {
		lbl_Sin_Tipos.textContent = 'No se pudieron cargar los tipos de entrada: ' + error.message;
	});
}

// muestra el total antes de comprar
function actualizar_Resumen() {
	const tipo = lista_Tipos.find(t => t.id === cbo_Tipo.value);
	const cantidad = parseInt(txt_Cantidad.value) || 0;
	if (!tipo || cantidad < 1) {
		lbl_Resumen.textContent = 'Seleccione un evento y un tipo de entrada.';
		return;
	}
	if (rad_Puntos.checked) {
		const necesarios = tipo.puntos * cantidad;
		lbl_Resumen.innerHTML = 'Canje: <strong>' + necesarios.toLocaleString('es-CR') + ' puntos</strong> (tiene ' +
			puntos_Usuario.toLocaleString('es-CR') + ').' +
			(necesarios > puntos_Usuario ? ' <span class="text-danger">No le alcanzan los puntos.</span>' : '');
	} else {
		const total = tipo.precio * cantidad;
		lbl_Resumen.innerHTML = 'Total: <strong>' + formato_Colones(total) + '</strong>. Gana ' +
			puntos_Ganados(total) + ' puntos con esta compra.';
	}
}

function puntos_Ganados(total) {
	return Math.floor(total / 1000) * PUNTOS_POR_MIL;
}

// datos de prueba mientras Saray termina el mantenimiento de Tipos de entrada
btn_Tipos_Prueba.addEventListener('click', function () {
	const ev = lista_Eventos.find(x => x.id === cbo_Evento.value);
	if (!ev || !confirm('¿Crear los tipos General y VIP de prueba para "' + ev.nombre + '"?')) return;
	const lote = db.batch();
	[
		{ nombre: 'General', precio: 15000, cupos: 100, puntos: 30 },
		{ nombre: 'VIP', precio: 40000, cupos: 20, puntos: 80 }
	].forEach(function (t) {
		lote.set(db.collection('tipos_entrada').doc(), Object.assign({ evento_Id: ev.id }, t));
	});
	lote.commit().catch(function (error) {
		alert('No se pudieron crear los tipos de prueba: ' + error.message);
	});
});

form_Compra.addEventListener('submit', function (e) {
	e.preventDefault();
	const ev = lista_Eventos.find(x => x.id === cbo_Evento.value);
	const tipo = lista_Tipos.find(t => t.id === cbo_Tipo.value);
	const cantidad = Number(txt_Cantidad.value);
	const metodo = rad_Puntos.checked ? 'Puntos' : 'Tarjeta';

	if (!ev || !tipo) {
		alert('Seleccione un evento y un tipo de entrada.');
		return;
	}
	if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 6) {
		alert('La cantidad debe ser un número entero entre 1 y 6.');
		return;
	}
	if (metodo === 'Tarjeta' && !/^\d{16}$/.test(txt_Tarjeta.value.replace(/\s/g, ''))) {
		alert('El número de tarjeta debe tener 16 dígitos (pago simulado).');
		return;
	}

	btn_Comprar.disabled = true;
	registrar_Compra(ev, tipo.id, cantidad, metodo)
		.then(function (compra) {
			form_Compra.reset();
			cambiar_Metodo();
			cbo_Evento.value = ev.id;
			actualizar_Resumen();
			mostrar_Notificacion('¡Compra realizada!',
				cantidad + ' entrada(s) para ' + ev.nombre + '. ' +
				(metodo === 'Puntos' ? 'Canjeó ' + compra.puntos_Usados + ' puntos.' : 'Ganó ' + compra.puntos_Ganados + ' puntos.'),
				'success');
			mostrar_Ticket(compra);
		})
		.catch(function (error) {
			alert('No se pudo completar la compra: ' + error.message);
		})
		.finally(function () {
			btn_Comprar.disabled = false;
		});
});

// TRANSACCIÓN: registra la compra, descuenta cupos y suma o descuenta puntos de una sola vez.
// Si otra persona compra al mismo tiempo, Firestore repite la transacción con los datos nuevos.
function registrar_Compra(ev, tipo_Id, cantidad, metodo) {
	const ref_Tipo = db.collection('tipos_entrada').doc(tipo_Id);
	const ref_Usuario = db.collection('usuarios').doc(usuario.uid);
	const ref_Compra = db.collection('compras').doc();
	let compra;

	return db.runTransaction(function (transaccion) {
		return Promise.all([transaccion.get(ref_Tipo), transaccion.get(ref_Usuario)]).then(function (docs) {
			if (!docs[0].exists) throw new Error('El tipo de entrada ya no existe.');
			const tipo = docs[0].data();
			const puntos_Actuales = docs[1].exists ? (docs[1].data().puntos || 0) : 0;

			if (tipo.cupos < cantidad) {
				throw new Error(tipo.cupos > 0 ? 'Solo quedan ' + tipo.cupos + ' cupos.' : 'Este tipo de entrada está agotado.');
			}

			let total = 0, usados = 0, ganados = 0;
			if (metodo === 'Puntos') {
				usados = tipo.puntos * cantidad;
				if (puntos_Actuales < usados) {
					throw new Error('Necesita ' + usados + ' puntos y tiene ' + puntos_Actuales + '.');
				}
			} else {
				total = tipo.precio * cantidad;
				ganados = puntos_Ganados(total);
			}

			compra = {
				cliente_Uid: usuario.uid,
				cliente_Nombre: usuario.nombre,
				evento_Id: ev.id,
				evento_Nombre: ev.nombre,
				evento_Fecha: ev.fecha_Evento,
				lugar_Nombre: ev.lugar_Nombre,
				tipo_Id: tipo_Id,
				tipo_Nombre: tipo.nombre,
				cantidad: cantidad,
				precio_Unitario: tipo.precio,
				total: total,
				metodo_Pago: metodo,
				puntos_Usados: usados,
				puntos_Ganados: ganados,
				estado: 'Activa',
				fecha_Compra: firebase.firestore.FieldValue.serverTimestamp()
			};

			transaccion.update(ref_Tipo, { cupos: tipo.cupos - cantidad });
			transaccion.set(ref_Usuario, { puntos: puntos_Actuales - usados + ganados }, { merge: true });
			transaccion.set(ref_Compra, compra);
		});
	}).then(function () {
		return Object.assign({ id: ref_Compra.id }, compra, { fecha_Compra: new Date() });
	});
}

// =========================================================
// TICKET CON QR (el QR contiene el código de la compra)
// =========================================================
function mostrar_Ticket(compra) {
	const usada = compra.estado === 'Usada';
	contenido_Ticket.innerHTML =
		'<h5 class="mb-1">' + escapar_Texto(compra.evento_Nombre) + '</h5>' +
		'<p class="text-muted mb-2">' + escapar_Texto(compra.lugar_Nombre) + ' · ' + formato_Fecha(compra.evento_Fecha) + '</p>' +
		'<div id="qr_Ticket" class="d-inline-block p-2 bg-white border rounded' + (usada ? ' opacity-25' : '') + '"></div>' +
		'<p class="small mt-2 mb-1">Código: <code>' + escapar_Texto(compra.id) + '</code></p>' +
		'<p class="mb-1">' + compra.cantidad + ' × ' + escapar_Texto(compra.tipo_Nombre) + '</p>' +
		'<span class="badge ' + (usada ? 'bg-secondary' : 'bg-success') + '">' + escapar_Texto(compra.estado) + '</span>';

	if (typeof QRCode === 'function') {
		new QRCode(document.querySelector('#qr_Ticket'), { text: compra.id, width: 200, height: 200 });
	} else {
		document.querySelector('#qr_Ticket').textContent = 'No se pudo cargar la librería del QR.';
	}
	modal_Ticket.show();
}

// =========================================================
// 2. MIS ENTRADAS (historial)
// =========================================================
function escuchar_Mis_Compras() {
	let primera_Carga = true;
	db.collection('compras').where('cliente_Uid', '==', usuario.uid).onSnapshot(function (consulta) {
		mis_Compras = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()))
			.sort((a, b) => fecha_Ms(b.fecha_Compra) - fecha_Ms(a.fecha_Compra));
		mostrar_Mis_Compras();
		if (primera_Carga) avisar_Mis_Eventos();
		primera_Carga = false;
	}, function (error) {
		tabla_Mis_Entradas.innerHTML = '<tr><td colspan="7" class="text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
	});
}

function fecha_Ms(marca) {
	return marca && marca.toMillis ? marca.toMillis() : Date.now();   // recién creada: todavía sin hora del servidor
}

function mostrar_Mis_Compras() {
	if (mis_Compras.length === 0) {
		tabla_Mis_Entradas.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Todavía no tiene entradas.</td></tr>';
		return;
	}
	tabla_Mis_Entradas.innerHTML = mis_Compras.map(c =>
		'<tr>' +
			'<td>' + escapar_Texto(c.evento_Nombre) + '<div class="small text-muted">' + escapar_Texto(c.lugar_Nombre) + '</div></td>' +
			'<td class="small">' + formato_Fecha(c.evento_Fecha) + '</td>' +
			'<td>' + escapar_Texto(c.tipo_Nombre) + '</td>' +
			'<td>' + c.cantidad + '</td>' +
			'<td class="small">' + (c.metodo_Pago === 'Puntos' ? c.puntos_Usados + ' puntos' : formato_Colones(c.total)) + '</td>' +
			'<td><span class="badge ' + (c.estado === 'Activa' ? 'bg-success' : 'bg-secondary') + '">' + escapar_Texto(c.estado) + '</span></td>' +
			'<td class="text-end"><button class="btn btn-sm btn-outline-primary" onclick="ver_Ticket(\'' + c.id + '\')">Ver ticket</button></td>' +
		'</tr>').join('');
}

function ver_Ticket(id) {
	const compra = mis_Compras.find(c => c.id === id);
	if (compra) mostrar_Ticket(compra);
}

// =========================================================
// NOTIFICACIONES de eventos próximos (una vez por sesión del navegador)
// =========================================================
// días de calendario que faltan (0 = hoy, 1 = mañana)
function dias_Para(marca) {
	const hoy = new Date();
	hoy.setHours(0, 0, 0, 0);
	const dia = marca.toDate();
	dia.setHours(0, 0, 0, 0);
	return Math.round((dia - hoy) / 86400000);
}

function texto_Dias(dias) {
	return dias === 0 ? 'es hoy' : dias === 1 ? 'es mañana' : 'es en ' + dias + ' días';
}

function avisar_Mis_Eventos() {
	if (sessionStorage.getItem('aviso_Mis_Eventos')) return;
	sessionStorage.setItem('aviso_Mis_Eventos', '1');
	mis_Compras
		.filter(c => c.estado === 'Activa' && c.evento_Fecha && dias_Para(c.evento_Fecha) >= 0 && dias_Para(c.evento_Fecha) <= DIAS_AVISO)
		.forEach(function (c) {
			const dias = dias_Para(c.evento_Fecha);
			mostrar_Notificacion('Su evento se acerca',
				c.evento_Nombre + ' ' + texto_Dias(dias) + ' (' + formato_Fecha(c.evento_Fecha) + '). Tenga listo su QR.',
				'warning');
		});
}

function avisar_Eventos_Proximos() {
	if (sessionStorage.getItem('aviso_Eventos_Proximos')) return;
	const cercanos = lista_Eventos.filter(ev => dias_Para(ev.fecha_Evento) <= DIAS_AVISO);
	if (cercanos.length === 0) return;
	sessionStorage.setItem('aviso_Eventos_Proximos', '1');
	mostrar_Notificacion('Eventos próximos',
		cercanos.length === 1
			? cercanos[0].nombre + ' ' + texto_Dias(dias_Para(cercanos[0].fecha_Evento)) + ' (' + formato_Fecha(cercanos[0].fecha_Evento) + '). ¡Todavía hay entradas!'
			: 'Hay ' + cercanos.length + ' eventos en los próximos ' + DIAS_AVISO + ' días.',
		'info');
}

// =========================================================
// 3. CHECK-IN: el ticket pasa de Activa a Usada (también en una transacción)
// =========================================================
form_Check_In.addEventListener('submit', function (e) {
	e.preventDefault();
	hacer_Check_In(txt_Codigo.value);
});

function hacer_Check_In(codigo) {
	codigo = String(codigo || '').trim();
	if (!codigo || codigo.includes('/')) {
		mostrar_Resultado('danger', 'Código no válido.');
		return;
	}
	const ref_Compra = db.collection('compras').doc(codigo);
	let compra;

	db.runTransaction(function (transaccion) {
		return transaccion.get(ref_Compra).then(function (doc) {
			if (!doc.exists) throw new Error('El ticket no existe.');
			compra = doc.data();
			if (compra.estado !== 'Activa') {
				throw new Error('Este ticket ya fue usado (' + formato_Fecha(compra.fecha_Uso) + ').');
			}
			transaccion.update(ref_Compra, {
				estado: 'Usada',
				fecha_Uso: firebase.firestore.FieldValue.serverTimestamp(),
				usado_Por: usuario.uid
			});
			// puntos por asistir
			transaccion.set(db.collection('usuarios').doc(compra.cliente_Uid),
				{ puntos: firebase.firestore.FieldValue.increment(PUNTOS_CHECK_IN) }, { merge: true });
		});
	})
		.then(function () {
			txt_Codigo.value = '';
			mostrar_Resultado('success', '✔ Entrada válida: ' + compra.cantidad + ' × ' + compra.tipo_Nombre +
				' para ' + compra.evento_Nombre + ' (' + compra.cliente_Nombre + '). El cliente ganó ' + PUNTOS_CHECK_IN + ' puntos.');
		})
		.catch(function (error) {
			mostrar_Resultado('danger', '✖ ' + error.message);
		});
}

function mostrar_Resultado(tipo, mensaje) {
	resultado_Check_In.innerHTML = '<div class="alert alert-' + tipo + ' mb-0">' + escapar_Texto(mensaje) + '</div>';
}

// lector con la cámara (librería html5-qrcode)
btn_Camara.addEventListener('click', function () {
	if (typeof Html5QrcodeScanner !== 'function') {
		alert('No se pudo cargar el lector de QR. Escriba el código a mano.');
		return;
	}
	if (lector_QR) {
		lector_QR.clear();
		lector_QR = null;
		btn_Camara.textContent = 'Usar la cámara';
		return;
	}
	btn_Camara.textContent = 'Cerrar la cámara';
	lector_QR = new Html5QrcodeScanner('lector_QR', { fps: 10, qrbox: 220 }, false);
	lector_QR.render(function (texto) {
		lector_QR.clear();
		lector_QR = null;
		btn_Camara.textContent = 'Usar la cámara';
		hacer_Check_In(texto);
	});
});
