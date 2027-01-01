// Färbt das leere Fenster in der Raumfarbe vom letzten Mal, bevor die App geladen ist (gemerkt in src/app/room.ts).
const room = localStorage.getItem("launcher-room");
if (/^#[0-9a-f]{6}$/i.test(room)) document.documentElement.style.setProperty("--room", room);
