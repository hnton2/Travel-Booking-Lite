// Nest loads these packages only when an app uses them, but Wrangler's bundler
// insists on resolving them. wrangler.jsonc aliases them here, so that loading
// one fails exactly as if it were not installed. When you install one of them,
// remove its alias.
throw Object.assign(new Error('Package is aliased away in wrangler.jsonc'), {
  code: 'ERR_MODULE_NOT_FOUND',
});
