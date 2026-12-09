// =========================================================
// Tickets Sadi - Página del evento y compra (Saray)
// 1. Zona (mapa)  2. Pago (wallet o puntos)  3. Ticket con QR
// La compra usa el mismo formato y transacción que el proceso principal de Diana,
// así aparece en "Mis entradas" y funciona con el check-in.
// =========================================================
var db = firebase.apps[0].firestore();

const PUNTOS_POR_MIL = 1;   // igual que en la compra de Diana: 1 punto por cada ₡1 000
const MAXIMO_ENTRADAS = 6;

const evento_Id = new URLSearchParams(location.search).get('id');

var usuario = null;          // { uid, nombre }
var evento = null;
var tipos = [];              // tipos de entrada del evento
var zona_Elegida = null;     // tipo de entrada elegido
var cantidad = 1;
var puntos_Usuario = 0;
var tarjetas = [];           // wallet del usuario
var tarjeta_Elegida = null;  // id de la tarjeta guardada, o null si es nueva

const zonas_Mapa = document.querySelectorAll('.zona');

if (!evento_Id) document.location.href = 'cartelera.html';

esperar_Usuario().then(function (u) {
	usuario = u;
	cargar_Evento();
	// Administrador y Organizador solo ven la página: la compra no se habilita
	if (u.rol === 'Administrador' || u.rol === 'Organizador') {
		document.querySelector('.pasos_Compra').classList.add('d-none');
		const boton = document.querySelector('#btn_Ir_Pago');
		boton.classList.add('d-none');
		boton.insertAdjacentHTML('afterend', '<div class="aviso_Solo_Vista"><i class="bi bi-shield-lock"></i> Vista de administración: las cuentas de ' + u.rol + ' no compran entradas.</div>');
		return;
	}
	escuchar_Wallet();
	document.querySelector('#chip_Mis_Puntos').classList.remove('d-none');
	db.collection('usuarios').doc(u.uid).onSnapshot(function (doc) {
		puntos_Usuario = doc.exists ? (doc.data().puntos || 0) : 0;
		document.querySelector('#lbl_Mis_Puntos').textContent = puntos_Usuario.toLocaleString('es-CR');
		actualizar_Resumen();
	});
});

// =========================================================
// EVENTO Y TIPOS DE ENTRADA
// =========================================================
function cargar_Evento() {
	db.collection('eventos').doc(evento_Id).onSnapshot(function (doc) {
		if (!doc.exists) {
			alert('El evento no existe.');
			document.location.href = 'cartelera.html';
			return;
		}
		evento = Object.assign({ id: doc.id }, doc.data());
		document.title = evento.nombre + ' | Tickets Sadi';
		const imagen = evento.imagen_Url || 'img/fondo_Publico.jpg';
		document.querySelector('#portada_Fondo').style.backgroundImage = 'url("' + imagen + '")';
		document.querySelector('#portada_Poster').style.backgroundImage = 'url("' + imagen + '")';
		// deportes: estadio con cancha; los demás: escenario
		const deporte = evento.categoria === 'Deporte';
		document.querySelector('.mapa_Concierto').classList.toggle('d-none', deporte);
		document.querySelector('.mapa_Estadio').classList.toggle('d-none', !deporte);
		document.querySelector('#lbl_Categoria').textContent = evento.categoria + (evento.estado !== 'Próximo' ? ' · ' + evento.estado : '');
		document.querySelector('#lbl_Nombre').textContent = evento.nombre;
		document.querySelector('#lbl_Subtitulo').textContent = evento.subtitulo || '';
		document.querySelector('#lbl_Detalle').innerHTML =
			'<i class="bi bi-calendar3"></i> ' + formato_Fecha(evento.fecha_Evento) + '<br><i class="bi bi-geo-alt"></i> ' + escapar_Texto(evento.lugar_Nombre) +
			(evento.descripcion ? '<br><span class="small">' + escapar_Texto(evento.descripcion) + '</span>' : '') +
			(evento.estado === 'Cancelado' && evento.motivo_Cancelacion ? '<br><span class="aviso_Cancelado"><i class="bi bi-x-octagon"></i> Evento cancelado · ' + escapar_Texto(evento.motivo_Cancelacion) + '. ' + escapar_Texto(evento.detalle_Cancelacion || '') + ' ' + (evento.solucion_Cancelacion === 'Reembolso' ? 'Se reembolsará el dinero.' : 'Se anunciará una nueva fecha.') + '</span>' : '') +
			(cambio_De_Fecha(evento) ? '<br><span class="aviso_Cambio"><i class="bi bi-clock-history"></i> ' + cambio_De_Fecha(evento).texto + ': antes era el ' + escapar_Texto(cambio_De_Fecha(evento).antes) + '</span>' : '');
		pintar_Mapa();
	});

	// cupos en tiempo real: si otra persona compra, el mapa se actualiza
	db.collection('tipos_entrada').where('evento_Id', '==', evento_Id).onSnapshot(function (consulta) {
		tipos = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		if (zona_Elegida) zona_Elegida = tipos.find(t => t.id === zona_Elegida.id) || null;
		pintar_Mapa();
		mostrar_Zona();
	});
}

// se puede comprar si el evento está Próximo y la fecha no ha pasado
function venta_Abierta() {
	return evento && evento.estado === 'Próximo' && aprobacion_De(evento) === 'Aprobado' && evento.publicado !== false && evento.fecha_Evento && evento.fecha_Evento.toDate() > new Date();
}

// =========================================================
// PASO 1: MAPA DE ZONAS
// =========================================================
function tipo_De_Zona(nombre_Zona) {
	return tipos.find(t => t.nombre === nombre_Zona);
}

function pintar_Mapa() {
	zonas_Mapa.forEach(function (g) {
		const tipo = tipo_De_Zona(g.dataset.zona);
		const disponible = venta_Abierta() && tipo && tipo.cupos > 0;
		g.classList.toggle('disponible', !!disponible);
		g.classList.toggle('no_Disponible', !disponible);
		g.classList.toggle('elegida', !!(zona_Elegida && tipo && zona_Elegida.id === tipo.id));
		g.setAttribute('aria-label', g.dataset.zona + (tipo ? ': ' + formato_Colones(tipo.precio) + (tipo.cupos > 0 ? '' : ', agotada') : ': no disponible'));
	});
}

zonas_Mapa.forEach(function (g) {
	const elegir = function () {
		const tipo = tipo_De_Zona(g.dataset.zona);
		if (!g.classList.contains('disponible')) return;
		zona_Elegida = tipo;
		cantidad = 1;
		pintar_Mapa();
		mostrar_Zona();
	};
	g.addEventListener('click', elegir);
	g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(); } });
});

function mostrar_Zona() {
	const detalle = document.querySelector('#detalle_Zona');
	const bloque = document.querySelector('#bloque_Cantidad');
	const boton = document.querySelector('#btn_Ir_Pago');

	if (evento && !venta_Abierta()) {
		detalle.innerHTML = 'La venta de este evento está cerrada (' + escapar_Texto(evento.estado) + ').';
		bloque.classList.add('d-none');
		boton.disabled = true;
		return;
	}
	if (!zona_Elegida) {
		detalle.textContent = tipos.length ? 'Elige una zona en el mapa.' : 'Este evento todavía no tiene entradas a la venta.';
		bloque.classList.add('d-none');
		boton.disabled = true;
		return;
	}

	cantidad = Math.min(cantidad, MAXIMO_ENTRADAS, zona_Elegida.cupos);
	detalle.innerHTML =
		'<div class="zona_Elegida_Nombre">' + escapar_Texto(zona_Elegida.nombre) + '</div>' +
		'<div>' + formato_Colones(zona_Elegida.precio) + ' por entrada</div>' +
		'<div class="small">Quedan ' + zona_Elegida.cupos.toLocaleString('es-CR') + ' entradas</div>' +
		(beneficios_De(zona_Elegida.beneficios).length ? '<div class="titulo_Beneficios">Incluye</div>' + html_Beneficios(zona_Elegida.beneficios) : '');
	document.querySelector('#lbl_Cantidad').textContent = cantidad;
	document.querySelector('#lbl_Total').textContent = formato_Colones(zona_Elegida.precio * cantidad);
	document.querySelector('#lbl_Puntos_Zona').textContent =
		'Ganas ' + puntos_Ganados(zona_Elegida.precio * cantidad) + ' puntos · o canjea con ' + (puntos_Canje(zona_Elegida.precio) * cantidad).toLocaleString('es-CR') + ' puntos';
	bloque.classList.remove('d-none');
	boton.disabled = cantidad < 1;
}

document.querySelector('#btn_Menos').addEventListener('click', function () {
	if (cantidad > 1) { cantidad--; mostrar_Zona(); }
});
document.querySelector('#btn_Mas').addEventListener('click', function () {
	if (zona_Elegida && cantidad < Math.min(MAXIMO_ENTRADAS, zona_Elegida.cupos)) { cantidad++; mostrar_Zona(); }
});

function puntos_Ganados(total) {
	return Math.floor(total / 1000) * PUNTOS_POR_MIL;
}

function ir_Al_Paso(numero) {
	[1, 2, 3].forEach(function (n) {
		document.querySelector('#seccion_Paso_' + n).classList.toggle('d-none', n !== numero);
		document.querySelector('#paso_' + n).classList.toggle('activo', n === numero);
		document.querySelector('#paso_' + n).classList.toggle('hecho', n < numero);
	});
	window.scrollTo({ top: document.querySelector('.pasos_Compra').offsetTop - 80, behavior: 'smooth' });
}

document.querySelector('#btn_Ir_Pago').addEventListener('click', function () {
	ir_Al_Paso(2);
	actualizar_Resumen();
});
document.querySelector('#btn_Volver_Zona').addEventListener('click', function () { ir_Al_Paso(1); });

// =========================================================
// PASO 2: PAGO (wallet o puntos)
// =========================================================
// =========================================================
// DESCUENTO CON PUNTOS (Saray): cada 40 puntos = 5 % de descuento, hasta 25 % (200 puntos)
// =========================================================
const PUNTOS_POR_TRAMO = 40;
const PORCENTAJE_POR_TRAMO = 5;
const MAXIMO_TRAMOS = 5;
var puntos_Descuento = 0;

function calcular_Descuento(subtotal, puntos) {
	const porcentaje = (puntos / PUNTOS_POR_TRAMO) * PORCENTAJE_POR_TRAMO;
	const rebajo = Math.round(subtotal * porcentaje / 100);
	return { porcentaje: porcentaje, rebajo: rebajo, total: subtotal - rebajo };
}

function pintar_Descuento() {
	const caja = document.querySelector('#opciones_Descuento');
	if (!caja) return;
	if (puntos_Descuento > puntos_Usuario) puntos_Descuento = 0;
	let html = '';
	for (let tramo = 0; tramo <= MAXIMO_TRAMOS; tramo++) {
		const puntos = tramo * PUNTOS_POR_TRAMO;
		const alcanza = puntos <= puntos_Usuario;
		html += '<button type="button" class="opcion_Descuento' + (puntos === puntos_Descuento ? ' elegida' : '') + '"' +
			(alcanza ? '' : ' disabled title="No te alcanzan los puntos"') + ' onclick="elegir_Descuento(' + puntos + ')">' +
			(puntos ? puntos + ' pts<small>−' + (tramo * PORCENTAJE_POR_TRAMO) + ' %</small>' : 'Sin<small>descuento</small>') + '</button>';
	}
	caja.innerHTML = html;
	document.querySelector('#lbl_Descuento').textContent = 'Tienes ' + puntos_Usuario.toLocaleString('es-CR') + ' puntos. Cada 40 puntos = 5 % menos (máximo 25 %).';
}

function elegir_Descuento(puntos) {
	puntos_Descuento = puntos;
	actualizar_Resumen();
}

function metodo_Elegido() {
	return document.querySelector('input[name="metodo"]:checked').value;
}

document.querySelectorAll('input[name="metodo"]').forEach(function (r) {
	r.addEventListener('change', function () {
		document.querySelector('#bloque_Tarjeta').classList.toggle('d-none', metodo_Elegido() !== 'Tarjeta');
		document.querySelector('#bloque_Puntos').classList.toggle('d-none', metodo_Elegido() !== 'Puntos');
		actualizar_Resumen();
	});
});

// tarjetas guardadas del usuario (usuarios/{uid}/metodos_Pago)
function escuchar_Wallet() {
	db.collection('usuarios').doc(usuario.uid).collection('metodos_Pago').onSnapshot(function (consulta) {
		tarjetas = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		if (!tarjetas.some(t => t.id === tarjeta_Elegida)) tarjeta_Elegida = tarjetas.length ? tarjetas[0].id : null;
		dibujar_Wallet();
	});
}

function dibujar_Wallet() {
	const lista = document.querySelector('#lista_Tarjetas');
	const formulario = document.querySelector('#form_Tarjeta');
	if (tarjetas.length === 0) {
		lista.innerHTML = '<p class="texto_Suave small mb-1">Todavía no tiene tarjetas guardadas. Agregue una:</p>';
		formulario.classList.remove('d-none');
		tarjeta_Elegida = null;
		return;
	}
	lista.innerHTML = tarjetas.map(t =>
		'<label class="tarjeta_Wallet' + (t.id === tarjeta_Elegida ? ' elegida' : '') + '">' +
			'<input type="radio" name="tarjeta" value="' + t.id + '"' + (t.id === tarjeta_Elegida ? ' checked' : '') + '>' +
			'<span class="wallet_Marca">' + escapar_Texto(t.marca) + '</span>' +
			'<span class="wallet_Alias">' + escapar_Texto(t.alias) + '</span>' +
			'<span class="wallet_Numero">•••• ' + escapar_Texto(t.ultimos4) + '</span>' +
			'<span class="wallet_Vence">' + escapar_Texto(t.vencimiento) + '</span>' +
			'<button type="button" class="wallet_Quitar" title="Quitar de mi wallet" onclick="quitar_Tarjeta(event, \'' + t.id + '\')">✕</button>' +
		'</label>').join('');
	lista.querySelectorAll('input[name="tarjeta"]').forEach(function (r) {
		r.addEventListener('change', function () {
			tarjeta_Elegida = r.value;
			formulario.classList.add('d-none');
			dibujar_Wallet();
		});
	});
}

document.querySelector('#btn_Nueva_Tarjeta').addEventListener('click', function () {
	tarjeta_Elegida = null;
	document.querySelector('#form_Tarjeta').classList.remove('d-none');
	dibujar_Wallet();
	document.querySelector('#txt_Alias').focus();
});

function quitar_Tarjeta(e, id) {
	e.preventDefault();
	e.stopPropagation();
	if (!confirm('¿Quitar esta tarjeta de su wallet?')) return;
	db.collection('usuarios').doc(usuario.uid).collection('metodos_Pago').doc(id).delete()
		.catch(function (error) { alert('No se pudo quitar: ' + error.message); });
}

// número con espacios cada 4 dígitos mientras se escribe
document.querySelector('#txt_Numero').addEventListener('input', function (e) {
	const digitos = e.target.value.replace(/\D/g, '').slice(0, 16);
	e.target.value = digitos.replace(/(.{4})/g, '$1 ').trim();
});

function marca_Tarjeta(numero) {
	if (/^4/.test(numero)) return 'Visa';
	if (/^5[1-5]/.test(numero)) return 'Mastercard';
	if (/^3[47]/.test(numero)) return 'Amex';
	return 'Tarjeta';
}

// vencimiento: solo números y la barra se pone sola (MM/AA)
document.querySelector('#txt_Vence').addEventListener('input', function (e) {
	let digitos = e.target.value.replace(/\D/g, '');
	if (digitos.length === 1 && Number(digitos) > 1) digitos = '0' + digitos;   // 5 -> 05
	digitos = digitos.slice(0, 4);
	const borrando = e.inputType && e.inputType.indexOf('delete') === 0;
	e.target.value = digitos.length > 2 || (digitos.length === 2 && !borrando)
		? digitos.slice(0, 2) + '/' + digitos.slice(2)
		: digitos;
});

// el error se muestra en el mismo campo (en rojo) y se quita al corregirlo
function marcar_Campo(id, mensaje) {
	document.querySelector('#txt_' + id).classList.toggle('is-invalid', !!mensaje);
	document.querySelector('#err_' + id).textContent = mensaje || '';
	return !mensaje;
}
['Numero', 'Vence', 'Cvv'].forEach(function (id) {
	document.querySelector('#txt_' + id).addEventListener('input', function () { marcar_Campo(id, ''); });
});

// valida la tarjeta nueva (pago simulado) y devuelve sus datos seguros, o null si hay errores
function leer_Tarjeta_Nueva() {
	const numero = document.querySelector('#txt_Numero').value.replace(/\s/g, '');
	const vence = document.querySelector('#txt_Vence').value.trim();
	const cvv = document.querySelector('#txt_Cvv').value.trim();
	const partes = vence.match(/^(\d{2})\/(\d{2})$/);
	let error_Vence = '';
	if (!partes || Number(partes[1]) < 1 || Number(partes[1]) > 12) error_Vence = 'Fecha de vencimiento no válida.';
	else if (new Date(2000 + Number(partes[2]), Number(partes[1]), 0, 23, 59) < new Date()) error_Vence = 'La tarjeta está vencida.';
	const correcto = [
		marcar_Campo('Numero', /^\d{16}$/.test(numero) ? '' : 'Número de tarjeta no válido (16 dígitos).'),
		marcar_Campo('Vence', error_Vence),
		marcar_Campo('Cvv', /^\d{3,4}$/.test(cvv) ? '' : 'CVV no válido.')
	].every(Boolean);
	if (!correcto) return null;
	return {
		alias: document.querySelector('#txt_Alias').value.trim() || marca_Tarjeta(numero),
		marca: marca_Tarjeta(numero),
		ultimos4: numero.slice(-4),
		vencimiento: vence
	};
}

function actualizar_Resumen() {
	const resumen = document.querySelector('#resumen_Pago');
	if (!zona_Elegida || !evento) { resumen.textContent = ''; return; }
	const subtotal = zona_Elegida.precio * cantidad;
	const descuento = calcular_Descuento(subtotal, metodo_Elegido() === 'Tarjeta' ? puntos_Descuento : 0);
	const total = descuento.total;
	const puntos_Necesarios = puntos_Canje(zona_Elegida.precio) * cantidad;
	pintar_Descuento();
	resumen.innerHTML =
		'<div class="text-white fw-semibold">' + escapar_Texto(evento.nombre) + '</div>' +
		'<div>' + cantidad + ' × ' + escapar_Texto(zona_Elegida.nombre) + '</div>' +
		(metodo_Elegido() === 'Puntos'
			? '<div class="total_Compra">Canje: <strong>' + puntos_Necesarios.toLocaleString('es-CR') + ' puntos</strong></div>'
			: (descuento.rebajo
				? '<div class="small">Subtotal: ' + formato_Colones(subtotal) + '</div><div class="small text-success">Descuento ' + descuento.porcentaje + ' % (' + puntos_Descuento + ' puntos): −' + formato_Colones(descuento.rebajo) + '</div>'
				: '') +
			  '<div class="total_Compra">Total: <strong>' + formato_Colones(total) + '</strong></div><div class="small">Ganas ' + puntos_Ganados(total) + ' puntos</div>');

	document.querySelector('#bloque_Puntos').innerHTML =
		'Tienes <strong class="text-white">' + puntos_Usuario.toLocaleString('es-CR') + ' puntos</strong>. Este canje necesita ' +
		puntos_Necesarios.toLocaleString('es-CR') + '.' +
		(puntos_Usuario < puntos_Necesarios ? ' <span class="text-warning">No te alcanzan los puntos.</span>' : ' <i class="bi bi-check2"></i>');
}

document.querySelector('#btn_Pagar').addEventListener('click', function () {
	if (!zona_Elegida || !venta_Abierta()) { alert('Elija una zona disponible.'); return; }
	const metodo = metodo_Elegido();
	let tarjeta_Nueva = null;

	if (metodo === 'Tarjeta' && !tarjeta_Elegida) {
		tarjeta_Nueva = leer_Tarjeta_Nueva();
		if (!tarjeta_Nueva) return;   // los campos con error quedan en rojo
	}

	const boton = this;
	boton.disabled = true;
	const guardar = tarjeta_Nueva && document.querySelector('#chk_Guardar').checked
		? db.collection('usuarios').doc(usuario.uid).collection('metodos_Pago').add(
			Object.assign({}, tarjeta_Nueva, { fecha_Creacion: firebase.firestore.FieldValue.serverTimestamp() }))
		: Promise.resolve();

	guardar
		.then(function () { return registrar_Compra(metodo); })
		.then(function (compra) {
			document.querySelector('#form_Tarjeta').reset();
			puntos_Descuento = 0;
			mostrar_Ticket(compra);
			ir_Al_Paso(3);
			mostrar_Notificacion('¡Compra realizada!', compra.cantidad + ' entrada(s) para ' + compra.evento_Nombre + '. ' +
				(metodo === 'Puntos' ? 'Canjeaste ' + compra.puntos_Usados + ' puntos.' : 'Ganaste ' + compra.puntos_Ganados + ' puntos.'), 'success');
			// Saray: el logro de primera compra se gana aquí, cuando la compra ya quedó registrada
			return db.collection('usuarios').doc(usuario.uid).collection('logros').doc('primera_Compra').get().then(function (doc) {
				if (doc.exists) return;
				return ganar_Logro(usuario.uid, 'primera_Compra', 50, '¡Primera compra!',
					'Compraste tu primera entrada en Tickets Sadi. Canjea este logro para sumar 50 puntos.', 'bi-bag-check');
			}).catch(function () { /* el logro no detiene la compra */ });
		})
		.catch(function (error) { alert('No se pudo completar la compra: ' + error.message); })
		.finally(function () { boton.disabled = false; });
});

// TRANSACCIÓN (la misma que hizo Diana para el proceso principal):
// registra la compra, descuenta cupos y suma o descuenta puntos de una sola vez
function registrar_Compra(metodo) {
	const ref_Tipo = db.collection('tipos_entrada').doc(zona_Elegida.id);
	const ref_Usuario = db.collection('usuarios').doc(usuario.uid);
	const ref_Compra = db.collection('compras').doc();
	let compra;

	return db.runTransaction(function (transaccion) {
		return Promise.all([transaccion.get(ref_Tipo), transaccion.get(ref_Usuario)]).then(function (docs) {
			if (!docs[0].exists) throw new Error('El tipo de entrada ya no existe.');
			const tipo = docs[0].data();
			const puntos_Actuales = docs[1].exists ? (docs[1].data().puntos || 0) : 0;
			if (tipo.cupos < cantidad) {
				throw new Error(tipo.cupos > 0 ? 'Solo quedan ' + tipo.cupos + ' entradas en esta zona.' : 'Esta zona está agotada.');
			}

			let total = 0, usados = 0, ganados = 0, datos_Descuento = {};
			if (metodo === 'Puntos') {
				usados = puntos_Canje(tipo.precio) * cantidad;   // regla de Tickets Sadi (precio ÷ 175)
				if (puntos_Actuales < usados) throw new Error('Necesitas ' + usados + ' puntos y tienes ' + puntos_Actuales + '.');
			} else {
				// con descuento: los puntos se descuentan y se cobra el total rebajado
				if (puntos_Descuento > puntos_Actuales) throw new Error('No te alcanzan los puntos para ese descuento.');
				const descuento = calcular_Descuento(tipo.precio * cantidad, puntos_Descuento);
				total = descuento.total;
				usados = puntos_Descuento;
				ganados = puntos_Ganados(total);
				datos_Descuento = { subtotal: tipo.precio * cantidad, descuento_Porcentaje: descuento.porcentaje, descuento_Monto: descuento.rebajo };
			}

			compra = {
				cliente_Uid: usuario.uid,
				cliente_Nombre: usuario.nombre,
				evento_Id: evento.id,
				evento_Nombre: evento.nombre,
				evento_Fecha: evento.fecha_Evento,
				lugar_Nombre: evento.lugar_Nombre,
				tipo_Id: zona_Elegida.id,
				tipo_Nombre: tipo.nombre,
				beneficios: tipo.beneficios || [],   // quedan en la compra (ticket y correo)
				cantidad: cantidad,
				precio_Unitario: tipo.precio,
				total: total,
				metodo_Pago: metodo,
				puntos_Usados: usados,
				puntos_Ganados: ganados,
				subtotal: datos_Descuento.subtotal || total,
				descuento_Porcentaje: datos_Descuento.descuento_Porcentaje || 0,
				descuento_Monto: datos_Descuento.descuento_Monto || 0,
				estado: 'Activa',
				fecha_Compra: firebase.firestore.FieldValue.serverTimestamp()
			};

			transaccion.update(ref_Tipo, { cupos: tipo.cupos - cantidad });
			// el evento entra a la colección pública del perfil (sin datos de pago)
			transaccion.set(ref_Usuario, {
				puntos: puntos_Actuales - usados + ganados,
				coleccion_Eventos: firebase.firestore.FieldValue.arrayUnion(evento.id)
			}, { merge: true });
			transaccion.set(ref_Compra, compra);
		});
	}).then(function () {
		return Object.assign({ id: ref_Compra.id }, compra);
	});
}

// =========================================================
// PASO 3: TICKET CON QR (el QR contiene el código de la compra)
// =========================================================
function mostrar_Ticket(compra) {
	// ticket de papel (html_Ticket_Papel está en utilidades.js); el PDF se descarga en Mis entradas
	document.querySelector('#ticket_Compra').innerHTML = html_Ticket_Papel(compra, 'Activa', false);
	dibujar_QR_Ticket(compra.id, 160);
}
