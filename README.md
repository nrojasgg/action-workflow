# Action Workflow — Editor de Diagramas DDD

Editor visual interactivo para modelar diagramas **Action Workflow** (Diagramas de Declaraciones / ciclos de compromiso) directamente en el navegador. Permite crear ciclos de 4 fases (*Preparación*, *Negociación*, *Ejecución* y *Aceptación*), figuras auxiliares, conexiones curvas con etiquetas y exportar los resultados en PNG, JSON o Google Drive.

Sitio publicado en: **[ddd.nrojasgg.cl](https://ddd.nrojasgg.cl)**

## Características

- **Lienzo interactivo con React Flow**: zoom, paneo, minimapa y ajuste automático de vista
- **Ciclos Action Workflow**: 4 fases direccionales con código automático (`C-001`, `C-002`, …), nombre central y actores *Cliente* / *Realizador*
- **Figuras auxiliares**: círculo con cruz (`+`) y rombo con código (`F-001`, …) y etiqueta inferior opcional
- **Conexiones flexibles**: dirección de flecha configurable (adelante, atrás, ambas o sin flechas), trazo continuo o punteado, texto sobre la curva y punto de control manual arrastrable (ratón y táctil)
- **Historial y portapapeles**: deshacer/rehacer (`Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z`), copiar/pegar (`Ctrl+C` / `Ctrl+V`), duplicar (`Ctrl+D`) y eliminación con `Delete` o `Backspace`
- **Interfaz adaptable**: optimizada para escritorio, tablet y móvil (barra superior, dock inferior en zona de pulgar, cajón lateral y hoja inferior de propiedades)
- **Persistencia y exportación**: autoguardado en `localStorage`, modo Blanco y Negro listo para impresión, exportación PNG en alta resolución, importación/exportación JSON e integración con Google Drive

## Tecnologías

- **Framework:** React 19 + TypeScript (modo estricto) + Vite 8
- **Grafo:** `@xyflow/react` v12
- **Estado:** Zustand v5 con persistencia en `localStorage`
- **Exportación de imagen:** `html-to-image`
- **Tipografía:** IBM Plex Sans + IBM Plex Mono autoalojadas (`public/fonts/`)
- **Despliegue:** cPanel vía GitHub Actions (FTP / FTPS)

## Instalación local

1. Clona el repositorio:
   ```bash
   git clone https://github.com/nrojasgg/action-workflow.git
   cd action-workflow
   ```

2. Instala las dependencias:
   ```bash
   npm ci
   ```

3. (Opcional) Si deseas probar Google Drive en local, crea un archivo `.env` con:
   ```env
   VITE_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
   ```

4. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## Compilación de producción

```bash
npm run lint
npm run build
```

Los archivos estáticos optimizados (incluyendo `.htaccess`, `robots.txt` y `sitemap.xml`) se generan en `dist/`.

## Despliegue automático en cPanel (FTP)

Cada `push` a la rama `main` ejecuta el workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), que valida ESLint + TypeScript, genera la build estática y sincroniza `dist/` hacia cPanel (incluyendo `public/.htaccess` y excluyendo `.well-known/` para no afectar AutoSSL).

### Secrets y variables en GitHub (`Settings → Secrets and variables → Actions`)

| Tipo | Nombre | Obligatorio | Descripción / Valor de ejemplo |
| --- | --- | --- | --- |
| Secret | `FTP_SERVER` | Sí | Host FTP de tu cPanel (ej: `ftp.nrojasgg.cl`) |
| Secret | `FTP_USERNAME` | Sí | Usuario de la cuenta FTP dedicada del subdominio `ddd.nrojasgg.cl` |
| Secret | `FTP_PASSWORD` | Sí | Contraseña de la cuenta FTP |
| Secret | `FTP_SERVER_DIR` | No | Directorio remoto con `/` final (por defecto `/`, ideal si la cuenta FTP apunta directo a la carpeta de `ddd.nrojasgg.cl`) |
| Secret | `FTP_PROTOCOL` | No | `ftps` (por defecto, recomendado) o `ftp` si tu hosting no admite TLS |
| Secret | `FTP_PORT` | No | Puerto FTP (por defecto `21`) |
| Variable | `VITE_GOOGLE_CLIENT_ID` | No | Client ID OAuth de Google Cloud para habilitar importar/guardar en Google Drive |

> **Nota para Google Drive:** recuerda agregar `https://ddd.nrojasgg.cl` en los *Orígenes de JavaScript autorizados* de tu credencial OAuth en Google Cloud Console.

## Contacto

- Autor: [nrojasgg](https://github.com/nrojasgg)
- Sitio web: [ddd.nrojasgg.cl](https://ddd.nrojasgg.cl)
