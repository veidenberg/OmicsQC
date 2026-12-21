export function getQualityControlTools(tools, origin) {
  const valid = [];
  let invalidCount = 0;
  const ids = new Set();

  for (const tool of tools) {
    if (tool?.enabled === false || typeof tool?.category !== 'string' ||
        tool.category.trim().toLowerCase() !== 'quality control') continue;

    const id = typeof tool.id === 'string' ? tool.id : '';
    const name = typeof tool.name === 'string' ? tool.name.trim() : '';
    const path = typeof tool.url === 'string' ? tool.url : '';
    const invalidFields = ['subcategory', 'description', 'inputType', 'outputType']
      .some(field => tool[field] != null && typeof tool[field] !== 'string');
    let url;
    try {
      url = new URL(path, origin);
    } catch (error) {
      console.warn('Invalid Data QC tool URL:', id, error);
    }

    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id) || !name || ids.has(id) || invalidFields ||
        (tool.embed != null && typeof tool.embed !== 'boolean') ||
        !path.startsWith('/') || path.startsWith('//') || !url || url.origin !== origin) {
      invalidCount++;
      continue;
    }
    ids.add(id);
    valid.push({ ...tool, name, url: `${url.pathname}${url.search}${url.hash}` });
  }
  return { tools: valid.sort((a, b) => a.name.localeCompare(b.name)), invalidCount };
}

export function embeddedToolUrl(path, origin) {
  const url = new URL(path, origin);
  url.searchParams.set('cvdlink_embed', '1');
  return `${url.pathname}${url.search}${url.hash}`;
}
