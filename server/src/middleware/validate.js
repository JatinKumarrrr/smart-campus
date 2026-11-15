// Parses req[source] with a Zod schema. A ZodError goes to the error handler as 400.
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    req.validated = schema.parse(req[source] ?? {});
    next();
  };
}
