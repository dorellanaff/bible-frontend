# Que Lamp abra sin conexión

Fecha: 2026-12-28. Estado: implementado en la rama `feat/offline`; sin merge ni despliegue.

## Objetivo
Con la app ya abierta una vez con internet, al abrirla sin red debe aparecer la interfaz y los capítulos ya guardados, no el error del navegador.

## Diagnóstico
La configuración de `next-pwa` existe, pero el service worker no llega a funcionar. Se comprobó compilando una copia y abriéndola en Chromium: no había registro ni caché, y al recargar sin red daba `ERR_INTERNET_DISCONNECTED`.

1. **No se registra.** `next-pwa` 5.6 inyecta el registro en la entrada `main.js` (Pages Router). Esta app usa App Router y no carga esa entrada.
2. **El precache no se podría instalar.** La lista incluye `/_next/app-build-manifest.json`, que responde 404.

## Cambios

### `next.config.ts`
Dentro de `withPWA({ ... })`, sustituir `register: true` y `skipWaiting: true` por:

```ts
  register: false,
  skipWaiting: false,
  buildExcludes: [/app-build-manifest\.json$/],
  additionalManifestEntries: [
    { url: '/', revision: Date.now().toString() },
    { url: '/manifest.json', revision: Date.now().toString() },
  ],
```

- `additionalManifestEntries` guarda la portada desde la primera visita. Al definirlo, `next-pwa` deja de añadir solo los archivos de `public/`, así que hay que listar aquí los que se quieran sin red (iconos incluidos cuando existan).
- `skipWaiting: false`: una versión nueva se activa al cerrar todas las ventanas, y una pestaña abierta no pierde sus archivos tras un despliegue.

### `src/components/sw-register.tsx` (nuevo)

```tsx
'use client';

import { useEffect } from 'react';

export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((error) => console.error('SW:', error));
  }, []);
  return null;
}
```

### `src/app/layout.tsx`
```tsx
import { SwRegister } from '@/components/sw-register';
// ...
          <Toaster />
          <SwRegister />
```

### `.gitignore`
Los genera el build:
```
public/sw.js
public/workbox-*.js
public/fallback-*.js
```

## Resultado
Verificado el 2026-12-28 en la Raspberry Pi (Node 22): `npm ci`, `npm run typecheck` y `npm run build` sin errores. Con `next start` y Chromium, con el backend simulado desde Playwright (datos ficticios):

- Service worker activo y controlando la página desde la primera visita; 23 entradas en precache, con `/` y `/manifest.json`, sin `app-build-manifest.json`.
- Capítulos 1 y 2 de Génesis leídos con red y guardados en `api-cache`.
- Con el servidor detenido y el navegador sin conexión: la app abre en una ventana nueva y tras recargar, y muestra los capítulos 1 y 2.
- Un capítulo nunca leído muestra el error de conexión.

## Cómo probar
El service worker está desactivado en desarrollo, así que se prueba con la build:

```
npm run build && npm start
```

1. Abrir con internet, elegir una versión y leer un par de capítulos.
2. Cerrar todas las ventanas y abrir de nuevo.
3. Cortar la red y recargar. Debe abrir la app y mostrar los capítulos leídos.
4. En iPhone: Safari, Compartir, «Añadir a pantalla de inicio», abrir desde el icono con red, cerrarla y abrirla en modo avión.

## No verificado
- Lectura sin red con el backend real: desde `localhost` bloquea las peticiones por CORS; solo se probó con datos simulados.
- Lectura sin red desde IndexedDB (versión marcada con «Descargar versión»); la prueba solo cubrió `api-cache`.
- Caducidad de `api-cache` (solo se leyó la configuración).
- Actualización a una versión nueva tras un despliegue.
- El despliegue en Firebase App Hosting y un teléfono real.

## Fuera de este cambio, pero afecta al uso sin red
- **Sin libros en `localStorage`** (nunca se abrió con red), la app se queda en la pantalla de carga: `page.tsx` solo sale de ella cuando `books.length > 0`. Convendría un aviso «Sin conexión» con «Reintentar».
- **«Descargar versión» no descarga la Biblia entera.** Marca la versión y guarda el capítulo actual; el resto se guarda según se lee.
- **Los capítulos en `api-cache` caducan.** La regla existente limita a 24 horas y 50 entradas. Pasado eso, sin red solo quedan los capítulos de versiones marcadas con «Descargar versión».
- **`.next/` está versionado en git** (83 archivos), aunque figura en `.gitignore`: cada build ensucia el árbol.
- **Faltan los iconos.** `public/` solo tiene `manifest.json`; `/icons/*` responde 404.
