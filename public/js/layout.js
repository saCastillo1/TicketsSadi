// =========================================================
// Tickets Sadi - menú y pie de página comunes
// El menú cambia según el rol de quien inició sesión (lo vuelve a dibujar sesion.js).
// roles: null = se muestra a todos · 'sesion' = cualquiera con sesión · [lista] = solo esos roles
// =========================================================

const opciones_Menu = [
	{ texto: 'Cartelera', url: 'cartelera.html', roles: null },
	{ texto: 'Mis entradas', url: 'mis_Entradas.html', roles: 'sesion' },
	{ texto: 'Mural', url: 'modulo_Mural.html', roles: 'sesion' },
	{ texto: 'Check-in', url: 'checkin.html', roles: ['Administrador', 'Organizador'] },
	{ texto: 'Administración', url: 'admin_Catalogo.html', roles: ['Administrador', 'Organizador'] },
	{ texto: 'Reportes', url: 'modulo_Reportes.html', roles: ['Administrador', 'Organizador'] },
	{ texto: 'Acerca de', url: 'modulo_Acerca_De.html', roles: null }
];

function opcion_Visible(opcion, rol) {
	if (!opcion.roles) return true;
	if (opcion.roles === 'sesion') return !!rol;
	return opcion.roles.indexOf(rol) !== -1;
}

// usuario: null si no hay sesión, o el perfil { nombre, rol, foto_Url, ... }
function dibujar_Menu(usuario) {
	const pagina_Actual = location.pathname.split('/').pop() || 'index.html';
	const rol = usuario ? usuario.rol : null;

	// Administrador y Organizador trabajan en el área administrativa: aquí solo ven la cartelera
	const es_Gestor = rol === 'Administrador' || rol === 'Organizador';
	let enlaces = '';
	opciones_Menu.forEach(function (opcion) {
		if (!opcion_Visible(opcion, rol)) return;
		if (es_Gestor && opcion.url !== 'cartelera.html') return;
		const activo = opcion.url === pagina_Actual ? ' active' : '';
		enlaces += '<li class="nav-item"><a class="nav-link' + activo + '" href="' + opcion.url + '">' + opcion.texto + '</a></li>';
	});

	let zona_Usuario;
	if (usuario) {
		const nombre = document.createElement('span');
		nombre.textContent = usuario.nombre;
		const avatar = usuario.foto_Url
			? '<img class="avatar_Menu" src="' + encodeURI(usuario.foto_Url) + '" alt="">'
			: '<span class="avatar_Menu avatar_Inicial">' + nombre.innerHTML.charAt(0).toUpperCase() + '</span>';
		// menú desplegable del usuario: Mi perfil, Mis entradas, Salir
		zona_Usuario =
			'<div class="dropdown">' +
				'<button class="boton_Usuario dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">' +
					avatar + '<span class="nombre_Menu">' + nombre.innerHTML + '</span>' +
				'</button>' +
				'<ul class="dropdown-menu dropdown-menu-end menu_Usuario">' +
					'<li class="px-3 py-2 small text-muted">' + rol + '</li>' +
					(es_Gestor
						? '<li><a class="dropdown-item" href="admin_Catalogo.html"><i class="bi bi-speedometer2"></i> Administración</a></li>' +
						  '<li><a class="dropdown-item" href="modulo_Usuarios.html"><i class="bi bi-pencil"></i> Editar perfil</a></li>'
						: '<li><a class="dropdown-item" href="perfil.html"><i class="bi bi-person"></i> Mi perfil</a></li>' +
						  '<li><a class="dropdown-item" href="modulo_Usuarios.html"><i class="bi bi-pencil"></i> Editar perfil</a></li>' +
						  '<li><a class="dropdown-item" href="mis_Entradas.html"><i class="bi bi-ticket-perforated"></i> Mis entradas</a></li>') +
					'<li><hr class="dropdown-divider"></li>' +
					'<li><button class="dropdown-item" type="button" onclick="cerrar_Sesion()">Salir</button></li>' +
				'</ul>' +
			'</div>';
	} else {
		zona_Usuario = '<a class="btn btn-light btn-sm" href="modulo_Usuarios.html">Ingresar</a>';
	}

	document.querySelector('#menu_Principal').innerHTML =
		'<nav class="navbar navbar-expand-lg navbar-dark barra_Menu">' +
		'<div class="container">' +
		'<a class="navbar-brand fw-bold" href="cartelera.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
		'<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#lista_Menu" ' +
		'aria-controls="lista_Menu" aria-expanded="false" aria-label="Abrir menú">' +
		'<span class="navbar-toggler-icon"></span></button>' +
		'<div class="collapse navbar-collapse" id="lista_Menu">' +
		'<ul class="navbar-nav ms-auto me-lg-3">' + enlaces + '</ul>' +
		(es_Gestor ? '<a class="btn btn-light btn-sm me-lg-3 my-2 my-lg-0" href="admin_Catalogo.html"><i class="bi bi-speedometer2"></i> Volver a administración</a>' : '') +
		zona_Usuario +
		'</div></div></nav>';

	document.querySelector('#pie_Pagina').innerHTML =
		'<footer><div class="container">Tickets Sadi · ITI-621 Tecnologías y Sistemas Web III · UTN Sede del Pacífico' +
		'<div class="aviso_Academico">Proyecto académico: los artistas se usan solo como ejemplo. Los eventos y las ventas son simulados.</div>' +
		'</div></footer>';
}

// letras de la marca y del texto (Google Fonts), una sola vez para todas las páginas
function cargar_Letras() {
	if (document.querySelector('#letras_Marca')) return;
	const enlace = document.createElement('link');
	enlace.id = 'letras_Marca';
	enlace.rel = 'stylesheet';
	enlace.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Oswald:wght@300;400;500&family=Righteous&display=swap';
	document.head.appendChild(enlace);
	// íconos de línea (en lugar de emojis)
	const iconos = document.createElement('link');
	iconos.rel = 'stylesheet';
	iconos.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css';
	document.head.appendChild(iconos);
	if (!document.querySelector('link[rel="icon"]')) {
		const icono = document.createElement('link');
		icono.rel = 'icon';
		icono.type = 'image/svg+xml';
		icono.href = 'img/logo.svg';
		document.head.appendChild(icono);
	}
}

cargar_Letras();

// primer dibujo sin usuario; sesion.js lo vuelve a dibujar cuando sabe quién entró
dibujar_Menu(null);
