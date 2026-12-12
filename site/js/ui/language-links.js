// The privacy notice's links to its other languages: the one followed is kept in the viewer's
// settings, as with the simulator's switch (js/app.js). Without it, the link back to the simulator
// could open it in another language (js/ui/language.js). A plain script, like theme.js: the notice
// loads none of the simulator's modules. It writes the settings itself, at the key store.js keeps
// them under (tests/site.test.js checks that both match).
document.addEventListener("click", (e) => {
  const link = e.target.closest?.(".foot-langs a");
  if (!link) return;
  const KEY = "fire-sim.settings.v1";
  try {
    const settings = JSON.parse(localStorage.getItem(KEY)) ?? {};
    localStorage.setItem(KEY, JSON.stringify({ ...settings, lang: link.hreflang }));
  } catch {
    // no storage, or nothing readable in it: the link works all the same
  }
});
