import { defineStrings } from "./i18n";

// VoiceOver names for icon-only buttons (back, close, more…), in one place so
// every screen says the same thing.
export const a11y = defineStrings({
  en: {
    back: "Back",
    close: "Close",
    more: "More options",
    notifications: "Notifications",
    messages: "Messages",
    create: "Create",
    settings: "Settings",
    send: "Send",
    share: "Share",
    camera: "Take a photo or video",
    save: "Save to your photos",
    gallery: "Choose from your photos",
    flip: "Flip camera",
    accept: "Accept",
    clear: "Clear",
    addNote: "Add a note to your spark",
  },
  es: {
    back: "Atrás",
    close: "Cerrar",
    more: "Más opciones",
    notifications: "Notificaciones",
    messages: "Mensajes",
    create: "Crear",
    settings: "Configuración",
    send: "Enviar",
    share: "Compartir",
    camera: "Tomar foto o video",
    save: "Guardar en tus fotos",
    gallery: "Elegir de tus fotos",
    flip: "Voltear cámara",
    accept: "Aceptar",
    clear: "Borrar",
    addNote: "Agregar una nota a tu spark",
  },
});
