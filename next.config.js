// backend the dev server proxies to (API_PROXY_URL in .env.local); the Treasure Inc API listens on 8081 locally
const apiProxyUrl = process.env.API_PROXY_URL || 'http://localhost:8081'

module.exports = {
    experimental: {
        outputStandalone: true
    },
    async rewrites() {
        return [
            {
                source: '/healthcheck',
                destination: `${apiProxyUrl}/healthcheck`,
            }, {
                source: '/V1/:path*',
                destination: `${apiProxyUrl}/V1/:path*`,
            }, {
                source: '/user/:path*',
                destination: `${apiProxyUrl}/user/:path*`,
            },
        ]
    },
    publicRuntimeConfig: {
        serverVersion: process.env.SERVER_VERSION,
        // in dev, call the Next server itself: the rewrites above proxy to the backend (no CORS);
        // in production, CHEST_HOST_URL is replaced at container start by entrypoint.sh
        chestHostUrl: process.env.NODE_ENV === 'production'
            ? process.env.CHEST_HOST_URL
            : `http://localhost:${process.env.PORT || 3000}`,
        chestEndpointInfos: process.env.CHEST_ENDPOINT_INFOS,
        chestEndpointItems: process.env.CHEST_ENDPOINT_ITEMS,
        chestEndpointUsers: process.env.CHEST_ENDPOINT_USERS,
    }
}
