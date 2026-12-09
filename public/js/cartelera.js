// =========================================================
// Tickets Sadi - Cartelera / página de inicio (Saray)
// Carrusel con los eventos "destacados" y secciones por categoría.
// Solo se muestran eventos Próximos o Agotados con fecha futura.
// =========================================================
var db = firebase.apps[0].firestore();

// secciones en el orden en que aparecen (Festival se muestra dentro de Conciertos)
const SECCIONES = [
	{ titulo: 'Conciertos', categorias: ['Concierto', 'Festival'] },
	{ titulo: 'Deportes', categorias: ['Deporte'] },
	{ titulo: 'Teatro y comedia', categorias: ['Teatro y comedia'] },
	{ titulo: 'Familiar', categorias: ['Familiar'] }
];

const secciones_Cartelera = document.querySelector('#secciones_Cartelera');
const slides_Carrusel = document.querySelector('#slides_Carrusel');
const indicadores_Carrusel = document.querySelector('#indicadores_Carrusel');
const txt_Buscar = document.querySelector('#txt_Buscar');

var lista_Eventos = [];
var precio_Minimo = {};   // evento_Id -> precio más bajo de sus tipos de entrada

// "Ver todo": cartelera.html?seccion=Conciertos muestra solo esa sección en cuadrícula
const seccion_Elegida = new URLSearchParams(location.search).get('seccion');

db.collection('eventos').orderBy('fecha_Evento').onSnapshot(function (consulta) {
	const ahora = new Date();
	lista_Eventos = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()))
		.filter(ev => (ev.estado === 'Próximo' || ev.estado === 'Agotado') && aprobacion_De(ev) === 'Aprobado' && ev.publicado !== false && ev.fecha_Evento && ev.fecha_Evento.toDate() > ahora);
	dibujar_Carrusel();
	dibujar_Secciones();
}, function (error) {
	secciones_Cartelera.innerHTML = '<p class="text-danger">No se pudo cargar la cartelera: ' + escapar_Texto(error.message) + '</p>';
});

db.collection('tipos_entrada').onSnapshot(function (consulta) {
	precio_Minimo = {};
	consulta.docs.forEach(function (doc) {
		const t = doc.data();
		if (precio_Minimo[t.evento_Id] == null || t.precio < precio_Minimo[t.evento_Id]) precio_Minimo[t.evento_Id] = t.precio;
	});
	dibujar_Secciones();
});

txt_Buscar.addEventListener('input', dibujar_Secciones);

function url_Evento(ev) {
	return 'evento.html?id=' + encodeURIComponent(ev.id);
}

function fecha_Corta(marca) {
	return marca.toDate().toLocaleDateString('es-CR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) +
		' · ' + marca.toDate().toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' });
}

// =========================================================
// CARRUSEL
// =========================================================
function dibujar_Carrusel() {
	// todos los destacados salen; si no tienen imagen, se usa la foto general del público
	const destacados = lista_Eventos.filter(ev => ev.destacado);
	const contenedor = document.querySelector('#carrusel_Destacados');
	if (destacados.length === 0 || seccion_Elegida) {
		contenedor.classList.add('d-none');
		return;
	}
	contenedor.classList.remove('d-none');

	slides_Carrusel.innerHTML = destacados.map((ev, i) =>
		'<div class="carousel-item' + (i === 0 ? ' active' : '') + '">' +
			'<div class="slide_Destacado">' +
				'<div class="slide_Foto" style="background-image:url(\'' + escapar_Texto(ev.imagen_Url || 'img/fondo_Publico.jpg') + '\')"></div>' +
				'<div class="slide_Texto">' +
					'<span class="slide_Etiqueta">' + escapar_Texto(ev.categoria) + (ev.estado === 'Agotado' ? ' · Agotado' : '') + '</span>' +
					'<h2 class="slide_Titulo">' + escapar_Texto(ev.nombre) + '</h2>' +
					(ev.subtitulo ? '<p class="slide_Subtitulo">' + escapar_Texto(ev.subtitulo) + '</p>' : '') +
					(cambio_De_Fecha(ev) ? '<span class="etiqueta_Cambio en_Slide"><i class="bi bi-clock-history"></i> ' + cambio_De_Fecha(ev).texto + ' · antes ' + escapar_Texto(cambio_De_Fecha(ev).antes) + '</span>' : '') +
					'<p class="slide_Detalle"><i class="bi bi-calendar3"></i> ' + fecha_Corta(ev.fecha_Evento) + '<br><i class="bi bi-geo-alt"></i> ' + escapar_Texto(ev.lugar_Nombre) + '</p>' +
					'<a class="btn btn-primary slide_Boton" href="' + url_Evento(ev) + '">Comprar entradas</a>' +
				'</div>' +
			'</div>' +
		'</div>').join('');

	indicadores_Carrusel.innerHTML = destacados.map((ev, i) =>
		'<button type="button" data-bs-target="#carrusel_Destacados" data-bs-slide-to="' + i + '"' +
		(i === 0 ? ' class="active" aria-current="true"' : '') + ' aria-label="' + escapar_Texto(ev.nombre) + '"></button>').join('');

	bootstrap.Carousel.getOrCreateInstance(contenedor).cycle();
}

// =========================================================
// SECCIONES (filas que se deslizan, o cuadrícula con "Ver todo")
// =========================================================
function tarjeta_Evento(ev) {
	const precio = precio_Minimo[ev.id];
	const cambio = cambio_De_Fecha(ev);
	return '<a class="tarjeta_Cartelera" href="' + url_Evento(ev) + '">' +
		'<div class="tarjeta_Imagen" style="background-image:url(\'' + escapar_Texto(ev.imagen_Url || 'img/fondo_Publico.jpg') + '\')">' +
			(ev.estado === 'Agotado' ? '<span class="etiqueta_Agotado">Agotado</span>' : '') +
			(cambio ? '<span class="etiqueta_Cambio"><i class="bi bi-clock-history"></i> ' + cambio.texto + '</span>' : '') +
		'</div>' +
		'<div class="tarjeta_Cuerpo">' +
			'<div class="tarjeta_Categoria">' + escapar_Texto(ev.subtitulo || ev.categoria) + '</div>' +
			'<div class="tarjeta_Titulo">' + escapar_Texto(ev.nombre) + '</div>' +
			'<div class="tarjeta_Detalle">' + fecha_Corta(ev.fecha_Evento) + '</div>' +
			(cambio ? '<div class="tarjeta_Cambio">Antes: ' + escapar_Texto(cambio.antes) + '</div>' : '') +
			'<div class="tarjeta_Detalle">' + escapar_Texto(ev.lugar_Nombre) + '</div>' +
			(precio != null ? '<div class="tarjeta_Precio">Desde ' + formato_Colones(precio) + '</div>' : '') +
		'</div>' +
	'</a>';
}

function dibujar_Secciones() {
	const texto = txt_Buscar.value.trim().toLowerCase();
	const coincide = ev => !texto ||
		[ev.nombre, ev.subtitulo, ev.lugar_Nombre, ev.categoria].some(v => (v || '').toLowerCase().includes(texto));

	const secciones = seccion_Elegida ? SECCIONES.filter(s => s.titulo === seccion_Elegida) : SECCIONES;
	let html = '';
	secciones.forEach(function (s, i) {
		const eventos = lista_Eventos.filter(ev => s.categorias.indexOf(ev.categoria) !== -1 && coincide(ev));
		if (eventos.length === 0 && !seccion_Elegida) return;

		html += '<section class="seccion_Cartelera">' +
			'<div class="seccion_Encabezado">' +
				'<h3 class="seccion_Titulo">' + s.titulo + '</h3>' +
				(seccion_Elegida
					? '<a class="btn btn-outline-primary btn-sm" href="cartelera.html">← Volver a la cartelera</a>'
					: '<div class="d-flex gap-2">' +
						'<a class="btn btn-outline-primary btn-sm" href="cartelera.html?seccion=' + encodeURIComponent(s.titulo) + '">Ver todo</a>' +
						'<button class="boton_Flecha" onclick="deslizar(' + i + ', -1)" aria-label="Anterior">←</button>' +
						'<button class="boton_Flecha" onclick="deslizar(' + i + ', 1)" aria-label="Siguiente">→</button>' +
					  '</div>') +
			'</div>' +
			(eventos.length
				? '<div class="' + (seccion_Elegida ? 'cuadricula_Eventos' : 'fila_Eventos') + '" id="fila_' + i + '">' + eventos.map(tarjeta_Evento).join('') + '</div>'
				: '<p class="text-muted">No hay eventos en esta sección por ahora.</p>') +
		'</section>';
	});

	secciones_Cartelera.innerHTML = html || '<p class="text-muted text-center py-5">No encontramos eventos con "' + escapar_Texto(texto) + '".</p>';
}

// flechas de cada fila: desliza el ancho de casi una pantalla
function deslizar(indice, direccion) {
	const fila = document.querySelector('#fila_' + indice);
	if (fila) fila.scrollBy({ left: direccion * fila.clientWidth * 0.85, behavior: 'smooth' });
}
