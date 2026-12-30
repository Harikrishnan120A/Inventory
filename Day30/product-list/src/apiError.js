import api from "./api";

export function getApiErrorMessage(error, fallback) {
  const responseData = error.response?.data;

  if (responseData && typeof responseData === "object") {
    const validationErrors = responseData.errors
      ? Object.values(responseData.errors).flat().filter(Boolean)
      : [];

    if (validationErrors.length > 0) {
      return validationErrors.join(" ");
    }

    if (responseData.detail) {
      return responseData.detail;
    }

    if (responseData.title) {
      return responseData.title;
    }

    if (responseData.message) {
      return responseData.message;
    }
  }

  if (error.response) {
    return `${fallback} (HTTP ${error.response.status}).`;
  }

  if (error.request) {
    return `Cannot reach the API at ${api.defaults.baseURL}. Make sure the .NET backend is running.`;
  }

  return error instanceof Error ? error.message : fallback;
}
