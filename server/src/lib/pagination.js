// SDLC §15: lists take page (default 1) and pageSize (default 20, max 100) and return meta.
// Runs the page query and the count in one transaction so total matches the rows.
export async function paginate(client, delegate, { where, orderBy, select }, { page, pageSize }) {
  const [items, total] = await client.$transaction([
    delegate.findMany({ where, orderBy, select, skip: (page - 1) * pageSize, take: pageSize }),
    delegate.count({ where }),
  ]);
  return { items, meta: { page, pageSize, total } };
}
