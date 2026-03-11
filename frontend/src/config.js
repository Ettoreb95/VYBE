export const config = {
  // Dynamically determine the API URL based on the current hostname
  // This allows it to work on both localhost and 127.0.0.1 without hardcoding
  serverUrl:
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:5001/api/v1`,
};
