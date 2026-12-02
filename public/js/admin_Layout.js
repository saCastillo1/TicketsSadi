// =========================================================
// Tickets Sadi - Menú lateral y encabezado del área administrativa (Saray)
// Se usa en las páginas con <body class="area_Admin" data-admin="...">.
// El valor de data-admin marca la opción activa del menú.
// =========================================================

const opciones_Admin = [
	{ id: 'catalogo', texto: 'Catálogo', icono: 'bi-calendar2-event', url: 'admin_Catalogo.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'mural', texto: 'Mural', icono: 'bi-images', url: 'modulo_Mural.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'checkin', texto: 'Check-in', icono: 'bi-qr-code-scan', url: 'checkin.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'reportes', texto: 'Reportes', icono: 'bi-file-earmark-bar-graph', url: 'modulo_Reportes.html', roles: ['Administrador', 'Organizador'] },
	{ id: 'usuarios', texto: 'Usuarios', icono: 'bi-people', url: 'modulo_Usuarios.html', roles: ['Administrador'] }
];

function dibujar_Admin(perfil) {
	const activa = document.body.dataset.admin || '';
	const rol = perfil ? perfil.rol : '';

	const opciones = opciones_Admin
		.filter(o => o.roles.indexOf(rol) !== -1)
		.map(o =>
			'<a class="admin_Opcion' + (o.id === activa ? ' activa' : '') + '" href="' + o.url + '">' +
				'<i class="bi ' + o.icono + '"></i>' + o.texto + '</a>')
		.join('');

	document.querySelector('#admin_Lateral').innerHTML =
		'<a class="admin_Marca" href="admin_Catalogo.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
		'<div class="admin_Seccion_Menu">Administración</div>' +
		opciones +
		'<a class="admin_Opcion salida" href="cartelera.html"><i class="bi bi-box-arrow-up-right"></i>Ver sitio</a>' +
		'<button class="admin_Opcion salida w-100 text-start" type="button" onclick="cerrar_Sesion()"><i class="bi bi-box-arrow-left"></i>Salir</button>';

	if (!perfil) return;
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
document.addEventListener('sesion_Lista', function (e) { dibujar_Admin(e.detail); });
