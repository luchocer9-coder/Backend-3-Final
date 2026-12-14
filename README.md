# ShipNow API

API REST para gestionar **envíos**: usuarios (clientes y repartidores), pedidos, entregas, comprobantes y documentos. Un cliente hace un pedido, se le asigna un repartidor y se sigue la entrega hasta que llega a destino.

Es el proyecto integrador de Backend III: una API con arquitectura por capas, manejo centralizado de errores, logging, documentación interactiva, tests funcionales, carga de archivos y Docker.

## Índice

- [Tecnologías](#tecnologías)
- [Arquitectura](#arquitectura)
- [Variables de entorno](#variables-de-entorno)
- [Instalación y ejecución local](#instalación-y-ejecución-local)
- [Docker](#docker)
- [Tests](#tests)
- [Swagger](#swagger)
- [Endpoints principales](#endpoints-principales)
- [Manejo de errores](#manejo-de-errores)
- [Logs](#logs)
- [Uploads](#uploads)
- [Mocks y endpoints internos](#mocks-y-endpoints-internos)
- [Performance](#performance)
- [Archivos que no se suben al repositorio](#archivos-que-no-se-suben-al-repositorio)

## Tecnologías

| Uso | Tecnología |
|---|---|
| Servidor | Node.js 24 y Express 5 |
| Base de datos | MongoDB con Mongoose |
| Configuración | dotenv |
| Logs | Winston |
| Documentación | Swagger UI y OpenAPI 3 |
| Tests | Mocha, Chai y Supertest |
| Archivos | Multer |
| Datos de prueba | Faker |
| Contraseñas | bcryptjs |
| Contenedores | Docker y Docker Compose |

## Arquitectura

La API está organizada en capas. Cada petición sigue este recorrido:

```text
Router → Controller → Service → Repository → Model → MongoDB
```

| Capa | Responsabilidad |
|---|---|
| **Router** (`src/routes`) | Conecta cada ruta con su controller. No tiene lógica |
| **Controller** (`src/controllers`) | Recibe la petición y devuelve la respuesta con su status code |
| **Service** (`src/services`) | Aplica las reglas de negocio: validaciones, cálculos, estados permitidos |
| **Repository** (`src/repositories`) | Es la única capa que accede a MongoDB y al disco |
| **Model** (`src/models`) | Define los esquemas de Mongoose |

Así, las reglas de negocio no dependen de cómo se guardan los datos: si cambia la base, solo cambian los repositories.

```text
src/
├── config/        Variables de entorno, MongoDB, logger, Multer y Swagger
├── constants/     Roles, estados, prioridades y tipos de documento
├── controllers/
├── docs/          Documentación OpenAPI: schemas, parámetros y rutas por módulo
├── errors/        Diccionario de errores y errores personalizados
├── middlewares/   Errores, rutas inexistentes, logs HTTP, uploads y endpoints internos
├── models/
├── repositories/
├── routes/
├── services/
├── app.js         Arma la aplicación de Express (los tests la importan sin abrir un puerto)
└── server.js      Valida la configuración, conecta a MongoDB y levanta el servidor
```

### Dominio

- **Usuarios:** clientes (`USER`), repartidores (`DRIVER`) y administradores (`ADMIN`). La contraseña se guarda encriptada y nunca se devuelve.
- **Envío:** está formado por un **pedido** (`Order`), con los items, el total y el estado, y su **entrega** (`Delivery`), con el repartidor y los comprobantes. Cada pedido nuevo crea su entrega automáticamente.
- **Estados permitidos:**
  - Pedido: `PENDING` → `PREPARING` → `SHIPPED` → `DELIVERED`. Desde `PENDING` y `PREPARING` también se puede pasar a `CANCELLED`.
  - Entrega: `PENDING_ASSIGNMENT` → `ASSIGNED` → `IN_TRANSIT` → `DELIVERED`. Desde los dos primeros también se puede pasar a `CANCELLED`. Para pasar a `ASSIGNED` hay que indicar un repartidor.
- **Seguimiento:** cada cambio de estado del pedido y de la entrega queda en un historial, que se consulta en `GET /api/orders/:id/tracking`.
- **Productos:** catálogo con stock. El estado se calcula según el stock.

Los roles, estados, prioridades y tipos de documento están en `src/constants/index.js` y se usan en toda la API, sin textos sueltos.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `PORT` | Sí | Puerto donde escucha la API |
| `MONGODB_URI` | Sí | URI de MongoDB, con `mongodb://` o `mongodb+srv://` |
| `NODE_ENV` | Sí | `development`, `test` o `production` |
| `LOG_LEVEL` | No | Nivel mínimo de logs: `fatal`, `error`, `warning`, `info`, `http` o `debug`. Por defecto, `info` en producción y `debug` en el resto |
| `API_URL` | No | URL pública de la API, la que muestra Swagger. Por defecto, `http://localhost:PORT` |

Hay un archivo de ejemplo por entorno, sin valores sensibles:

| Ejemplo | Se copia como | Se usa en |
|---|---|---|
| `.env.example` | `.env` | Desarrollo: `npm run dev` |
| `.env.test.example` | `.env.test` | Tests: `npm test` |
| `.env.production.example` | `.env.production` | Contenedor con `docker run` |

Todas las variables se leen en un solo lugar, `src/config/env.config.js`. **La app valida la configuración al iniciar:** si falta una variable obligatoria o tiene un valor inválido, registra un log `fatal` con el problema y no arranca. Tampoco arranca si no se puede conectar a MongoDB.

## Instalación y ejecución local

Requisitos: Node.js 22 o superior y una base de MongoDB, local o de Atlas.

```bash
git clone https://github.com/luchocer9-coder/Backend-3-final.git
cd Backend-3-final
npm install
```

Crear `.env` a partir de `.env.example` y completar `MONGODB_URI`. Después:

| Qué | Comando |
|---|---|
| Desarrollo, con reinicio automático | `npm run dev` |
| Producción, sin Docker | `npm start` |
| Tests | `npm test` |

La API queda en `http://localhost:8080` y Swagger en `http://localhost:8080/api/docs`.

## Docker

### Con Docker Compose (recomendado)

Levanta la API y una base de MongoDB propia, sin necesidad de Atlas ni de un `.env`:

```bash
docker compose up --build
```

Con `-d` queda corriendo en segundo plano. Después:

- Health check: `http://localhost:8080/api/health`
- Swagger: `http://localhost:8080/api/docs`
- Endpoint principal: `http://localhost:8080/api/orders`

Cómo funciona `docker-compose.yml`:

| Servicio | Qué hace |
|---|---|
| `mongo` | MongoDB 7, con los datos en el volumen `mongo-data`. Tiene un healthcheck que le hace un ping a la base |
| `api` | Se construye con el `Dockerfile`, corre en modo producción en el puerto 8080 y se conecta a `mongodb://mongo:27017/shipnow`. Por `depends_on` con `condition: service_healthy`, **no arranca hasta que MongoDB está lista** |

Los uploads y los logs de la API se guardan en los volúmenes `uploads` y `logs`, así no se pierden al recrear los contenedores.

```bash
docker compose ps                                  # Estado de los servicios ("healthy")
docker compose exec api tail -f logs/combined.log  # Ver los logs de la API
docker compose down                                # Detener (los datos quedan en los volúmenes)
docker compose down -v                             # Detener y borrar también los volúmenes
```

En producción la API no escribe en la consola (ver [Logs](#logs)), por eso los logs se leen desde los archivos. Si la API no arranca, el motivo queda en `error.log`:

```bash
docker compose run --rm --no-deps --entrypoint cat api logs/error.log
```

Como corre con `NODE_ENV=production`, los mocks están bloqueados y la base arranca vacía. Para probar, se crean datos desde Swagger, por ejemplo con `POST /api/users`.

### Solo con Docker

Para usar la imagen con otra base, por ejemplo Atlas:

```bash
docker build -t shipnow-api .
```

Crear `.env.production` a partir de `.env.production.example`, con la URI de la base, y ejecutar:

```bash
docker run -d --name shipnow --env-file .env.production -p 8080:8080 -v shipnow-uploads:/app/uploads -v shipnow-logs:/app/logs shipnow-api
```

Si MongoDB corre en la propia computadora, dentro del contenedor no se usa `localhost`, sino `host.docker.internal`.

### Dockerfile

Es **multi-stage**:

1. **`deps`:** copia `package*.json` e instala solo las dependencias de producción con `npm ci --omit=dev`. Si no cambian las dependencias, Docker reutiliza esta etapa y el build es más rápido.
2. **`runtime`:** parte de una imagen limpia y copia solo `node_modules` de la etapa anterior y la carpeta `src`. No arrastra la caché de npm ni las dependencias de desarrollo, como Mocha o nodemon.

Además, corre con el usuario `node`, sin permisos de administrador; tiene un `HEALTHCHECK` que consulta `/api/health`; y ejecuta `node src/server.js` directamente, así recibe la señal de `docker stop` y el servidor se cierra en orden.

El `.dockerignore` deja afuera `node_modules`, los `.env`, `.git`, `logs`, `uploads`, los tests, `coverage` y los archivos temporales.

## Tests

Tests funcionales con **Mocha** (organiza y ejecuta), **Chai** (valida) y **Supertest** (hace las peticiones HTTP sobre `app.js`, sin levantar el servidor).

```bash
npm test
```

**Necesitan una base de datos de testing separada,** porque crean y borran datos:

1. Crear `.env.test` a partir de `.env.test.example`, con `NODE_ENV=test` y una `MONGODB_URI` cuya base **termine en `-test`**, por ejemplo `.../shipnow-test`. Si no termina así, los tests no arrancan, para no borrar datos reales.
2. Correr `npm test`. Con `NODE_ENV=test`, la configuración lee `.env.test` en lugar de `.env`.

| Archivo | Qué prueba |
|---|---|
| `flow.test.js` | **Flujo principal de un envío:** alta de cliente, pedido, edición, asignación de repartidor, cambios de estado, comprobante, entrega y seguimiento |
| `orders.test.js` | Listar, crear, consultar, editar, eliminar, cambiar estado y seguimiento de pedidos |
| `deliveries.test.js` | Entregas, asignación de repartidor y cambios de estado |
| `users.test.js` | Usuarios: listar, crear, consultar, email repetido, datos incompletos |
| `uploads.test.js` | Documentos de usuarios y comprobantes de entregas |
| `mocks.test.js` | Generación y carga de datos de prueba, cantidades inválidas |
| `pagination.test.js` | Paginación y filtros de los listados |
| `logger.test.js` | Endpoint de prueba del logger y archivos de logs |
| `general.test.js` | Health check, ruta inexistente y body demasiado grande |
| `production.test.js` | Validación de variables de entorno y bloqueo de endpoints internos |
| `docs.test.js` | Swagger, y que cada endpoint documentado exista y responda un status documentado |

Cada test valida el status y la estructura del body. Los errores se validan con el formato común: `code`, `message` del diccionario, `details`, `path` y `timestamp`.

**Datos y limpieza:** cada test crea sus propios datos, con helpers o con los mocks, y la base de testing se vacía antes de cada test y al terminar. Los archivos de prueba se guardan en `uploads-test/`, que también se borra. La suite se puede correr varias veces seguidas.

## Swagger

Documentación interactiva en:

```text
http://localhost:8080/api/docs
```

Cada endpoint tiene **Try it out** para probarlo desde el navegador. Está organizada en los tags Users, Orders (envíos), Deliveries, Mocks, Logger, Products y Health, con:

- **Schemas reutilizables:** `User`, `Order` (envío), `OrderItem`, `Delivery`, `Tracking`, `FileMetadata`, `Pagination`, `Health`, `SuccessResponse` y `ErrorResponse`, entre otros.
- **Respuestas de error con ejemplos** generados a partir del diccionario real de errores, así la documentación coincide con lo que responde la API.
- **Carga de archivos** documentada como `multipart/form-data`.

La configuración está separada de las rutas: `src/config/swagger.config.js` monta Swagger UI y `src/docs/` tiene la documentación. Un test comprueba que todas las rutas documentadas existen.

## Endpoints principales

Todos los listados están paginados con `page` y `limit` (10 por defecto, 50 como máximo). El detalle de cada uno está en Swagger.

### Envíos (pedidos)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/orders` | Lista pedidos. Filtros: `status`, `priority`, `user` |
| POST | `/api/orders` | Crea un pedido y su entrega. El total se calcula con los items |
| GET | `/api/orders/:id` | Obtiene un pedido con su historial de estados |
| PUT | `/api/orders/:id` | Edita dirección, prioridad o items de un pedido `PENDING` |
| PATCH | `/api/orders/:id/status` | Cambia el estado, solo a los estados permitidos |
| DELETE | `/api/orders/:id` | Elimina un pedido `PENDING` o `CANCELLED`, con su entrega y comprobantes |
| GET | `/api/orders/:id/tracking` | Seguimiento: pedido, entrega, repartidor y línea de tiempo |

Ejemplo de body para crear un pedido:

```json
{
  "user": "ID_DE_UN_USUARIO_CON_ROL_USER",
  "address": "Av. Siempre Viva 742, Buenos Aires",
  "priority": "HIGH",
  "items": [{ "description": "Caja mediana", "quantity": 2, "unitPrice": 1500 }]
}
```

### Entregas

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/deliveries` | Lista entregas. Filtros: `status`, `driver` |
| GET | `/api/deliveries/:id` | Obtiene una entrega con sus comprobantes e historial |
| PATCH | `/api/deliveries/:id/status` | Cambia el estado. Para `ASSIGNED` se envía también `driver` |
| POST | `/api/deliveries/:id/receipts` | Sube un comprobante (`multipart/form-data`, campo `file`) |

### Usuarios

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/users` | Lista usuarios. Filtro: `role` |
| POST | `/api/users` | Crea un usuario con rol `USER` |
| GET | `/api/users/:id` | Obtiene un usuario con sus documentos |
| PUT | `/api/users/:id` | Actualiza nombre, email o contraseña |
| DELETE | `/api/users/:id` | Elimina un usuario y sus archivos |
| POST | `/api/users/:id/documents` | Sube un documento (`multipart/form-data`, campos `file` y `documentType`) |

### Otros

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado de la API |
| GET, POST | `/api/products` | Lista productos disponibles o crea uno |
| GET, PUT, DELETE | `/api/products/:id` | Obtiene, actualiza o elimina un producto |
| GET | `/api/mocks/users`, `/drivers`, `/dataset` | Genera datos simulados sin guardarlos (interno) |
| POST | `/api/mocks/seed`, `/seed/dataset` | Inserta datos de prueba en MongoDB (interno) |
| GET | `/api/loggerTest` | Genera un log en cada nivel (interno) |
| GET | `/api/docs` | Swagger |

### Health check

`GET /api/health` responde `200` si la API y la base funcionan y `503` si no hay conexión con la base. No expone URIs, credenciales ni versiones:

```json
{ "status": "ok", "environment": "production", "uptime": 3600, "timestamp": "2026-12-14T17:00:00.000Z", "database": "connected" }
```

## Manejo de errores

Los services detectan los errores y lanzan **errores personalizados** (`OrderNotFoundError`, `InvalidOrderStatusError`, `FileRequiredError`, `InvalidMockQuantityError`, etc.). Un **middleware global** (`src/middlewares/error.middleware.js`) los captura, junto con cualquier otra excepción, y es el único que responde al cliente. Los errores de Mongoose, de JSON inválido y de Multer también se traducen al mismo formato.

```json
{
  "status": "error",
  "statusCode": 404,
  "code": "ORDER_NOT_FOUND",
  "message": "Pedido no encontrado",
  "details": { "id": "6af38d8e956809dfdcdde899" },
  "path": "/api/orders/6af38d8e956809dfdcdde899",
  "timestamp": "2026-12-14T17:00:00.000Z"
}
```

Todos los códigos están en el diccionario `src/errors/error-dictionary.js`:

| Código | Status | Mensaje |
|---|---|---|
| `INVALID_ID` | 400 | El id enviado no es válido |
| `INVALID_JSON` | 400 | El cuerpo de la petición no es un JSON válido |
| `VALIDATION_ERROR` | 400 | Los datos enviados no son válidos |
| `INVALID_PAGINATION` | 400 | Los parámetros de paginación no son válidos |
| `INVALID_FILTER` | 400 | El filtro enviado no es válido |
| `INVALID_PASSWORD` | 400 | La contraseña no cumple los requisitos |
| `INVALID_PRODUCT_STATUS` | 400 | El estado del producto se calcula según el stock y no puede enviarse |
| `INVALID_ORDER_USER` | 400 | Los pedidos solo pueden pertenecer a usuarios con rol USER |
| `INVALID_ORDER_ITEMS` | 400 | El pedido debe tener al menos un item |
| `INVALID_ORDER_STATUS` | 400 | El estado del pedido no es válido o no se puede aplicar desde el estado actual |
| `INVALID_DELIVERY_STATUS` | 400 | El estado de la entrega no es válido o no se puede aplicar desde el estado actual |
| `INVALID_DELIVERY_DRIVER` | 400 | Para asignar una entrega hay que enviar el id de un usuario con rol DRIVER |
| `FILE_REQUIRED` | 400 | Hay que enviar un archivo en el campo "file" |
| `INVALID_FILE_FIELD` | 400 | El archivo tiene que enviarse en un único campo llamado "file" |
| `INVALID_FILE_TYPE` | 400 | Tipo de archivo no permitido. Solo se aceptan PDF, JPG y PNG |
| `INVALID_DOCUMENT_TYPE` | 400 | El tipo de documento no es válido para este usuario |
| `FILE_UPLOAD_ERROR` | 400 | No se pudo procesar la carga del archivo |
| `INVALID_MOCK_QTY` | 400 | La cantidad de datos a generar no es válida |
| `NEGATIVE_MOCK_QTY` | 400 | La cantidad de datos a generar no puede ser negativa |
| `INTERNAL_ENDPOINT_DISABLED` | 403 | Este endpoint es una herramienta interna y no está disponible en producción |
| `MOCK_SEED_FORBIDDEN` | 403 | La carga de datos de prueba no está permitida en producción |
| `ROUTE_NOT_FOUND` | 404 | La ruta solicitada no existe |
| `USER_NOT_FOUND` | 404 | Usuario no encontrado |
| `PRODUCT_NOT_FOUND` | 404 | Producto no encontrado |
| `ORDER_NOT_FOUND` | 404 | Pedido no encontrado |
| `DELIVERY_NOT_FOUND` | 404 | Entrega no encontrada |
| `DUPLICATE_KEY` | 409 | Ya existe un registro con esos datos |
| `ORDER_NOT_MODIFIABLE` | 409 | El pedido no se puede modificar ni eliminar en su estado actual |
| `FILE_LIMIT_REACHED` | 409 | Se alcanzó la cantidad máxima de archivos para este registro |
| `PAYLOAD_TOO_LARGE` | 413 | El cuerpo de la petición supera el tamaño máximo permitido |
| `FILE_TOO_LARGE` | 413 | El archivo supera el tamaño máximo permitido |
| `INTERNAL_ERROR` | 500 | Error interno del servidor |
| `FILE_SAVE_ERROR` | 500 | No se pudo guardar el archivo en el servidor |
| `MOCK_SEED_FAILED` | 500 | No se pudieron guardar los datos de prueba. No quedó ningún registro a medias |

## Logs

Logger centralizado con **Winston** (`src/config/logger.config.js`), con 6 niveles: `fatal`, `error`, `warning`, `info`, `http` y `debug`.

| Salida | Qué guarda |
|---|---|
| `logs/error.log` | Solo `error` y `fatal`, incluidos los errores que no se atraparon en ningún otro lado |
| `logs/combined.log` | Toda la actividad desde el nivel mínimo |
| Consola | **Solo en desarrollo**, con colores |

| Entorno | Consola | Nivel mínimo por defecto |
|---|---|---|
| `development` | Sí | `debug` |
| `test` | No, para que se lea el resultado de Mocha | `debug` |
| `production` | No | `info` |

El nivel se puede cambiar con `LOG_LEVEL`. Se registran, entre otros: arranque y apagado del servidor, conexión a MongoDB, cada petición (`http`), pedidos creados y cambios de estado, archivos subidos, mocks generados, errores esperados (`warning`) e inesperados (`error`), y fallas de arranque (`fatal`).

**Rotación:** cuando un archivo llega a 10 MB se renombra (`error1.log`, `error2.log`...) y se conservan los últimos 5. La carpeta `logs/` está en `.gitignore`.

`GET /api/loggerTest` genera un log en cada nivel para comprobar la configuración. Es una herramienta interna, no una funcionalidad del negocio.

## Uploads

Carga de archivos con **Multer** (`src/config/multer.config.js`). Los archivos se guardan en el servidor y en MongoDB solo se registran sus **metadatos**: nombre original, nombre generado, ruta, tipo, tamaño, tipo de documento y fecha.

| Qué | Endpoint | Carpeta |
|---|---|---|
| DNI o comprobante de domicilio | `POST /api/users/:id/documents` | `uploads/documents/` |
| Licencia de conducir (solo repartidores) | `POST /api/users/:id/documents` | `uploads/licenses/` |
| Comprobante de entrega | `POST /api/deliveries/:id/receipts` | `uploads/receipts/` |

Reglas:

- Solo **PDF, JPG y PNG**, de hasta **5 MB**. La extensión tiene que coincidir con el tipo.
- Un archivo por petición, en el campo `file`. En documentos, `documentType` puede ser `ID_CARD`, `PROOF_OF_ADDRESS` o `DRIVER_LICENSE`.
- Como máximo 10 documentos por usuario y 5 comprobantes por entrega.
- Nombre generado con fecha y texto aleatorio, para que nunca se pisen.
- **No quedan archivos sueltos:** si algo falla después de recibir el archivo, se borra; y al eliminar un usuario o un pedido, se borran sus archivos.

La carpeta `uploads/` está en el repositorio vacía, solo con `.gitkeep`: su contenido está en `.gitignore`. Los tests usan otra carpeta, `uploads-test/`, que se borra al terminar. En Docker, `uploads` y `logs` se guardan en volúmenes.

## Mocks y endpoints internos

El módulo de mocks genera datos simulados con **Faker**, con la misma estructura que los modelos y usando las constantes del proyecto: usuarios con roles válidos, pedidos con estados y prioridades permitidos, y entregas relacionadas con su pedido y, cuando corresponde, con un repartidor. Todos aceptan `qty`, un entero entre 1 y 100.

| Endpoint | En producción | Por qué |
|---|---|---|
| `/api/mocks/*` | Bloqueado: `403 INTERNAL_ENDPOINT_DISABLED` | Llenaría la base real con datos falsos |
| `/api/loggerTest` | Bloqueado: `403 INTERNAL_ENDPOINT_DISABLED` | Escribiría logs falsos de error y fatal |
| `/api/docs` | Disponible | Solo explica cómo usar la API, sin datos ni credenciales |

## Performance

- **Listados paginados y con filtros,** nunca la colección completa.
- **Respuestas livianas:** los listados no incluyen documentos, comprobantes ni historiales; esos datos se ven al consultar por id.
- **Índices en MongoDB** para los filtros y ordenamientos más usados.
- **Respuestas comprimidas** con `compression`.
- **Límites:** body JSON de hasta 100 KB y archivos de hasta 5 MB.
- **Sin operaciones que bloqueen el Event Loop:** el acceso a archivos y el encriptado de contraseñas son asíncronos.
- **Logs medidos:** en producción no se registra cada petición ni los detalles de desarrollo.
- **Apagado ordenado:** al detener el servidor, termina las peticiones en curso y cierra la conexión con MongoDB.

## Archivos que no se suben al repositorio

Están en `.gitignore`:

- `node_modules/`
- `.env`, `.env.test` y `.env.production`. Sí se suben los `.example`.
- `logs/`
- El contenido de `uploads/` (se conserva solo `.gitkeep`) y `uploads-test/`
- `coverage/` y archivos temporales
