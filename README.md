# NIKVOF
APP PRIVADA

## Gym Trainer (`/gym/`)

App para entrenar en el gimnasio con las 108 máquinas/ejercicios y videos de la [Biblioteca MUSCLEPRO](https://musclepro.cl/biblioteca/).
Archivos en `public/gym/`. Se abre en `http://<servidor>/gym/` y se puede instalar en el teléfono ("Añadir a pantalla de inicio").
Los datos (rutinas, historial) se guardan en el navegador de cada dispositivo.

### Versión para Claude

`claude-artifact/gym-trainer.html` es la misma app publicada como artifact de Claude (https://claude.ai/artifact/L7uN8hCxSPomRaJwFBEcKB): guarda rutinas e historial en tu cuenta de Claude (`data/users/<id>/gym/rutinas`, `gym/sesiones`, `estado`) e incluye un Coach que usa Claude para crear rutinas y analizar el progreso.
