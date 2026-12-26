export function mapHistory() {
  const conversations = new Map();
  return {
    read: id => conversations.get(id) ?? [],
    append(id, pair) {
      conversations.set(id, [...this.read(id), ...pair]);
    },
    clear: id => conversations.delete(id)
  };
}

// Used only in the synthetic comparison test, never exposed as server modes.
export function stateless() {
  return { read: () => [], append() {} };
}
export function sharedArray() {
  const history = [];
  return { read: () => [...history], append: (id, pair) => history.push(...pair) };
}
