"use strict";

/* Between Us — Home */

const DAY = 86400000;

const CITIES = {
  sydney: {
    name: "Sydney",
    zone: "Australia/Sydney",
    lat: -33.87,
    lon: 151.21
  },
  melbourne: {
    name: "Melbourne",
    zone: "Australia/Melbourne",
    lat: -37.81,
    lon: 144.96
  },
  brisbane: {
    name: "Brisbane",
    zone: "Australia/Brisbane",
    lat: -27.47,
    lon: 153.03
  },
  perth: {
    name: "Perth",
    zone: "Australia/Perth",
    lat: -31.95,
    lon: 115.86
  },
  adelaide: {
    name: "Adelaide",
    zone: "Australia/Adelaide",
    lat: -34.93,
    lon: 138.60
  },
  canberra: {
    name: "Canberra",
    zone: "Australia/Sydney",
    lat: -35.28,
    lon: 149.13
  },
  hobart: {
    name: "Hobart",
    zone: "Australia/Hobart",
    lat: -42.88,
    lon: 147.33
  },
  darwin: {
    name: "Darwin",
    zone: "Australia/Darwin",
    lat: -12.46,
    lon: 130.84
  }
};

const $ = (id) => document.getElementById(id);

let toastTimer;
let edisWeatherController;

/* Date validation */

function dateNumber(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (year < 1900 || year > 2199) {
    return null;
  }

  const number = Date.UTC(year, month - 1, day);
  const date = new Date(number);

  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return valid ? number : null;
}

let settings = { city: "canberra", meeting: "", anniversary: "" };
const cloud = window.BetweenUs;
let syncingSettings = false, savingSettings = false;

function normalizedSettings(value) {
  const city = (value.city || "").toLowerCase();
  return {
    city: Object.hasOwn(CITIES, city) ? city : "",
    meeting: dateNumber(value.meeting) !== null ? value.meeting : "",
    anniversary: dateNumber(value.anniversary) !== null ? value.anniversary : ""
  };
}
async function syncSettings() {
  if (!cloud.member || syncingSettings || savingSettings || $("settings-dialog").open) return;
  syncingSettings = true;
  const version = cloud.epoch;
  try {
    const next = normalizedSettings(await cloud.getSettings());
    if (version !== cloud.epoch || savingSettings || $("settings-dialog").open) return;
    const changed = settings.city !== next.city;
    settings = next;
    if (changed) renderCity(); else renderClocks();
  } catch (error) {
    if (version === cloud.epoch) $("view-profile").querySelector(".local-note").textContent = `Could not update our details. ${error.message || "Please try again."}`;
  } finally { syncingSettings = false; }
}
window.addEventListener("bu-auth", () => {
  settings = { city: "canberra", meeting: "", anniversary: "" };
  renderCity();
  $("view-profile").querySelector(".local-note").textContent = "Our details are shared between us.";
  if (cloud.member) syncSettings();
});
cloud.ready.then(() => { if (cloud.member) syncSettings(); });
setInterval(() => { if (!document.hidden) syncSettings(); }, 20000);

/* Calendar days use Seoul time */

function todayInSeoul() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day)
  );
}

function readableDate(value, withYear = true) {
  const options = {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  };

  if (withYear) {
    options.year = "numeric";
  }

  return new Intl.DateTimeFormat(
    "en-US",
    options
  ).format(new Date(dateNumber(value)));
}

/* Countdown and anniversary */

function renderDates() {
  const today = todayInSeoul();
  const meeting = dateNumber(settings.meeting);
  const value = $("countdown-value");

  value.replaceChildren();
  value.style.fontSize = "";

  $("countdown-label").textContent =
    "Until our next hello";

  if (meeting === null) {
    value.append("— ");

    const unit = document.createElement("span");
    unit.textContent = "days";
    value.append(unit);

    $("countdown-date").textContent = "Add a date";
  } else {
    const days = Math.round((meeting - today) / DAY);

    if (days < 0) {
      $("countdown-label").textContent = "Our last hello";
      value.append("Until next time");
      value.style.fontSize = "24px";

      $("countdown-date").textContent =
        "Choose our next date";
    } else if (days === 0) {
      value.append("Today ♡");

      $("countdown-date").textContent =
        readableDate(settings.meeting);
    } else {
      value.append(`${days} `);

      const unit = document.createElement("span");
      unit.textContent = days === 1 ? "day" : "days";
      value.append(unit);

      $("countdown-date").textContent =
        readableDate(settings.meeting);
    }
  }

  const anniversary = dateNumber(settings.anniversary);

  $("anniversary-value").hidden = anniversary === null;

  if (anniversary === null) {
    $("anniversary-detail").textContent =
      "Save our special day";
    return;
  }

  $("anniversary-value").textContent =
    readableDate(settings.anniversary, false);

  const elapsed = Math.round(
    (today - anniversary) / DAY
  );

  if (elapsed < 0) {
    $("anniversary-detail").textContent =
      readableDate(settings.anniversary);
  } else if (elapsed === 0) {
    $("anniversary-detail").textContent =
      "Our story begins today ♡";
  } else {
    const unit = elapsed === 1 ? "day" : "days";

    $("anniversary-detail").textContent =
      `${elapsed.toLocaleString("en-US")} ${unit} together`;
  }
}

/* Local clocks */

function setClock(id, zone) {
  const element = $(id);
  const now = new Date();

  element.textContent = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).format(now);

  element.dateTime = now.toISOString();

  element.title = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    dateStyle: "full",
    timeStyle: "short"
  }).format(now);
}

function renderClocks() {
  setClock("lexie-time", "Asia/Seoul");

  if (settings.city) {
    setClock("edis-time", CITIES[settings.city].zone);
  }

  renderDates();
}

/* Weather */

function weatherDescription(code) {
  if (code === 0) {
    return ["Clear skies", "sun"];
  }

  if (code === 1 || code === 2) {
    return ["Partly cloudy", "cloud"];
  }

  if (code === 3) {
    return ["Cloudy", "cloud"];
  }

  if (code === 45 || code === 48) {
    return ["Foggy", "fog"];
  }

  if ([51, 53, 55, 56, 57].includes(code)) {
    return ["Drizzle", "rain"];
  }

  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return ["Rain", "rain"];
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return ["Snow", "cloud"];
  }

  if ([95, 96, 99].includes(code)) {
    return ["Thunderstorms", "rain"];
  }

  return ["Weather unavailable", "cloud"];
}

async function fetchWeather(person, lat, lon, signal) {
  const weatherElement = $(person + "-weather");

  weatherElement.textContent = "Checking weather…";

  const controller = new AbortController();

  const cancelRequest = () => controller.abort();

  if (signal?.aborted) {
    return;
  }

  signal?.addEventListener("abort", cancelRequest, {
    once: true
  });

  const timeout = setTimeout(cancelRequest, 10000);

  try {
    const url = new URL(
      "https://api.open-meteo.com/v1/forecast"
    );

    url.search = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: "temperature_2m,weather_code",
      timezone: "auto"
    }).toString();

    const response = await fetch(url, {
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("Weather unavailable");
    }

    const data = await response.json();

    const temperature = data.current?.temperature_2m;
    const code = data.current?.weather_code;

    if (
      !Number.isFinite(temperature) ||
      !Number.isFinite(code)
    ) {
      throw new Error("Missing weather");
    }

    if (signal?.aborted) {
      return;
    }

    const [description, icon] =
      weatherDescription(code);

    weatherElement.textContent =
      `${Math.round(temperature)}°C · ${description}`;

    $(person + "-weather-icon").setAttribute(
      "href",
      "#i-" + icon
    );
  } catch {
    if (!signal?.aborted) {
      weatherElement.textContent =
        "Weather unavailable";
    }
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancelRequest);
  }
}

/* Edis's city */

function renderCity() {
  edisWeatherController?.abort();

  const city = settings.city
    ? CITIES[settings.city]
    : null;

  $("edis-city").textContent =
    city?.name || "Australia";

  $("profile-edis-city").textContent =
    city?.name || "Australia";

  $("edis-time").hidden = !city;
  $("choose-city").hidden = Boolean(city);

  if (city) {
    edisWeatherController = new AbortController();

    fetchWeather(
      "edis",
      city.lat,
      city.lon,
      edisWeatherController.signal
    );
  } else {
    $("edis-weather").textContent =
      "Set your local time";

    $("edis-weather-icon").setAttribute(
      "href",
      "#i-pin"
    );
  }

  renderClocks();
}

/* Page navigation */

function route(focusHeading = false) {
  const requestedPage = location.hash.slice(1);

  const page = [
    "home",
    "fog",
    "album",
    "profile"
  ].includes(requestedPage)
    ? requestedPage
    : "home";

  document.querySelectorAll(".view").forEach((view) => {
    view.hidden = view.id !== "view-" + page;
  });

  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === page) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  const titles = {
    home: "Home",
    fog: "Fog Window",
    album: "Our Album",
    profile: "Our Profile"
  };

  document.title = `${titles[page]} — Between Us`;

  if (focusHeading) {
    const heading = document.querySelector(
      `#view-${page} h1`
    );

    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });

    window.scrollTo({
      top: 0,
      behavior: "instant"
    });
  }
}

/* Settings dialog */

function openSettings() {
  if (!cloud.member) return;
  $("city-select").value = settings.city;
  $("meeting-date").value = settings.meeting;
  $("anniversary-date").value = settings.anniversary;
  $("settings-error").hidden = true;

  $("settings-dialog").showModal();
}

document.querySelectorAll("[data-settings]").forEach(
  (button) => {
    button.addEventListener("click", openSettings);
  }
);

$("close-settings").addEventListener("click", () => {
  $("settings-dialog").close();
});

$("settings-dialog").addEventListener("click", (event) => {
  const dialog = $("settings-dialog");
  const rect = dialog.getBoundingClientRect();

  const clickedOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;

  if (event.target === dialog && clickedOutside) {
    dialog.close();
  }
});

/* Save settings */

$("settings-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (savingSettings || !cloud.member) return;

  const next = {
    city: $("city-select").value,
    meeting: $("meeting-date").value,
    anniversary: $("anniversary-date").value
  };

  const invalidDate = [
    next.meeting,
    next.anniversary
  ].some((value) => {
    return value && dateNumber(value) === null;
  });

  if (invalidDate) {
    $("settings-error").textContent =
      "Please choose a valid date between 1900 and 2199.";

    $("settings-error").hidden = false;
    return;
  }

  savingSettings = true;
  const button = $("settings-form").querySelector('[type="submit"]');
  const version = cloud.epoch;
  button.disabled = true; button.textContent = "Saving…";
  let stored;
  try {
    stored = normalizedSettings(await cloud.saveSettings({ city: next.city, meeting: next.meeting || null, anniversary: next.anniversary || null }));
  } catch (error) {
    $("settings-error").textContent = `Could not save. ${error.message || "Please try again."}`;
    $("settings-error").hidden = false;
    return;
  } finally {
    savingSettings = false; button.disabled = false; button.textContent = "Save our details";
  }
  if (version !== cloud.epoch) return;

  const cityChanged = next.city !== settings.city;

  settings = stored;

  if (cityChanged) {
    renderCity();
  } else {
    renderClocks();
  }

  $("settings-dialog").close();

  $("toast").textContent = "Our details are saved for both of us.";

  $("toast").hidden = false;

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    $("toast").hidden = true;
  }, 3500);
});

/* Keep the page up to date */

window.addEventListener("hashchange", () => {
  route(true);
});

window.addEventListener("online", () => {
  fetchWeather("lexie", 37.57, 126.98);
  renderCity();
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderClocks();
    syncSettings();
  }
});

/* Start */

route();
renderCity();
fetchWeather("lexie", 37.57, 126.98);

setInterval(renderClocks, 15000);

setInterval(() => {
  fetchWeather("lexie", 37.57, 126.98);
  renderCity();
}, 15 * 60 * 1000);

/* END OF APP.JS */
