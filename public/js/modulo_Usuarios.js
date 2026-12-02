// =========================================================
// Tickets Sadi - Módulo de Usuarios (Saray)
// Método 1: correo y contraseña. Método 2 (adicional): Google.
// Perfil: nombre, biografía, foto y banner (imágenes en Supabase).
// Administrador: cambia el rol de los usuarios.
// Usa perfil_Actual, asegurar_Perfil y volver_Despues_Login de sesion.js
// =========================================================
var db = firebase.apps[0].firestore();
var auth = firebase.apps[0].auth();

const TAMANO_MAXIMO = 3 * 1024 * 1024;   // 3 MB por imagen

const bloque_Acceso = document.querySelector('#bloque_Acceso');
const bloque_Perfil = document.querySelector('#bloque_Perfil');
const bloque_Roles = document.querySelector('#bloque_Roles');
const form_Login = document.querySelector('#form_Login');
const form_Registro = document.querySelector('#form_Registro');
const form_Perfil = document.querySelector('#form_Perfil');
const btn_Google = document.querySelector('#btn_Google');
const tabla_Usuarios = document.querySelector('#tabla_Usuarios');
const cbo_Filtro_Rol = document.querySelector('#cbo_Filtro_Rol');

var lista_Usuarios = [];
var cancelar_Usuarios = null;
var mostro_Acceso = false;   // true si se vio la pantalla de iniciar sesión (al entrar, ir a la cartelera)
var registrando = false;     // mientras se crea una cuenta no se redirige (falta guardar el nombre)

// =========================================================
// Pantalla de acceso: cambiar entre iniciar sesión y crear cuenta
// Desde la bienvenida, "Iniciar" abre directo crear cuenta (?modo=registro)
// =========================================================
function mostrar_Modo(modo) {
	document.querySelector('#modo_Login').classList.toggle('d-none', modo === 'registro');
	document.querySelector('#modo_Registro').classList.toggle('d-none', modo !== 'registro');
}

mostrar_Modo(new URLSearchParams(location.search).get('modo') === 'registro' ? 'registro' : 'login');

document.querySelectorAll('[data-modo]').forEach(function (boton) {
	boton.addEventListener('click', function () { mostrar_Modo(boton.dataset.modo); });
});

// ojito para ver u ocultar la contraseña
document.querySelectorAll('.boton_Ojo').forEach(function (boton) {
	boton.addEventListener('click', function () {
		const campo = document.querySelector('#' + boton.dataset.campo);
		campo.type = campo.type === 'password' ? 'text' : 'password';
		boton.innerHTML = campo.type === 'password' ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
		boton.setAttribute('aria-label', campo.type === 'password' ? 'Mostrar contraseña' : 'Ocultar contraseña');
	});
});

// =========================================================
// Cartelera de fondo: los próximos eventos con imagen (lectura pública)
// =========================================================
function cargar_Cartelera() {
	const cartelera = document.querySelector('#acceso_Cartelera');
	db.collection('eventos').where('estado', '==', 'Próximo').get()
		.then(function (consulta) {
			const ahora = new Date();
			const eventos = consulta.docs.map(doc => doc.data())
				.filter(ev => ev.imagen_Url && ev.fecha_Evento && ev.fecha_Evento.toDate() > ahora)
				.sort((a, b) => a.fecha_Evento.toMillis() - b.fecha_Evento.toMillis())
				.slice(0, 5);

			// siempre 5 carteles repartidos en la pantalla; si faltan eventos con foto,
			// se completan con "Próximamente"
			const carteles = eventos.slice();
			while (carteles.length < 5) carteles.push({ nombre: 'Próximamente' });
			const centro = Math.floor(carteles.length / 2);

			cartelera.innerHTML = carteles.map(function (ev, i) {
				const imagen = ev.imagen_Url ? escapar_Texto(ev.imagen_Url) : 'img/fondo_Publico.jpg';
				return '<div class="cartel_Evento' + (i === centro ? ' destacado' : '') + (ev.imagen_Url ? '' : ' vacio') + '" style="animation-delay:' + (i * 0.12) + 's">' +
					'<div class="cartel_Imagen" style="background-image:url(\'' + imagen + '\')"></div>' +
					'<div class="cartel_Texto">' +
						'<div class="cartel_Numero">' + String(i + 1).padStart(2, '0') + '</div>' +
						'<div class="cartel_Nombre">' + escapar_Texto(ev.nombre) + '</div>' +
						(ev.fecha_Evento ? '<div class="cartel_Fecha">' + formato_Fecha(ev.fecha_Evento) + '</div>' : '') +
					'</div>' +
				'</div>';
			}).join('');
		})
		.catch(function () {
			// si falla la lectura, queda solo el fondo del público
		});
}

// =========================================================
// Qué se muestra según haya o no sesión
// =========================================================
document.addEventListener('sesion_Lista', function (e) {
	const perfil = e.detail;
	if (!perfil) {
		mostro_Acceso = true;
		bloque_Acceso.classList.remove('d-none');
		bloque_Perfil.classList.add('d-none');
		cargar_Cartelera();
		document.body.classList.remove('pagina_Cargando');
		return;
	}
	// recién inició sesión desde otra página: volver allá
	if (volver_Despues_Login()) return;
	// recién inició sesión en esta pantalla: el cliente va a la cartelera;
	// Administrador y Organizador, directo al área administrativa
	if (mostro_Acceso && !registrando) {
		document.location.href = (perfil.rol === 'Administrador' || perfil.rol === 'Organizador') ? 'admin_Catalogo.html' : 'cartelera.html';
		return;
	}

	bloque_Acceso.classList.add('d-none');
	bloque_Perfil.classList.remove('d-none');
	document.body.classList.remove('pagina_Cargando');
	mostrar_Perfil(perfil);

	if (perfil.rol === 'Administrador') {
		bloque_Roles.classList.remove('d-none');
		escuchar_Usuarios();
	}
});

// =========================================================
// INICIAR SESIÓN Y REGISTRARSE
// =========================================================
form_Login.addEventListener('submit', function (e) {
	e.preventDefault();
	const boton = document.querySelector('#btn_Login');
	boton.disabled = true;
	// "Recordarme": la sesión queda guardada en el navegador; si no, se cierra al cerrar la pestaña
	const persistencia = document.querySelector('#chk_Recordarme').checked
		? firebase.auth.Auth.Persistence.LOCAL
		: firebase.auth.Auth.Persistence.SESSION;
	auth.setPersistence(persistencia).then(function () {
		return auth.signInWithEmailAndPassword(
			document.querySelector('#txt_Login_Correo').value.trim(),
			document.querySelector('#txt_Login_Clave').value
		);
	}).catch(function (error) {
		alert('No se pudo iniciar sesión: ' + mensaje_Error(error));
	}).finally(function () {
		boton.disabled = false;
	});
	// al iniciar sesión, sesion.js dispara "sesion_Lista" y se muestra el perfil
});

form_Registro.addEventListener('submit', function (e) {
	e.preventDefault();
	const boton = document.querySelector('#btn_Registro');
	const nombre = document.querySelector('#txt_Registro_Nombre').value.trim();
	boton.disabled = true;
	registrando = true;
	auth.createUserWithEmailAndPassword(
		document.querySelector('#txt_Registro_Correo').value.trim(),
		document.querySelector('#txt_Registro_Clave').value
	).then(function (credencial) {
		// el nombre también queda en Authentication (displayName)
		// sesion.js puede crear el perfil al mismo tiempo (sin nombre todavía),
		// por eso después se asegura el nombre con un update
		return credencial.user.updateProfile({ displayName: nombre })
			.then(function () { return asegurar_Perfil(credencial.user, nombre); })
			.then(function () { return db.collection('usuarios').doc(credencial.user.uid).update({ nombre: nombre }); });
	}).then(function () {
		if (perfil_Actual) {
			perfil_Actual.nombre = nombre;
			mostrar_Perfil(perfil_Actual);
			dibujar_Menu(perfil_Actual);
		}
		document.location.href = 'cartelera.html';
	}).catch(function (error) {
		registrando = false;
		alert('No se pudo crear la cuenta: ' + mensaje_Error(error));
	}).finally(function () {
		boton.disabled = false;
	});
});

btn_Google.addEventListener('click', function () {
	auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())
		.then(function (resultado) {
			return asegurar_Perfil(resultado.user, resultado.user.displayName);
		})
		.catch(function (error) {
			if (error.code !== 'auth/popup-closed-by-user') alert('No se pudo ingresar con Google: ' + mensaje_Error(error));
		});
});

// ¿Olvidaste tu contraseña? Firebase envía un correo para cambiarla
document.querySelector('#btn_Olvide').addEventListener('click', function () {
	const correo = document.querySelector('#txt_Login_Correo').value.trim();
	if (!correo) {
		alert('Escriba su correo electrónico y vuelva a tocar "¿Olvidaste tu contraseña?".');
		document.querySelector('#txt_Login_Correo').focus();
		return;
	}
	auth.sendPasswordResetEmail(correo)
		.then(function () {
			mostrar_Notificacion('Revise su correo', 'Si existe una cuenta con ' + correo + ', le enviamos un enlace para cambiar la contraseña.', 'info');
		})
		.catch(function (error) {
			alert('No se pudo enviar el correo: ' + mensaje_Error(error));
		});
});

// mensajes de Firebase en español para los errores más comunes
function mensaje_Error(error) {
	const mensajes = {
		'auth/invalid-credential': 'Correo o contraseña incorrectos.',
		'auth/wrong-password': 'Correo o contraseña incorrectos.',
		'auth/user-not-found': 'No existe una cuenta con ese correo.',
		'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
		'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
		'auth/invalid-email': 'El correo no es válido.',
		'auth/too-many-requests': 'Demasiados intentos. Espere un momento e intente de nuevo.'
	};
	return mensajes[error.code] || error.message;
}

// =========================================================
// MI PERFIL
// =========================================================
function mostrar_Perfil(perfil) {
	document.querySelector('#lbl_Nombre').textContent = perfil.nombre;
	document.querySelector('#lbl_Correo').textContent = perfil.correo;
	document.querySelector('#lbl_Rol').textContent = perfil.rol;
	document.querySelector('#lbl_Puntos').textContent = (perfil.puntos || 0).toLocaleString('es-CR') + ' puntos';
	document.querySelector('#txt_Nombre').value = perfil.nombre;
	document.querySelector('#txt_Biografia').value = perfil.biografia || '';

	const img_Foto = document.querySelector('#img_Foto');
	const lbl_Inicial = document.querySelector('#lbl_Inicial');
	if (perfil.foto_Url) {
		img_Foto.src = perfil.foto_Url;
		img_Foto.classList.remove('d-none');
		lbl_Inicial.classList.add('d-none');
	} else {
		lbl_Inicial.textContent = (perfil.nombre || '?').charAt(0).toUpperCase();
	}
}

form_Perfil.addEventListener('submit', function (e) {
	e.preventDefault();
	const archivo_Foto = document.querySelector('#txt_Foto').files[0];
	const archivo_Banner = document.querySelector('#txt_Banner').files[0];
	for (const archivo of [archivo_Foto, archivo_Banner]) {
		if (archivo && (!archivo.type.startsWith('image/') || archivo.size > TAMANO_MAXIMO)) {
			alert('Las imágenes deben ser de tipo imagen y pesar menos de 3 MB.');
			return;
		}
	}

	const boton = document.querySelector('#btn_Guardar_Perfil');
	boton.disabled = true;
	const datos = {
		nombre: document.querySelector('#txt_Nombre').value.trim(),
		biografia: document.querySelector('#txt_Biografia').value.trim()
	};

	Promise.all([
		archivo_Foto ? subir_Imagen_Usuario(archivo_Foto, 'foto') : null,
		archivo_Banner ? subir_Imagen_Usuario(archivo_Banner, 'banner') : null
	]).then(function (urls) {
		if (urls[0]) datos.foto_Url = urls[0];
		if (urls[1]) datos.banner_Url = urls[1];
		return db.collection('usuarios').doc(perfil_Actual.uid).update(datos);
	}).then(function () {
		Object.assign(perfil_Actual, datos);
		mostrar_Perfil(perfil_Actual);
		dibujar_Menu(perfil_Actual);
		form_Perfil.querySelector('#txt_Foto').value = '';
		form_Perfil.querySelector('#txt_Banner').value = '';
		mostrar_Notificacion('Perfil actualizado', 'Sus cambios se guardaron.', 'success');
	}).catch(function (error) {
		alert('No se pudo guardar el perfil: ' + error.message);
	}).finally(function () {
		boton.disabled = false;
	});
});

// sube la imagen al bucket "imagenes" de Supabase (mismo patrón que Eventos) y devuelve la URL
function subir_Imagen_Usuario(archivo, tipo) {
	const extension = archivo.name.includes('.') ? archivo.name.split('.').pop().toLowerCase() : 'jpg';
	const ruta = 'usuarios/' + perfil_Actual.uid + '_' + tipo + '_' + Date.now() + '.' + extension;
	const bucket = clienteSupabase.storage.from('imagenes');
	return bucket.upload(ruta, archivo).then(function (respuesta) {
		if (respuesta.error) throw new Error('Supabase: ' + respuesta.error.message);
		return bucket.getPublicUrl(ruta).data.publicUrl;
	});
}

// =========================================================
// USUARIOS Y ROLES (solo Administrador)
// =========================================================
function escuchar_Usuarios() {
	if (cancelar_Usuarios) return;
	cancelar_Usuarios = db.collection('usuarios').orderBy('nombre').onSnapshot(function (consulta) {
		lista_Usuarios = consulta.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
		mostrar_Usuarios();
	}, function (error) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="4" class="text-danger">Error al cargar: ' + escapar_Texto(error.message) + '</td></tr>';
	});
}

cbo_Filtro_Rol.addEventListener('change', mostrar_Usuarios);

function mostrar_Usuarios() {
	const rol = cbo_Filtro_Rol.value;
	const filtrados = lista_Usuarios.filter(u => !rol || u.rol === rol);
	if (filtrados.length === 0) {
		tabla_Usuarios.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No hay usuarios para mostrar.</td></tr>';
		return;
	}
	tabla_Usuarios.innerHTML = filtrados.map(function (u) {
		// el Administrador no puede cambiarse su propio rol (para no perder el acceso)
		const es_Propio = u.id === perfil_Actual.uid;
		const opciones = ['Cliente', 'Organizador', 'Administrador'].map(r =>
			'<option' + (r === u.rol ? ' selected' : '') + '>' + r + '</option>').join('');
		return '<tr>' +
			'<td>' + escapar_Texto(u.nombre) + (es_Propio ? ' <span class="badge bg-secondary">usted</span>' : '') + '</td>' +
			'<td class="small">' + escapar_Texto(u.correo) + '</td>' +
			'<td>' + (u.puntos || 0).toLocaleString('es-CR') + '</td>' +
			'<td><select class="form-select form-select-sm" onchange="cambiar_Rol(\'' + u.id + '\', this)"' +
				(es_Propio ? ' disabled' : '') + '>' + opciones + '</select></td>' +
		'</tr>';
	}).join('');
}

function cambiar_Rol(uid, combo) {
	combo.disabled = true;
	db.collection('usuarios').doc(uid).update({ rol: combo.value })
		.then(function () {
			mostrar_Notificacion('Rol actualizado', 'El usuario ahora es ' + combo.value + '.', 'success');
		})
		.catch(function (error) {
			alert('No se pudo cambiar el rol: ' + error.message);
		})
		.finally(function () {
			combo.disabled = false;
		});
}
