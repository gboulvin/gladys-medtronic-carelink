# Medtronic CareLink

Datos de bomba y sensor Medtronic CareLink en Gladys

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Medtronic CareLink** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

La integración es de **solo lectura** y lee su cuenta CareLink en la nube (sin conexión local). CareLink no tiene API pública: usa la no oficial de la aplicación CareLink Connect, como la integración de Home Assistant.

1. Inicie sesión una vez en CareLink con la herramienta carelink-python-client, que escribe un archivo `logindata.json`.
2. Abra la pestaña **Configuración** y pegue la cuenta (`username`) y los valores `refresh_token`, `client_id`, `client_secret` y `mag-identifier`. El token de acceso es opcional: se renueva automáticamente y el par renovado se guarda en el volumen de datos de la integración.
3. Elija la región, la unidad de glucosa (mg/dL o mmol/L) y los umbrales, guarde y pulse **Probar la conexión CareLink**.

Una cuenta de cuidador indica además el paciente a seguir. Los tokens son secretos: nunca se escriben en los registros. Si CareLink los rechaza, la integración muestra el estado desconectado: inicie sesión de nuevo y pegue tokens nuevos.

## Uso

Un dispositivo, **Medtronic pump and sensor**, con glucosa, tendencia (-3 a 3), insulina activa, depósito, baterías de la bomba y del sensor, vida restante del sensor y bomba en alcance. Gladys lo lee cada pocos minutos (intervalo de actualización, mínimo un minuto). Añada las características a sus paneles y escenas.

## Escenas y paneles

- **Activador `Glucosa fuera de rango`**: se dispara cuando la glucosa entra en la zona baja o alta (umbrales en mg/dL), una vez por cruce. Variables: `level`, `glucose`, `trend`.
- **Activador `Suministros por agotarse`**: se dispara cuando el depósito o una batería baja de su umbral. Variables: `supply`, `value`.
- **Acción de escena `Actualizar datos de CareLink`**: lee ahora y devuelve `glucose`, `trend` y `reservoir`.
- **Widget `Estado diabetes`**: glucosa, depósito e insulina activa en directo, tendencia y baterías, y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-medtronic-carelink/issues).

Esta integración no es un producto sanitario y no sustituye las alarmas de su bomba.
