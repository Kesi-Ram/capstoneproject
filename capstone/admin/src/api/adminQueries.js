// Shared API functions for the Admin pages.
// TanStack Query caches the results returned by these functions.

export const adminQueryKeys = {
  dashboard: ["admin", "dashboard"],
  requests: ["admin", "requests"],
  schedules: ["admin", "schedules"],
  facilities: ["admin", "facilities"],
  forecasts: ["admin", "forecasts"]
};

// Send the existing session cookie so PHP knows which admin is logged in.
async function fetchAdminJson(url, fallbackMessage) {
  const response = await fetch(url, {
    credentials: "include"
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(fallbackMessage);
  }

  if (!response.ok) {
    throw new Error(data.message || fallbackMessage);
  }

  return data;
}

export async function fetchDashboardData() {
  return fetchAdminJson(
    "/api/admin/dashboard/dashboard.php",
    "Failed to load dashboard data."
  );
}

export async function fetchRequestsData() {
  const data = await fetchAdminJson(
    "/api/admin/requests/requests.php",
    "Failed to load requests."
  );

  if (!Array.isArray(data.requests)) {
    throw new Error("Invalid requests data.");
  }

  return data.requests;
}

export async function fetchSchedulesData() {
  const data = await fetchAdminJson(
    "/api/admin/schedules/calendar-events.php",
    "Failed to load schedules."
  );

  if (!Array.isArray(data)) {
    throw new Error("Invalid schedules data.");
  }

  return data;
}

export async function fetchFacilitiesData() {
  const data = await fetchAdminJson(
    "/api/shared/facilities/facilities.php",
    "Failed to load facilities."
  );

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data.facilities)) {
    return data.facilities;
  }

  throw new Error("Invalid facilities data.");
}

export async function fetchForecastsData() {
  const data = await fetchAdminJson(
    "/api/admin/analytics/forecast.php",
    "Failed to load forecasts."
  );

  if (!Array.isArray(data.forecasts)) {
    throw new Error("Invalid forecast data.");
  }

  return data.forecasts;
}
