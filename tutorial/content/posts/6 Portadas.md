---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: subida-de-portadas
conToc: true
title : 6. Subida de portadas
date: 2026-12-14T10:00:00+01:00
---

Un catálogo de juegos sin carátulas queda un poco triste. Vamos a permitir que el administrador **suba una imagen** para cada juego.

## 6.1 ¿Por qué no funciona `express.urlencoded`?

Hasta ahora los formularios enviaban los datos como `application/x-www-form-urlencoded`: `titulo=Hades&anio=2020`. Sirve para texto, pero no para un fichero binario.

Para enviar ficheros, el formulario necesita `enctype="multipart/form-data"`:

```html
<form action="/juegos/3/portada" method="post" enctype="multipart/form-data">
  <input type="file" name="portada" accept="image/jpeg,image/png,image/webp,image/gif" required>
  <button type="submit" class="btn">Subir portada</button>
</form>
```

El navegador envía entonces el cuerpo dividido en **partes**, cada una con sus cabeceras:

```
------WebKitFormBoundaryABC123
Content-Disposition: form-data; name="portada"; filename="hades.jpg"
Content-Type: image/jpeg

(bytes de la imagen…)
------WebKitFormBoundaryABC123--
```

Express no sabe leer este formato. Usaremos **multer**, el middleware más habitual para esto (ya está en `package.json`).

> El atributo `accept` del `<input>` solo filtra los ficheros que **sugiere** el navegador. No es una protección: hay que comprobarlo en el servidor.

## 6.2 Configurar multer

En `src/juegos/juegos.upload.js`:

```js
import multer from 'multer';

// Tipos de imagen permitidos y la extensión que les ponemos.
// Nunca usamos el nombre original del fichero: podría traer "../" o una extensión peligrosa.
const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const MAX_MB = 2;

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `juego-${req.params.id}-${Date.now()}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (TIPOS[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, 'La portada debe ser una imagen JPG, PNG, WEBP o GIF'));
  },
}).single('portada'); // nombre del campo <input type="file" name="portada">
```

Vamos parte por parte:

* **`diskStorage`** guarda el fichero en disco. `destination` es la carpeta y `filename` decide el nombre.
* **El nombre lo ponemos nosotros**: `juego-3-1712345678901.jpg`. Si usáramos el nombre original, un atacante podría subir `../../app.js` o `virus.html`. El `Date.now()` hace que cada subida tenga un nombre distinto, y así el navegador no muestra la portada vieja que tenía en caché.
* **`limits.fileSize`**: sin límite, cualquiera podría llenarnos el disco subiendo ficheros de 10 GB.
* **`fileFilter`** decide si se acepta el fichero. Aquí comprobamos el **tipo MIME**.
* **`.single('portada')`**: esperamos un único fichero en el campo `portada`. multer lo deja en `req.file`.

Los errores de multer (por ejemplo, fichero demasiado grande) son de tipo `MulterError`. Los traducimos a nuestro `HttpError` 400 para que los trate el `errorHandler`:

```js
export function uploadPortada(req, res, next) {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? `La imagen no puede superar los ${MAX_MB} MB` : err.message;
      return next(new HttpError(400, msg));
    }
    next(err);
  });
}
```

### Servir las imágenes

Las guardamos en `src/public/uploads`. Como `app.js` ya sirve `public` como estáticos:

```js
app.use(express.static(path.join(dirname, 'public')));
```

el fichero `src/public/uploads/juego-3-1712345678901.jpg` se puede ver en `http://localhost:3000/uploads/juego-3-1712345678901.jpg`. En la base de datos guardamos **solo el nombre** del fichero, no la imagen.

> ¿Por qué no guardar la imagen en la base de datos? Se puede (columna `blob`), pero la base de datos crece mucho y cada imagen tiene que pasar por Node. Servir ficheros estáticos es mucho más eficiente. En producción se suelen guardar en un servicio aparte (Amazon S3, Cloudinary, Supabase Storage…).

## 6.3 Guardar la portada y borrar la anterior

En `juegos.service.js`:

```js
// Guarda el nombre del fichero subido y borra la portada anterior
export async function setPortada(id, fichero) {
  const juego = await findOne(id);
  const anterior = juego.portada;
  juego.portada = fichero;
  await repo().save(juego);
  await borrarPortada(anterior);
  return juego;
}
```

Y `borrarPortada`, que ya viene en el esqueleto:

```js
export async function borrarPortada(nombre) {
  if (!nombre) return;
  await fs.rm(path.join(UPLOADS_DIR, path.basename(nombre)), { force: true });
}
```

`path.basename` se queda solo con el nombre (`../../x.js` → `x.js`), por si acaso. Con `force: true`, si el fichero no existe, `fs.rm` no da error.

Si no borráramos las portadas viejas, cada vez que el administrador cambiara una imagen quedaría un fichero huérfano en el disco. Por eso `remove` también borra la portada del juego eliminado.

## 6.4 Las rutas

En la API (`juegos.api.js`) se usa como un middleware más, después de `requireAdmin`:

```js
router.post('/:id/portada', requireAdmin, uploadPortada, async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Falta el fichero "portada"');
  try {
    res.json(await service.setPortada(parseId(req.params.id), req.file.filename));
  } catch (err) {
    await borrarPortada(req.file.filename); // si el juego no existe, no dejamos basura en disco
    throw err;
  }
});
```

Fíjate en el `catch`: multer guarda el fichero **antes** de que nuestro código compruebe si el juego existe. Si el juego no existe, borramos el fichero que acaba de subir.

En la web (`juegos.web.js`) queremos algo más: si hay un error, volver a mostrar la ficha con el mensaje en rojo. Para poder capturar los errores de multer con `try/catch`, envolvemos el middleware en una promesa:

```js
router.post('/:id/portada', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await new Promise((resolve, reject) => uploadPortada(req, res, (err) => (err ? reject(err) : resolve())));
    if (!req.file) throw new HttpError(400, 'Selecciona una imagen');
    await service.setPortada(id, req.file.filename);
    res.redirect(`/juegos/${id}?msg=portada`);
  } catch (err) {
    if (req.file) await borrarPortada(req.file.filename);
    if (err instanceof HttpError && err.status === 400) return renderDetalle(req, res, id, { status: 400, error: err.message });
    throw err;
  }
});
```

## 6.5 Comprueba

1. Como administrador, sube una portada desde la ficha de un juego. Debe verse en la ficha y en el catálogo.
2. Sube otra para el mismo juego y mira la carpeta `src/public/uploads`: la anterior tiene que haber desaparecido.
3. Intenta subir un `.txt` o un `.pdf`: debe salir el error.
4. Intenta subir una imagen de más de 2 MB.
5. Por la API:

```bash
curl -b cookies.txt -F "portada=@hades.jpg" http://localhost:3000/api/juegos/8/portada
curl -b cookies.txt -F "portada=@hades.jpg" http://localhost:3000/api/juegos/999/portada   # 404, y no queda fichero
```

6. Como usuario normal, intenta subir una portada con `curl`: **403**.

## 6.6 Para pensar: ¿podemos fiarnos del tipo MIME?

`file.mimetype` lo envía **el cliente**. Con `curl` es muy fácil mentir:

```bash
curl -b cookies.txt -F "portada=@script.js;type=image/png" http://localhost:3000/api/juegos/1/portada
```

Nuestro filtro lo aceptaría. El daño es pequeño, porque el fichero se guarda con extensión `.png` y el navegador no lo ejecutará, pero lo correcto es comprobar el **contenido**. Todos los formatos de imagen empiezan por unos bytes fijos, llamados "números mágicos":

| Formato | Primeros bytes |
|---|---|
| PNG | `89 50 4E 47` |
| JPEG | `FF D8 FF` |
| GIF | `47 49 46 38` (`GIF8`) |

Tienes un ejercicio sobre esto en la última fase.
