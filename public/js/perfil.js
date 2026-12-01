// =========================================================
// Tickets Sadi - Mi perfil y colección de eventos (Saray)
// La colección se arma sola con las compras del usuario (un ticket por evento).
//   Pendiente: el evento todavía no empieza.
//   En vivo: el evento empezó hace menos de 6 horas.
//   Finalizado: ya pasó y el usuario hizo check-in.
// Los eventos pasados sin check-in no se muestran (no asistió).
// El usuario puede ocultar eventos (usuarios/{uid}.eventos_Ocultos).
// =========================================================
var db = firebase.apps[0].firestore();

const HORAS_EN_VIVO = 6;
// colores sólidos de la paleta para el fondo de cada ticket (se van turnando)
const COLORES_TICKET = [
	{ fondo: '#8350C4', texto: '#FFFFFF' },   // Deep Lilac
	{ fondo: '#402B47', texto: '#FFFFFF' },   // Midnight Violet
	{ fondo: '#7392B5', texto: '#FFFFFF' },   // Dusty Denim
	{ fondo: '#C9E0EB', texto: '#402B47' },   // Pale Sky
	{ fondo: '#262423', texto: '#FFFFFF' }    // Shadow Grey
];

const lista_Coleccion = document.querySelector('#lista_Coleccion');
const chk_Ver_Ocultos = document.querySelector('#chk_Ver_Ocultos');

var usuario = null;
var perfil = {};
var compras = [];
var eventos = {};   // evento_Id -> datos del evento (imagen, subtítulo, estado)

esperar_Usuario().then(function (u) {
	usuario = u;

	db.collection('usuarios').doc(u.uid).onSnapshot(function (doc) {
		perfil = doc.data() || {};
		mostrar_Encabezado();
		mostrar_Coleccion();
	});

	// seguidores reales: usuarios/{uid}/seguidores/{uid de quien sigue}
	db.collection('usuarios').doc(u.uid).collection('seguidores').onSnapshot(function (consulta) {
		document.querySelector('#perfil_Seguidores').textContent = consulta.size.toLocaleString('es-CR');
	}, function () {
		document.querySelector('#perfil_Seguidores').textContent = '0';
	});

	db.collection('compras').where('cliente_Uid', '==', u.uid).onSnapshot(function (consulta) {
		compras = consulta.docs.map(d => Object.assign({ id: d.id }, d.data()));
		cargar_Eventos();
	}, function (error) {
		lista_Coleccion.innerHTML = '<p class="text-danger">No se pudo cargar la colección: ' + escapar_Texto(error.message) + '</p>';
	});
});

chk_Ver_Ocultos.addEventListener('change', mostrar_Coleccion);

// trae los datos de cada evento que todavía no se tienen
function cargar_Eventos() {
	const faltan = [...new Set(compras.map(c => c.evento_Id))].filter(id => !eventos[id]);
	Promise.all(faltan.map(id => db.collection('eventos').doc(id).get()))
		.then(function (docs) {
			docs.forEach(d => { eventos[d.id] = d.exists ? d.data() : {}; });
			mostrar_Coleccion();
		});
}

function mostrar_Encabezado() {
	document.querySelector('#perfil_Nombre').textContent = perfil.nombre || 'Mi perfil';
	document.querySelector('#perfil_Bio').textContent = perfil.biografia || 'Todavía no agregaste una biografía.';
	document.querySelector('#perfil_Puntos').textContent = (perfil.puntos || 0).toLocaleString('es-CR');
	const foto = document.querySelector('#perfil_Foto');
	foto.innerHTML = perfil.foto_Url
		? '<img src="' + escapar_Texto(perfil.foto_Url) + '" alt="Foto de perfil">'
		: escapar_Texto((perfil.nombre || '?').charAt(0).toUpperCase());
	document.querySelector('#perfil_Banner').style.backgroundImage = perfil.banner_Url ? 'url("' + perfil.banner_Url + '")' : '';
}

// estado del evento para la colección
function estado_Coleccion(fecha, asistio) {
	const ahora = Date.now();
	const inicio = fecha.toDate().getTime();
	if (inicio > ahora) return 'Pendiente';
	if (ahora - inicio < HORAS_EN_VIVO * 3600000) return 'En vivo';
	return asistio ? 'Finalizado' : null;   // no asistió: no se muestra
}

function mostrar_Coleccion() {
	if (!usuario) return;
	const ocultos = perfil.eventos_Ocultos || [];

	// un ticket por evento (aunque haya comprado varias veces)
	const por_Evento = {};
	compras.forEach(function (c) {
		const e = por_Evento[c.evento_Id] || (por_Evento[c.evento_Id] = { compra: c, asistio: false });
		if (c.estado === 'Usada') e.asistio = true;
	});

	const items = Object.keys(por_Evento).map(function (id) {
		const c = por_Evento[id].compra;
		const ev = eventos[id] || {};
		const fecha = c.evento_Fecha || ev.fecha_Evento;
		return { id: id, c: c, ev: ev, fecha: fecha, estado: fecha ? estado_Coleccion(fecha, por_Evento[id].asistio) : null, oculto: ocultos.indexOf(id) !== -1 };
	}).filter(i => i.estado && (chk_Ver_Ocultos.checked || !i.oculto))
	  .sort((a, b) => b.fecha.toMillis() - a.fecha.toMillis());

	document.querySelector('#perfil_Eventos').textContent = items.filter(i => !i.oculto).length;

	if (items.length === 0) {
		lista_Coleccion.innerHTML = '<div class="caja_Blanca text-center py-5"><p class="mb-2">Tu colección está vacía.</p>' +
			'<a class="btn btn-primary" href="cartelera.html">Buscar eventos</a></div>';
		return;
	}
	lista_Coleccion.innerHTML = items.map(ticket_Poster).join('');
}

// ticket tipo póster: color sólido, foto del artista y talón con el estado
function ticket_Poster(item, indice) {
	const color = COLORES_TICKET[indice % COLORES_TICKET.length];
	const fecha = item.fecha.toDate();
	const puertas = new Date(fecha.getTime() - 3600000);   // las puertas abren 1 hora antes
	const hora = d => d.toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' });
	const clase_Estado = { 'Pendiente': 'pendiente', 'En vivo': 'en_Vivo', 'Finalizado': 'finalizado' }[item.estado];
	// el estado es solo texto con ícono: reloj (pendiente) o punto (en vivo / finalizado)
	const icono_Estado = item.estado === 'Pendiente' ? '<i class="bi bi-clock"></i>' : '<span class="punto_Estado"></span>';
	const imagen = item.ev.imagen_Url || 'img/fondo_Publico.jpg';

	return '<article class="ticket_Poster' + (item.oculto ? ' oculto' : '') + '" style="--color_Poster:' + color.fondo + ';--color_Texto_Poster:' + color.texto + '">' +
		'<div class="poster_Foto" style="background-image:url(\'' + escapar_Texto(imagen) + '\')"></div>' +
		'<div class="poster_Info">' +
			'<div class="poster_Presenta">Tickets Sadi presenta</div>' +
			'<h3 class="poster_Titulo">' + escapar_Texto(item.c.evento_Nombre) + '</h3>' +
			(item.ev.subtitulo ? '<div class="poster_Tour">' + escapar_Texto(item.ev.subtitulo) + '</div>' : '') +
			'<div class="poster_Caja poster_Fecha">' + fecha.toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }) + '</div>' +
			'<div class="poster_Fila">' +
				'<div class="poster_Caja">Puertas<br>' + hora(puertas) + '</div>' +
				'<div class="poster_Caja">' + escapar_Texto(item.c.lugar_Nombre) + '</div>' +
			'</div>' +
		'</div>' +
		'<div class="poster_Talon">' +
			'<span class="poster_Estado ' + clase_Estado + '">' + icono_Estado + ' ' + item.estado + '</span>' +
			(item.estado === 'Pendiente'
				? '<a class="poster_Boton" href="evento.html?id=' + encodeURIComponent(item.id) + '">Obtener</a>'
				: '<button class="poster_Boton" disabled title="La venta está cerrada">Obtener</button>') +
			(item.estado !== 'Pendiente'
				? '<a class="poster_Boton secundario" href="modulo_Mural.html">Ver mural</a>'
				: '<button class="poster_Boton secundario" disabled title="El mural se abre cuando empieza el evento">Ver mural</button>') +
			'<button class="poster_Ocultar" onclick="alternar_Oculto(\'' + item.id + '\')">' +
				(item.oculto ? '<i class="bi bi-eye"></i> Mostrar' : '<i class="bi bi-eye-slash"></i> Ocultar') + '</button>' +
		'</div>' +
	'</article>';
}

// ocultar o volver a mostrar un evento de la colección
function alternar_Oculto(evento_Id) {
	const accion = (perfil.eventos_Ocultos || []).indexOf(evento_Id) !== -1
		? firebase.firestore.FieldValue.arrayRemove(evento_Id)
		: firebase.firestore.FieldValue.arrayUnion(evento_Id);
	db.collection('usuarios').doc(usuario.uid).update({ eventos_Ocultos: accion })
		.catch(function (error) { alert('No se pudo cambiar: ' + error.message); });
}
