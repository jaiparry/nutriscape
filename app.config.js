// Lets the web build live under a sub-path (e.g. GitHub Pages: /nutriscape).
// Set EXPO_BASE_URL=/nutriscape when exporting; leave unset for local dev.
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_BASE_URL || '';
  return { ...config, experiments: { ...(config.experiments || {}), baseUrl } };
};
