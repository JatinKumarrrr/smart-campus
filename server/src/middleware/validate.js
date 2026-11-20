// Parses part of the request with a Zod schema. A ZodError goes to the error handler as 400.
// The body goes to req.validated, the query to req.validatedQuery and the URL params to
// req.validatedParams. (Express 5 does not let code replace req.query, so each gets its own name.)
const TARGETS = { body: 'validated', query: 'validatedQuery', params: 'validatedParams' };

export function validate(schema, source = 'body') {
  const target = TARGETS[source];
  if (!target) {
    throw new Error(`validate: unknown source "${source}".`);
  }
  const middleware = (req, res, next) => {
    req[target] = schema.parse(req[source] ?? {});
    next();
  };
  // Lets the route sweep test check that every route with URL params validates them.
  middleware.validates = source;
  return middleware;
}
