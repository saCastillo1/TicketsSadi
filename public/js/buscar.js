// =========================================================
// Tickets Sadi - Buscar personas (Saray)
// Busca clientes por nombre (sin importar tildes ni mayúsculas), muestra si ya los sigo
// y permite seguirlos o dejar de seguirlos. Al tocar una persona se abre su perfil.
// =========================================================
var db = firebase.apps[0].firestore();

const txt_Buscar = document.querySelector('#txt_Buscar');
const chk_Siguiendo = document.querySelector('#chk_Siguiendo');
const lista_Resultados = document.querySelector('#lista_Resultados');

var mi_Uid = null;
var personas = [];
var sigo = new Set();

esperar_Usuario().then(function (u) {
	mi_Uid = u.uid;
	db.collection('usuarios').where('rol', '==', 'Cliente').onSnapshot(function (consulta) {
		personas = consulta.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(p => p.id !== mi_Uid);
		mostrar();
	}, function (error) {
		lista_Resultados.innerHTML = '<p class="text-danger">No se pudo buscar: ' + escapar_Texto(error.message) + '</p>';
	});
	escuchar_Siguiendo(mi_Uid, function (uids) { sigo = uids; mostrar(); });
});

txt_Buscar.addEventListener('input', mostrar);
chk_Siguiendo.addEventListener('change', mostrar);

function mostrar() {
	if (!mi_Uid) return;
	const texto = normalizar_Texto(txt_Buscar.value);
	const encontrados = personas
		.filter(p => (!texto || normalizar_Texto(p.nombre).indexOf(texto) !== -1) && (!chk_Siguiendo.checked || sigo.has(p.id)))
		.sort((a, b) => (sigo.has(b.id) - sigo.has(a.id)) || String(a.nombre).localeCompare(b.nombre));

	document.querySelector('#titulo_Resultados').textContent = texto
		? encontrados.length + ' resultado(s) para "' + txt_Buscar.value.trim() + '"'
		: 'Personas en Tickets Sadi';

	if (!encontrados.length) {
		lista_Resultados.innerHTML = '<div class="caja_Blanca text-center py-4 text-muted">' +
			(texto ? 'No encontramos a nadie con ese nombre.' : 'Todavía no hay a quién mostrar.') + '</div>';
		return;
	}

	lista_Resultados.innerHTML = encontrados.slice(0, 60).map(function (p) {
		const la_Sigo = sigo.has(p.id);
		return '<div class="resultado_Persona">' +
			'<a class="resultado_Datos" href="perfil.html?uid=' + p.id + '">' + html_Avatar(p, 'avatar_Persona') +
				'<div><strong>' + escapar_Texto(p.nombre) + '</strong>' +
				'<small>' + escapar_Texto(p.biografia || 'Sin biografía') + '</small></div></a>' +
			'<button type="button" class="btn btn-sm ' + (la_Sigo ? 'btn-outline-secondary' : 'btn-primary') + '" onclick="alternar_Seguir(\'' + p.id + '\', this)">' +
				(la_Sigo ? '<i class="bi bi-check2"></i> Siguiendo' : '<i class="bi bi-person-plus"></i> Seguir') + '</button>' +
		'</div>';
	}).join('');
}

function alternar_Seguir(uid, boton) {
	boton.disabled = true;
	(sigo.has(uid) ? dejar_De_Seguir(uid) : seguir_Usuario(uid))
		.catch(function (error) { boton.disabled = false; alert('No se pudo: ' + error.message); });
}
