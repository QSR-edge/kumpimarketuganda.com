export default {
  async fetch(request) {
    const incoming = new URL(request.url);

    // This Worker is dedicated to Firebase Authentication helper endpoints.
    if (!incoming.pathname.startsWith("/__/auth/")) {
      return new Response("Not found", { status: 404 });
    }

    // Forward transparently to this Firebase project's authentication handler.
    // Keep the path, query string, method, headers, and request body unchanged.
    const upstream = new URL(request.url);
    upstream.protocol = "https:";
    upstream.hostname = "kumpimarketuganda.firebaseapp.com";
    upstream.port = "";

    return fetch(new Request(upstream.toString(), request));
  }
};
