// Analytics stays off until a visitor opts in on the official catalog or its guide.
(function () {
  "use strict";
  window.AHG = window.AHG || {};
  function loadSdk() {
    if (loading) return;
    loading = true;
    const sdk = document.createElement("script");
    sdk.src = "https://us-assets.i.posthog.com/static/array.js";
    sdk.referrerPolicy = "no-referrer";
    sdk.async = true;
    sdk.onload = () => {
      loading = false;
      if (window.posthog?.init) sync();
    };
    sdk.onerror = () => {
      loading = false;
      sdk.remove();
    };
    document.head.append(sdk);
  }

  const POSTHOG_KEY = "phc_oA9YRYsvPM4TWSAfaGwHzKeXJPsEEQKGunhTkzqALPyt";
  const ORIGIN = "https://enzovezzaro.github.io";
  const PATHS = new Set([
    "/awesome-homebrew-games/",
    "/awesome-homebrew-games/index.html",
    "/awesome-homebrew-games/make/",
    "/awesome-homebrew-games/make/index.html",
  ]);
  const PREF = "agentix.analytics.awesome-homebrew-games.v1";
  const ACTIONS = new Set([
    "$pageview",
    "cartridge_inserted",
    "entry_opened",
    "palette_opened",
    "prompt_copied",
    "platform_selected",
    "skill_copied",
  ]);


  let initialized = false;
  let loading = false;
  let enabled = false;
  let pageviewSent = false;
  let installed = false;
  const allowedPage = () =>
    location.origin === ORIGIN &&
    PATHS.has(location.pathname) &&
    !location.hash.startsWith("#/") &&
    !navigator.globalPrivacyControl &&
    navigator.doNotTrack !== "1" &&
    window.doNotTrack !== "1" &&
    !navigator.webdriver;
  const preference = () => {
    try {
      return localStorage.getItem(PREF);
    } catch {
      return null;
    }
  };

  function beforeSend(event) {
    if (!event || !enabled || !allowedPage() || preference() !== "allow" || !ACTIONS.has(event.event))
      return null;

    const props = event.properties || {};
    const safe = {
      token: POSTHOG_KEY,
      agentix_project_id: "awesome-homebrew-games",
      environment: "production",
      $current_url: ORIGIN + location.pathname,
      $pathname: location.pathname,
      $host: location.host,
      $geoip_disable: true,
      $process_person_profile: false,
    };
    for (const name of ["distinct_id", "$session_id", "$window_id", "$pageview_id"]) {
      if (typeof props[name] === "string") safe[name] = props[name];
    }
    // Only attributes from the published catalog may accompany named actions.
    const entries = window.HOMEBREW?.entries || [];
    if (entries.some((entry) => entry.id === props.entry_id)) safe.entry_id = props.entry_id;
    if (entries.some((entry) => entry.platform === props.platform ||
        (Array.isArray(entry.platforms) && entry.platforms.includes(props.platform)))) {
      if (typeof props.platform === "string") safe.platform = props.platform;
    }
    if (props.source === "palette" || props.source === "shelf") safe.source = props.source;
    return { ...event, properties: safe };
  }

  function sync() {
    if (!allowedPage() || preference() !== "allow") {
      if (enabled) {
        enabled = false;
        window.posthog.opt_out_capturing({ clear_persistence: true });
      }
      return;
    }
    if (enabled) return;
    try {
      if (!initialized) {
        if (!window.posthog?.init) {
          loadSdk();
          return;
        }
        window.posthog.init(POSTHOG_KEY, {
          api_host: "https://us.i.posthog.com",
          capture_pageview: false,
          capture_pageleave: false,
          autocapture: false,
          disable_session_recording: true,
          disable_surveys: true,
          disable_external_dependency_loading: true,
          advanced_disable_flags: true,
          cross_subdomain_cookie: false,
          person_profiles: "never",
          persistence: "sessionStorage",
          save_referrer: false,
          save_campaign_params: false,
          request_batching: false,
          respect_dnt: true,
          before_send: beforeSend,
        });
        initialized = true;
      }
      if (window.posthog.has_opted_out_capturing())
        window.posthog.opt_in_capturing({ captureEventName: false });
      enabled = true;
      if (!pageviewSent) {
        pageviewSent = true;
        track("$pageview");
      }
    } catch {
      enabled = false;
    }
  }

  function initAnalytics() {
    if (installed || !allowedPage()) return;
    installed = true;
    const panel = document.createElement("aside");
    panel.setAttribute("aria-label", "Analytics preferences");
    panel.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;padding:1rem;font:14px system-ui";
    const note = document.createElement("span");
    note.textContent = "Share anonymous site visits and catalog actions with PostHog?";
    function action(label, onClick) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", onClick);
      return button;
    }
    const allow = action("Allow analytics", () => save("allow"));
    const decline = action("Decline analytics", () => save("decline"));
    const settings = action("Analytics preferences", () => {
      note.hidden = allow.hidden = decline.hidden = false;
      settings.hidden = true;
      allow.focus();
    });
    function render() {
      settings.hidden = preference() === null;
      note.hidden = allow.hidden = decline.hidden = !settings.hidden;
      sync();
    }
    function save(value) {
      try {
        localStorage.setItem(PREF, value);
      } catch {
        return;
      }
      render();
      settings.focus();
    }
    panel.append(note, allow, decline, settings);
    document.body.append(panel);
    window.addEventListener("storage", (event) => {
      if (event.key === PREF || event.key === null) render();
    });
    render();
  }

  function track(event, properties = {}) {
    if (!enabled || preference() !== "allow" || !allowedPage() || !ACTIONS.has(event)) return;
    try {
      window.posthog.capture(event, properties);
    } catch {
      // Analytics must not interrupt the site.
    }
  }

  window.AHG.track = track;
  initAnalytics();
})();
