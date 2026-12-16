# Kumpi Market Firebase Authentication Proxy

This isolated Cloudflare Worker forwards Firebase Authentication helper requests from `auth.kumpimarketuganda.com/__/auth/*` to the project's Firebase auth handler at `kumpimarketuganda.firebaseapp.com/__/auth/*`.

The Worker is deployed independently from the marketplace application using the `cloudflare-firebase-auth-proxy` directory as its Cloudflare Workers Builds root.
