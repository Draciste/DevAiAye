function escapeSource(text) {
  return text.replace(/[<>\u2028\u2029]/g, character =>
    '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'));
}

// Encode data for one JavaScript expression in a project-owned script.
// Parse containers as JSON so JavaScript object initializer semantics cannot
// reinterpret data keys. Callers choose validation and budgets before encoding.
export function scriptValue(value, serialize = JSON.stringify) {
  const json = serialize(value);
  if (json === undefined) return 'undefined';
  if (json.startsWith('{') || json.startsWith('[')) {
    return `JSON.parse(${escapeSource(JSON.stringify(json))})`;
  }
  return escapeSource(json);
}
