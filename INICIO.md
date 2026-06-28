# 🚀 Cómo iniciar la app — *Al Frente del Carro*

Guía paso a paso para arrancar la hoja de personaje. Dos rutas, ambas
explicadas al detalle:

- **Ruta A — Docker** (recomendada): un solo comando levanta todo.
- **Ruta B — Manual** (sin Docker): correr backend y frontend por separado.

> La app son 2 piezas: **backend** (la API en C#/.NET, puerto **8080**) y
> **frontend** (la web, puerto **8088**). El navegador habla con el frontend;
> el frontend habla con el backend.

---

## Ruta A — Docker (recomendada)

### 1. Requisitos
- **Docker Desktop** para Windows, instalado y **abierto** (icono de la
  ballena en la barra de tareas, en verde).
  - Descarga: https://www.docker.com/products/docker-desktop/
- Comprobar que funciona — abre **PowerShell** y escribe:
  ```powershell
  docker --version
  ```
  Debe responder algo como `Docker version 27.x`. Si da error, abre Docker
  Desktop y espera a que arranque.

### 2. Arrancar
1. Abre una terminal en la carpeta del proyecto:
   ```powershell
   cd D:\ProyectosLocales\MovilApp
   ```
2. Levanta todo. Tienes dos opciones:

   **Opción recomendada — script seguro** (comprueba el JS antes de construir):
   ```powershell
   .\start.ps1
   ```
   Si algún archivo JS tiene un error de sintaxis, **aborta antes de tocar
   Docker** y te dice el archivo y la línea. En segundo plano: `.\start.ps1 -Detach`.

   **Opción directa** (sin comprobación previa):
   ```powershell
   docker compose up --build
   ```
   - La **primera vez tarda varios minutos** (descarga imágenes de .NET y
     nginx y compila). Las siguientes son casi instantáneas.
   - Cuando veas `rpg-backend` y `rpg-frontend` en marcha, ya está.

   > 💡 **¿Por qué la comprobación?** El frontend copia el JS dentro de la
   > imagen nginx. Un solo paréntesis sin cerrar deja la app "cargando" para
   > siempre sin error claro. `start.ps1` lo caza en segundo. También puedes
   > comprobar sin arrancar: `.\start.ps1 -CheckOnly` o
   > `python tools\check-js.py`.
3. Abre el navegador en:
   ```
   http://localhost:8088
   ```
   Verás la animación de intro y la pantalla de **Jugadores**.

### 3. Parar / segundo plano
- **Parar** (en la terminal donde corre): `Ctrl + C`.
- Arrancar **en segundo plano** (no ocupa la terminal):
  ```powershell
  docker compose up -d --build
  ```
- Parar lo que corre en segundo plano:
  ```powershell
  docker compose down
  ```

---

## Ruta B — Manual (sin Docker)

Para desarrollo o si no quieres instalar Docker. Necesitas **.NET SDK** y
**Python** (o cualquier servidor de archivos estáticos).

> ⚠️ **Paso clave**: sin Docker no existe el proxy de nginx, así que hay que
> decirle al frontend dónde está la API (ver punto 3). Es un cambio de **una
> línea**.

### 1. Arrancar el backend (API)
1. Terminal en la carpeta del backend:
   ```powershell
   cd D:\ProyectosLocales\MovilApp\backend
   ```
2. Ejecuta:
   ```powershell
   dotnet run
   ```
   - Si da un error de runtime (`framework 'Microsoft.NETCore.App' version
     '8.0.0'` no encontrado) porque solo tienes **.NET 10** instalado, usa:
     ```powershell
     $env:DOTNET_ROLL_FORWARD = "LatestMajor"
     dotnet run
     ```
   - La API queda en `http://localhost:8080`. Crea un fichero `rpg.db` (la
     base de datos SQLite) ahí mismo. Déjala corriendo en esta terminal.
3. Comprueba (en otra terminal):
   ```powershell
   curl http://localhost:8080/api/health
   ```
   Debe responder `{"status":"ok", ...}`.

### 2. Servir el frontend (web)
En **otra terminal**:
```powershell
cd D:\ProyectosLocales\MovilApp\frontend
python -m http.server 8088
```
Esto sirve la web en `http://localhost:8088`.
*(Si no tienes Python, vale cualquier servidor estático, p. ej. la extensión
"Live Server" de VS Code.)*

### 3. Conectar el frontend con la API (obligatorio en modo manual)
Edita el archivo `frontend/js/store.js` y cambia esta línea:
```js
export const API_BASE = "/api";
```
por:
```js
export const API_BASE = "http://localhost:8080/api";
```
Guarda y recarga el navegador. (El backend ya tiene **CORS abierto**, así que
la llamada entre puertos funciona.)

> 🔁 **Importante**: ese cambio es solo para el modo manual. Si vuelves a usar
> **Docker**, deja la línea otra vez en `"/api"`.

---

## Acceso desde el móvil / otros dispositivos (LAN)

Cualquier dispositivo en **la misma red WiFi** puede usar la app:

1. Averigua la IP de tu PC. En PowerShell:
   ```powershell
   ipconfig
   ```
   Busca **Dirección IPv4**, algo como `192.168.1.42`.
2. En el móvil/tablet, abre:
   ```
   http://192.168.1.42:8088
   ```
   (sustituye por tu IP).
3. Si no carga, Windows puede estar bloqueándolo: permite el acceso en el
   **Firewall de Windows** para los puertos 8088 (y 8080 en modo manual), o
   acepta el aviso de red la primera vez.

> 🔒 No expongas estos puertos a Internet. La API no tiene autenticación y el
> CORS está abierto: pensado **solo para tu red local de confianza**.

---

## Tus datos (¿se guardan?)

- **Docker**: los personajes se guardan en el volumen `rpgdata` y **sobreviven**
  a apagar/reiniciar. Para **borrarlo todo** y empezar de cero:
  ```powershell
  docker compose down -v
  ```
- **Manual**: todo vive en el fichero `backend/rpg.db`. Bórralo para resetear.

---

## Cómo usar la hoja (flujo básico)

1. **Jugadores** → crea un jugador (la persona real).
2. **Personajes** → con un jugador elegido, crea un personaje y elige su
   **Sangre / Raza / Fe** y paleta de color.
3. **Hoja** → rellena las **12 estadísticas** y la progresión (niveles, XP,
   locura). Pulsa **Guardar**: el servidor recalcula HP, peso, daño,
   velocidad, etc. y los muestra en *Derivados*.
4. **Inventario** → añade objetos, equipa armadura (suma defensa) y armas
   (calculan daño real). Verás la carga máxima.
5. **Habilidades** → árboles de Raza / Sangre / Fe. Define nodos por nivel
   (opción A/B) y selecciona uno; el otro se pierde. Los niveles por encima
   del nivel físico salen bloqueados.

---

## Solución de problemas

| Síntoma | Causa / arreglo |
|---|---|
| `docker: command not found` o error al hacer `up` | Docker Desktop no está instalado o no está abierto. Ábrelo y espera a que arranque. |
| `port is already allocated` / puerto ocupado | Otro programa usa el 8088 u 8080. Ciérralo o cambia los puertos en `docker-compose.yml`. |
| La primera build tarda mucho | Normal: descarga imágenes y compila. Solo la primera vez. |
| `framework '...App' version '8.0.0'` no encontrado (modo manual) | Solo tienes .NET 10. Usa `$env:DOTNET_ROLL_FORWARD = "LatestMajor"` antes de `dotnet run`. |
| La web carga pero no aparecen jugadores / da error de red (modo manual) | Falta el cambio de `API_BASE` en `frontend/js/store.js` (punto B.3). |
| Funciona en el PC pero no en el móvil | Firewall de Windows o IP mal. Revisa la sección **LAN**. |
| Error 500 `no such table` / `no such column` tras actualizar el código | El esquema de la base de datos cambió y el volumen tiene la versión vieja. La app usa `EnsureCreated`, que **no migra** una DB existente. Arréglalo recreando el volumen: `docker compose down -v` y luego `docker compose up --build`. **Borra los datos guardados.** |

> ⚠️ **Regla**: siempre que cambien las entidades/tablas del backend, hay que
> hacer `docker compose down -v` antes de `up --build`, o la DB vieja dará
> errores `no such table/column`. (Solución sin pérdida de datos = migraciones
> EF Core; pídelo si quieres montarlas.)

---

¿Dudas con el sistema de juego en sí? Mira el [`README.md`](README.md) — tiene
el modelo de datos, las fórmulas y la lista de endpoints de la API.
