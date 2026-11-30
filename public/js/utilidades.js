// =========================================================
// Tickets Sadi - funciones de apoyo compartidas
// =========================================================

// evita que el texto escrito por los usuarios se interprete como HTML
function escapar_Texto(texto) {
	const div = document.createElement('div');
	div.textContent = texto == null ? '' : String(texto);
	return div.innerHTML;
}

// convierte un Timestamp de Firestore en texto legible
function formato_Fecha(marca_Tiempo) {
	if (!marca_Tiempo) return '-';
	const fecha = marca_Tiempo.toDate ? marca_Tiempo.toDate() : new Date(marca_Tiempo);
	return fecha.toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' });
}

// convierte un Timestamp al formato que usa el campo datetime-local
function fecha_A_Input(marca_Tiempo) {
	if (!marca_Tiempo) return '';
	const fecha = marca_Tiempo.toDate ? marca_Tiempo.toDate() : new Date(marca_Tiempo);
	const dos = (n) => String(n).padStart(2, '0');
	return fecha.getFullYear() + '-' + dos(fecha.getMonth() + 1) + '-' + dos(fecha.getDate()) +
		   'T' + dos(fecha.getHours()) + ':' + dos(fecha.getMinutes());
}

// convierte un número en colones. para_PDF usa "CRC" porque las fuentes de jsPDF no traen el símbolo ₡
function formato_Colones(monto, para_PDF) {
	const texto = Number(monto || 0).toLocaleString('es-CR', { maximumFractionDigits: 0 });
	return (para_PDF ? 'CRC ' : '₡') + texto;
}

// =========================================================
// Usuario actual (módulo de Usuarios, Saray)
// Espera a que sesion.js valide la sesión y devuelve el perfil de Firestore.
// Si no hay sesión, sesion.js manda al inicio de sesión y la promesa no se resuelve.
// Se conserva el formato { uid, nombre, es_Prueba } que usa la compra de Diana.
// =========================================================
function esperar_Usuario() {
	return new Promise(function (resolve) {
		function entregar(perfil) {
			resolve({ uid: perfil.uid, nombre: perfil.nombre, rol: perfil.rol, es_Prueba: false });
		}
		if (typeof perfil_Actual !== 'undefined' && perfil_Actual) {
			entregar(perfil_Actual);
			return;
		}
		document.addEventListener('sesion_Lista', function al_Validar(e) {
			if (!e.detail) return;
			document.removeEventListener('sesion_Lista', al_Validar);
			entregar(e.detail);
		});
	});
}

// uid de quien tiene la sesión iniciada, o '' si no hay sesión (para creador_Uid)
function uid_Sesion() {
	if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function' && firebase.auth().currentUser) {
		return firebase.auth().currentUser.uid;
	}
	return '';
}

// =========================================================
// Notificaciones dentro de la página (toasts de Bootstrap)
// tipo: 'success', 'info', 'warning' o 'danger'
// =========================================================
function mostrar_Notificacion(titulo, mensaje, tipo) {
	let contenedor = document.querySelector('#contenedor_Notificaciones');
	if (!contenedor) {
		contenedor = document.createElement('div');
		contenedor.id = 'contenedor_Notificaciones';
		contenedor.className = 'toast-container position-fixed bottom-0 end-0 p-3';
		document.body.appendChild(contenedor);
	}

	const aviso = document.createElement('div');
	aviso.className = 'toast border-0 border-start border-4 border-' + (tipo || 'info');
	aviso.setAttribute('role', 'status');
	aviso.innerHTML =
		'<div class="toast-header">' +
			'<strong class="me-auto">' + escapar_Texto(titulo) + '</strong>' +
			'<button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Cerrar"></button>' +
		'</div>' +
		'<div class="toast-body">' + escapar_Texto(mensaje) + '</div>';
	contenedor.appendChild(aviso);

	aviso.addEventListener('hidden.bs.toast', function () { aviso.remove(); });
	new bootstrap.Toast(aviso, { delay: 7000 }).show();
}

// =========================================================
// Reportes PDF con jsPDF + autotable (la página debe cargar ambas librerías)
// =========================================================
function exportar_PDF(titulo, encabezados, filas, nombre_Archivo, detalle) {
	if (!window.jspdf) {
		alert('No se pudo cargar la librería de PDF. Revise su conexión a internet.');
		return;
	}
	// jsPDF no reconoce algunos espacios especiales que usa toLocaleString
	const limpiar = (valor) => String(valor == null ? '' : valor).replace(/[  ]/g, ' ');

	const documento = new window.jspdf.jsPDF({ orientation: encabezados.length > 5 ? 'landscape' : 'portrait' });
	documento.setFontSize(16);
	documento.setTextColor(91, 42, 134);
	documento.text('Tickets Sadi - ' + titulo, 14, 16);
	documento.setFontSize(9);
	documento.setTextColor(100);
	documento.text(limpiar((detalle ? detalle + '   ·   ' : '') + 'Generado: ' + new Date().toLocaleString('es-CR')), 14, 23);

	documento.autoTable({
		head: [encabezados.map(limpiar)],
		body: filas.map(fila => fila.map(limpiar)),
		startY: 28,
		styles: { fontSize: 9 },
		headStyles: { fillColor: [91, 42, 134] }
	});

	if (filas.length === 0) {
		documento.text('No hay datos para mostrar.', 14, documento.lastAutoTable.finalY + 8);
	}
	// se abre en una pestaña nueva para que se vea; si el navegador bloquea la pestaña, se descarga
	const ventana = window.open(documento.output('bloburl'), '_blank');
	if (!ventana) documento.save(nombre_Archivo);
	mostrar_Notificacion('Reporte PDF generado',
		ventana ? 'Se abrió en una pestaña nueva. Desde ahí lo puede descargar o imprimir.' : 'Se descargó como ' + nombre_Archivo + '.',
		'success');
}
