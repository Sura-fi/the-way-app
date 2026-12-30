import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",           // Where the generated service worker files go
  register: true,           // Auto-register the service worker
  skipWaiting: true,        // Activate new service worker immediately (don't wait)
  disable: process.env.NODE_ENV === "development", // Disable in dev mode
  // Its default is to reload the page the moment the internet comes back, which
  // throws away whatever someone is writing. OnlineStatusProvider does it with care.
  reloadOnOnline: false,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // v2 moved some god-child screens. Old links (bookmarks, notification
  // taps, an installed app that remembers a page) must keep working.
  // The query string is passed through, so ?week=3 still opens week 3.
  // permanent: false (307) so browsers don't cache the move forever while
  // v2 is still being tested.
  async redirects() {
    return [
      // A comment link opened the week on History; comments now live on Father.
      {
        source: "/history",
        has: [{ type: "query", key: "review" }],
        destination: "/father",
        permanent: false,
      },
      { source: "/history", destination: "/me/history", permanent: false },
      { source: "/profile", destination: "/me", permanent: false },
    ];
  },
};

export default withPWA(nextConfig);
