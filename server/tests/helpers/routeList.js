import { Router } from 'express';

// Lists every route of the real app (method, full path, handlers), read from the routers
// themselves, so a new route shows up in the security sweeps without anyone adding it.
//
// Express 5 does not keep the path a router was mounted at, so Router.prototype.use is
// wrapped to write it on each new layer as `mountPath`. Test-only: app code is unchanged.
// The app must be imported through this file (never statically before it), or the mount
// paths are missing and listRoutes() throws.

const originalUse = Router.prototype.use;
if (!originalUse.recordsMountPath) {
  Router.prototype.use = function use(...args) {
    const before = this.stack.length;
    const result = originalUse.apply(this, args);
    const mountPath = typeof args[0] === 'string' ? args[0] : '/';
    for (const layer of this.stack.slice(before)) {
      layer.mountPath = mountPath;
    }
    return result;
  };
  Router.prototype.use.recordsMountPath = true;
}

const { default: app } = await import('../../src/app.js');

export { app };

function join(prefix, path) {
  return path === '/' ? prefix || '/' : `${prefix}${path}`;
}

function walk(router, prefix, routes) {
  for (const layer of router.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).filter((m) => m !== '_all');
      for (const method of methods) {
        routes.push({
          method: method.toUpperCase(),
          path: join(prefix, layer.route.path),
          handlers: layer.route.stack.map((routeLayer) => routeLayer.handle),
        });
      }
    } else if (Array.isArray(layer.handle?.stack)) {
      if (layer.mountPath === undefined) {
        throw new Error('routeList: the app was imported before tests/helpers/routeList.js.');
      }
      walk(layer.handle, join(prefix, layer.mountPath === '/' ? '' : layer.mountPath), routes);
    }
  }
}

// [{ method: 'GET', path: '/api/tickets/:id', key: 'GET /api/tickets/:id', handlers }]
export function listRoutes() {
  const routes = [];
  walk(app.router, '', routes);
  return routes.map((route) => ({ ...route, key: `${route.method} ${route.path}` }));
}
