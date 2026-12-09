// =========================================================
// Tickets Sadi - barra superior, menú lateral y pie de página (área de clientes)
// Barra: botón para volver atrás · marca · botón de tres barras que abre el menú lateral.
// El menú cambia según el rol (lo vuelve a dibujar sesion.js cuando sabe quién entró).
// roles: null = todos · 'sesion' = cualquiera con sesión · 'cliente' = solo clientes ·
//        'gestor' = Administrador y Organizador
// =========================================================

const opciones_Menu = [
	{ texto: 'Cartelera', icono: 'bi-house', url: 'cartelera.html', roles: null },
	{ texto: 'Mural', icono: 'bi-images', url: 'modulo_Mural.html', roles: 'cliente', aviso: true },
	{ texto: 'Mis entradas', icono: 'bi-ticket-perforated', url: 'mis_Entradas.html', roles: 'cliente' },
	{ texto: 'Buscar personas', icono: 'bi-search', url: 'buscar.html', roles: 'cliente' },
	{ texto: 'Notificaciones', icono: 'bi-bell', url: 'notificaciones.html', roles: 'sesion', aviso_Notificaciones: true },
	{ texto: 'Mi perfil', icono: 'bi-person', url: 'perfil.html', roles: 'cliente' },
	{ texto: 'Mi cuenta', icono: 'bi-gear', url: 'modulo_Usuarios.html', roles: 'sesion' },
	{ texto: 'Administración', icono: 'bi-speedometer2', url: 'admin_Catalogo.html', roles: 'gestor' },
	{ texto: 'Acerca de', icono: 'bi-info-circle', url: 'modulo_Acerca_De.html', roles: null }
];

function opcion_Visible(opcion, rol) {
	const gestor = rol === 'Administrador' || rol === 'Organizador';
	if (!opcion.roles) return true;
	if (opcion.roles === 'sesion') return !!rol;
	if (opcion.roles === 'cliente') return rol === 'Cliente';
	if (opcion.roles === 'gestor') return gestor;
	return false;
}

// volver atrás: si se llegó desde otra página del sitio se regresa a ella; si no, a la cartelera
function volver_Atras() {
	const del_Sitio = document.referrer && document.referrer.indexOf(location.origin) === 0;
	if (del_Sitio && history.length > 1) history.back();
	else document.location.href = 'cartelera.html';
}

// usuario: null si no hay sesión, o el perfil { nombre, rol, foto_Url, puntos, ... }
function dibujar_Menu(usuario) {
	const pagina_Actual = location.pathname.split('/').pop() || 'index.html';
	const rol = usuario ? usuario.rol : null;
	const en_Inicio = pagina_Actual === 'cartelera.html';

	const opciones = opciones_Menu.filter(o => opcion_Visible(o, rol)).map(o =>
		'<a class="menu_Opcion' + (o.url === pagina_Actual ? ' activa' : '') + '" href="' + o.url + '">' +
			'<i class="bi ' + o.icono + '"></i><span>' + o.texto + '</span>' +
			(o.aviso ? '<span class="punto_Aviso d-none" data-aviso-likes></span>' : '') +
			(o.aviso_Notificaciones ? '<span class="contador_Aviso contador d-none" data-aviso-notificaciones></span>' : '') + '</a>').join('');

	let cabeza_Menu;
	if (usuario) {
		const nombre = document.createElement('span');
		nombre.textContent = usuario.nombre || '';
		const avatar = usuario.foto_Url
			? '<img class="avatar_Menu grande" src="' + encodeURI(usuario.foto_Url) + '" alt="">'
			: '<span class="avatar_Menu grande avatar_Inicial">' + nombre.innerHTML.charAt(0).toUpperCase() + '</span>';
		cabeza_Menu = '<div class="menu_Usuario_Caja">' + avatar + '<div><strong>' + nombre.innerHTML + '</strong>' +
			'<small>' + (rol === 'Cliente' ? '<i class="bi bi-star-fill"></i> ' + (usuario.puntos || 0).toLocaleString('es-CR') + ' puntos' : rol) + '</small></div></div>';
	} else {
		cabeza_Menu = '<a class="btn btn-primary w-100 mb-2" href="modulo_Usuarios.html">Iniciar sesión</a>';
	}

	document.querySelector('#menu_Principal').innerHTML =
		'<nav class="barra_Menu barra_Simple">' +
			'<div class="container d-flex align-items-center gap-2">' +
				(en_Inicio ? '' : '<button type="button" class="boton_Barra" onclick="volver_Atras()" aria-label="Volver atrás" title="Volver atrás"><i class="bi bi-arrow-left"></i></button>') +
				'<a class="navbar-brand fw-bold" href="cartelera.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
				'<button type="button" class="boton_Barra ms-auto position-relative" data-bs-toggle="offcanvas" data-bs-target="#menu_Lateral" aria-controls="menu_Lateral" aria-label="Abrir menú">' +
					'<i class="bi bi-list"></i><span class="punto_Aviso d-none" data-aviso-likes></span><span class="punto_Aviso rojo d-none" data-aviso-notificaciones></span></button>' +
			'</div>' +
		'</nav>' +
		'<div class="offcanvas offcanvas-end menu_Lateral" tabindex="-1" id="menu_Lateral" aria-label="Menú">' +
			'<div class="offcanvas-header">' +
				'<a class="menu_Marca" href="cartelera.html"><img src="img/logo.svg" alt="">Tickets Sadi</a>' +
				'<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar menú"></button>' +
			'</div>' +
			'<div class="offcanvas-body">' +
				cabeza_Menu +
				'<div class="menu_Opciones">' + opciones + '</div>' +
				(usuario ? '<button class="menu_Opcion salida" type="button" onclick="cerrar_Sesion()"><i class="bi bi-box-arrow-left"></i><span>Salir</span></button>' : '') +
			'</div>' +
		'</div>';

	document.querySelector('#pie_Pagina').innerHTML =
		'<footer><div class="container">Tickets Sadi · ITI-621 Tecnologías y Sistemas Web III · UTN Sede del Pacífico' +
		'<div class="aviso_Academico">Proyecto académico: los artistas se usan solo como ejemplo. Los eventos y las ventas son simulados.</div>' +
		'</div></footer>';

	if (usuario && rol === 'Cliente' && typeof revisar_Likes_Nuevos === 'function') revisar_Likes_Nuevos(usuario);
	// notificaciones (punto rojo) y, para clientes, premios del mural y logros pendientes
	if (usuario && typeof escuchar_Notificaciones === 'function') {
		escuchar_Notificaciones(usuario.uid);
		revisar_Premios_Y_Logros(usuario);
	}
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
