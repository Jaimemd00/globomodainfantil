/* Portada: familias por edad, tres carruseles y datos de la tienda física. */

const GARANTIAS = [
  ['camion', 'Envío en 24-48 h', 'Gratis desde 49 €'],
  ['tienda', 'Recogida gratis', 'En la tienda de Écija'],
  ['cambio', 'Cambios en 30 días', 'También en el mostrador'],
  ['telefono', 'Te atendemos', '626 34 70 20']
];

const DATOS_TIENDA = [
  ['ubicacion', 'Plaza Giles y Rubio', 'Écija (Sevilla), 41400'],
  ['reloj', 'Lunes a sábado', '10:00-14:00 y 17:30-20:30'],
  ['telefono', '626 34 70 20', 'También por WhatsApp']
];

function pintarGarantias() {
  GARANTIAS.forEach(([icono, titulo, texto], i) => {
    const nodo = document.getElementById(`g${i + 1}`);
    if (nodo) nodo.innerHTML = `${ICONOS[icono]}<strong>${titulo}</strong><span>${texto}</span>`;
  });

  const host = document.getElementById('datos-tienda');
  if (host) {
    host.innerHTML = DATOS_TIENDA.map(
      ([icono, titulo, texto]) => `
      <div class="tienda-fisica__dato">
        ${ICONOS[icono]}
        <div><strong>${titulo}</strong><span style="color:var(--tinta-45);font-size:.92rem">${texto}</span></div>
      </div>`
    ).join('');
  }
}

/* Tintes suaves que se superponen a cada portada de familia, para que la
   banda tenga ritmo aunque todas las fotos vengan del mismo fondo claro. */
const TINTES = ['#FCE0EA', '#CDF0E6', '#E6DCF0', '#FBEECD', '#FCE0EA', '#CDF0E6', '#E6DCF0'];

/* =======================================================================
   SIN REPETIDOS EN LA PORTADA
   Un mismo artículo sale UNA sola vez en toda la portada. Las secciones se
   reparten los artículos en el orden en que aparecen en la página:
     escaparate → portadas de familia → Novedades → Favoritas → Ceremonia
   Si un artículo ya salió más arriba, la sección siguiente lo salta y coge
   el siguiente. Todas las consultas salen a la vez al cargar (la portada no
   tarda más); solo el reparto se hace en orden.
   ======================================================================= */
const mostrados = new Set();

/** Hasta `max` artículos de la lista que no hayan salido ya; los marca como vistos. */
function tomarUnicos(lista, max) {
  const elegidos = [];
  for (const p of lista) {
    if (elegidos.length >= max) break;
    if (mostrados.has(p.id)) continue;
    mostrados.add(p.id);
    elegidos.push(p);
  }
  return elegidos;
}

/* Lanza una consulta ya y deja la promesa lista para usarla más tarde (el
   catch vacío solo evita el aviso del navegador; el error se trata donde se usa). */
function pedir(consulta) {
  const promesa = API.get(consulta).then((r) => r.productos || []);
  promesa.catch(() => {});
  return promesa;
}

const PEDIDOS = {
  novedades: pedir('/productos?novedad=1&porPagina=24&orden=novedades'),
  destacados: pedir('/productos?destacado=1&porPagina=24'),
  ceremonia: pedir('/productos?categoria=ceremonia&porPagina=24')
};

/**
 * Escaparate del hero.
 *
 * Muestra una foto grande que va rotando. Lo que sale lo controla la tienda
 * desde el panel: aparecen los artículos marcados como NOVEDAD, y si no hay
 * ninguno, los destacados. Así se cambia el escaparate sin tocar código.
 */
async function pintarEscaparate() {
  const host = document.getElementById('escaparate');
  if (!host) return;
  host.innerHTML = '<p class="escaparate__aviso">Cargando…</p>';

  try {
    let productos = tomarUnicos(await PEDIDOS.novedades, 6);
    if (productos.length < 2) {
      productos.forEach((p) => mostrados.delete(p.id)); // se devuelven: no salen aquí
      productos = tomarUnicos(await PEDIDOS.destacados, 6);
    }
    if (!productos.length) {
      /* Sin artículos no hay nada que enseñar, pero se dice en pantalla: si el
         hueco se oculta sin más, parece que la web está rota y no hay forma de
         saber que lo que falta es cargar el catálogo. */
      host.innerHTML = `<p class="escaparate__aviso">
        No hay artículos publicados todavía.<br>Carga el catálogo con <strong>npm run seed</strong>.</p>`;
      return;
    }

    host.innerHTML = `
      <span class="escaparate__marca">Novedad</span>
      ${productos
        .map(
          (p, i) => `
        <a class="escaparate__foto ${i === 0 ? 'activa' : ''}" href="/producto?slug=${encodeURIComponent(p.slug)}"
           ${i === 0 ? '' : 'aria-hidden="true" tabindex="-1"'}>
          <img src="${esc(p.imagen)}" alt="${esc(p.nombre)}" ${i === 0 ? '' : 'loading="lazy"'} width="600" height="750">
          <span class="escaparate__pie">
            <span class="escaparate__nombre">${esc(p.nombre)}</span>
            <span class="escaparate__precio">${eur(p.precio)}</span>
          </span>
        </a>`
        )
        .join('')}
      <div class="escaparate__puntos" role="tablist" aria-label="Artículos en el escaparate">
        ${productos
          .map((p, i) => `<button class="escaparate__punto" role="tab" data-i="${i}"
             aria-current="${i === 0}" aria-label="Ver ${esc(p.nombre)}"></button>`)
          .join('')}
      </div>`;

    const fotos = [...host.querySelectorAll('.escaparate__foto')];
    const puntos = [...host.querySelectorAll('.escaparate__punto')];
    let actual = 0;

    const mostrar = (i) => {
      actual = (i + fotos.length) % fotos.length;
      fotos.forEach((f, n) => {
        const activa = n === actual;
        f.classList.toggle('activa', activa);
        f.toggleAttribute('aria-hidden', !activa);
        f.tabIndex = activa ? 0 : -1;
      });
      puntos.forEach((b, n) => b.setAttribute('aria-current', String(n === actual)));
    };

    puntos.forEach((b) => b.addEventListener('click', () => { mostrar(Number(b.dataset.i)); reiniciar(); }));

    /* Quien prefiere menos movimiento no ve la rotación automática.
       Se consulta de forma defensiva: no todos los entornos traen matchMedia,
       y una excepción aquí dejaba la portada sin escaparate. */
    const quieto = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    let reloj = null;
    const arrancar = () => { if (!quieto && fotos.length > 1) reloj = setInterval(() => mostrar(actual + 1), 5000); };
    const parar = () => { if (reloj) clearInterval(reloj); reloj = null; };
    const reiniciar = () => { parar(); arrancar(); };

    host.addEventListener('mouseenter', parar);
    host.addEventListener('mouseleave', arrancar);
    host.addEventListener('focusin', parar);
    host.addEventListener('focusout', arrancar);
    arrancar();
  } catch (error) {
    /* Si algo falla se dice en pantalla y en la consola. Ocultarlo dejaba un
       hueco mudo imposible de diagnosticar desde fuera. */
    console.error('No se ha podido montar el escaparate:', error);
    host.innerHTML = `<p class="escaparate__aviso">
      No se ha podido cargar el escaparate.<br>
      <small>${esc(error.message)}</small><br>
      <small>Abre <strong>/revision.html</strong> para ver qué falla.</small></p>`;
  }
}

async function pintarFamilias() {
  const host = document.getElementById('familias');
  try {
    const { categorias } = await API.get('/categorias');
    const visibles = categorias.filter((c) => c.total > 0);

    /* Una portada por familia: un artículo destacado de esa familia que no
       haya salido ya en la portada; si no queda ninguno, cualquiera de la
       familia sin repetir. Solo si la familia no tiene ninguno libre se
       repite foto, para no dejar la tarjeta en blanco. */
    const candidatos = await Promise.all(
      visibles.map((c) =>
        Promise.all([
          pedir(`/productos?categoria=${c.slug}&porPagina=12&destacado=1`),
          pedir(`/productos?categoria=${c.slug}&porPagina=12`)
        ]).then(([dest, todos]) => [...dest, ...todos])
      )
    );
    const portadas = candidatos.map((lista) => {
      const [libre] = tomarUnicos(lista, 1);
      return (libre || lista[0])?.imagen || '/img/productos/generico.svg';
    });

    host.innerHTML = visibles
      .map(
        (c, i) => `
      <a class="familia-ancha" href="/tienda?categoria=${c.slug}">
        <div class="familia-ancha__medio">
          <img src="${portadas[i]}" alt="${esc(c.nombre)}" loading="lazy" width="600" height="750">
          <span class="familia-ancha__tinte" style="background:${TINTES[i % TINTES.length]}"></span>
          <span class="familia-ancha__conteo">${c.total} ${c.total === 1 ? 'artículo' : 'artículos'}</span>
        </div>
        <div class="familia-ancha__pie">
          <div>
            <div class="familia-ancha__nombre">${esc(c.nombre)}</div>
            <div class="familia-ancha__edad">${esc(c.edad || '')}</div>
          </div>
          <span class="familia-ancha__ir" aria-hidden="true">→</span>
        </div>
      </a>`
      )
      .join('');
  } catch (e) {
    host.innerHTML = `<p class="cargando">${esc(e.message)}</p>`;
  }
}

/* Pinta un carrusel con los artículos que aún no han salido en la portada.
   Si se queda sin ninguno (todos estaban ya más arriba), la sección entera
   se oculta en vez de enseñar un carrusel vacío o repetido. */
async function cargarCarrusel(hostId, id, pedido, vacio) {
  const host = document.getElementById(hostId);
  if (!host) return;
  try {
    const productos = tomarUnicos(await pedido, 10);
    const seccion = host.closest('section');
    if (!productos.length && seccion) {
      seccion.style.display = 'none';
      return;
    }
    pintarCarrusel(id, productos, vacio);
  } catch (e) {
    pintarCarrusel(id, [], e.message);
  }
}

/* Promo de campaña (Halloween, Navidad…). La imagen y los textos
   vienen de comun.js, así que para cambiar una promo solo se toca aquel sitio. */
function pintarPromoHero() {
  const host = document.getElementById('promo-hero');
  if (!host || typeof heroActivo !== 'function') return;

  /* Sin campaña activa no se pinta nada: la portada ya tiene su hero y no
     tiene sentido repetir otro debajo. */
  if (typeof campanaActiva === 'function' && !campanaActiva()) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  const h = heroActivo();
  host.classList.add(`promo-hero--${h.id}`);

  /* Si la promo ya enseña el código del club, la banda del club sobra. */
  if (h.codigo === 'BIENVENIDA10') {
    const club = document.querySelector('.club-banda');
    if (club) club.hidden = true;
  }
  if (campanaActiva()?.adornos) pintarNieve();

  if (h.formato === 'cupon') {
    pintarCupon(host, h);
    return;
  }
  if (h.arte) host.classList.add('promo-hero--rejilla');
  else if (h.imagen) host.style.backgroundImage = `url('${h.imagen}')`;
  host.innerHTML = `
    <span class="promo-hero__chispa promo-hero__chispa--1" aria-hidden="true"></span>
    <span class="promo-hero__chispa promo-hero__chispa--2" aria-hidden="true"></span>
    <span class="promo-hero__chispa promo-hero__chispa--3" aria-hidden="true"></span>
    <div class="contenedor">
      <div class="promo-hero__texto">
        ${h.badge ? `<span class="promo-hero__sticker">${esc(h.badge)}</span>` : ''}
        ${h.cejilla ? `<p class="promo-hero__cejilla">${esc(h.cejilla)}</p>` : ''}
        <h2 class="promo-hero__titulo">${esc(h.titulo)}</h2>
        <p class="promo-hero__entrada">${esc(h.texto)}</p>
        ${h.cuentaAtras && h.hasta ? '<div class="cuenta-atras" id="cuenta-atras" aria-live="off"></div>' : ''}
        ${h.codigo ? `
        <div class="ticket">
          <div class="ticket__info">
            <span class="ticket__etq">Tu código</span>
            <span class="ticket__codigo">${esc(h.codigo)}</span>
            ${h.codigoTexto ? `<span class="ticket__nota">${esc(h.codigoTexto)}</span>` : ''}
          </div>
          <button type="button" class="ticket__copiar" data-codigo="${esc(h.codigo)}">Copiar</button>
        </div>` : ''}
        <div class="promo-hero__botones">
          <a class="btn btn--acento btn--grande" href="${esc(h.href)}">${esc(h.cta)} <span aria-hidden="true">→</span></a>
          ${h.cta2 ? `<a class="btn btn--linea btn--grande promo-hero__cta2" href="${esc(h.href2)}">${esc(h.cta2)}</a>` : ''}
        </div>
      </div>
      ${h.arte ? `<div class="promo-hero__arte" aria-hidden="true"><img src="${esc(h.arte)}" alt="" width="740" height="465"></div>` : ''}
    </div>`;

  if (h.cuentaAtras && h.hasta) iniciarCuentaAtras(h.hasta);
  const boton = host.querySelector('.ticket__copiar');
  if (boton) boton.addEventListener('click', () => copiarCodigo(boton));
}

/* Promo con forma de cupón recortable: cuerpo (dibujo, texto, cuenta atrás)
   y matriz con el código, separados por la línea de puntos con unas tijeras. */
function pintarCupon(host, h) {
  host.classList.add('promo-hero--cupon');
  host.innerHTML = `
    <div class="cupon-promo">
      ${h.badge ? `<span class="cupon-promo__pegatina">${esc(h.badge)}</span>` : ''}
      <div class="cupon-promo__ticket">
        <div class="cupon-promo__cuerpo">
          ${h.arte ? `<img class="cupon-promo__arte" src="${esc(h.arte)}" alt="" aria-hidden="true" width="740" height="465">` : ''}
          <div class="cupon-promo__texto">
            ${h.cejilla ? `<p class="cupon-promo__cejilla">${esc(h.cejilla)}</p>` : ''}
            <h2 class="cupon-promo__titulo">${esc(h.titulo)}</h2>
            <p class="cupon-promo__entrada">${esc(h.texto)}</p>
            <div class="cupon-promo__pie">
              ${h.cuentaAtras && h.hasta ? '<div class="cuenta-atras" id="cuenta-atras" aria-live="off"></div>' : ''}
              ${h.fiestas ? pintarFiestas() : ''}
              <a class="cupon-promo__enlace" href="${esc(h.href)}">${esc(h.cta)} <span aria-hidden="true">→</span></a>
            </div>
          </div>
        </div>
        ${h.codigo ? `
        <div class="cupon-promo__matriz">
          <span class="cupon-promo__tijeras" aria-hidden="true">✂</span>
          <span class="cupon-promo__etq">Tu código</span>
          <span class="cupon-promo__codigo">${esc(h.codigo)}</span>
          ${h.codigoTexto ? `<span class="cupon-promo__nota">${h.codigoTexto.split(' · ').map((t) => `<span>${esc(t)}</span>`).join('')}</span>` : ''}
          <button type="button" class="ticket__copiar cupon-promo__copiar" data-codigo="${esc(h.codigo)}">Copiar código</button>
          ${h.cta2 ? `<a class="cupon-promo__usar" href="${esc(h.href2)}">${esc(h.cta2)}</a>` : ''}
        </div>` : ''}
      </div>
    </div>`;

  if (h.cuentaAtras && h.hasta) iniciarCuentaAtras(h.hasta);
  const boton = host.querySelector('.ticket__copiar');
  if (boton) boton.addEventListener('click', () => copiarCodigo(boton));
}

/* Contador navideño: "Faltan 7 días para Nochebuena", y después de Navidad,
   para Reyes. Es un adorno: no marca el final de ninguna oferta. */
function pintarFiestas(hoy = new Date()) {
  const y = hoy.getFullYear();
  const dia = new Date(y, hoy.getMonth(), hoy.getDate());
  const fechas = [
    [new Date(y, 11, 24), 'Nochebuena', '¡Hoy es Nochebuena!'],
    [new Date(y, 11, 25), null, '¡Feliz Navidad!'],
    [new Date(y, 11, 31), null, '¡Feliz Nochevieja!'],
    [new Date(y + 1, 0, 6), 'Reyes', '¡Felices Reyes!'],
    [new Date(y, 0, 6), 'Reyes', '¡Felices Reyes!']
  ];
  let texto = '';
  for (const [f, nombre, hoyTexto] of fechas) {
    const dias = Math.round((f - dia) / 86400000);
    if (dias === 0) { texto = hoyTexto; break; }
    if (nombre && dias > 0 && dias < 40) {
      texto = `Faltan <strong>${dias}</strong> ${dias === 1 ? 'día' : 'días'} para ${nombre}`;
      break;
    }
  }
  return texto ? `<p class="fiestas"><span aria-hidden="true">🎁</span> ${texto}</p>` : '';
}

/* Nieve suave sobre el hero de la portada (solo con adornos de campaña).
   Copos de CSS, sin imágenes; con "reducir movimiento" no se pinta. */
function pintarNieve() {
  const hero = document.querySelector('.hero');
  if (!hero || hero.querySelector('.nieve')) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const capa = document.createElement('div');
  capa.className = 'nieve';
  capa.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 22; i++) {
    const copo = document.createElement('span');
    const tam = 4 + Math.random() * 6;
    copo.style.cssText =
      `left:${(Math.random() * 100).toFixed(1)}%;width:${tam.toFixed(1)}px;height:${tam.toFixed(1)}px;` +
      `animation-duration:${(9 + Math.random() * 9).toFixed(1)}s;animation-delay:-${(Math.random() * 18).toFixed(1)}s;` +
      `--deriva:${(Math.random() * 60 - 30).toFixed(0)}px;opacity:${(0.55 + Math.random() * 0.4).toFixed(2)}`;
    capa.appendChild(copo);
  }
  hero.prepend(capa);
}

/* Cuenta atrás hasta el final (23:59:59, hora de la tienda) del último día de
   la campaña. Cuando llega a cero se quita sola. */
function iniciarCuentaAtras(hasta) {
  const caja = document.getElementById('cuenta-atras');
  if (!caja) return;
  const [mes, dia] = hasta.split('-').map(Number);
  const ahora = new Date();
  let fin = new Date(ahora.getFullYear(), mes - 1, dia, 23, 59, 59);
  if (fin < ahora && mes === 1) fin = new Date(ahora.getFullYear() + 1, mes - 1, dia, 23, 59, 59);

  const pintar = () => {
    const resta = fin - new Date();
    if (resta <= 0) { caja.remove(); return false; }
    const d = Math.floor(resta / 86400000);
    const h = Math.floor((resta % 86400000) / 3600000);
    const m = Math.floor((resta % 3600000) / 60000);
    const casilla = (n, t) => `<span class="cuenta-atras__casilla"><strong>${String(n).padStart(2, '0')}</strong><small>${t}</small></span>`;
    caja.innerHTML = `<span class="cuenta-atras__etq">Termina en</span>${casilla(d, d === 1 ? 'día' : 'días')}${casilla(h, 'horas')}${casilla(m, 'min')}`;
    caja.setAttribute('aria-label', `Termina en ${d} días, ${h} horas y ${m} minutos`);
    return true;
  };
  if (pintar()) {
    const reloj = setInterval(() => { if (!pintar()) clearInterval(reloj); }, 30000);
  }
}

/* Copia el código y lo deja guardado para que el checkout lo aplique solo. */
async function copiarCodigo(boton) {
  const codigo = boton.dataset.codigo;
  try { localStorage.setItem('globo_cupon', codigo); } catch (_) {}
  let copiado = false;
  try {
    await navigator.clipboard.writeText(codigo);
    copiado = true;
  } catch (_) {
    /* Navegadores sin portapapeles: se selecciona el texto para copiarlo a mano. */
    const nodo = boton.closest('.ticket')?.querySelector('.ticket__codigo');
    if (nodo) {
      const rango = document.createRange();
      rango.selectNodeContents(nodo);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(rango);
    }
  }
  if (!boton.dataset.texto) boton.dataset.texto = boton.textContent;
  boton.textContent = copiado ? '¡Copiado!' : 'Guardado';
  boton.classList.add('ticket__copiar--ok');
  setTimeout(() => { boton.textContent = boton.dataset.texto; boton.classList.remove('ticket__copiar--ok'); }, 2500);
  if (typeof avisar === 'function') {
    avisar(`Código ${codigo} ${copiado ? 'copiado' : 'guardado'}: se aplicará solo al pagar en las prendas a precio normal.`, 'ok');
  }
}

pintarPromoHero();
pintarGarantias();

const CARRUSELES = [
  ['carrusel-novedades', 'novedades', PEDIDOS.novedades, 'Pronto habrá novedades.'],
  ['carrusel-destacados', 'destacados', PEDIDOS.destacados, 'Aún no hay favoritas.'],
  ['carrusel-ceremonia', 'ceremonia', PEDIDOS.ceremonia, 'Pregunta en la tienda por ceremonia.']
];

/* Los esqueletos de carga salen ya; el reparto de artículos va en el orden
   de la página para que nada se repita (las consultas ya están en marcha). */
CARRUSELES.forEach(([hostId, id]) => {
  const host = document.getElementById(hostId);
  if (host) host.innerHTML = armazonCarrusel(id);
});

(async () => {
  await pintarEscaparate();
  await pintarFamilias();
  for (const args of CARRUSELES) await cargarCarrusel(...args);
})();
