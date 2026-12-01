// =========================================================
// Tickets Sadi - menú y pie de página comunes
// El menú cambia según el rol de quien inició sesión (lo vuelve a dibujar sesion.js).
// roles: null = se muestra a todos
// =========================================================

const opciones_Menu = [
	{ texto: 'Cartelera', url: 'cartelera.html', roles: null },
	{ texto: 'Mantenimientos', url: 'modulo_Mantenimientos.html', roles: ['Administrador', 'Organizador'] },
	{ texto: 'Proceso principal', url: 'modulo_Proceso_Principal.html', roles: null },
	{ texto: 'Mural', url: 'modulo_Mural.html', roles: null },
	{ texto: 'Reportes', url: 'modulo_Reportes.html', roles: ['Administrador', 'Organizador'] },
	{ texto: 'Acerca de', url: 'modulo_Acerca_De.html', roles: null }
];

// usuario: null si no hay sesión, o el perfil { nombre, rol, ... }
function dibujar_Menu(usuario) {
	const pagina_Actual = location.pathname.split('/').pop() || 'index.html';
	const rol = usuario ? usuario.rol : null;

	let enlaces = '';
	opciones_Menu.forEach(function (opcion) {
		if (opcion.roles && opcion.roles.indexOf(rol) === -1) return;
		const activo = opcion.url === pagina_Actual ? ' active' : '';
		enlaces += '<li class="nav-item"><a class="nav-link' + activo + '" href="' + opcion.url + '">' + opcion.texto + '</a></li>';
	});

	let zona_Usuario;
	if (usuario) {
		const nombre = document.createElement('span');
		nombre.textContent = usuario.nombre;
		zona_Usuario =
			'<a class="navbar-text text-white small me-2 text-decoration-none" href="modulo_Usuarios.html">' + nombre.innerHTML +
			' <span class="badge bg-light text-dark">' + rol + '</span></a>' +
			'<button class="btn btn-outline-light btn-sm" onclick="cerrar_Sesion()">Salir</button>';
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
		'<ul class="navbar-nav ms-auto me-lg-3">' + enlaces + '</ul>' + zona_Usuario +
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
	enlace.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Righteous&display=swap';
	document.head.appendChild(enlace);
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
