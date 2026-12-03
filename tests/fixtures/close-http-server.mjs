// Only used for HTTP servers created and owned by the test.
export function closeHttpFixture(server) {
  const closed = new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
  server.closeAllConnections();
  return closed;
}
