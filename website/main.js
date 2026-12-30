import { enhanceDownloadSection } from "./download.js";
import { enhanceInstallGuides } from "./install-guides.js";
import { enhanceJourney } from "./journey.js";
import { enhanceNavigation } from "./navigation.js";
import { enhanceRoom } from "./room.js";

enhanceDownloadSection();
enhanceNavigation();
enhanceRoom();
enhanceJourney();
const disposeInstallGuides = enhanceInstallGuides();

if (import.meta.hot) import.meta.hot.dispose(disposeInstallGuides);
