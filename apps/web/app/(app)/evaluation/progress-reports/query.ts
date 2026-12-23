/** The period and exam types chosen for a progress report, as the API's query. */
export function reportQuery(params: URLSearchParams): URLSearchParams {
  const query = new URLSearchParams();
  for (const name of ['from', 'to']) {
    const value = params.get(name);
    if (value) query.set(name, value);
  }
  for (const id of params.getAll('examTypeIds')) if (id) query.append('examTypeIds', id);
  return query;
}
