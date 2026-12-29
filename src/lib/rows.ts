/** className untuk baris ke-i di dalam <ShowAll>: tersembunyi bila melewati batas (default 10 teratas). */
export const xr = (i: number, limit = 10) => (i >= limit ? 'xr' : '');
