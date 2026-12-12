import type {NextConfig} from "next";

const WHITELIST_SOURCES = process.env.NEXT_WHITELIST_SOURCES?.split(",").map(s => s.trim()) || [];
const TRACKER_DEV_ORIGIN = process.env.TRACKER_DEV_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
    outputFileTracingRoot: __dirname,
    images: {
        remotePatterns: WHITELIST_SOURCES.map(hostname => ({
            protocol: hostname === 'localhost' ? 'http' : 'https',
            hostname: hostname,
            port: "",
            pathname: "/**"
        }))
    },
    ...(TRACKER_DEV_ORIGIN
        ? {
              async rewrites() {
                  return [
                      {
                          source: "/api/t/:path*",
                          destination: `${TRACKER_DEV_ORIGIN}/:path*`,
                      },
                  ];
              },
          }
        : {}),
};

export default nextConfig;
