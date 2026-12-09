// =========================================================
// Tickets Sadi - Módulo de Usuarios (Saray)
// Método 1: correo y contraseña. Método 2 (adicional): Google.
// Perfil: nombre, biografía, foto y banner (imágenes en Supabase).
// (los roles ahora se cambian en el área administrativa: admin_Usuarios.html)
// Usa perfil_Actual, asegurar_Perfil y volver_Despues_Login de sesion.js
// =========================================================
var db = firebase.apps[0].firestore();
var auth = firebase.apps[0].auth();

const TAMANO_MAXIMO = 3 * 1024 * 1024;   // 3 MB por imagen

const bloque_Acceso = document.querySelector('#bloque_Acceso');
const bloque_Perfil = document.querySelector('#bloque_Perfil');
const form_Login = document.querySelector('#form_Login');
const form_Registro = document.querySelector('#form_Registro');
const form_Perfil = document.querySelector('#form_Perfil');
const btn_Google = document.querySelector('#btn_Google');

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
});

// =========================================================
// INICIAR SESIÓN Y REGISTRARSE
// =========================================================
// Saray: los errores se muestran en el mismo campo (borde rojo y explicación debajo), sin ventanas
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function error_Campo(id_Campo, id_Error, mensaje) {
	const campo = id_Campo ? document.querySelector('#' + id_Campo) : null;
	const caja = document.querySelector('#' + id_Error);
	if (campo) campo.classList.toggle('is-invalid', !!mensaje);
	caja.innerHTML = mensaje ? '<i class="bi bi-exclamation-circle"></i> ' + escapar_Texto(mensaje) : '';
	return !mensaje;
}

function limpiar_Errores(form) {
	form.querySelectorAll('.is-invalid').forEach(c => c.classList.remove('is-invalid'));
	form.querySelectorAll('.error_Campo').forEach(c => { c.innerHTML = ''; });
	document.querySelector('#err_Google').innerHTML = '';
}

// al escribir de nuevo en un campo se quita su error
[['txt_Login_Correo', 'err_Login_Correo'], ['txt_Login_Clave', 'err_Login_Clave'],
 ['txt_Registro_Nombre', 'err_Registro_Nombre'], ['txt_Registro_Correo', 'err_Registro_Correo'], ['txt_Registro_Clave', 'err_Registro_Clave']]
	.forEach(function (par) {
		document.querySelector('#' + par[0]).addEventListener('input', function () { error_Campo(par[0], par[1], ''); });
	});

function validar_Correo(id_Campo, id_Error) {
	const correo = document.querySelector('#' + id_Campo).value.trim();
	if (!correo) return error_Campo(id_Campo, id_Error, 'Escribe tu correo electrónico.');
	if (!CORREO_VALIDO.test(correo)) return error_Campo(id_Campo, id_Error, 'El correo no es válido. Revisa que tenga @ y un dominio, por ejemplo tu@correo.com.');
	return error_Campo(id_Campo, id_Error, '');
}

// pone el error de Firebase en el campo que corresponde
function error_Firebase(error, modo) {
	const msj = mensaje_Error(error);
	const correo = modo === 'login' ? ['txt_Login_Correo', 'err_Login_Correo'] : ['txt_Registro_Correo', 'err_Registro_Correo'];
	const clave = modo === 'login' ? ['txt_Login_Clave', 'err_Login_Clave'] : ['txt_Registro_Clave', 'err_Registro_Clave'];
	switch (error.code) {
		case 'auth/invalid-credential':
		case 'auth/wrong-password':
			document.querySelector('#' + correo[0]).classList.add('is-invalid');
			return error_Campo(clave[0], clave[1], msj);
		case 'auth/weak-password':
			return error_Campo(clave[0], clave[1], msj);
		case 'auth/user-not-found':
		case 'auth/email-already-in-use':
		case 'auth/invalid-email':
			return error_Campo(correo[0], correo[1], msj);
		default:
			return error_Campo(null, modo === 'login' ? 'err_Login_General' : 'err_Registro_General', msj);
	}
}

form_Login.addEventListener('submit', function (e) {
	e.preventDefault();
	limpiar_Errores(form_Login);
	let valido = validar_Correo('txt_Login_Correo', 'err_Login_Correo');
	if (!document.querySelector('#txt_Login_Clave').value) valido = error_Campo('txt_Login_Clave', 'err_Login_Clave', 'Escribe tu contraseña.') && valido;
	if (!valido) { form_Login.querySelector('.is-invalid').focus(); return; }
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
		error_Firebase(error, 'login');
	}).finally(function () {
		boton.disabled = false;
	});
	// al iniciar sesión, sesion.js dispara "sesion_Lista" y se muestra el perfil
});

form_Registro.addEventListener('submit', function (e) {
	e.preventDefault();
	const boton = document.querySelector('#btn_Registro');
	const nombre = document.querySelector('#txt_Registro_Nombre').value.trim();
	limpiar_Errores(form_Registro);
	let valido = error_Campo('txt_Registro_Nombre', 'err_Registro_Nombre', nombre ? '' : 'Escribe tu nombre completo.');
	valido = validar_Correo('txt_Registro_Correo', 'err_Registro_Correo') && valido;
	const clave = document.querySelector('#txt_Registro_Clave').value;
	if (!clave) valido = error_Campo('txt_Registro_Clave', 'err_Registro_Clave', 'Crea una contraseña.') && valido;
	else if (clave.length < 6) valido = error_Campo('txt_Registro_Clave', 'err_Registro_Clave', 'La contraseña debe tener al menos 6 caracteres (llevas ' + clave.length + ').') && valido;
	if (!valido) { form_Registro.querySelector('.is-invalid').focus(); return; }
	boton.disabled = true;
	registrando = true;
	auth.createUserWithEmailAndPassword(
		document.querySelector('#txt_Registro_Correo').value.trim(),
		document.querySelector('#txt_Registro_Clave').value
	).then(function (credencial) {
		// el nombre también queda en Authentication (displayName)
		// sesion.js puede crear el perfil al mismo tiempo (sin nombre todavía),
		// por eso después se asegura el nombre con un update
		// enlace para verificar el correo (si es falso, simplemente nunca se verifica)
		credencial.user.sendEmailVerification().catch(function () {});
		return credencial.user.updateProfile({ displayName: nombre })
			.then(function () { return asegurar_Perfil(credencial.user, nombre); })
			.then(function () { return db.collection('usuarios').doc(credencial.user.uid).update({ nombre: nombre }); });
	}).then(function () {
		if (perfil_Actual) {
			perfil_Actual.nombre = nombre;
			mostrar_Perfil(perfil_Actual);
			dibujar_Menu(perfil_Actual);
		}
		// en la cartelera se avisa que se envió el enlace de verificación
		try { sessionStorage.setItem('aviso_Verificacion', '1'); } catch (e) { /* sin almacenamiento */ }
		document.location.href = 'cartelera.html';
	}).catch(function (error) {
		registrando = false;
		error_Firebase(error, 'registro');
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
			if (error.code !== 'auth/popup-closed-by-user') error_Campo(null, 'err_Google', 'No se pudo ingresar con Google: ' + mensaje_Error(error));
		});
});

// ¿Olvidaste tu contraseña? Firebase envía un correo para cambiarla
document.querySelector('#btn_Olvide').addEventListener('click', function () {
	const correo = document.querySelector('#txt_Login_Correo').value.trim();
	if (!correo || !CORREO_VALIDO.test(correo)) {
		error_Campo('txt_Login_Correo', 'err_Login_Correo', correo
			? 'El correo no es válido. Corrígelo y vuelve a tocar "¿Olvidaste tu contraseña?".'
			: 'Escribe tu correo y vuelve a tocar "¿Olvidaste tu contraseña?".');
		document.querySelector('#txt_Login_Correo').focus();
		return;
	}
	auth.sendPasswordResetEmail(correo)
		.then(function () {
			mostrar_Notificacion('Revise su correo', 'Si existe una cuenta con ' + correo + ', le enviamos un enlace para cambiar la contraseña.', 'info');
		})
		.catch(function (error) {
			error_Campo('txt_Login_Correo', 'err_Login_Correo', 'No se pudo enviar el correo: ' + mensaje_Error(error));
		});
});

// mensajes de Firebase en español para los errores más comunes
function mensaje_Error(error) {
	const mensajes = {
		'auth/invalid-credential': 'El correo o la contraseña no son correctos. Revísalos e intenta de nuevo.',
		'auth/wrong-password': 'El correo o la contraseña no son correctos. Revísalos e intenta de nuevo.',
		'auth/network-request-failed': 'No hay conexión a internet. Revisa tu conexión e intenta de nuevo.',
		'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.',
		'auth/user-not-found': 'No existe una cuenta con ese correo.',
		'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo.',
		'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
		'auth/invalid-email': 'El correo no es válido.',
		'auth/too-many-requests': 'Demasiados intentos. Espere un momento e intente de nuevo.'
	};
	return mensajes[error.code] || error.message;
}

// =========================================================
// MI CUENTA: editar el perfil con vista previa en vivo
// Validaciones: nombre obligatorio (máx. 60), biografía máx. 120,
// imágenes de tipo imagen y de menos de 3 MB. "Guardar" solo se activa si hay cambios.
// =========================================================
const txt_Nombre = document.querySelector('#txt_Nombre');
const txt_Biografia = document.querySelector('#txt_Biografia');
const txt_Foto = document.querySelector('#txt_Foto');
const txt_Banner = document.querySelector('#txt_Banner');
const btn_Guardar_Perfil = document.querySelector('#btn_Guardar_Perfil');
const btn_Descartar = document.querySelector('#btn_Descartar');
var archivo_Foto = null;     // imágenes elegidas que todavía no se guardan
var archivo_Banner = null;

function mostrar_Perfil(perfil) {
	txt_Nombre.value = perfil.nombre || '';
	txt_Biografia.value = perfil.biografia || '';
	document.querySelector('#txt_Correo').value = perfil.correo || '';
	archivo_Foto = null;
	archivo_Banner = null;
	txt_Foto.value = '';
	txt_Banner.value = '';

	const gestor = perfil.rol === 'Administrador' || perfil.rol === 'Organizador';
	document.querySelector('#lbl_Rol').textContent = perfil.rol;
	document.querySelector('#lbl_Puntos').classList.toggle('d-none', gestor);   // los gestores no juntan puntos
	document.querySelector('#num_Puntos').textContent = (perfil.puntos || 0).toLocaleString('es-CR');
	document.querySelector('#lbl_Tipo_Cuenta').textContent = {
		Cliente: 'Cliente: compra entradas, junta puntos y publica en el mural',
		Organizador: 'Organizador: crea y gestiona sus eventos',
		Administrador: 'Administrador: acceso total a la administración'
	}[perfil.rol] || perfil.rol;
	document.querySelector('#lbl_Desde').textContent = perfil.fecha_Creacion && perfil.fecha_Creacion.toDate
		? perfil.fecha_Creacion.toDate().toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

	// con Google no hay contraseña propia que cambiar
	const usuario = auth.currentUser;
	const con_Clave = !usuario || !usuario.providerData || usuario.providerData.some(p => p.providerId === 'password');
	document.querySelector('#lbl_Proveedor').textContent = con_Clave ? 'Correo y contraseña' : 'Cuenta de Google';
	document.querySelector('#btn_Cambiar_Clave').classList.toggle('d-none', !con_Clave);

	const volver = document.querySelector('#lnk_Volver');
	volver.href = gestor ? 'admin_Catalogo.html' : 'perfil.html';
	volver.innerHTML = (gestor ? 'Volver a administración' : 'Ver mi perfil') + ' <i class="bi bi-arrow-right"></i>';
	pintar_Vista();
}

// la tarjeta de arriba muestra lo que se está escribiendo y las imágenes elegidas
function pintar_Vista() {
	const nombre = txt_Nombre.value.trim();
	document.querySelector('#vista_Nombre').textContent = nombre || 'Tu nombre';
	document.querySelector('#vista_Bio').textContent = txt_Biografia.value.trim() || 'Sin biografía todavía.';
	document.querySelector('#cont_Nombre').textContent = txt_Nombre.value.length + '/60';
	document.querySelector('#cont_Biografia').textContent = txt_Biografia.value.length + '/120';
	document.querySelector('#lbl_Error_Nombre').textContent = nombre ? '' : 'El nombre es obligatorio.';

	const foto = archivo_Foto ? URL.createObjectURL(archivo_Foto) : (perfil_Actual && perfil_Actual.foto_Url);
	const banner = archivo_Banner ? URL.createObjectURL(archivo_Banner) : (perfil_Actual && perfil_Actual.banner_Url);
	document.querySelector('#vista_Foto').style.backgroundImage = foto ? 'url("' + foto + '")' : '';
	document.querySelector('#lbl_Inicial').textContent = foto ? '' : (nombre || '?').charAt(0).toUpperCase();
	document.querySelector('#vista_Banner').style.backgroundImage = banner ? 'url("' + banner + '")' : '';

	const nuevos = [archivo_Foto && 'Foto nueva', archivo_Banner && 'portada nueva'].filter(Boolean);
	document.querySelector('#lbl_Archivos').innerHTML = nuevos.length
		? '<i class="bi bi-image"></i> ' + nuevos.join(' y ') + ' lista para guardar.' : '';

	const hay_Cambios = !!perfil_Actual && (nombre !== (perfil_Actual.nombre || '') ||
		txt_Biografia.value.trim() !== (perfil_Actual.biografia || '') || !!archivo_Foto || !!archivo_Banner);
	btn_Guardar_Perfil.disabled = !hay_Cambios || !nombre;
	btn_Descartar.disabled = !hay_Cambios;
}

txt_Nombre.addEventListener('input', pintar_Vista);
txt_Biografia.addEventListener('input', pintar_Vista);

function elegir_Imagen(input, guardar) {
	input.addEventListener('change', function () {
		const archivo = input.files[0];
		if (!archivo) return;
		if (!archivo.type.startsWith('image/') || archivo.size > TAMANO_MAXIMO) {
			alert('La imagen debe ser una foto de menos de 3 MB.');
			input.value = '';
			return;
		}
		guardar(archivo);
		pintar_Vista();
	});
}
elegir_Imagen(txt_Foto, function (a) { archivo_Foto = a; });
elegir_Imagen(txt_Banner, function (a) { archivo_Banner = a; });

btn_Descartar.addEventListener('click', function () { mostrar_Perfil(perfil_Actual); });

form_Perfil.addEventListener('submit', function (e) {
	e.preventDefault();
	const datos = { nombre: txt_Nombre.value.trim().replace(/\s+/g, ' '), biografia: txt_Biografia.value.trim() };
	if (!datos.nombre) { pintar_Vista(); txt_Nombre.focus(); return; }

	btn_Guardar_Perfil.disabled = true;
	btn_Guardar_Perfil.textContent = 'Guardando…';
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
		mostrar_Notificacion('Perfil actualizado', 'Tus cambios se guardaron.', 'success');
	}).catch(function (error) {
		alert('No se pudo guardar el perfil: ' + error.message);
		pintar_Vista();
	}).finally(function () {
		btn_Guardar_Perfil.textContent = 'Guardar cambios';
	});
});

// cambiar la contraseña: Firebase envía un correo con el enlace (la contraseña nunca se escribe aquí)
document.querySelector('#btn_Cambiar_Clave').addEventListener('click', function () {
	const boton = this;
	boton.disabled = true;
	auth.sendPasswordResetEmail(perfil_Actual.correo)
		.then(function () {
			mostrar_Notificacion('Revisa tu correo', 'Te enviamos un enlace a ' + perfil_Actual.correo + ' para cambiar la contraseña.', 'success');
		})
		.catch(function (error) { alert('No se pudo enviar el correo: ' + mensaje_Error(error)); })
		.finally(function () { boton.disabled = false; });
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
// CORREO: verificado o no, y cambio de correo (Saray)
// Firebase manda los enlaces. Un correo falso nunca se verifica (se puede seguir usando la app).
// El cambio solo se aplica cuando la persona lo confirma desde el correo nuevo.
// =========================================================
function pintar_Estado_Correo() {
	const usuario = auth.currentUser;
	const caja = document.querySelector('#lbl_Estado_Correo');
	if (!usuario || !caja) return;
	const con_Clave = usuario.providerData.some(p => p.providerId === 'password');
	document.querySelector('#btn_Cambiar_Correo').classList.toggle('d-none', !con_Clave);   // con Google lo maneja Google
	if (usuario.emailVerified) {
		caja.innerHTML = '<span class="text-success"><i class="bi bi-patch-check-fill"></i> Correo verificado</span>';
	} else {
		caja.innerHTML = '<span class="text-warning"><i class="bi bi-exclamation-circle"></i> Correo sin verificar</span> ' +
			'<button type="button" class="btn btn-link btn-sm p-0 ms-2" id="btn_Reenviar_Verificacion">Enviar enlace de verificación</button>';
		document.querySelector('#btn_Reenviar_Verificacion').addEventListener('click', function () {
			const boton = this;
			boton.disabled = true;
			usuario.sendEmailVerification()
				.then(() => mostrar_Notificacion('Revisa tu correo', 'Te enviamos un enlace para verificar ' + usuario.email + '.', 'success'))
				.catch(error => alert('No se pudo enviar: ' + mensaje_Error(error)))
				.finally(() => { boton.disabled = false; });
		});
	}
}

document.addEventListener('sesion_Lista', function (e) { if (e.detail) pintar_Estado_Correo(); });

document.querySelector('#btn_Cambiar_Correo').addEventListener('click', function () {
	document.querySelector('#bloque_Cambio_Correo').classList.toggle('d-none');
	document.querySelector('#txt_Correo_Nuevo').focus();
});

document.querySelector('#btn_Enviar_Cambio').addEventListener('click', function () {
	const nuevo = document.querySelector('#txt_Correo_Nuevo').value.trim();
	const campo = document.querySelector('#txt_Correo_Nuevo');
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nuevo) || nuevo === auth.currentUser.email) {
		campo.classList.add('is-invalid');
		return;
	}
	campo.classList.remove('is-invalid');
	const boton = this;
	boton.disabled = true;
	auth.currentUser.verifyBeforeUpdateEmail(nuevo)
		.then(function () {
			document.querySelector('#bloque_Cambio_Correo').classList.add('d-none');
			mostrar_Notificacion('Revisa tu correo nuevo', 'Te enviamos un enlace a ' + nuevo + '. El cambio se hace cuando lo confirmes.', 'success');
		})
		.catch(function (error) {
			alert(error.code === 'auth/requires-recent-login'
				? 'Por seguridad, cierra sesión y vuelve a entrar antes de cambiar el correo.'
				: 'No se pudo enviar: ' + mensaje_Error(error));
		})
		.finally(function () { boton.disabled = false; });
});
