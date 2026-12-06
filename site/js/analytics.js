// Product analytics (PostHog). Page views plus a few named actions; no autocapture,
// no session replay, no free text. Every call is a no-op if the script is blocked.
(function () {
  "use strict";

  window.AHG = window.AHG || {};
  if (location.origin !== "https://enzovezzaro.github.io" ||
      !location.pathname.startsWith("/awesome-homebrew-games/")) {
    window.AHG.track = function () {};
    return;
  }

  // Official PostHog loader stub: queues calls until array.js arrives from the CDN.
  // prettier-ignore
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset get_distinct_id identify set_config".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  try {
    window.posthog.init("phc_oA9YRYsvPM4TWSAfaGwHzKeXJPsEEQKGunhTkzqALPyt", {
      api_host: "https://us.i.posthog.com",
      person_profiles: "identified_only",
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      disable_session_recording: true,
      disable_surveys: true,
      cross_subdomain_cookie: false,
      before_send: function (event) {
        if (!event || !event.properties) return event;
        const properties = { ...event.properties, agentix_project_id: "awesome-homebrew-games", environment: "production" };
        for (const key of ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"]) {
          if (typeof properties[key] === "string") properties[key] = properties[key].split(/[?#]/u)[0];
        }
        return { ...event, properties };
      },
    });
  } catch (e) {
    /* analytics must never break the page */
  }

  function track(name, props) {
    try {
      if (window.posthog && typeof window.posthog.capture === "function") window.posthog.capture(name, props || {});
    } catch (e) {
      /* ignore */
    }
  }

  window.AHG.track = track;
})();
