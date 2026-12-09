// =========================================================
// Tickets Sadi - Check-in (lógica de Diana, en su propia página)
// El organizador escanea el QR (o escribe el código) y, en una transacción,
// el ticket pasa de "Activa" a "Usada" y el cliente gana puntos por asistir.
// Las reglas solo lo permiten al Organizador del evento o a un Administrador.
// =========================================================
var db = firebase.apps[0].firestore();

const PUNTOS_CHECK_IN = 10;   // puntos extra por asistir al evento

const form_Check_In = document.querySelector('#form_Check_In');
const txt_Codigo = document.querySelector('#txt_Codigo');
const btn_Camara = document.querySelector('#btn_Camara');
const resultado_Check_In = document.querySelector('#resultado_Check_In');
const historial_Check_In = document.querySelector('#historial_Check_In');

var usuario = null;
var lector_QR = null;

esperar_Usuario().then(function (u) { usuario = u; });

form_Check_In.addEventListener('submit', function (e) {
	e.preventDefault();
	hacer_Check_In(txt_Codigo.value);
});

function hacer_Check_In(codigo) {
	codigo = String(codigo || '').trim();
	if (!codigo || codigo.includes('/')) {
		mostrar_Resultado(false, 'Código no válido.');
		return;
	}
	if (!usuario) {
		mostrar_Resultado(false, 'Espere un momento: cargando su sesión.');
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
	}).then(function () {
		txt_Codigo.value = '';
		mostrar_Resultado(true, compra.cantidad + ' × ' + compra.tipo_Nombre, compra);
	}).catch(function (error) {
		const mensaje = error.code === 'permission-denied'
			? 'No tiene permiso para validar tickets de este evento.'
			: error.message;
		mostrar_Resultado(false, mensaje);
	});
}

function mostrar_Resultado(valido, mensaje, compra) {
	resultado_Check_In.className = 'resultado_Check_In ' + (valido ? 'valido' : 'invalido');
	resultado_Check_In.innerHTML =
		'<div class="icono_Resultado">' + (valido ? '<i class="bi bi-check-circle"></i>' : '<i class="bi bi-x-circle"></i>') + '</div>' +
		'<div class="titulo_Resultado">' + (valido ? 'Entrada válida' : 'Entrada no válida') + '</div>' +
		(compra
			? '<div class="mt-2">' + escapar_Texto(compra.evento_Nombre) + '</div>' +
			  '<div class="fw-bold">' + escapar_Texto(mensaje) + '</div>' +
			  '<div>' + escapar_Texto(compra.cliente_Nombre) + ' · +' + PUNTOS_CHECK_IN + ' puntos</div>'
			: '<div class="mt-2">' + escapar_Texto(mensaje) + '</div>');

	if (valido) {
		historial_Check_In.insertAdjacentHTML('afterbegin',
			'<li><i class="bi bi-check2"></i> ' + new Date().toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' }) + ' · ' +
			escapar_Texto(compra.cliente_Nombre) + ' · ' + escapar_Texto(compra.evento_Nombre) + ' (' + escapar_Texto(mensaje) + ')</li>');
	}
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
		btn_Camara.innerHTML = '<i class="bi bi-camera"></i> Escanear QR con la cámara';
		return;
	}
	btn_Camara.textContent = 'Cerrar la cámara';
	// cuadro de lectura grande (80 % del video), solo QR, y el detector nativo del navegador si existe;
	// si la cámara no enfoca bien, también se puede subir una foto del QR
	const tipos = typeof Html5QrcodeScanType !== 'undefined'
		? [Html5QrcodeScanType.SCAN_TYPE_CAMERA, Html5QrcodeScanType.SCAN_TYPE_FILE] : undefined;
	lector_QR = new Html5QrcodeScanner('lector_QR', {
		fps: 15,
		qrbox: function (ancho, alto) {
			const lado = Math.floor(Math.min(ancho, alto) * 0.8);
			return { width: lado, height: lado };
		},
		rememberLastUsedCamera: true,
		supportedScanTypes: tipos,
		formatsToSupport: typeof Html5QrcodeSupportedFormats !== 'undefined' ? [Html5QrcodeSupportedFormats.QR_CODE] : undefined,
		experimentalFeatures: { useBarCodeDetectorIfSupported: true }
	}, false);
	lector_QR.render(function (texto) {
		lector_QR.clear();
		lector_QR = null;
		btn_Camara.innerHTML = '<i class="bi bi-camera"></i> Escanear QR con la cámara';
		hacer_Check_In(texto);
	});
});
