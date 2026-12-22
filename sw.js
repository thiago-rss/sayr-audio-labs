const CACHE_NAME = 'sayr-portal-v2.8.0';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './portal/styles/themes.css',
  './portal/styles/portal.css',
  './core/themes/sayrInstrumentarium.css',
  './portal/js/portal.js',
  './portal/js/portalMotifs.js',
  './portal/js/portalI18n.js',
  './portal/js/packRouter.js',
  './portal/js/packLibraryView.js',
  './portal/js/packBuilderView.js',
  './portal/js/curatedLibrary.js',
  './portal/js/packVaultStore.js',
  './portal/js/portalWorkbench.js',
  './packs/index.json',
  './packs/rast-cairo-six-courses.sayrpack.json',
  './packs/bayati-dulab-risha.sayrpack.json',
  './packs/nawa-athar-taqsim-4acts.sayrpack.json',
  './packs/hijaz-samai-10-8.sayrpack.json',
  './packs/kurd-basslab-fretless-groove.sayrpack.json',
  './packs/saba-fretlab-microtonal-guitar.sayrpack.json',
  './packs/sikah-microlab-53tet-ear.sayrpack.json',
  './packs/nahawand-dream-polyrhythm-lab.sayrpack.json',
  './core/themes/themes.js',
  './core/hub/studioRegistry.js',
  './core/hub/sayrSyncBridge.js',
  './core/security/securityGuard.js',
  './portal/js/portalAudioMidiHub.js',
  './core/hub/sayrpackCodec.js',
  './core/audio/audioSignalChain.js',
  './core/audio/instrumentAudioRegistry.js',
  './core/ui/audioCalibrationPanel.js',
  './core/audio/bleMidiBridge.js',
  './core/theory/bibliographyRegistry.js',
  './core/audio/fieldReportEngine.js',
  './core/hub/sayrUrlCodec.js',
  './core/audio/audioCaptureBus.js',
  './core/audio/workletOnsetBridge.js',
  './core/audio/workletClockBridge.js',
  './core/audio/sayrDspEngine.js',
  './core/audio/worklets/onsetDetectorWorklet.js',
  './core/audio/worklets/masterClockWorklet.js',
  './core/audio/takeLabEngine.js',
  './core/audio/polyCqtEngine.js',
  './core/audio/microtonalTranscriber.js',
  './core/ui/workbookExporter.js',
  './core/ui/termPopover.js',
  './core/ui/runtimeProfile.js',
  './core/ui/sayrTrailBanner.js',
  './studio.html',
  './portal/js/desktopStudio.js',
  './portal/js/desktopStudioI18n.js',
  './portal/styles/desktopStudio.css',
  './core/hub/desktopWorkspaceStore.js',
  './core/hub/desktopScenesStore.js',
  './core/audio/desktopMidiRouter.js',
  './core/audio/desktopMasterDrone.js',
  './core/audio/desktopMasterClock.js',
  './core/audio/desktopNativeBridge.js',
  './core/audio/desktopOscBridge.js',
  './core/audio/desktopSessionRecorder.js',
  './core/hub/desktopClassroomEngine.js',
  './portal/js/portalStudioHub.js',
  './portal/js/desktopEmbeddedBridge.js',
  './portal/styles/desktopEmbeddedBridge.css',
  './core/audio/midiMpeBridge.js',
  './core/audio/pitchEngine.js',
  './core/audio/workletPitchBridge.js',
  './core/audio/worklets/yinPitchWorklet.js',
  './core/theory/modalEngine.js',
  './core/theory/scalaKbm.js',
  './core/theory/soundPhysicsEngine.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
