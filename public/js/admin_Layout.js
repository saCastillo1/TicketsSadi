// =========================================================
// Tickets Sadi - Menú lateral y encabezado del área administrativa (Saray)
// Se usa en las páginas con <body class="area_Admin" data-admin="...">.
// El valor de data-admin marca la opción activa del menú.
// =========================================================

const opciones_Admin = [
	{ id: 'catalogo', texto: 'Catálogo', icono: 'bi-calendar2-event', url: 'admin_Catalogo.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'ventas', texto: 'Ventas', icono: 'bi-cash-coin', url: 'admin_Ventas.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'solicitudes', texto: 'Solicitudes', icono: 'bi-inbox', url: 'admin_Solicitudes.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'mural', texto: 'Mural', icono: 'bi-images', url: 'admin_Mural.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'checkin', texto: 'Check-in', icono: 'bi-qr-code-scan', url: 'checkin.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'notificaciones', texto: 'Notificaciones', icono: 'bi-bell', url: 'notificaciones.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'reportes', texto: 'Reportes', icono: 'bi-file-earmark-bar-graph', url: 'modulo_Reportes.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'usuarios', texto: 'Usuarios', icono: 'bi-people', url: 'admin_Usuarios.html', roles: ['Administrador'] }
];

function dibujar_Admin(perfil) {
	const activa = document.body.dataset.admin || '';
	const rol = perfil ? perfil.rol : '';

	const opciones = opciones_Admin
		.filter(o => o.roles.indexOf(rol) !== -1)
		.map(o =>
			'<a class="admin_Opcion' + (o.id === activa ? ' activa' : '') + '" href="' + o.url + '">' +
				'<i class="bi ' + o.icono + '"></i>' + (o.id === 'mural' ? (rol === 'Organizador' ? 'Mis murales' : 'Murales activos') : o.texto) +
				(o.id === 'solicitudes' ? '<span class="admin_Contador d-none" id="contador_Solicitudes"></span>' : '') +
				(o.id === 'notificaciones' ? '<span class="admin_Contador contador d-none" data-aviso-notificaciones></span>' : '') + '</a>')
		.join('');

	document.querySelector('#admin_Lateral').innerHTML =
		'<div class="admin_Fila_Marca"><a class="admin_Marca" href="admin_Catalogo.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
		// en el celular el menú se abre con este botón
		'<button type="button" class="admin_Boton_Menu" aria-label="Abrir menú" onclick="this.closest(\'.admin_Lateral\').classList.toggle(\'abierto\')"><i class="bi bi-list"></i><span class="admin_Contador contador d-none" data-aviso-notificaciones></span></button></div>' +
		// cada rol tiene su propia insignia y su propio color (ver admin.css: body.panel_Organizador)
		(rol === 'Organizador'
			? '<div class="admin_Insignia_Rol"><i class="bi bi-megaphone"></i><div><strong>Panel de organizador</strong><small>Tus eventos y tus ventas</small></div></div>'
			: rol === 'Administrador'
				? '<div class="admin_Insignia_Rol"><i class="bi bi-shield-lock"></i><div><strong>Administración</strong><small>Toda la plataforma</small></div></div>'
				: '') +
		opciones +
		'<a class="admin_Opcion salida" href="cartelera.html"><i class="bi bi-box-arrow-up-right"></i>Ver sitio</a>' +
		'<button class="admin_Opcion salida w-100 text-start" type="button" onclick="cerrar_Sesion()"><i class="bi bi-box-arrow-left"></i>Salir</button>';

	if (!perfil) return;
	document.body.classList.toggle('panel_Organizador', rol === 'Organizador');
	document.body.classList.toggle('panel_Administrador', rol === 'Administrador');
	const nombre_Corto = escapar_Texto((perfil.nombre || '').split(' ')[0]);
	const avatar = perfil.foto_Url
		? '<img class="admin_Avatar" src="' + encodeURI(perfil.foto_Url) + '" alt="">'
		: '<span class="admin_Avatar">' + escapar_Texto((perfil.nombre || '?').charAt(0).toUpperCase()) + '</span>';

	document.querySelector('#admin_Encabezado').innerHTML =
		'<div class="admin_Saludo">' +
			'<h1>Hola, ' + nombre_Corto + '</h1>' +
			'<p>' + (rol === 'Organizador' ? 'Así van tus eventos.' : 'Esto es lo que pasa en tu boletería.') + '</p>' +
		'</div>' +
		'<div class="admin_Usuario"><span class="admin_Rol">' + escapar_Texto(rol) + '</span>' + avatar + '</div>';
}

dibujar_Admin(null);
document.addEventListener('sesion_Lista', function (e) {
	dibujar_Admin(e.detail);
	if (e.detail && e.detail.rol === 'Administrador') contar_Solicitudes();
});

// el Administrador ve en el menú cuántas solicitudes esperan respuesta (prioridad)
function contar_Solicitudes() {
	const db_Menu = firebase.firestore();
	let eventos = 0, lugares = 0;
	function pintar() {
		const contador = document.querySelector('#contador_Solicitudes');
		if (!contador) return;
		contador.textContent = eventos + lugares;
		contador.classList.toggle('d-none', !(eventos + lugares));
	}
	db_Menu.collection('eventos').where('aprobacion', '==', 'Pendiente').onSnapshot(function (c) { eventos = c.size; pintar(); }, function () {});
	db_Menu.collection('solicitudes_Lugar').where('estado', '==', 'Pendiente').onSnapshot(function (c) { lugares = c.size; pintar(); }, function () {});
}

// =========================================================
// Ventanas de confirmación y avisos con el diseño del panel
// (en lugar de las ventanas grises del navegador)
//   confirmar('¿Eliminar…?', { titulo, boton, peligro }).then(function (ok) { … })
//   alert('…') también se muestra con este diseño en el área administrativa
// =========================================================
function crear_Dialogo() {
	let caja = document.querySelector('#dialogo_Admin');
	if (caja) return caja;
	caja = document.createElement('div');
	caja.className = 'modal fade admin_Modal admin_Dialogo';
	caja.id = 'dialogo_Admin';
	caja.tabIndex = -1;
	caja.setAttribute('aria-hidden', 'true');
	caja.innerHTML =
		'<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
			'<div class="modal-body text-center">' +
				'<div class="admin_Dialogo_Icono" id="dialogo_Icono"></div>' +
				'<h5 id="dialogo_Titulo"></h5>' +
				'<p id="dialogo_Mensaje"></p>' +
			'</div>' +
			'<div class="modal-footer justify-content-center">' +
				'<button type="button" class="boton_Admin secundario" id="dialogo_Cancelar">Cancelar</button>' +
				'<button type="button" class="boton_Admin" id="dialogo_Aceptar">Aceptar</button>' +
			'</div>' +
		'</div></div>';
	document.body.appendChild(caja);
	return caja;
}

function abrir_Dialogo(mensaje, opciones, con_Cancelar) {
	opciones = opciones || {};
	return new Promise(function (resolver) {
		const caja = crear_Dialogo();
		const modal = bootstrap.Modal.getOrCreateInstance(caja);
		const peligro = !!opciones.peligro;
		caja.querySelector('#dialogo_Icono').className = 'admin_Dialogo_Icono' + (peligro ? ' peligro' : con_Cancelar ? '' : ' aviso');
		caja.querySelector('#dialogo_Icono').innerHTML = '<i class="bi ' +
			(peligro ? 'bi-exclamation-triangle' : con_Cancelar ? 'bi-question-lg' : 'bi-info-lg') + '"></i>';
		caja.querySelector('#dialogo_Titulo').textContent = opciones.titulo || (con_Cancelar ? 'Confirma la acción' : 'Aviso');
		caja.querySelector('#dialogo_Mensaje').textContent = mensaje;
		const aceptar = caja.querySelector('#dialogo_Aceptar');
		const cancelar = caja.querySelector('#dialogo_Cancelar');
		aceptar.textContent = opciones.boton || (con_Cancelar ? 'Confirmar' : 'Entendido');
		aceptar.className = 'boton_Admin' + (peligro ? ' peligro_Lleno' : '');
		cancelar.classList.toggle('d-none', !con_Cancelar);

		let respuesta = false;
		aceptar.onclick = function () { respuesta = true; modal.hide(); };
		cancelar.onclick = function () { modal.hide(); };
		caja.addEventListener('hidden.bs.modal', function al_Cerrar() {
			caja.removeEventListener('hidden.bs.modal', al_Cerrar);
			resolver(respuesta);
		});
		modal.show();
	});
}

function confirmar(mensaje, opciones) {
	return abrir_Dialogo(mensaje, opciones, true);
}

function avisar(mensaje, opciones) {
	return abrir_Dialogo(mensaje, opciones, false);
}

window.alert = function (mensaje) { avisar(String(mensaje)); };
